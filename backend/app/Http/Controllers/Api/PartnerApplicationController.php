<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\DriverProfile;
use App\Models\Restaurant;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PartnerApplicationController extends Controller
{
    public function applyDriver(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'cin_number' => ['required', 'string', 'regex:/^[A-Za-z]{1,2}\d{5,7}$/'],
            'vehicle_type' => ['required', 'string', 'in:motorcycle'],
            'license_number' => ['required', 'string', 'min:3', 'max:50'],
            'vehicle_brand' => ['required', 'string', 'min:2', 'max:100'],
            'vehicle_model' => ['required', 'string', 'min:1', 'max:100'],
            'license_plate' => ['required', 'string', 'min:3', 'max:50'],
            'user_id' => ['nullable'],
            'phone' => ['required', 'string', 'min:9', 'max:50'],
            'full_name' => ['required', 'string', 'min:3', 'max:150'],
            'email' => ['required', 'email:rfc', 'max:255'],
            'avatar_path' => ['required', 'string'],
            'license_photo_path' => ['required', 'string'],
            'cin_photo_path' => ['required', 'string'],
            'vehicle_photo_path' => ['nullable', 'string'],
            'registration_card_path' => ['required', 'string'],
        ]);

        $user = $this->resolveUser($request);
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Veuillez vous connecter avant de soumettre votre candidature.',
            ], 401);
        }

        $userId = (int) $user->id;
        $cleanPhone = preg_replace('/[^0-9]/', '', (string) $validated['phone']);
        $cleanCin = strtoupper(preg_replace('/\s+/', '', (string) $validated['cin_number']));
        $cleanPlate = strtoupper(preg_replace('/\s+/', '', (string) $validated['license_plate']));

        return Cache::lock('driver_apply_lock:' . $userId, 10)->block(5, function () use (
            $validated,
            $user,
            $userId,
            $cleanPhone,
            $cleanCin,
            $cleanPlate
        ) {
            $existingByUser = DriverProfile::where('user_id', $userId)->first();
            if ($existingByUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'Une candidature de coursier a déjà été soumise pour ce compte. Une seule candidature par compte est autorisée.',
                    'already_applied' => true,
                    'status' => $existingByUser->approval_status,
                ], 422);
            }

            if (strlen($cleanPhone) >= 8) {
                $phoneInUse = DriverProfile::whereHas('user', function ($q) use ($cleanPhone, $userId) {
                    $q->where('id', '!=', $userId)
                      ->where('phone_number', 'like', '%' . substr($cleanPhone, -8) . '%');
                })->exists();

                if ($phoneInUse) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Ce numéro de téléphone est déjà associé à une autre candidature coursier.',
                        'already_applied' => true,
                    ], 422);
                }
            }

            $cinInUse = DriverProfile::where('cin_number', $cleanCin)->exists();
            if ($cinInUse) {
                return response()->json([
                    'success' => false,
                    'message' => 'Ce numéro de CIN est déjà enregistré dans une candidature coursier.',
                    'already_applied' => true,
                ], 422);
            }

            $plateInUse = DriverProfile::where('license_plate', $cleanPlate)->exists();
            if ($plateInUse) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cette plaque d\'immatriculation est déjà enregistrée.',
                    'already_applied' => true,
                ], 422);
            }

            $avatarPrivatePath = $this->savePrivateBase64Image($validated['avatar_path'], 'drivers/avatars', 'avatar-' . $userId);
            $licensePrivatePath = $this->savePrivateBase64Image($validated['license_photo_path'], 'drivers/documents', 'license-' . $userId);
            $cinPrivatePath = $this->savePrivateBase64Image($validated['cin_photo_path'], 'drivers/documents', 'cin-' . $userId);
            $regCardPrivatePath = $this->savePrivateBase64Image($validated['registration_card_path'], 'drivers/documents', 'reg-' . $userId);
            $vehiclePrivatePath = !empty($validated['vehicle_photo_path'])
                ? $this->savePrivateBase64Image($validated['vehicle_photo_path'], 'drivers/documents', 'vehicle-' . $userId)
                : null;

            if (
                !$avatarPrivatePath ||
                !$licensePrivatePath ||
                !$cinPrivatePath ||
                !$regCardPrivatePath ||
                (!empty($validated['vehicle_photo_path']) && !$vehiclePrivatePath)
            ) {
                foreach ([$avatarPrivatePath, $licensePrivatePath, $cinPrivatePath, $regCardPrivatePath, $vehiclePrivatePath] as $p) {
                    if ($p) {
                        Storage::disk('local')->delete($p);
                    }
                }

                return response()->json([
                    'success' => false,
                    'message' => 'Image rejetée : format PNG ou JPG valide requis et taille maximale de 1,5 Mo par fichier.',
                ], 422);
            }

            $user->update([
                'name' => trim($validated['full_name']),
                'phone_number' => trim($validated['phone']),
            ]);

            $profile = DriverProfile::create([
                'user_id' => $userId,
                'cin_number' => $cleanCin,
                'license_number' => strtoupper(trim($validated['license_number'])),
                'vehicle_type' => 'motorcycle',
                'vehicle_brand' => trim($validated['vehicle_brand']),
                'vehicle_model' => trim($validated['vehicle_model']),
                'license_plate' => $cleanPlate,
                'avatar_path' => $avatarPrivatePath,
                'license_photo_path' => $licensePrivatePath,
                'cin_recto_path' => $cinPrivatePath,
                'registration_card_path' => $regCardPrivatePath,
                'vehicle_photo_path' => $vehiclePrivatePath,
                'approval_status' => 'pending',
                'applied_at' => now(),
                'is_online' => false,
                'is_available' => false,
                'current_latitude' => 30.4278,
                'current_longitude' => -9.5981,
            ]);

            try {
                DB::table('notifications')->insert([
                    'id' => (string) Str::uuid(),
                    'type' => 'App\Notifications\DriverApplicationSubmitted',
                    'notifiable_type' => 'App\Models\User',
                    'notifiable_id' => $userId,
                    'data' => json_encode([
                        'title' => 'Candidature livreur reçue',
                        'message' => 'Votre dossier pour devenir coursier Foodi à Agadir a été reçu. Statut : En attente de validation.',
                        'type' => 'driver',
                    ]),
                    'read_at' => null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            } catch (\Throwable $e) {
            }

            return response()->json([
                'success' => true,
                'message' => 'Votre candidature a été envoyée avec succès. Notre équipe vous contactera.',
                'data' => [
                    'id' => $profile->id,
                    'reference' => 'DRV-AGD-' . str_pad((string) $profile->id, 5, '0', STR_PAD_LEFT),
                    'approval_status' => $profile->approval_status,
                    'applied_at' => $profile->applied_at?->format('d/m/Y à H:i'),
                ],
            ]);
        });
    }

    public function showDriverPrivateFile(Request $request, int $driverUserId, string $fileType): BinaryFileResponse
    {
        $user = $this->resolveUser($request);
        if (!$user) {
            abort(401);
        }

        $roleVal = $user->role instanceof \BackedEnum ? $user->role->value : (string) ($user->role ?? '');
        $isOwner = (int) $user->id === $driverUserId;
        $isAdmin = $roleVal === 'admin';

        if ($fileType === 'avatar') {
            $isCustomerWithDriver = DB::table('orders')
                ->where('customer_id', $user->id)
                ->where('driver_id', $driverUserId)
                ->exists();

            if (!$isOwner && !$isAdmin && !$isCustomerWithDriver) {
                abort(403);
            }
        } elseif (!$isOwner && !$isAdmin) {
            abort(403);
        }

        $columnMap = [
            'avatar' => 'avatar_path',
            'cin' => 'cin_recto_path',
            'cin_back' => 'cin_verso_path',
            'license' => 'license_photo_path',
            'registration' => 'registration_card_path',
            'insurance' => 'insurance_path',
            'vehicle' => 'vehicle_photo_path',
        ];

        if (!isset($columnMap[$fileType])) {
            abort(404);
        }

        $profile = DriverProfile::where('user_id', $driverUserId)->firstOrFail();
        $rawPath = str_replace('\\', '/', (string) ($profile->{$columnMap[$fileType]} ?? ''));

        if ($rawPath === '' && $fileType === 'vehicle') {
            $matches = array_merge(
                glob(storage_path('app/private/drivers/documents/vehicle-' . $driverUserId . '-*')) ?: [],
                glob(storage_path('app/private/private/drivers/documents/vehicle-' . $driverUserId . '-*')) ?: []
            );
            if (!empty($matches)) {
                $fullPath = $matches[0];
                $mimeType = @mime_content_type($fullPath) ?: 'application/octet-stream';

                return response()->file($fullPath, [
                    'Content-Type' => $mimeType,
                    'Cache-Control' => 'private, no-store, max-age=0',
                    'X-Content-Type-Options' => 'nosniff',
                ]);
            }
        }

        if ($rawPath === '' || str_contains($rawPath, '..')) {
            abort(404);
        }

        $clean = ltrim($rawPath, '/');
        $withoutPrivate = preg_replace('#^private/#', '', $clean);

        if (!str_starts_with($withoutPrivate, 'drivers/')) {
            abort(404);
        }

        $candidates = array_values(array_unique([
            $clean,
            'private/' . $withoutPrivate,
            $withoutPrivate,
        ]));

        $matchedPath = null;
        foreach ($candidates as $candidate) {
            if (Storage::disk('local')->exists($candidate)) {
                $matchedPath = $candidate;
                break;
            }
        }

        if (!$matchedPath) {
            abort(404);
        }

        $fullPath = Storage::disk('local')->path($matchedPath);
        $mimeType = @mime_content_type($fullPath) ?: 'application/octet-stream';

        return response()->file($fullPath, [
            'Content-Type' => $mimeType,
            'Cache-Control' => 'private, no-store, max-age=0',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function applyRestaurant(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:150'],
            'manager_name' => ['required', 'string', 'min:3', 'max:150'],
            'manager_cin' => ['required', 'string', 'regex:/^[A-Za-z]{1,2}\d{5,7}$/'],
            'phone_number' => ['required', 'string', 'min:9', 'max:50'],
            'manager_phone' => ['required', 'string', 'min:9', 'max:50'],
            'email' => ['required', 'email:rfc', 'max:255'],
            'address' => ['required', 'string', 'min:6', 'max:255'],
            'neighborhood' => ['required', 'string', 'min:2', 'max:100'],
            'cuisine' => ['required', 'string', 'min:2', 'max:100'],
            'opening_hours' => ['required', 'string', 'max:100'],
            'avg_prep_minutes' => ['required', 'integer', 'min:5', 'max:90'],
            'rc_number' => ['required', 'string', 'min:3', 'max:100'],
            'ice_number' => ['required', 'string', 'regex:/^\d{15}$/'],
            'iban_rib' => ['nullable', 'string', 'regex:/^\d{24}$/'],
            'description' => ['nullable', 'string', 'max:1000'],
            'user_id' => ['nullable'],
            'logo_path' => ['required', 'string'],
            'cover_image_path' => ['required', 'string'],
            'menu_image_path' => ['required', 'string'],
        ]);

        $user = $this->resolveUser($request);
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Veuillez vous connecter avant de soumettre votre demande.',
            ], 401);
        }

        $userId = (int) $user->id;
        $cleanName = trim($validated['name']);
        $cleanNeighborhood = trim($validated['neighborhood']);

        return Cache::lock('restaurant_apply_lock:' . $userId, 10)->block(5, function () use (
            $validated,
            $userId,
            $cleanName,
            $cleanNeighborhood
        ) {
            $existingRestaurant = Restaurant::where('created_by', $userId)->first();
            if ($existingRestaurant) {
                return response()->json([
                    'success' => false,
                    'message' => 'Une demande de restaurant a déjà été soumise pour ce compte. Une seule demande par compte est autorisée.',
                    'already_applied' => true,
                    'status' => $existingRestaurant->approval_status,
                ], 422);
            }

            $duplicateRestaurant = Restaurant::whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower($cleanName)])
                ->whereRaw('LOWER(TRIM(neighborhood)) = ?', [mb_strtolower($cleanNeighborhood)])
                ->exists();

            if ($duplicateRestaurant) {
                return response()->json([
                    'success' => false,
                    'message' => 'Un établissement nommé "' . $cleanName . '" existe déjà dans le quartier ' . $cleanNeighborhood . '.',
                ], 422);
            }

            $baseSlug = Str::slug($cleanName) ?: ('restaurant-' . time());
            $slug = $baseSlug;
            $counter = 1;
            while (Restaurant::where('slug', $slug)->exists()) {
                $slug = $baseSlug . '-' . $counter;
                $counter++;
            }

            $logoPath = $this->savePublicBase64Image($validated['logo_path'], 'restaurants', $slug . '-logo');
            $coverPath = $this->savePublicBase64Image($validated['cover_image_path'], 'banners', $slug . '-banner');
            $menuPrivatePath = $this->savePrivateBase64Image($validated['menu_image_path'], 'restaurants/menus', $slug . '-menu');

            if (!$logoPath || !$coverPath || !$menuPrivatePath) {
                $this->deletePublicImageCopy($logoPath);
                $this->deletePublicImageCopy($coverPath);
                if ($menuPrivatePath) {
                    Storage::disk('local')->delete($menuPrivatePath);
                }

                return response()->json([
                    'success' => false,
                    'message' => 'Image rejetée : format PNG ou JPG valide requis et taille maximale de 1,5 Mo par fichier.',
                ], 422);
            }

            $restaurant = Restaurant::create([
                'name' => $cleanName,
                'slug' => $slug,
                'manager_name' => trim($validated['manager_name']),
                'phone_number' => trim($validated['phone_number']),
                'email' => strtolower(trim($validated['email'])),
                'address' => trim($validated['address']),
                'neighborhood' => $cleanNeighborhood,
                'city' => 'Agadir',
                'latitude' => 30.4278,
                'longitude' => -9.5981,
                'logo_path' => $logoPath,
                'cover_image_path' => $coverPath,
                'description' => !empty($validated['description']) ? trim($validated['description']) : null,
                'rc_number' => trim($validated['rc_number']),
                'ice_number' => $validated['ice_number'],
                'customization_options' => [
                    'manager_cin' => $validated['manager_cin'] ?? null,
                    'manager_phone' => $validated['manager_phone'] ?? null,
                    'iban_rib' => $validated['iban_rib'] ?? null,
                    'opening_hours' => $validated['opening_hours'] ?? '11:00 - 23:00',
                    'cuisine' => $validated['cuisine'] ?? 'Restauration',
                    'menu_path' => $menuPrivatePath,
                ],
                'approval_status' => 'pending',
                'status' => 'inactive',
                'applied_at' => now(),
                'created_by' => $userId,
                'minimum_order_amount' => 0.00,
                'base_delivery_fee' => 0.00,
                'delivery_pricing_mode' => 'per_km',
                'commission_percentage' => 15.00,
                'estimated_prep_time_minutes' => (int) $validated['avg_prep_minutes'],
            ]);

            try {
                DB::table('notifications')->insert([
                    'id' => (string) Str::uuid(),
                    'type' => 'App\Notifications\RestaurantPartnerApplied',
                    'notifiable_type' => 'App\Models\User',
                    'notifiable_id' => $userId,
                    'data' => json_encode([
                        'title' => 'Demande restaurant soumise',
                        'message' => 'La demande d\'inscription pour "' . $cleanName . '" est en cours d\'examen par l\'équipe Foodi Agadir.',
                        'type' => 'restaurant',
                    ]),
                    'read_at' => null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            } catch (\Throwable $e) {
            }

            return response()->json([
                'success' => true,
                'reference' => 'FD-' . now()->year . '-' . str_pad((string) $restaurant->id, 4, '0', STR_PAD_LEFT),
                'message' => 'Demande de partenariat enregistrée avec succès.',
                'data' => $restaurant,
            ]);
        });
    }

    public function exportDriverApplicationPdf(Request $request)
    {
        $validated = $request->validate([
            'reference' => ['required', 'string', 'max:50'],
            'fullName' => ['required', 'string', 'max:150'],
            'phone' => ['required', 'string', 'max:50'],
            'email' => ['required', 'email', 'max:255'],
            'cinNumber' => ['required', 'string', 'max:30'],
            'licenseNumber' => ['required', 'string', 'max:50'],
            'vehicleBrand' => ['required', 'string', 'max:100'],
            'vehicleModel' => ['required', 'string', 'max:100'],
            'licensePlate' => ['required', 'string', 'max:50'],
        ]);

        $logoBase64 = null;
        $logoFile = public_path('images/brand/logo.png');
        if (file_exists($logoFile)) {
            $logoBase64 = 'data:image/png;base64,' . base64_encode(file_get_contents($logoFile));
        }

        $pdf = Pdf::loadView('pdf.driver_application', [
            'reference' => $validated['reference'],
            'submittedAt' => now()->format('d/m/Y à H:i'),
            'fullName' => $validated['fullName'],
            'phone' => $validated['phone'],
            'email' => $validated['email'],
            'cinNumber' => strtoupper($validated['cinNumber']),
            'licenseNumber' => strtoupper($validated['licenseNumber']),
            'vehicleBrand' => $validated['vehicleBrand'],
            'vehicleModel' => $validated['vehicleModel'],
            'licensePlate' => strtoupper($validated['licensePlate']),
            'logoBase64' => $logoBase64,
        ])->setPaper('a4', 'portrait');

        return $pdf->download('recepisse-coursier-' . Str::slug($validated['fullName']) . '.pdf');
    }

    public function pendingApplications(Request $request): JsonResponse
    {
        $user = $this->resolveUser($request);
        $roleVal = $user?->role instanceof \BackedEnum ? $user->role->value : (string) ($user?->role ?? '');
        if (!$user || $roleVal !== 'admin') {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $drivers = DriverProfile::with('user')
            ->where('approval_status', 'pending')
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($dp) {
                $uid = (string) $dp->user_id;
                $vehicleFiles = array_merge(
                    glob(storage_path('app/private/drivers/documents/vehicle-' . $uid . '-*')) ?: [],
                    glob(storage_path('app/private/private/drivers/documents/vehicle-' . $uid . '-*')) ?: []
                );
                $hasVehiclePhoto = !empty($dp->vehicle_photo_path) || !empty($vehicleFiles);

                return [
                    'id' => (string) $dp->id,
                    'userId' => $uid,
                    'fullName' => $dp->user?->name ?? 'Candidat Livreur',
                    'phone' => $dp->user?->phone_number ?? '',
                    'email' => $dp->user?->email ?? '',
                    'cin' => $dp->cin_number,
                    'vehicleType' => $dp->vehicle_type ?? 'motorcycle',
                    'vehicleBrand' => $dp->vehicle_brand ?? 'Moto',
                    'vehicleModel' => $dp->vehicle_model ?? '',
                    'vehiclePlate' => $dp->license_plate ?? '',
                    'licenseNumber' => $dp->license_number ?? '',
                    'status' => 'pending',
                    'appliedDate' => $dp->applied_at ? date('d M Y', strtotime($dp->applied_at)) : 'Récemment',
                    'photoUrl' => '/api/secure/drivers/' . $uid . '/avatar',
                    'documents' => [
                        'cinPhotoUrl' => '/api/secure/drivers/' . $uid . '/cin',
                        'cinBackUrl' => $dp->cin_verso_path ? '/api/secure/drivers/' . $uid . '/cin_back' : '',
                        'licensePhotoUrl' => '/api/secure/drivers/' . $uid . '/license',
                        'registrationCardUrl' => '/api/secure/drivers/' . $uid . '/registration',
                        'insuranceUrl' => $dp->insurance_path ? '/api/secure/drivers/' . $uid . '/insurance' : '',
'vehiclePhotoUrl' => !empty($dp->vehicle_photo_path) ? '/api/secure/drivers/' . $uid . '/vehicle' : '',
                    ],
                ];
            });

        $restaurants = Restaurant::where('approval_status', 'pending')
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($r) {
                $opts = is_array($r->customization_options)
                    ? $r->customization_options
                    : (json_decode($r->customization_options ?? '[]', true) ?: []);

                return [
                    'id' => (string) $r->id,
                    'slug' => $r->slug,
                    'name' => $r->name,
                    'managerName' => $r->manager_name ?? 'Gérant',
                    'managerCin' => $opts['manager_cin'] ?? '',
                    'managerPhone' => $opts['manager_phone'] ?? $r->phone_number,
                    'phone' => $r->phone_number,
                    'email' => $r->email ?? '',
                    'cuisine' => $opts['cuisine'] ?? ($r->cuisine ?? 'Restauration'),
                    'neighborhood' => $r->neighborhood ?? 'Agadir',
                    'city' => $r->city ?? 'Agadir',
                    'address' => $r->address,
                    'lat' => (float) ($r->latitude ?? 30.4278),
                    'lng' => (float) ($r->longitude ?? -9.5981),
                    'description' => $r->description ?? '',
                    'rcNumber' => $r->rc_number ?? '',
                    'iceNumber' => $r->ice_number ?? '',
                    'ibanRib' => $opts['iban_rib'] ?? '',
                    'openingHours' => $opts['opening_hours'] ?? '11:00 - 23:00',
                    'avgPrepMinutes' => (int) ($r->estimated_prep_time_minutes ?? 25),
                    'status' => 'pending',
                    'appliedDate' => $r->applied_at ? date('d/m/Y', strtotime($r->applied_at)) : ($r->created_at ? $r->created_at->format('d/m/Y') : 'Récemment'),
                    'logo' => $r->logo_path ?: '/images/restaurants/crusti.jpg',
                    'cover' => $r->cover_image_path ?: '/images/restaurants/crusti.jpg',
                    'rating' => (float) ($r->rating_cache ?? 5.0),
                    'totalOrders' => 0,
                    'branches' => [],
                    'branchesCount' => 1,
                    'commissionRate' => (float) ($r->commission_percentage ?? 15),
                    'deliveryPricingMode' => $r->delivery_pricing_mode === 'fixed' ? 'fixed' : 'km',
                    'customDeliveryFee' => (float) ($r->base_delivery_fee ?? 12),
                ];
            });

        return response()->json([
            'success' => true,
            'pendingDrivers' => $drivers,
            'pendingRestaurants' => $restaurants,
        ]);
    }

    public function updateApplicationStatus(Request $request): JsonResponse
    {
        $user = $this->resolveUser($request);
        $roleVal = $user?->role instanceof \BackedEnum ? $user->role->value : (string) ($user?->role ?? '');
        if (!$user || $roleVal !== 'admin') {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $type = $request->input('type');
        $id = $request->input('id');
        $action = $request->input('status') ?? $request->input('action');

        $isApproved = in_array($action, ['active', 'approved'], true);
        $isSuspended = ($action === 'suspended');

        if ($type === 'driver') {
            $profile = DriverProfile::where('id', $id)
                ->orWhere('user_id', $id)
                ->first();

            if (!$profile) {
                return response()->json(['success' => false, 'message' => 'Profil coursier non trouvé'], 404);
            }

            if ($isSuspended) {
                $profile->is_available = false;
                $profile->is_online = false;
                $profile->save();

                return response()->json([
                    'success' => true,
                    'message' => 'Compte coursier suspendu avec succès',
                ]);
            }

            $profile->approval_status = $isApproved ? 'approved' : 'rejected';
            $profile->is_available = $isApproved;
            $profile->save();

            if ($profile->user_id) {
                User::where('id', $profile->user_id)->update([
                    'role' => $isApproved ? UserRole::Driver : UserRole::Customer,
                ]);

                try {
                    DB::table('notifications')->insert([
                        'id' => (string) Str::uuid(),
                        'type' => 'App\Notifications\DriverApplicationReviewed',
                        'notifiable_type' => 'App\Models\User',
                        'notifiable_id' => $profile->user_id,
                        'data' => json_encode([
                            'title' => $isApproved ? 'Candidature livreur acceptée !' : 'Candidature non retenue',
                            'message' => $isApproved
                                ? "Félicitations ! Votre dossier a été validé par l'administration. Vous pouvez maintenant vous connecter à votre espace coursier."
                                : "Votre candidature de livreur n'a pas été retenue par l'administration.",
                            'type' => 'driver',
                        ]),
                        'read_at' => null,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                } catch (\Throwable $e) {
                }
            }

            return response()->json([
                'success' => true,
                'message' => $isApproved ? 'Candidature coursier acceptée avec succès' : 'Candidature coursier refusée',
            ]);
        }

        if ($type === 'restaurant') {
            $restaurant = Restaurant::where('id', $id)
                ->orWhere('slug', $id)
                ->first();

            if (!$restaurant) {
                return response()->json(['success' => false, 'message' => 'Restaurant non trouvé'], 404);
            }

            if ($isSuspended) {
                $restaurant->status = 'inactive';
                $restaurant->save();

                return response()->json([
                    'success' => true,
                    'message' => 'Restaurant suspendu avec succès',
                ]);
            }

            $restaurant->approval_status = $isApproved ? 'approved' : 'rejected';
            $restaurant->status = $isApproved ? 'active' : 'inactive';
            $restaurant->save();

            if ($restaurant->created_by) {
                User::where('id', $restaurant->created_by)->update([
                    'role' => $isApproved ? UserRole::RestaurantManager : UserRole::Customer,
                ]);

                try {
                    DB::table('notifications')->insert([
                        'id' => (string) Str::uuid(),
                        'type' => 'App\Notifications\RestaurantApplicationReviewed',
                        'notifiable_type' => 'App\Models\User',
                        'notifiable_id' => $restaurant->created_by,
                        'data' => json_encode([
                            'title' => $isApproved ? 'Demande restaurant acceptée !' : 'Demande restaurant refusée',
                            'message' => $isApproved
                                ? 'Félicitations ! Votre établissement "' . $restaurant->name . '" a été validé. Il est désormais actif sur Foodi et vous avez accès à votre espace restaurateur.'
                                : 'Votre demande d\'adhésion pour "' . $restaurant->name . '" a été refusée par l\'administration.',
                            'type' => 'restaurant',
                        ]),
                        'read_at' => null,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                } catch (\Throwable $e) {
                }
            }

            return response()->json([
                'success' => true,
                'message' => $isApproved ? 'Restaurant approuvé et activé avec succès' : 'Restaurant refusé',
            ]);
        }

        return response()->json(['success' => false, 'message' => 'Type invalide'], 422);
    }

    public function checkApplicationStatus(Request $request): JsonResponse
    {
        $user = $this->resolveUser($request);
        if (!$user) {
            return response()->json([
                'success' => true,
                'hasDriverApplication' => false,
                'driverStatus' => null,
                'driverData' => null,
                'hasRestaurantApplication' => false,
                'restaurantStatus' => null,
                'restaurantData' => null,
            ]);
        }

        $driver = DriverProfile::where('user_id', $user->id)->first();
        $restaurant = Restaurant::where('created_by', $user->id)->first();

        return response()->json([
            'success' => true,
            'hasDriverApplication' => (bool) $driver,
            'driverStatus' => $driver ? $driver->approval_status : null,
            'driverData' => $driver ? [
                'id' => $driver->id,
                'reference' => 'DRV-AGD-' . str_pad((string) $driver->id, 5, '0', STR_PAD_LEFT),
                'full_name' => $user->name,
                'phone' => $user->phone_number,
                'email' => $user->email,
                'cin_number' => $driver->cin_number,
                'license_number' => $driver->license_number,
                'vehicle_brand' => $driver->vehicle_brand,
                'vehicle_model' => $driver->vehicle_model,
                'license_plate' => $driver->license_plate,
                'approval_status' => $driver->approval_status,
                'applied_at' => $driver->applied_at,
                'vehicle_type' => $driver->vehicle_type,
            ] : null,
            'hasRestaurantApplication' => (bool) $restaurant,
            'restaurantStatus' => $restaurant ? $restaurant->approval_status : null,
            'restaurantData' => $restaurant ? [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'slug' => $restaurant->slug,
                'approval_status' => $restaurant->approval_status,
                'status' => $restaurant->status,
                'applied_at' => $restaurant->applied_at,
                'logo_path' => $restaurant->logo_path,
                'cover_image_path' => $restaurant->cover_image_path,
            ] : null,
        ]);
    }

    private function resolveUser(Request $request): ?User
    {
        if ($request->user()) {
            return $request->user();
        }

        $id = $request->input('user_id')
            ?? $request->query('user_id')
            ?? $request->header('X-User-Id');

        if (!empty($id) && is_numeric($id)) {
            $user = User::find((int) $id);
            if ($user) {
                return $user;
            }
        }

        $rawCookie = $request->cookie('foodi_session');
        if ($rawCookie) {
            $decoded = json_decode(urldecode($rawCookie), true);
            if (!empty($decoded['id']) && is_numeric($decoded['id'])) {
                return User::find((int) $decoded['id']);
            }
        }

        return null;
    }

    private function sanitizePngOrJpgBinary(?string $base64Data): ?array
    {
        if (empty($base64Data)) {
            return null;
        }

        if (!preg_match('/^data:image\/(png|jpeg|jpg);base64,(.+)$/is', $base64Data, $matches)) {
            return null;
        }

        $binary = base64_decode($matches[2], true);
        $maxBytes = (int) (1.5 * 1024 * 1024);
        if ($binary === false || strlen($binary) === 0 || strlen($binary) > $maxBytes) {
            return null;
        }

        if (preg_match('/<\?php|<\?=|<script|eval\s*\(|base64_decode\s*\(|shell_exec|passthru|system\s*\(/i', $binary)) {
            return null;
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detectedMime = $finfo->buffer($binary);
        if (!in_array($detectedMime, ['image/png', 'image/jpeg'], true)) {
            return null;
        }

        $imageInfo = @getimagesizefromstring($binary);
        if (
            $imageInfo === false ||
            $imageInfo[0] < 100 ||
            $imageInfo[1] < 100 ||
            $imageInfo[0] > 6000 ||
            $imageInfo[1] > 6000
        ) {
            return null;
        }

        $cleanBinary = $binary;
        $extension = $detectedMime === 'image/png' ? 'png' : 'jpg';

        if (function_exists('imagecreatefromstring')) {
            $gdImage = @imagecreatefromstring($binary);
            if ($gdImage === false) {
                return null;
            }

            ob_start();
            if ($extension === 'png') {
                imagealphablending($gdImage, false);
                imagesavealpha($gdImage, true);
                imagepng($gdImage, null, 6);
            } else {
                imagejpeg($gdImage, null, 88);
            }
            $reencoded = ob_get_clean();
            imagedestroy($gdImage);

            if ($reencoded === false || strlen($reencoded) === 0 || strlen($reencoded) > $maxBytes) {
                return null;
            }
            $cleanBinary = $reencoded;
        }

        return [
            'binary' => $cleanBinary,
            'extension' => $extension,
        ];
    }

    private function savePrivateBase64Image(?string $base64Data, string $subDir, string $filePrefix): ?string
    {
        $sanitized = $this->sanitizePngOrJpgBinary($base64Data);
        if (!$sanitized) {
            return null;
        }

        $filename = $filePrefix . '-' . Str::random(20) . '.' . $sanitized['extension'];
        $cleanSubDir = preg_replace('#^private/#', '', trim($subDir, '/'));
        $relativePath = $cleanSubDir . '/' . $filename;

        Storage::disk('local')->put($relativePath, $sanitized['binary']);

        return 'private/' . $relativePath;
    }

    private function savePublicBase64Image(?string $base64Data, string $subDir, string $filePrefix): ?string
    {
        $sanitized = $this->sanitizePngOrJpgBinary($base64Data);
        if (!$sanitized) {
            return null;
        }

        $filename = $filePrefix . '-' . Str::random(16) . '.' . $sanitized['extension'];

        $destDir = base_path('../frontend/public/images/' . $subDir);
        if (!is_dir($destDir)) {
            mkdir($destDir, 0755, true);
        }
        file_put_contents($destDir . DIRECTORY_SEPARATOR . $filename, $sanitized['binary']);

        $backendDir = public_path('images/' . $subDir);
        if (!is_dir($backendDir)) {
            mkdir($backendDir, 0755, true);
        }
        file_put_contents($backendDir . DIRECTORY_SEPARATOR . $filename, $sanitized['binary']);

        return '/images/' . $subDir . '/' . $filename;
    }

    private function deletePublicImageCopy(?string $publicUrl): void
    {
        if (!$publicUrl || !str_starts_with($publicUrl, '/images/')) {
            return;
        }

        $relative = substr($publicUrl, strlen('/images/'));
        if (str_contains($relative, '..')) {
            return;
        }

        $frontendFile = base_path('../frontend/public/images/' . $relative);
        if (is_file($frontendFile)) {
            @unlink($frontendFile);
        }

        $backendFile = public_path('images/' . $relative);
        if (is_file($backendFile)) {
            @unlink($backendFile);
        }
    }
}