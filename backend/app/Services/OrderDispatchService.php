<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class OrderDispatchService
{
    public function searchAndAssignDriver(Order $order): array
    {
        $hasCourierIdCol = Schema::hasColumn('orders', 'courier_id');
        $hasDriverIdCol = Schema::hasColumn('orders', 'driver_id');
        $hasCourierNameCol = Schema::hasColumn('orders', 'courier_name');
        $hasDriverNameCol = Schema::hasColumn('orders', 'driver_name');

        $assignedId = ($hasCourierIdCol ? $order->courier_id : null)
            ?? ($hasDriverIdCol ? $order->driver_id : null);

        if (!empty($assignedId) || in_array($order->status, ['delivered', 'cancelled', 'completed', 'rejected'], true)) {
            $driverName = ($hasCourierNameCol ? $order->courier_name : null)
                ?? ($hasDriverNameCol ? $order->driver_name : null);

            if (empty($driverName) && !empty($assignedId)) {
                $driverUser = DB::table('users')->where('id', $assignedId)->first();
                $driverName = $driverUser->name ?? 'Livreur assigné';
            }

            return [
                'success' => true,
                'assigned' => !empty($assignedId),
                'status' => $order->status,
                'courier_id' => $assignedId,
                'driver_id' => $assignedId,
                'courier_name' => $driverName,
                'driver_name' => $driverName,
                'message' => !empty($assignedId)
                    ? "Livreur assigné : {$driverName}"
                    : 'Commande terminée.',
            ];
        }

        $attemptKey = "order_driver_search_attempts_{$order->id}";
        $attempts = Cache::increment($attemptKey);
        Cache::put($attemptKey, $attempts, now()->addHours(2));

        // Query online drivers from `users` (and `driver_locations` if present)
        $driversQuery = DB::table('users')->where('role', 'driver');

        if (Schema::hasColumn('users', 'status')) {
            $driversQuery->whereIn('status', ['approved', 'active']);
        }
        if (Schema::hasColumn('users', 'is_banned')) {
            $driversQuery->where('is_banned', 0);
        }

        if (Schema::hasTable('driver_locations')) {
            $onlineDriverIds = DB::table('driver_locations')
                ->when(Schema::hasColumn('driver_locations', 'is_online'), fn ($q) => $q->where('is_online', 1))
                ->pluck('driver_id')
                ->toArray();

            if (!empty($onlineDriverIds)) {
                $driversQuery->whereIn('id', $onlineDriverIds);
            }
        } elseif (Schema::hasColumn('users', 'is_online')) {
            $driversQuery->where('is_online', 1);
        }

        $availableDrivers = $driversQuery->get();

        if ($availableDrivers->isNotEmpty() && Schema::hasTable('notifications')) {
            foreach ($availableDrivers as $driver) {
                $notifMatch = [
                    'user_id' => $driver->id,
                    'type' => 'driver_dispatch_alert',
                ];
                if (Schema::hasColumn('notifications', 'reference_id')) {
                    $notifMatch['reference_id'] = $order->id;
                }

                $notifData = [
                    'title' => 'Nouvelle course Foodi disponible !',
                    'message' => "Commande #{$order->id} prête à être récupérée ({$order->neighborhood}).",
                    'is_read' => 0,
                    'updated_at' => now(),
                ];
                if (Schema::hasColumn('notifications', 'created_at')) {
                    $notifData['created_at'] = now();
                }

                DB::table('notifications')->updateOrInsert($notifMatch, $notifData);
            }
        }

        $autoAssignedDriver = null;
        if ($attempts >= 2 && $availableDrivers->isNotEmpty()) {
            $busyDriverIds = Order::whereIn('status', ['accepted', 'preparing', 'ready', 'ready_for_pickup', 'picked_up', 'on_the_way'])
                ->where(function ($q) use ($hasCourierIdCol, $hasDriverIdCol) {
                    if ($hasCourierIdCol) {
                        $q->orWhereNotNull('courier_id');
                    }
                    if ($hasDriverIdCol) {
                        $q->orWhereNotNull('driver_id');
                    }
                })
                ->get()
                ->flatMap(fn ($o) => array_filter([
                    $hasCourierIdCol ? $o->courier_id : null,
                    $hasDriverIdCol ? $o->driver_id : null,
                ]))
                ->unique()
                ->values()
                ->toArray();

            $idleDriver = $availableDrivers->first(
                fn ($d) => !in_array($d->id, $busyDriverIds, true)
            );

            if ($idleDriver) {
                if ($hasCourierIdCol) {
                    $order->courier_id = $idleDriver->id;
                }
                if ($hasDriverIdCol) {
                    $order->driver_id = $idleDriver->id;
                }
                if ($hasCourierNameCol) {
                    $order->courier_name = $idleDriver->name ?? 'Livreur Foodi';
                }
                if ($hasDriverNameCol) {
                    $order->driver_name = $idleDriver->name ?? 'Livreur Foodi';
                }
                $order->save();

                $autoAssignedDriver = $idleDriver;
                Cache::forget($attemptKey);
            }
        }

        $finalDriverId = $autoAssignedDriver->id ?? null;
        $finalDriverName = $autoAssignedDriver->name ?? null;

        return [
            'success' => true,
            'assigned' => !empty($finalDriverId),
            'attempts' => $attempts,
            'online_couriers_pinged' => $availableDrivers->count(),
            'courier_id' => $finalDriverId,
            'driver_id' => $finalDriverId,
            'courier_name' => $finalDriverName,
            'driver_name' => $finalDriverName,
            'message' => !empty($finalDriverId)
                ? "Livreur trouvé et attribué : {$finalDriverName}"
                : "Recherche de livreur en cours (alerte #{$attempts}, {$availableDrivers->count()} livreurs en ligne notifiés)...",
        ];
    }
}