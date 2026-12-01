<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AdminUpdatePasswordRequest;
use App\Models\User;
use App\Services\AdminUserService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminUserController extends Controller
{
    public function __construct(
        private readonly AdminUserService $adminUserService
    ) {}

    public function index(): JsonResponse
    {
        $users = $this->adminUserService->listUsers();

        return response()->json([
            'success' => true,
            'users' => $users,
            'total' => $users->count(),
        ]);
    }

    public function updatePassword(AdminUpdatePasswordRequest $request, string $id): JsonResponse
    {
        $user = User::find($id);
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur introuvable.'], 404);
        }

        $this->adminUserService->updatePassword($user, $request->validated('password'));

        return response()->json([
            'success' => true,
            'message' => 'Mot de passe mis à jour avec succès pour ' . $user->name,
        ]);
    }

    public function toggleBan(Request $request, string $id): JsonResponse
    {
        $user = User::find($id);
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur introuvable.'], 404);
        }

        if ($this->adminUserService->formatRoleForFrontend($user->role) === 'admin') {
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

        $reason = $request->input('ban_reason') ?? $request->input('reason');
        $this->adminUserService->setBanState($user, $shouldBan, $reason);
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

    public function drivers(): JsonResponse
    {
        return response()->json($this->adminUserService->listDrivers());
    }
}
