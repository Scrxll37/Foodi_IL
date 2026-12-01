<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\DriverProfile;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;

class AdminUserService
{
    public function formatRoleForFrontend(mixed $role): string
    {
        if ($role instanceof UserRole) {
            return match ($role) {
                UserRole::Admin => 'admin',
                UserRole::RestaurantManager => 'restaurant',
                UserRole::Driver => 'driver',
                UserRole::Customer => 'client',
            };
        }

        $val = strtolower(trim((string) $role));
        return match ($val) {
            'admin', 'super_admin' => 'admin',
            'restaurant', 'restaurant_manager', 'restaurant_owner' => 'restaurant',
            'driver', 'courier', 'livreur' => 'driver',
            default => 'client',
        };
    }

    public function formatStatusValue(mixed $status): string
    {
        if ($status instanceof UserStatus) {
            return $status->value;
        }
        return strtolower(trim((string) ($status ?? 'active'))) ?: 'active';
    }

    public function listUsers(): Collection
    {
        return User::orderByDesc('created_at')
            ->orderByDesc('id')
            ->get()
            ->map(function (User $u) {
                $rawStatus = $this->formatStatusValue($u->status);
                $isBanned = !empty($u->banned_at) || in_array($rawStatus, ['banned', 'suspended'], true);

                return [
                    'id' => (string) $u->id,
                    'name' => $u->name ?? 'Utilisateur',
                    'email' => $u->email ?? '',
                    'phone' => $u->phone_number ?? $u->phone ?? '',
                    'role' => $this->formatRoleForFrontend($u->role),
                    'status' => $isBanned ? 'banned' : $rawStatus,
                    'isBanned' => $isBanned,
                    'bannedAt' => $u->banned_at ? (string) $u->banned_at : null,
                    'banReason' => $u->ban_reason,
                    'createdAt' => $u->created_at ? $u->created_at->format('d/m/Y H:i') : null,
                    'lastLoginAt' => $u->last_login_at ? (string) $u->last_login_at : null,
                    'lastLoginIp' => $u->last_login_ip,
                    'avatarUrl' => $u->avatar_url ?? $u->avatar_path ?? null,
                ];
            })
            ->values();
    }

    public function updatePassword(User $user, string $newPassword): void
    {
        $user->password = Hash::make($newPassword);
        $user->save();
    }

    public function setBanState(User $user, bool $shouldBan, ?string $reason = null): User
    {
        if ($shouldBan) {
            $user->status = UserStatus::Suspended;
            $user->banned_at = now();
            $user->ban_reason = $reason ?? 'Compte suspendu par l\'administrateur';
        } else {
            $user->status = UserStatus::Active;
            $user->banned_at = null;
            $user->ban_reason = null;
        }

        $user->save();
        return $user;
    }

    public function listDrivers(): Collection
    {
        return DriverProfile::with('user')->get()->map(function ($dp, $idx) {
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
                'appliedDate' => $dp->applied_at
                    ? date('d/m/Y', strtotime($dp->applied_at))
                    : ($dp->created_at ? $dp->created_at->format('d/m/Y') : ''),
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
                    'vehiclePhotoUrl' => $dp->vehicle_photo_path ? '/api/secure/drivers/' . $uid . '/vehicle' : '',
                ],
                'reviews' => [],
            ];
        });
    }
}
