<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\OrderDispatchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Throwable;

class OrderDispatchController extends Controller
{
    public function __construct(
        private readonly OrderDispatchService $orderDispatchService
    ) {}

    public function searchDriver($orderId): JsonResponse
    {
        if (!ctype_digit((string) $orderId)) {
            return response()->json([
                'success' => false,
                'assigned' => false,
                'message' => 'Identifiant de commande invalide.'
            ], 404);
        }

        $order = Order::find($orderId);

        if (!$order) {
            return response()->json([
                'success' => false,
                'assigned' => false,
                'message' => 'Commande introuvable.'
            ], 404);
        }

        try {
            $result = $this->orderDispatchService->searchAndAssignDriver($order);

            return response()->json($result);
        } catch (Throwable $e) {
            Log::error('OrderDispatchService::searchAndAssignDriver failed', [
                'order_id' => $order->id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'success' => false,
                'assigned' => false,
                'message' => "Recherche d'un livreur disponible en cours...",
            ], 200);
        }
    }
}