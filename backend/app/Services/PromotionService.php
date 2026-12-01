<?php

namespace App\Services;

use App\Models\Promotion;
use Illuminate\Support\Carbon;

class PromotionService
{
    public function isValidForSubtotal(Promotion $promotion, float $subtotal, ?int $userId = null): bool
    {
        if (!$promotion->is_active) {
            return false;
        }

        $now = Carbon::now();
        if ($promotion->starts_at && $now->lt($promotion->starts_at)) {
            return false;
        }

        if ($promotion->expires_at && $now->gt($promotion->expires_at)) {
            return false;
        }

        if ($subtotal < (float) $promotion->min_order_amount) {
            return false;
        }

        if ($promotion->usage_limit_total !== null) {
            if ($promotion->redemptions()->count() >= $promotion->usage_limit_total) {
                return false;
            }
        }

        if ($userId && $promotion->usage_limit_per_user) {
            $userRedemptions = $promotion->redemptions()->where('user_id', $userId)->count();
            if ($userRedemptions >= $promotion->usage_limit_per_user) {
                return false;
            }
        }

        return true;
    }

    public function calculateDiscount(Promotion $promotion, float $subtotal): float
    {
        if ($promotion->discount_type === 'percentage') {
            $rawDiscount = round($subtotal * ((float) $promotion->discount_value / 100), 2);
            if ($promotion->max_discount_amount !== null && (float) $promotion->max_discount_amount > 0) {
                return min($rawDiscount, (float) $promotion->max_discount_amount);
            }
            return min($rawDiscount, $subtotal);
        }

        return min((float) $promotion->discount_value, $subtotal);
    }
}
