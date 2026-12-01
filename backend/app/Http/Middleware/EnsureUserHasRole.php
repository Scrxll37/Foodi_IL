<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $this->resolveUser($request);
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Authentification requise.',
            ], 401);
        }

        $request->setUserResolver(fn () => $user);

        $normalizedRole = $this->normalizeRole($user->role);
        $allowed = array_map(fn (string $r) => $this->normalizeRole($r), $roles);

        if (!in_array($normalizedRole, $allowed, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Accès refusé pour ce rôle.',
            ], 403);
        }

        return $next($request);
    }

    private function resolveUser(Request $request): ?User
    {
        if ($request->user()) {
            return $request->user();
        }

        $id = $request->header('X-User-Id')
            ?? $request->input('user_id')
            ?? $request->query('user_id');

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

    private function normalizeRole(mixed $role): string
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
            'restaurant', 'restaurant_manager', 'restaurant_owner', 'partner' => 'restaurant',
            'driver', 'courier', 'livreur' => 'driver',
            default => 'client',
        };
    }
}
