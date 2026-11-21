<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\DriverProfile;
use App\Models\Restaurant;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PartnerApplicationController extends Controller
{
    public function applyDriver(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'cin_number' => 'required|string|max:30',
            'vehicle_type' => 'required|string|in:bicycle,motorcycle,scooter,car',
            'license_number' => 'nullable|string|max:50',
            'vehicle_brand' => 'nullable|string|max:100',
            'vehicle_model' => 'nullable|string|max:100',
            'license_plate' => 'nullable|string|max:50',
            'user_id' => 'nullable',
            'phone' => 'nullable|string|max:50',
            'full_name' => 'nullable|string|max:150',
            'avatar_path' => 'nullable|string',
            'license_photo_path' => 'nullable|string',
            'cin_photo_path' => 'nullable|string',
            'registration_card_path' => 'nullable|string',
        ]);

        $user = $this->resolveUser($request);
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Veuillez vous connecter avant de soumettre votre candidature.',
            ], 401);
        }

        $userId = $user->id;

        $existingProfile = DriverProfile::where('user_id', $userId)->first();
        if ($existingProfile) {
            return response()->json([
                'success' => false,
                'message' => 'Une candidature de coursier a déjà été soumise pour ce compte. Une seule candidature par compte est autorisée.',
                'already_applied' => true,
                'status' => $existingProfile->approval_status,
            ], 422);
        }

        if ($request->filled('phone') || $request->filled('full_name')) {
            $updateUser = [];
            if ($request->filled('phone')) {
                $updateUser['phone_number'] = trim($request->input('phone'));
            }
            if ($request->filled('full_name')) {
                $updateUser['name'] = trim($request->input('full_name'));
            }
            $user->update($updateUser);
        }

        $avatarPath = $this->saveBase64Image($request->input('avatar_path'), 'drivers', 'avatar-' . $userId);
        $licensePhoto = $this->saveBase64Image($request->input('license_photo_path'), 'drivers', 'license-' . $userId);
        $cinPhoto = $this->saveBase64Image($request->input('cin_photo_path'), 'drivers', 'cin-' . $userId);
        $regCard = $this->saveBase64Image($request->input('registration_card_path'), 'drivers', 'reg-' . $userId);

        $profile = DriverProfile::create([
            'user_id' => $userId,
            'cin_number' => strtoupper(trim($validated['cin_number'])),
            'license_number' => $validated['license_number'] ?? null,
            'vehicle_type' => $validated['vehicle_type'],
            'vehicle_brand' => $validated['vehicle_brand'] ?? null,
            'vehicle_model' => $validated['vehicle_model'] ?? null,
            'license_plate' => $validated['license_plate'] ?? null,
            'avatar_path' => $avatarPath ?: '/images/ui/driver-reference.jpg',
            'license_photo_path' => $licensePhoto ?: '/images/auth/phone-register.jpg',
            'cin_recto_path' => $cinPhoto ?: '/images/auth/phone-login.png',
            'registration_card_path' => $regCard ?: '/images/auth/adphonee.jpg',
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
        } catch (\Throwable $e) {}

        return response()->json([
            'success' => true,
            'message' => 'Votre candidature a été envoyée avec succès. Notre équipe vous contactera.',
            'data' => $profile,
        ]);
    }

    public function applyRestaurant(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'manager_name' => 'required|string|max:150',
            'phone_number' => 'required|string|max:50',
            'address' => 'required|string|max:255',
            'neighborhood' => 'nullable|string|max:100',
            'email' => 'nullable|email|max:255',
            'rc_number' => 'nullable|string|max:100',
            'ice_number' => 'nullable|string|max:100',
            'cuisine' => 'nullable|string|max:100',
            'description' => 'nullable|string',
            'user_id' => 'nullable',
            'logo_path' => 'nullable|string',
            'cover_image_path' => 'nullable|string',
        ]);

        $user = $this->resolveUser($request);
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Veuillez vous connecter avant de soumettre votre demande.',
            ], 401);
        }

        $userId = $user->id;

        $existingRestaurant = Restaurant::where('created_by', $userId)->first();
        if ($existingRestaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Une demande de restaurant a déjà été soumise pour ce compte. Une seule demande par compte est autorisée.',
                'already_applied' => true,
                'status' => $existingRestaurant->approval_status,
            ], 422);
        }

        $baseSlug = Str::slug($validated['name']) ?: ('restaurant-' . time());
        $slug = $baseSlug;
        $counter = 1;
        while (Restaurant::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . $counter;
            $counter++;
        }

        $logoPath = $this->saveBase64Image($request->input('logo_path'), 'restaurants', $slug . '-logo');
        $coverPath = $this->saveBase64Image($request->input('cover_image_path'), 'banners', $slug . '-banner');

        $restaurant = Restaurant::create([
            'name' => $validated['name'],
            'slug' => $slug,
            'manager_name' => $validated['manager_name'],
            'phone_number' => $validated['phone_number'],
            'email' => $validated['email'] ?? null,
            'address' => $validated['address'],
            'neighborhood' => $validated['neighborhood'] ?? 'Centre-Ville',
            'city' => 'Agadir',
            'latitude' => 30.4278,
            'longitude' => -9.5981,
            'logo_path' => $logoPath ?: '/images/restaurants/McDonalds.png',
            'cover_image_path' => $coverPath ?: '/images/banners/mcdo1.png',
            'description' => $validated['description'] ?? null,
            'rc_number' => $validated['rc_number'] ?? null,
            'ice_number' => $validated['ice_number'] ?? null,
            'approval_status' => 'pending',
            'status' => 'inactive',
            'applied_at' => now(),
            'created_by' => $userId,
            'minimum_order_amount' => 0.00,
            'base_delivery_fee' => 0.00,
            'delivery_pricing_mode' => 'per_km',
            'commission_percentage' => 15.00,
            'estimated_prep_time_minutes' => 25,
        ]);

        try {
            DB::table('notifications')->insert([
                'id' => (string) Str::uuid(),
                'type' => 'App\Notifications\RestaurantPartnerApplied',
                'notifiable_type' => 'App\Models\User',
                'notifiable_id' => $userId,
                'data' => json_encode([
                    'title' => 'Demande restaurant soumise',
                    'message' => 'La demande d\'inscription pour "' . $validated['name'] . '" est en cours d\'examen par l\'équipe Foodi Agadir.',
                    'type' => 'restaurant',
                ]),
                'read_at' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (\Throwable $e) {}

        return response()->json([
            'success' => true,
            'message' => 'Demande de partenariat enregistrée avec succès.',
            'data' => $restaurant,
        ]);
    }

    public function pendingApplications(): JsonResponse
    {
        $drivers = DriverProfile::with('user')
            ->where('approval_status', 'pending')
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($dp) {
                return [
                    'id' => (string) $dp->id,
                    'userId' => (string) $dp->user_id,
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
                    'photoUrl' => $dp->avatar_path ?: '/images/ui/driver-reference.jpg',
                    'documents' => [
                        'cinPhotoUrl' => $dp->cin_recto_path ?: '/images/auth/phone-login.png',
                        'licensePhotoUrl' => $dp->license_photo_path ?: '/images/auth/phone-register.jpg',
                        'registrationCardUrl' => $dp->registration_card_path ?: '/images/auth/adphonee.jpg',
                    ],
                ];
            });

        $restaurants = Restaurant::where('approval_status', 'pending')
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($r) {
                return [
                    'id' => (string) $r->id,
                    'slug' => $r->slug,
                    'name' => $r->name,
                    'managerName' => $r->manager_name ?? 'Gérant',
                    'phone' => $r->phone_number,
                    'email' => $r->email ?? '',
                    'cuisine' => $r->cuisine ?? 'Restauration',
                    'neighborhood' => $r->neighborhood ?? 'Agadir',
                    'address' => $r->address,
                    'rcNumber' => $r->rc_number ?? '',
                    'iceNumber' => $r->ice_number ?? '',
                    'status' => 'pending',
                    'appliedDate' => $r->applied_at ? date('d M Y', strtotime($r->applied_at)) : 'Récemment',
                    'logo' => $r->logo_path ?: '/images/restaurants/crusti.jpg',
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
                } catch (\Throwable $e) {}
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
                } catch (\Throwable $e) {}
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
            if ($user) return $user;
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

    private function saveBase64Image(?string $base64Data, string $subDir, string $filePrefix): ?string
    {
        if (empty($base64Data)) {
            return null;
        }

        if (str_starts_with($base64Data, '/images/') || str_starts_with($base64Data, 'http://') || str_starts_with($base64Data, 'https://')) {
            return $base64Data;
        }

        if (!preg_match('/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/is', $base64Data, $matches)) {
            return null;
        }

        $rawMime = strtolower($matches[1]);
        $extension = match ($rawMime) {
            'png' => 'png',
            'webp' => 'webp',
            default => 'jpg',
        };

        $binary = base64_decode($matches[2], true);
        if ($binary === false || strlen($binary) > 5 * 1024 * 1024) {
            return null;
        }

        $destDir = base_path('../frontend/public/images/' . $subDir);
        if (!is_dir($destDir)) {
            mkdir($destDir, 0755, true);
        }

        $filename = $filePrefix . '-' . time() . '.' . $extension;
        file_put_contents($destDir . DIRECTORY_SEPARATOR . $filename, $binary);

        $backendDir = public_path('images/' . $subDir);
        if (!is_dir($backendDir)) {
            mkdir($backendDir, 0755, true);
        }
        file_put_contents($backendDir . DIRECTORY_SEPARATOR . $filename, $binary);

        return '/images/' . $subDir . '/' . $filename;
    }
}