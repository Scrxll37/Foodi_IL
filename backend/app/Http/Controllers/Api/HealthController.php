<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\HealthCheckService;
use Illuminate\Http\JsonResponse;

class HealthController extends Controller
{
    public function __construct(
        private readonly HealthCheckService $healthCheckService
    ) {}

    public function index(): JsonResponse
    {
        return response()->json($this->healthCheckService->getStatus());
    }
}
