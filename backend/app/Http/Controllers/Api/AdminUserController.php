<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Models\DriverProfile;
use App\Models\Restaurant;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AdminUserController extends Controller
{
    private function resolveAdminUser(Request $request): ?User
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

    private function formatRoleForFrontend(?UserRole $role): string
    {
        if (!$role) {
            return 'client';
        }
        return match ($role) {
            UserRole::Admin => 'admin',
            UserRole::RestaurantManager => 'restaurant',
            UserRole::Driver => 'driver',
            UserRole::Customer => 'client',
        };
    }

    /**
     * GET /api/admin/users
     * Returns list of all platform accounts
     */
    public function index(Request $request): JsonResponse
    {
        $users = User::orderBy('created_at', 'desc')->get()->map(function ($u) {
            $isBanned = !empty($u->banned_at) || ($u->status === UserStatus::Suspended);
            $roleStr = $this->formatRoleForFrontend($u->role);
            $statusStr = $isBanned ? 'banned' : ($u->status?->value ?? 'active');

            return [
                'id' => (string) $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone_number ?? '',
                'role' => $roleStr,
                'status' => $statusStr,
                'isBanned' => $isBanned,
                'bannedAt' => $u->banned_at ? $u->banned_at->toIso8601String() : null,
                'banReason' => $u->ban_reason,
                'createdAt' => $u->created_at ? $u->created_at->format('d/m/Y H:i') : null,
                'lastLoginAt' => $u->last_login_at ? $u->last_login_at->format('d/m/Y H:i') : null,
                'lastLoginIp' => $u->last_login_ip,
                'avatarUrl' => $u->avatar_url,
            ];
        });

        return response()->json([
            'success' => true,
            'users' => $users,
            'total' => $users->count(),
        ]);
    }

    /**
     * PUT /api/admin/users/{id}/password
     * Resets/updates user password by admin
     */
    public function updatePassword(Request $request, string $id): JsonResponse
    {
        $request->validate([
            'password' => ['required', 'string', 'min:6'],
        ]);

        $user = User::find($id);
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur introuvable.'], 404);
        }

        $user->password = Hash::make($request->input('password'));
        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Mot de passe mis à jour avec succès pour ' . $user->name,
        ]);
    }

    /**
     * PATCH /api/admin/users/{id}/ban
     * Bans or unbans a user account
     */
    public function toggleBan(Request $request, string $id): JsonResponse
    {
        $user = User::find($id);
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur introuvable.'], 404);
        }

        if ($user->role === UserRole::Admin) {
            return response()->json([
                'success' => false,
                'message' => 'Impossible de bannir un compte Administrateur.',
            ], 422);
        }

        $shouldBan = $request->boolean('is_banned', true);
        if ($request->has('action')) {
            $shouldBan = ($request->input('action') === 'ban');
        } elseif ($request->has('status')) {
            $shouldBan = in_array($request->input('status'), ['banned', 'suspended'], true);
        }

        if ($shouldBan) {
            $user->status = UserStatus::Suspended;
            $user->banned_at = now();
            $user->ban_reason = $request->input('ban_reason') 
                ?? $request->input('reason') 
                ?? 'Compte suspendu par l\'administrateur';
        } else {
            $user->status = UserStatus::Active;
            $user->banned_at = null;
            $user->ban_reason = null;
        }

        $user->save();

        $actionText = $shouldBan ? 'banni' : 'débanni';

        return response()->json([
            'success' => true,
            'message' => "Le compte de {$user->name} a été {$actionText} avec succès.",
            'user' => [
                'id' => (string) $user->id,
                'status' => $shouldBan ? 'banned' : 'active',
                'isBanned' => $shouldBan,
                'bannedAt' => $user->banned_at?->toIso8601String(),
                'banReason' => $user->ban_reason,
            ],
        ]);
    }

    /**
     * GET /api/admin/drivers
     * Returns all registered couriers with status and vehicle details
     */
    public function drivers(Request $request): JsonResponse
    {
        $drivers = DriverProfile::with('user')->get()->map(function ($dp, $idx) {
            $uid = (string) $dp->user_id;
            $status = match ($dp->approval_status) {
                'approved' => 'active',
                'suspended' => 'suspended',
                'rejected' => 'rejected',
                default => 'pending',
            };

            return [
                'id' => (string) $dp->id,
                'userId' => $uid,
                'fullName' => $dp->user?->name ?? 'Livreur Foodi',
                'phone' => $dp->user?->phone_number ?? '',
                'email' => $dp->user?->email ?? '',
                'cin' => $dp->cin_number ?? '',
                'lat' => (float) ($dp->current_latitude ?? 30.415 + ($idx * 0.003)),
                'lng' => (float) ($dp->current_longitude ?? -9.58 + ($idx * 0.003)),
                'isOnline' => (bool) $dp->is_online,
                'vehicleType' => $dp->vehicle_type ?? 'motorcycle',
                'vehicleBrand' => $dp->vehicle_brand ?? 'Yamaha',
                'vehicleModel' => $dp->vehicle_model ?? '',
                'vehiclePlate' => $dp->license_plate ?? '',
                'licenseNumber' => $dp->license_number ?? '',
                'status' => $status,
                'appliedDate' => $dp->applied_at ? date('d/m/Y', strtotime($dp->applied_at)) : ($dp->created_at ? $dp->created_at->format('d/m/Y') : 'Récemment'),
                'rating' => (float) ($dp->rating ?? 5.0),
                'totalDeliveries' => (int) ($dp->total_deliveries ?? 0),
                'assignedOrdersCount' => 0,
                'photoUrl' => '/api/secure/drivers/' . $uid . '/avatar',
                'documents' => [
                    'cinPhotoUrl' => '/api/secure/drivers/' . $uid . '/cin',
                    'cinBackUrl' => $dp->cin_verso_path ? '/api/secure/drivers/' . $uid . '/cin_back' : '',
                    'licensePhotoUrl' => '/api/secure/drivers/' . $uid . '/license',
                    'registrationCardUrl' => '/api/secure/drivers/' . $uid . '/registration',
                    'insuranceUrl' => $dp->insurance_path ? '/api/secure/drivers/' . $uid . '/insurance' : '',
                ],
                'reviews' => [],
            ];
        });

        return response()->json($drivers);
    }
}
