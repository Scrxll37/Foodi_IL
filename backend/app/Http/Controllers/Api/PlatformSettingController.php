<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdatePlatformSettingRequest;
use App\Services\PlatformSettingService;
use Illuminate\Http\JsonResponse;

class PlatformSettingController extends Controller
{
    public function __construct(
        private readonly PlatformSettingService $platformSettingService
    ) {}

    public function index(): JsonResponse
    {
        return response()->json($this->platformSettingService->getFormatted());
    }

    public function update(UpdatePlatformSettingRequest $request): JsonResponse
    {
        $data = $this->platformSettingService->updateSettings($request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Paramètres enregistrés avec succès',
            'data' => $data,
        ]);
    }
}
