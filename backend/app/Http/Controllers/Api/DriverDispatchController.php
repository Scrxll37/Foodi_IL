<?php

namespace App\Http\Controllers\Api;

use App\Enums\DeliveryStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Delivery;
use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemOption;
use App\Models\OrderStatusLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DriverDispatchController extends Controller
{
    private function pendingDir(): string
    {
        $dir = storage_path('app/pending_orders');
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        return $dir;
    }

    private function listPendingOrders(): array
    {
        $files = glob($this->pendingDir() . DIRECTORY_SEPARATOR . '*.json') ?: [];
        $list = [];
        $now = time();

        foreach ($files as $file) {
            $data = json_decode((string) @file_get_contents($file), true);
            if (!is_array($data)) {
                @unlink($file);
                continue;
            }
            if (!empty($data['expiresAt']) && $now > (int) $data['expiresAt']) {
                @unlink($file);
                continue;
            }
            $list[] = $data;
        }

        usort($list, fn ($a, $b) => ($a['createdAt'] ?? 0) <=> ($b['createdAt'] ?? 0));
        return $list;
    }

    private function writePendingOrder(array $record): void
    {
        $token = preg_replace('/[^a-zA-Z0-9_\-]/', '', (string) ($record['token'] ?? ''));
        if ($token === '') {
            return;
        }
        $path = $this->pendingDir() . DIRECTORY_SEPARATOR . $token . '.json';
        @file_put_contents($path, json_encode($record, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    }

    private function deletePendingOrder(string $token): void
    {
        $safe = preg_replace('/[^a-zA-Z0-9_\-]/', '', $token);
        if ($safe === '') {
            return;
        }
        $path = $this->pendingDir() . DIRECTORY_SEPARATOR . $safe . '.json';
        if (is_file($path)) {
            @unlink($path);
        }
    }

    /**
     * POST /api/driver/location
     */
    public function updateLocation(Request $request): JsonResponse
    {
        $userId = $this->resolveDriverUserId($request);
        if (!$userId) {
            return response()->json(['success' => false, 'message' => 'Non authentifié'], 401);
        }

        $lat = $request->input('lat') ?? $request->input('latitude');
        $lng = $request->input('lng') ?? $request->input('longitude');

        if ($lat === null || $lng === null) {
            return response()->json(['success' => false, 'message' => 'Coordonnées manquantes'], 422);
        }

        $hasActiveOrder = Order::where('driver_id', $userId)
            ->whereIn('status', [
                OrderStatus::Accepted,
                OrderStatus::Preparing,
                OrderStatus::ReadyForPickup,
            ])
            ->exists();

        DriverProfile::where('user_id', $userId)->update([
            'current_latitude' => (float) $lat,
            'current_longitude' => (float) $lng,
            'is_online' => true,
            'is_available' => !$hasActiveOrder,
            'last_location_at' => now(),
        ]);

        return response()->json(['success' => true]);
    }

    /**
     * GET /api/driver/offers?user_id=...
     * Dispatches 10s nearest-driver waves for restaurant-accepted orders awaiting 2/2 confirmation
     */
    public function pollOffers(Request $request): JsonResponse
    {
        $userId = $this->resolveDriverUserId($request);
        if (!$userId) {
            return response()->json(['success' => false, 'message' => 'Non authentifié'], 401);
        }

        $this->runDispatchWaves();

        $activeOrder = Order::with(['restaurant', 'branch', 'items'])
            ->where('driver_id', $userId)
            ->whereIn('status', [
                OrderStatus::Accepted,
                OrderStatus::Preparing,
                OrderStatus::ReadyForPickup,
            ])
            ->orderByDesc('updated_at')
            ->first();

        $offeredOrder = null;
        if (!$activeOrder) {
            $driverProfile = DriverProfile::where('user_id', $userId)->first();
            $dLat = (float) ($driverProfile?->current_latitude ?? 30.4278);
            $dLng = (float) ($driverProfile?->current_longitude ?? -9.5981);

            // 1. Check pre-DB pending orders accepted by restaurant (Step 1/2 done, waiting for Step 2/2 Driver!)
            foreach ($this->listPendingOrders() as $p) {
                $rawStatus = (string) ($p['rawStatus'] ?? '');
                if (!in_array($rawStatus, ['accepted', 'preparing', 'ready_for_pickup'], true)) {
                    continue;
                }
                if ((int) ($p['offered_driver_id'] ?? 0) !== $userId) {
                    continue;
                }

                $shopLat = (float) ($p['shopLat'] ?? 30.4278);
                $shopLng = (float) ($p['shopLng'] ?? -9.5981);
                $distanceKm = round($this->haversineKm($dLat, $dLng, $shopLat, $shopLng), 2);
                $sentAt = (int) ($p['offer_sent_at'] ?? time());
                $secondsRemaining = max(1, 10 - (time() - $sentAt));

                $offeredOrder = $this->formatPendingForDriver($p, $distanceKm, $secondsRemaining);
                break;
            }

            // 2. Fallback: check any unassigned MySQL orders
            if (!$offeredOrder) {
                $offer = Order::with(['restaurant', 'branch', 'items'])
                    ->whereNull('driver_id')
                    ->where('offered_driver_id', $userId)
                    ->whereIn('status', [
                        OrderStatus::Accepted,
                        OrderStatus::Preparing,
                        OrderStatus::ReadyForPickup,
                    ])
                    ->orderBy('created_at', 'asc')
                    ->first();

                if ($offer) {
                    [$shopLat, $shopLng] = $this->getOrderShopCoords($offer);
                    $distanceKm = round($this->haversineKm($dLat, $dLng, $shopLat, $shopLng), 2);
                    $elapsed = $offer->offer_sent_at ? now()->diffInSeconds($offer->offer_sent_at) : 0;
                    $secondsRemaining = max(1, 10 - $elapsed);

                    $offeredOrder = $this->formatOrderForDriver($offer, $distanceKm, $secondsRemaining);
                }
            }
        }

        return response()->json([
            'success' => true,
            'activeOrder' => $activeOrder ? $this->formatOrderForDriver($activeOrder) : null,
            'offeredOrder' => $offeredOrder,
        ]);
    }

    /**
     * POST /api/driver/offers/{id}/accept
     * Accepts either a pending queue token (committing 2/2 order to MySQL!) or a MySQL order ID
     */
    public function acceptOffer(Request $request, $id): JsonResponse
    {
        $userId = $this->resolveDriverUserId($request);
        if (!$userId) {
            return response()->json(['success' => false, 'message' => 'Non authentifié'], 401);
        }

        $alreadyBusy = Order::where('driver_id', $userId)
            ->whereIn('status', [
                OrderStatus::Accepted,
                OrderStatus::Preparing,
                OrderStatus::ReadyForPickup,
            ])
            ->exists();

        if ($alreadyBusy) {
            return response()->json([
                'success' => false,
                'message' => 'Vous avez déjà une livraison en cours.',
            ], 422);
        }

        // 1. Check if $id matches a pending confirmation order (token or order number)
        $matchedPending = null;
        foreach ($this->listPendingOrders() as $p) {
            if ((string) ($p['token'] ?? '') === (string) $id || (string) ($p['id'] ?? '') === (string) $id) {
                $matchedPending = $p;
                break;
            }
        }

        if ($matchedPending) {
            $order = $this->persistConfirmedOrderToDatabase($matchedPending, $userId);

            DriverProfile::where('user_id', $userId)->update([
                'is_available' => false,
                'is_online' => true,
            ]);

            $order->load(['restaurant', 'branch', 'items']);

            return response()->json([
                'success' => true,
                'message' => 'Course acceptée (2/2) ! Dirigez-vous vers le restaurant.',
                'order' => $this->formatOrderForDriver($order),
            ]);
        }

        // 2. Otherwise claim an existing MySQL order
        $updated = Order::where('id', $id)
            ->whereNull('driver_id')
            ->whereIn('status', [
                OrderStatus::Accepted->value,
                OrderStatus::Preparing->value,
                OrderStatus::ReadyForPickup->value,
            ])
            ->update([
                'driver_id' => $userId,
                'offered_driver_id' => null,
                'delivery_status' => 'courier_assigned',
            ]);

        if (!$updated) {
            return response()->json([
                'success' => false,
                'message' => 'Cette commande a déjà été acceptée par un autre livreur ou a expiré.',
            ], 409);
        }

        Delivery::where('order_id', $id)->update([
            'driver_id' => $userId,
            'status' => DeliveryStatus::Assigned,
        ]);

        DriverProfile::where('user_id', $userId)->update([
            'is_available' => false,
            'is_online' => true,
        ]);

        $order = Order::with(['restaurant', 'branch', 'items'])->find($id);

        return response()->json([
            'success' => true,
            'message' => 'Course acceptée ! Dirigez-vous vers le restaurant.',
            'order' => $order ? $this->formatOrderForDriver($order) : null,
        ]);
    }

    /**
     * POST /api/driver/offers/{id}/decline
     */
    public function declineOffer(Request $request, $id): JsonResponse
    {
        $userId = $this->resolveDriverUserId($request);

        foreach ($this->listPendingOrders() as $p) {
            if ((string) ($p['token'] ?? '') === (string) $id || (string) ($p['id'] ?? '') === (string) $id) {
                if ((int) ($p['offered_driver_id'] ?? 0) === $userId) {
                    $p['offer_sent_at'] = time() - 15;
                    $this->writePendingOrder($p);
                    $this->runDispatchWaves();
                }
                return response()->json(['success' => true]);
            }
        }

        $order = Order::where('id', $id)
            ->whereNull('driver_id')
            ->where('offered_driver_id', $userId)
            ->first();

        if ($order) {
            $order->offer_sent_at = now()->subSeconds(15);
            $order->save();
            $this->runDispatchWaves();
        }

        return response()->json(['success' => true]);
    }

    /**
     * POST /api/driver/orders/{id}/arrive
     */
    public function markArrived(Request $request, $id): JsonResponse
    {
        $userId = $this->resolveDriverUserId($request);
        $order = Order::where('id', $id)->where('driver_id', $userId)->first();

        if (!$order) {
            return response()->json(['success' => false, 'message' => 'Commande introuvable'], 404);
        }

        $order->driver_arrived_at = now();
        $order->delivery_status = 'arrived_at_store';
        $order->save();

        Delivery::where('order_id', $order->id)->update([
            'status' => DeliveryStatus::AtRestaurant,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Arrivée confirmée. Saisissez le code à 4 chiffres du restaurant.',
            'order' => $this->formatOrderForDriver($order->load(['restaurant', 'branch', 'items'])),
        ]);
    }

    /**
     * POST /api/driver/orders/{id}/pickup
     */
    public function confirmPickupWithCode(Request $request, $id): JsonResponse
    {
        $userId = $this->resolveDriverUserId($request);
        $order = Order::where('id', $id)->where('driver_id', $userId)->first();

        if (!$order) {
            return response()->json(['success' => false, 'message' => 'Commande introuvable'], 404);
        }

        $inputCode = preg_replace('/[^0-9]/', '', (string) $request->input('pickup_code', ''));
        $expectedCode = trim((string) ($order->pickup_verification_code ?: $order->pickup_code ?: substr((string) $order->order_number, -4)));

        if (strlen($inputCode) !== 4 || $inputCode !== $expectedCode) {
            return response()->json([
                'success' => false,
                'message' => 'Code à 4 chiffres incorrect. Demandez le code affiché sur l’écran du restaurant.',
            ], 422);
        }

        $order->status = OrderStatus::ReadyForPickup;
        $order->delivery_status = 'picked_up';
        $order->picked_up_at = now();
        if (!$order->driver_arrived_at) {
            $order->driver_arrived_at = now();
        }
        $order->save();

        Delivery::where('order_id', $order->id)->update([
            'status' => DeliveryStatus::PickedUp,
            'picked_up_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Code validé ! Commande récupérée, en route vers le client.',
            'order' => $this->formatOrderForDriver($order->load(['restaurant', 'branch', 'items'])),
        ]);
    }

    /**
     * POST /api/driver/orders/{id}/deliver
     */
    public function markDelivered(Request $request, $id): JsonResponse
    {
        $userId = $this->resolveDriverUserId($request);
        $order = Order::where('id', $id)->where('driver_id', $userId)->first();

        if (!$order) {
            return response()->json(['success' => false, 'message' => 'Commande introuvable'], 404);
        }

        $order->status = OrderStatus::Completed;
        $order->delivery_status = 'delivered';
        $order->delivered_at = now();
        $order->save();

        Delivery::where('order_id', $order->id)->update([
            'status' => DeliveryStatus::Delivered,
            'delivered_at' => now(),
        ]);

        DriverProfile::where('user_id', $userId)->update([
            'is_available' => true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Commande livrée avec succès !',
        ]);
    }

    /**
     * Persist confirmed 2/2 pending order into MySQL when driver accepts
     */
    private function persistConfirmedOrderToDatabase(array $pending, int $driverUserId): Order
    {
        return DB::transaction(function () use ($pending, $driverUserId) {
            $existing = Order::where('token', $pending['token'])->first();
            if ($existing) {
                return $existing;
            }

            $restaurantId = (int) ($pending['restaurantId'] ?? 0);
            $branchId = !empty($pending['branchId']) ? (int) $pending['branchId'] : null;
            $customerId = (int) ($pending['customerId'] ?? 0);
            $pickupPin = (string) ($pending['pickupVerificationCode'] ?? str_pad((string) mt_rand(0, 9999), 4, '0', STR_PAD_LEFT));

            $order = Order::create([
                'order_number' => $pending['id'],
                'token' => $pending['token'],
                'customer_id' => $customerId,
                'restaurant_id' => $restaurantId,
                'branch_id' => $branchId,
                'driver_id' => $driverUserId,
                'status' => OrderStatus::Accepted,
                'delivery_status' => 'courier_assigned',
                'items_subtotal' => (float) ($pending['subtotal'] ?? 0),
                'delivery_fee' => (float) ($pending['deliveryFee'] ?? 0),
                'small_order_fee' => (float) ($pending['smallOrderFee'] ?? 0),
                'tip_amount' => (float) ($pending['tipAmount'] ?? 0),
                'total_amount' => (float) ($pending['total'] ?? 0),
                'currency' => 'MAD',
                'delivery_recipient_name' => $pending['customerName'] ?? 'Client Foodi',
                'delivery_recipient_phone' => $pending['customerPhone'] ?? '',
                'delivery_neighborhood' => $pending['neighborhood'] ?? 'Agadir',
                'delivery_street_address' => $pending['street'] ?? '',
                'delivery_building_or_apartment' => $pending['buildingNameNumber'] ?? '',
                'delivery_floor' => $pending['floorNumber'] ?? '',
                'delivery_door' => $pending['doorNumber'] ?? '',
                'delivery_city' => 'Agadir',
                'delivery_latitude' => (float) ($pending['lat'] ?? 30.4278),
                'delivery_longitude' => (float) ($pending['lng'] ?? -9.5981),
                'delivery_notes' => !empty($pending['instructions']) ? $pending['instructions'] : null,
                'pickup_code' => $pickupPin,
                'pickup_verification_code' => $pickupPin,
                'cooking_time_minutes' => (int) ($pending['cookingTime'] ?? 15),
                'travel_time_minutes' => (int) ($pending['travelTime'] ?? 10),
                'confirmed_at' => now(),
            ]);

            if ($branchId) {
                $order->branch_id = $branchId;
            }
            $order->driver_id = $driverUserId;
            $order->save();

            foreach (($pending['items'] ?? []) as $item) {
                $dishId = $item['dishId'] ?? null;
                $orderItem = OrderItem::create([
                    'order_id' => $order->id,
                    'menu_item_id' => is_numeric($dishId) ? (int) $dishId : null,
                    'item_name' => $item['name'] ?? 'Plat Foodi',
                    'unit_price' => (float) ($item['price'] ?? 0),
                    'quantity' => (int) ($item['quantity'] ?? 1),
                    'subtotal' => ((float) ($item['price'] ?? 0)) * ((int) ($item['quantity'] ?? 1)),
                    'created_at' => now(),
                ]);

                if (!empty($item['selectedOptions']) && is_array($item['selectedOptions'])) {
                    foreach ($item['selectedOptions'] as $optionName => $optionVal) {
                        OrderItemOption::create([
                            'order_item_id' => $orderItem->id,
                            'option_name' => (string) $optionName,
                            'value_name' => (string) $optionVal,
                            'price_modifier' => 0.0,
                        ]);
                    }
                } elseif (!empty($item['options']) && is_string($item['options'])) {
                    OrderItemOption::create([
                        'order_item_id' => $orderItem->id,
                        'option_name' => 'Choix',
                        'value_name' => $item['options'],
                        'price_modifier' => 0.0,
                    ]);
                }
            }

            OrderStatusLog::create([
                'order_id' => $order->id,
                'from_status' => null,
                'to_status' => OrderStatus::Accepted->value,
                'changed_by' => $driverUserId,
                'notes' => 'Commande confirmée (2/2 Restaurant + Livreur) et enregistrée dans MySQL',
                'created_at' => now(),
            ]);

            Delivery::create([
                'order_id' => $order->id,
                'driver_id' => $driverUserId,
                'status' => DeliveryStatus::Assigned,
                'verification_code' => $pickupPin,
                'driver_payout_amount' => (float) ($pending['deliveryFee'] ?? 0),
            ]);

            try {
                DB::table('notifications')->insert([
                    'id' => (string) Str::uuid(),
                    'type' => 'App\Notifications\OrderPlacedNotification',
                    'notifiable_type' => 'App\Models\User',
                    'notifiable_id' => $customerId,
                    'data' => json_encode([
                        'title' => 'Commande confirmée !',
                        'message' => "Votre commande #{$order->order_number} chez {$pending['restaurantName']} est confirmée et prise en charge.",
                        'type' => 'order',
                    ]),
                    'read_at' => null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            } catch (\Throwable $e) {
            }

            $this->deletePendingOrder($pending['token']);

            return $order;
        });
    }

    /**
     * 10-second nearest-driver wave dispatcher for both pending 2/2 orders and unassigned MySQL orders
     */
    private function runDispatchWaves(): void
    {
        $busyDriverIds = Order::whereNotNull('driver_id')
            ->whereIn('status', [
                OrderStatus::Accepted->value,
                OrderStatus::Preparing->value,
                OrderStatus::ReadyForPickup->value,
            ])
            ->pluck('driver_id')
            ->map(fn ($id) => (int) $id)
            ->toArray();

        $freeDrivers = DriverProfile::where('is_online', true)
            ->where('is_available', true)
            ->whereNotIn('user_id', $busyDriverIds)
            ->get();

        if ($freeDrivers->isEmpty()) {
            return;
        }

        // 1. Dispatch pending 2/2 orders already accepted by the restaurant
        foreach ($this->listPendingOrders() as $p) {
            if (!in_array((string) ($p['rawStatus'] ?? ''), ['accepted', 'preparing', 'ready_for_pickup'], true)) {
                continue;
            }

            $offeredId = (int) ($p['offered_driver_id'] ?? 0);
            $sentAt = (int) ($p['offer_sent_at'] ?? 0);
            $needsNextWave = !$offeredId
                || !$sentAt
                || (time() - $sentAt) >= 10
                || !$freeDrivers->contains('user_id', $offeredId);

            if (!$needsNextWave) {
                continue;
            }

            $shopLat = (float) ($p['shopLat'] ?? 30.4278);
            $shopLng = (float) ($p['shopLng'] ?? -9.5981);

            $sortedDrivers = $freeDrivers->sortBy(function ($dp) use ($shopLat, $shopLng) {
                return $this->haversineKm(
                    (float) ($dp->current_latitude ?? 30.4278),
                    (float) ($dp->current_longitude ?? -9.5981),
                    $shopLat,
                    $shopLng
                );
            })->values();

            $currentIndex = $sortedDrivers->search(fn ($dp) => (int) $dp->user_id === $offeredId);
            $nextIndex = ($currentIndex === false || $currentIndex + 1 >= $sortedDrivers->count()) ? 0 : $currentIndex + 1;
            $chosenDriver = $sortedDrivers[$nextIndex];

            $p['offered_driver_id'] = (int) $chosenDriver->user_id;
            $p['offer_sent_at'] = time();
            $this->writePendingOrder($p);

            try {
                $dist = round($this->haversineKm(
                    (float) ($chosenDriver->current_latitude ?? 30.4278),
                    (float) ($chosenDriver->current_longitude ?? -9.5981),
                    $shopLat,
                    $shopLng
                ), 1);

                DB::table('notifications')->insert([
                    'id' => (string) Str::uuid(),
                    'type' => 'App\Notifications\NewDeliveryOffer',
                    'notifiable_type' => 'App\Models\User',
                    'notifiable_id' => $chosenDriver->user_id,
                    'data' => json_encode([
                        'title' => "Nouvelle course ({$dist} km)",
                        'message' => "Commande #{$p['id']} chez " . ($p['shopBranchName'] ?? $p['restaurantName'] ?? 'Restaurant'),
                        'order_token' => $p['token'],
                        'type' => 'delivery_offer',
                    ]),
                    'read_at' => null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            } catch (\Throwable $e) {
            }
        }

        // 2. Also dispatch any unassigned MySQL orders
        $unassignedOrders = Order::with(['restaurant', 'branch'])
            ->whereNull('driver_id')
            ->whereIn('status', [
                OrderStatus::Accepted->value,
                OrderStatus::Preparing->value,
                OrderStatus::ReadyForPickup->value,
            ])
            ->orderBy('created_at', 'asc')
            ->get();

        foreach ($unassignedOrders as $order) {
            $needsNextWave = !$order->offered_driver_id
                || !$order->offer_sent_at
                || now()->diffInSeconds($order->offer_sent_at) >= 10
                || !$freeDrivers->contains('user_id', (int) $order->offered_driver_id);

            if (!$needsNextWave) {
                continue;
            }

            [$shopLat, $shopLng] = $this->getOrderShopCoords($order);

            $sortedDrivers = $freeDrivers->sortBy(function ($dp) use ($shopLat, $shopLng) {
                return $this->haversineKm(
                    (float) ($dp->current_latitude ?? 30.4278),
                    (float) ($dp->current_longitude ?? -9.5981),
                    $shopLat,
                    $shopLng
                );
            })->values();

            $currentIndex = $sortedDrivers->search(
                fn ($dp) => (int) $dp->user_id === (int) $order->offered_driver_id
            );

            $nextIndex = ($currentIndex === false || $currentIndex + 1 >= $sortedDrivers->count())
                ? 0
                : $currentIndex + 1;

            $chosenDriver = $sortedDrivers[$nextIndex];

            $order->offered_driver_id = $chosenDriver->user_id;
            $order->offer_sent_at = now();
            $order->save();
        }
    }

    private function formatPendingForDriver(array $p, ?float $distanceKm = null, ?int $secondsRemaining = null): array
    {
        return [
            'id' => $p['token'],
            'token' => $p['token'],
            'order_number' => $p['id'],
            'status' => 'offer',
            'restaurant_name' => $p['shopBranchName'] ?? $p['restaurantName'] ?? 'Restaurant',
            'restaurant_address' => $p['shopNeighborhood'] ?? 'Agadir',
            'restaurant_phone' => '',
            'restaurant_lat' => (float) ($p['shopLat'] ?? 30.4278),
            'restaurant_lng' => (float) ($p['shopLng'] ?? -9.5981),
            'customer_name' => $p['customerName'] ?? 'Client Foodi',
            'customer_phone' => $p['customerPhone'] ?? '',
            'delivery_address' => $p['address'] ?? ($p['neighborhood'] ?? 'Agadir'),
            'delivery_neighborhood' => $p['neighborhood'] ?? '',
            'delivery_lat' => (float) ($p['lat'] ?? 30.4210),
            'delivery_lng' => (float) ($p['lng'] ?? -9.5850),
            'subtotal' => (float) ($p['subtotal'] ?? 0),
            'delivery_fee' => (float) ($p['deliveryFee'] ?? 15),
            'total' => (float) ($p['total'] ?? 0),
            'distance_km' => $distanceKm,
            'seconds_remaining' => $secondsRemaining,
            'items' => collect($p['items'] ?? [])->map(fn ($i) => [
                'name' => $i['name'] ?? 'Article',
                'quantity' => (int) ($i['quantity'] ?? 1),
                'price' => (float) ($i['price'] ?? 0),
            ])->values()->all(),
        ];
    }

    private function getOrderShopCoords(Order $order): array
    {
        if ($order->branch && $order->branch->latitude && $order->branch->longitude) {
            return [(float) $order->branch->latitude, (float) $order->branch->longitude];
        }
        if ($order->restaurant && $order->restaurant->latitude && $order->restaurant->longitude) {
            return [(float) $order->restaurant->latitude, (float) $order->restaurant->longitude];
        }
        return [30.4278, -9.5981];
    }

    private function haversineKm(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadius = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);
        $a = sin($dLat / 2) * sin($dLat / 2)
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2))
            * sin($dLon / 2) * sin($dLon / 2);
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
        return $earthRadius * $c;
    }

    private function formatOrderForDriver(Order $order, ?float $distanceKm = null, ?int $secondsRemaining = null): array
    {
        [$shopLat, $shopLng] = $this->getOrderShopCoords($order);

        $driverStep = 'offer';
        if ($order->driver_id) {
            if ($order->picked_up_at || $order->delivery_status === 'picked_up') {
                $driverStep = 'in_delivery';
            } elseif ($order->driver_arrived_at || $order->delivery_status === 'arrived_at_store') {
                $driverStep = 'arrived_at_restaurant';
            } else {
                $driverStep = 'heading_to_restaurant';
            }
        }

        return [
            'id' => $order->id,
            'order_number' => $order->order_number,
            'status' => $driverStep,
            'restaurant_name' => $order->branch?->name ?? $order->restaurant?->name ?? 'Restaurant',
            'restaurant_address' => $order->branch?->address ?? $order->restaurant?->address ?? 'Agadir',
            'restaurant_phone' => $order->branch?->phone_number ?? $order->restaurant?->phone_number ?? '',
            'restaurant_lat' => $shopLat,
            'restaurant_lng' => $shopLng,
            'customer_name' => $order->delivery_recipient_name ?? 'Client Foodi',
            'customer_phone' => $order->delivery_recipient_phone ?? '',
            'delivery_address' => trim("{$order->delivery_neighborhood}, {$order->delivery_street_address}"),
            'delivery_neighborhood' => $order->delivery_neighborhood ?? '',
            'delivery_lat' => (float) ($order->delivery_latitude ?? 30.4210),
            'delivery_lng' => (float) ($order->delivery_longitude ?? -9.5850),
            'subtotal' => (float) ($order->items_subtotal ?? 0),
            'delivery_fee' => (float) ($order->delivery_fee ?? 15),
            'total' => (float) ($order->total_amount ?? 0),
            'distance_km' => $distanceKm,
            'seconds_remaining' => $secondsRemaining,
            'items' => $order->items ? $order->items->map(fn ($i) => [
                'name' => $i->item_name ?? 'Article',
                'quantity' => (int) ($i->quantity ?? 1),
                'price' => (float) ($i->unit_price ?? 0),
            ])->values() : [],
        ];
    }

    private function resolveDriverUserId(Request $request): ?int
    {
        if ($request->user()) {
            return (int) $request->user()->id;
        }
        $id = $request->input('user_id') ?? $request->query('user_id') ?? $request->header('X-User-Id');
        return is_numeric($id) ? (int) $id : null;
    }
}