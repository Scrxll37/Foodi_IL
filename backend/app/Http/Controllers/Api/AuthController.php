<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\DriverProfile;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $identifier = trim($request->input('identifier') ?? $request->input('email') ?? $request->input('phone') ?? '');
        $password = (string) $request->input('password', '');

        if (empty($identifier) || empty($password)) {
            return response()->json([
                'success' => false,
                'message' => 'Veuillez saisir votre identifiant et votre mot de passe.',
            ], 422);
        }

        $user = null;
        if (str_contains($identifier, '@')) {
            $user = User::where('email', strtolower($identifier))->first();
        } else {
            $cleanPhone = preg_replace('/[^0-9]/', '', $identifier);
            if (strlen($cleanPhone) < 8) {
                return response()->json([
                    'success' => false,
                    'message' => 'Numéro de téléphone invalide.',
                ], 422);
            }
            $user = User::where(function ($q) use ($identifier, $cleanPhone) {
                $q->where('phone_number', $identifier)
                  ->orWhere('phone_number', 'like', "%{$cleanPhone}%");
            })->first();
        }

        if (!$user || !Hash::check($password, $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Identifiant ou mot de passe incorrect.',
            ], 401);
        }

        $statusVal = $user->status instanceof \BackedEnum ? $user->status->value : (string) $user->status;
        if (in_array($statusVal, ['suspended', 'banned'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Votre compte est suspendu. Veuillez contacter le support Foodi Agadir.',
            ], 403);
        }

        $currentRole = $user->role instanceof \BackedEnum ? $user->role->value : (string) $user->role;

        if ($currentRole === UserRole::Customer->value) {
            $hasApprovedDriver = DriverProfile::where('user_id', $user->id)
                ->where('approval_status', 'approved')
                ->exists();
            if ($hasApprovedDriver) {
                $user->role = UserRole::Driver;
                $user->save();
            } else {
                $hasManagedRestau = Schema::hasTable('restaurant_managers') && DB::table('restaurant_managers')
                    ->join('restaurants', 'restaurants.id', '=', 'restaurant_managers.restaurant_id')
                    ->where('restaurant_managers.user_id', $user->id)
                    ->where('restaurants.approval_status', 'approved')
                    ->where('restaurants.status', 'active')
                    ->exists();

                $hasApprovedRestau = $hasManagedRestau || Restaurant::where('created_by', $user->id)
                    ->where('approval_status', 'approved')
                    ->where('status', 'active')
                    ->exists();

                if ($hasApprovedRestau) {
                    $user->role = UserRole::RestaurantManager;
                    $user->save();
                }
            }
        }

        $token = 'tok_' . Str::random(40);
        $serializedUser = $this->serializeUser($user);

        $userRestaurant = null;
        if (!empty($serializedUser['restaurantId'])) {
            $userRestaurant = Restaurant::find($serializedUser['restaurantId']);
        }
        if (!$userRestaurant) {
            $userRestaurant = Restaurant::where('created_by', $user->id)->first();
        }

        $restaurantData = null;
        if ($userRestaurant) {
            $restaurantData = [
                'id' => (string) $userRestaurant->id,
                'name' => $userRestaurant->name,
                'slug' => $userRestaurant->slug,
                'approval_status' => $userRestaurant->approval_status,
                'status' => $userRestaurant->status,
                'logo' => $userRestaurant->logo_path,
                'cover' => $userRestaurant->cover_image_path,
            ];
        }

        return response()->json([
            'success' => true,
            'message' => 'Connexion réussie',
            'token' => $token,
            'user' => $serializedUser,
            'restaurant' => $restaurantData,
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $name = trim($request->input('name', ''));
        $email = strtolower(trim($request->input('email', '')));
        $phone = trim($request->input('phone') ?? $request->input('phone_number') ?? '');
        $password = (string) $request->input('password', '');

        if (empty($name) || strlen($name) < 3) {
            return response()->json([
                'success' => false,
                'message' => 'Le nom complet doit comporter au moins 3 caractères.',
            ], 422);
        }

        if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return response()->json([
                'success' => false,
                'message' => 'Adresse email invalide.',
            ], 422);
        }

        if (empty($password) || strlen($password) < 6) {
            return response()->json([
                'success' => false,
                'message' => 'Le mot de passe doit comporter au moins 6 caractères.',
            ], 422);
        }

        if (User::where('email', $email)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Cette adresse email est déjà utilisée.',
            ], 422);
        }

        if (empty($phone)) {
            $phone = '+212 6 ' . mt_rand(10, 99) . ' ' . mt_rand(10, 99) . ' ' . mt_rand(10, 99);
        }

        $user = User::create([
            'name' => $name,
            'email' => $email,
            'phone_number' => $phone,
            'password' => Hash::make($password),
            'role' => UserRole::Customer,
            'status' => UserStatus::Active,
        ]);

        try {
            DB::table('notifications')->insert([
                'id' => (string) Str::uuid(),
                'type' => 'App\Notifications\WelcomeNotification',
                'notifiable_type' => 'App\Models\User',
                'notifiable_id' => $user->id,
                'data' => json_encode([
                    'title' => 'Bienvenue sur Foodi !',
                    'message' => "Bonjour {$name}, votre compte client a été créé avec succès sur Foodi Agadir !",
                    'type' => 'system',
                ]),
                'read_at' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (\Throwable $e) {}

        $token = 'tok_' . Str::random(40);

        return response()->json([
            'success' => true,
            'message' => 'Compte créé avec succès',
            'token' => $token,
            'user' => $this->serializeUser($user),
        ], 201);
    }

    public function me(Request $request): JsonResponse
    {
        $id = $request->query('id') ?? $request->header('X-User-Id');
        $user = $id ? User::find($id) : null;

        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur introuvable'], 404);
        }

        return response()->json([
            'success' => true,
            'user' => $this->serializeUser($user),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $id = $request->input('id');
        $user = null;

        if ($id && is_numeric($id)) {
            $user = User::find($id);
        }

        if (!$user && $request->filled('current_email')) {
            $user = User::where('email', strtolower(trim($request->input('current_email'))))->first();
        }

        if (!$user && $request->filled('old_email')) {
            $user = User::where('email', strtolower(trim($request->input('old_email'))))->first();
        }

        if (!$user && $request->filled('email')) {
            $user = User::where('email', strtolower(trim($request->input('email'))))->first();
        }

        if (!$user && $request->filled('current_phone')) {
            $cleanP = preg_replace('/[^0-9]/', '', $request->input('current_phone'));
            if (strlen($cleanP) >= 8) {
                $user = User::where('phone_number', trim($request->input('current_phone')))
                    ->orWhere('phone_number', 'like', "%{$cleanP}%")
                    ->first();
            }
        }

        if (!$user && $request->filled('phone')) {
            $cleanP = preg_replace('/[^0-9]/', '', $request->input('phone'));
            if (strlen($cleanP) >= 8) {
                $user = User::where('phone_number', trim($request->input('phone')))
                    ->orWhere('phone_number', 'like', "%{$cleanP}%")
                    ->first();
            }
        }

        if (!$user && $request->user()) {
            $user = $request->user();
        }

        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur non trouvé'], 404);
        }

        if ($request->filled('name') && strlen(trim($request->input('name'))) >= 2) {
            $user->name = trim($request->input('name'));
        }

        if ($request->filled('new_email')) {
            $newEmail = strtolower(trim($request->input('new_email')));
            $existing = User::where('email', $newEmail)->where('id', '!=', $user->id)->first();
            if ($existing) {
                return response()->json(['success' => false, 'message' => 'Cette adresse e-mail est déjà utilisée.'], 422);
            }
            $user->email = $newEmail;
        } elseif ($request->filled('email')) {
            $targetEmail = strtolower(trim($request->input('email')));
            if ($targetEmail !== strtolower($user->email)) {
                $existing = User::where('email', $targetEmail)->where('id', '!=', $user->id)->first();
                if ($existing) {
                    return response()->json(['success' => false, 'message' => 'Cette adresse e-mail est déjà utilisée.'], 422);
                }
                $user->email = $targetEmail;
            }
        }

        if ($request->filled('phone')) {
            $user->phone_number = trim($request->input('phone'));
        } elseif ($request->filled('phone_number')) {
            $user->phone_number = trim($request->input('phone_number'));
        }

        if ($request->filled('password') && strlen($request->input('password')) >= 6) {
            $user->password = Hash::make($request->input('password'));
        }

        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Profil mis à jour avec succès dans MySQL',
            'user' => $this->serializeUser($user),
        ]);
    }

    private function serializeUser(User $user): array
    {
        $hasAddress = false;
        if (Schema::hasTable('customer_addresses')) {
            $hasAddress = DB::table('customer_addresses')
                ->where('user_id', $user->id)
                ->exists();
        }

        $restaurantId = null;
        $branchId = null;
        $restaurantSlug = null;

        if (Schema::hasTable('restaurant_managers')) {
            $managed = DB::table('restaurant_managers')
                ->join('restaurants', 'restaurants.id', '=', 'restaurant_managers.restaurant_id')
                ->where('restaurant_managers.user_id', $user->id)
                ->whereNull('restaurants.deleted_at')
                ->select(
                    'restaurants.id',
                    'restaurants.parent_restaurant_id',
                    'restaurants.slug'
                )
                ->first();

            if ($managed) {
                $restaurantId = (string) ($managed->parent_restaurant_id ?? $managed->id);
                $branchId = $managed->parent_restaurant_id ? (string) $managed->id : null;
                $restaurantSlug = $managed->slug;
            }
        }

        if (!$restaurantId) {
            $owned = Restaurant::where('created_by', $user->id)->first();
            if ($owned) {
                $restaurantId = (string) ($owned->parent_restaurant_id ?? $owned->id);
                $branchId = $owned->parent_restaurant_id ? (string) $owned->id : null;
                $restaurantSlug = $owned->slug;
            }
        }

        return [
            'id' => (string) $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone_number,
            'role' => $this->formatFrontendRole($user->role),
            'status' => $user->status instanceof \BackedEnum ? $user->status->value : (string) $user->status,
            'avatar_url' => $user->avatar_url,
            'hasAddress' => $hasAddress,
            'restaurantId' => $restaurantId,
            'restaurant_id' => $restaurantId,
            'branchId' => $branchId,
            'branch_id' => $branchId,
            'restaurantSlug' => $restaurantSlug,
            'isLoggedIn' => true,
        ];
    }

    private function formatFrontendRole(mixed $role): string
    {
        $roleStr = $role instanceof \BackedEnum ? $role->value : (string) $role;

        return match ($roleStr) {
            'admin' => 'admin',
            'restaurant_manager', 'restaurant' => 'restaurant',
            'driver' => 'driver',
            default => 'client',
        };
    }
}