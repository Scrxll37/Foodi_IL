<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\User; // or your Courier model
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class OrderDispatchController extends Controller
{
    /**
     * Continuously pings available couriers for an unassigned order
     * until a driver accepts or gets assigned.
     */
    public function searchDriver(Request $request, $orderId)
    {
        $order = Order::findOrFail($orderId);

        // Stop searching if a driver is already assigned or order is finished/cancelled
        if (!empty($order->courier_id) || in_array($order->status, ['delivered', 'cancelled'])) {
            return response()->json([
                'success' => true,
                'assigned' => !empty($order->courier_id),
                'status' => $order->status,
                'courier_id' => $order->courier_id,
                'courier_name' => $order->courier_name ?? null,
                'message' => 'Livreur déjà attribué.',
            ]);
        }

        // Track how many alert waves have been sent for this order
        $attemptKey = "order_driver_search_attempts_{$order->id}";
        $attempts = Cache::increment($attemptKey);
        Cache::put($attemptKey, $attempts, now()->addHours(2));

        // Find online, approved couriers who don't already have an active delivery
        // Adjust table/column names ('couriers' or 'users' with role='courier') to match your DB
        $availableCouriers = DB::table('couriers')
            ->where('status', 'approved')
            ->where('is_online', 1)
            ->get();

        // Broadcast / store alert notification for all online couriers so their app rings
        if ($availableCouriers->isNotEmpty() && DB::getSchemaBuilder()->hasTable('notifications')) {
            foreach ($availableCouriers as $courier) {
                DB::table('notifications')->updateOrInsert(
                    [
                        'user_id' => $courier->user_id ?? $courier->id,
                        'type' => 'driver_dispatch_alert',
                        'reference_id' => $order->id,
                    ],
                    [
                        'title' => 'Nouvelle course Foodi disponible !',
                        'message' => "Commande #{$order->id} prête à être récupérée ({$order->neighborhood}).",
                        'is_read' => 0,
                        'updated_at' => now(),
                        'created_at' => now(),
                    ]
                );
            }
        }

        // Optional: Auto-assign the first idle online courier after 2 alert waves if none manually accepted
        $autoAssignedCourier = null;
        if ($attempts >= 2 && $availableCouriers->isNotEmpty()) {
            $busyCourierIds = Order::whereNotNull('courier_id')
                ->whereIn('status', ['preparing', 'ready', 'picked_up', 'on_the_way'])
                ->pluck('courier_id')
                ->toArray();

            $idleCourier = $availableCouriers->first(function ($c) use ($busyCourierIds) {
                return !in_array($c->id, $busyCourierIds);
            });

            if ($idleCourier) {
                $order->courier_id = $idleCourier->id;
                if (DB::getSchemaBuilder()->hasColumn('orders', 'courier_name')) {
                    $order->courier_name = $idleCourier->name ?? $idleCourier->full_name ?? 'Livreur Foodi';
                }
                $order->save();
                $autoAssignedCourier = $idleCourier;
                Cache::forget($attemptKey);
            }
        }

        return response()->json([
            'success' => true,
            'assigned' => !empty($order->courier_id),
            'attempts' => $attempts,
            'online_couriers_pinged' => $availableCouriers->count(),
            'courier_id' => $order->courier_id,
            'courier_name' => $autoAssignedCourier->name ?? ($order->courier_name ?? null),
            'message' => !empty($order->courier_id)
                ? 'Livreur trouvé et attribué !'
                : "Recherche de livreur en cours (alerte #{$attempts}, {$availableCouriers->count()} livreurs en ligne notifiés)...",
        ]);
    }
}