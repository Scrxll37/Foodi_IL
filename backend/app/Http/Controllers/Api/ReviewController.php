<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreReviewRequest;
use App\Services\ReviewService;
use Illuminate\Http\JsonResponse;

class ReviewController extends Controller
{
    public function __construct(
        private readonly ReviewService $reviewService
    ) {}

    public function store(StoreReviewRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $restaurantRating = isset($validated['restaurant_rating']) ? (int) $validated['restaurant_rating'] : null;
        $driverRating = isset($validated['driver_rating']) ? (int) $validated['driver_rating'] : null;

        if ($restaurantRating === null && $driverRating === null) {
            return response()->json([
                'success' => false,
                'message' => 'Veuillez attribuer au moins une note.',
            ], 422);
        }

        $order = $this->reviewService->findOrder($validated['order_id']);
        if (!$order) {
            return response()->json(['success' => false, 'message' => 'Commande introuvable'], 404);
        }

        $user = $request->user();
        if ($user && (int) $order->customer_id !== (int) $user->id) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $this->reviewService->saveOrderReview($order, $validated);

        return response()->json([
            'success' => true,
            'message' => 'Thank you for your feedback!',
        ]);
    }
}
