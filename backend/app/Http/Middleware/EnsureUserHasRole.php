<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Authentification requise.',
            ], 401);
        }

        $request->setUserResolver(fn () => $user);

        $normalizedRole = $this->normalizeRole($user->role);
        $allowed = array_map(fn (string $r) => $this->normalizeRole($r), $roles);

        if (! in_array($normalizedRole, $allowed, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Accès refusé pour ce rôle.',
            ], 403);
        }

        return $next($request);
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
