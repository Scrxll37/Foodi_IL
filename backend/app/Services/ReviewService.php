<?php

namespace App\Services;

use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\Restaurant;
use Illuminate\Support\Facades\DB;

class ReviewService
{
    public function findOrder(mixed $orderId): ?Order
    {
        return Order::where(function ($q) use ($orderId) {
            $q->where('order_number', (string) $orderId);
            if (is_numeric($orderId)) {
                $q->orWhere('id', (int) $orderId);
            }
        })->first();
    }

    public function saveOrderReview(Order $order, array $validated): void
    {
        $restaurantRating = isset($validated['restaurant_rating']) ? (int) $validated['restaurant_rating'] : null;
        $driverRating = isset($validated['driver_rating']) ? (int) $validated['driver_rating'] : null;

        $cleanRestaurantComment = $restaurantRating !== null
            ? $this->sanitizeShortComment($validated['restaurant_comment'] ?? null)
            : null;

        $cleanDriverComment = $driverRating !== null
            ? $this->sanitizeShortComment($validated['driver_comment'] ?? null)
            : null;

        $existing = DB::table('reviews')->where('order_id', $order->id)->first();

        if ($existing) {
            $updates = ['updated_at' => now()];
            if ($restaurantRating !== null) {
                $updates['restaurant_rating'] = $restaurantRating;
                $updates['restaurant_comment'] = $cleanRestaurantComment;
            }
            if ($driverRating !== null) {
                $updates['driver_id'] = $order->driver_id ? (int) $order->driver_id : $existing->driver_id;
                $updates['driver_rating'] = $driverRating;
                $updates['driver_comment'] = $cleanDriverComment;
            }
            DB::table('reviews')->where('order_id', $order->id)->update($updates);
        } else {
            DB::table('reviews')->insert([
                'order_id' => $order->id,
                'customer_id' => (int) $order->customer_id,
                'restaurant_id' => (int) $order->restaurant_id,
                'driver_id' => $order->driver_id ? (int) $order->driver_id : null,
                'restaurant_rating' => $restaurantRating,
                'restaurant_comment' => $cleanRestaurantComment,
                'driver_rating' => $driverRating,
                'driver_comment' => $cleanDriverComment,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $this->refreshAggregates($order, $restaurantRating, $driverRating);
    }

    private function refreshAggregates(Order $order, ?int $restaurantRating, ?int $driverRating): void
    {
        if ($restaurantRating !== null) {
            $rStats = DB::table('reviews')
                ->where('restaurant_id', $order->restaurant_id)
                ->whereNotNull('restaurant_rating')
                ->selectRaw('COUNT(*) as cnt, AVG(restaurant_rating) as avg_rating')
                ->first();

            if ($rStats && (int) $rStats->cnt > 0) {
                Restaurant::where('id', $order->restaurant_id)->update([
                    'rating_cache' => round((float) $rStats->avg_rating, 2),
                ]);
            }
        }

        if ($driverRating !== null && $order->driver_id) {
            $dStats = DB::table('reviews')
                ->where('driver_id', $order->driver_id)
                ->whereNotNull('driver_rating')
                ->selectRaw('COUNT(*) as cnt, AVG(driver_rating) as avg_rating')
                ->first();

            if ($dStats && (int) $dStats->cnt > 0) {
                DriverProfile::where('user_id', $order->driver_id)->update([
                    'rating_cache' => round((float) $dStats->avg_rating, 2),
                    'total_ratings' => (int) $dStats->cnt,
                ]);
            }
        }
    }

    private function sanitizeShortComment(?string $raw): ?string
    {
        if ($raw === null) {
            return null;
        }

        $clean = strip_tags($raw);
        $clean = preg_replace('/https?:\/\/\S+|www\.\S+/i', '', $clean) ?? '';
        $clean = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $clean) ?? '';
        $clean = trim(preg_replace('/\s+/u', ' ', $clean) ?? '');

        if ($clean === '') {
            return null;
        }

        $clean = preg_replace('/\b(fuck|shit|bitch|asshole|pute|merde|connard|salope|fdp|nik)\b/iu', '***', $clean) ?? $clean;

        return mb_substr(trim($clean), 0, 20);
    }
}
