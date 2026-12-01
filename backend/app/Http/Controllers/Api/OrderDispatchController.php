<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\OrderDispatchService;
use Illuminate\Http\JsonResponse;

class OrderDispatchController extends Controller
{
    public function __construct(
        private readonly OrderDispatchService $orderDispatchService
    ) {}

    public function searchDriver($orderId): JsonResponse
    {
        $order = Order::findOrFail($orderId);

        return response()->json($this->orderDispatchService->searchAndAssignDriver($order));
    }
}
