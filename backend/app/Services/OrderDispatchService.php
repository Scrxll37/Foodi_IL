<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class OrderDispatchService
{
    public function searchAndAssignDriver(Order $order): array
    {
        if (!empty($order->courier_id) || in_array($order->status, ['delivered', 'cancelled'], true)) {
            return [
                'success' => true,
                'assigned' => !empty($order->courier_id),
                'status' => $order->status,
                'courier_id' => $order->courier_id,
                'courier_name' => $order->courier_name ?? null,
                'message' => 'Livreur déjà attribué.',
            ];
        }

        $attemptKey = "order_driver_search_attempts_{$order->id}";
        $attempts = Cache::increment($attemptKey);
        Cache::put($attemptKey, $attempts, now()->addHours(2));

        $availableCouriers = DB::table('couriers')
            ->where('status', 'approved')
            ->where('is_online', 1)
            ->get();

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

        $autoAssignedCourier = null;
        if ($attempts >= 2 && $availableCouriers->isNotEmpty()) {
            $busyCourierIds = Order::whereNotNull('courier_id')
                ->whereIn('status', ['preparing', 'ready', 'picked_up', 'on_the_way'])
                ->pluck('courier_id')
                ->toArray();

            $idleCourier = $availableCouriers->first(
                fn ($c) => !in_array($c->id, $busyCourierIds, true)
            );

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

        return [
            'success' => true,
            'assigned' => !empty($order->courier_id),
            'attempts' => $attempts,
            'online_couriers_pinged' => $availableCouriers->count(),
            'courier_id' => $order->courier_id,
            'courier_name' => $autoAssignedCourier->name ?? ($order->courier_name ?? null),
            'message' => !empty($order->courier_id)
                ? 'Livreur trouvé et attribué !'
                : "Recherche de livreur en cours (alerte #{$attempts}, {$availableCouriers->count()} livreurs en ligne notifiés)...",
        ];
    }
}
