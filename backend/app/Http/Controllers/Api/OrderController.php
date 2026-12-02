<?php

namespace App\Http\Controllers\Api;

use App\Enums\DeliveryStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemOption;
use App\Models\OrderStatusLog;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class OrderController extends Controller
{
    private function parseDateSafe(mixed $value): ?Carbon
    {
        if (!$value) {
            return null;
        }
        if ($value instanceof Carbon) {
            return $value;
        }
        if ($value instanceof \DateTimeInterface) {
            return Carbon::instance($value);
        }
        try {
            return Carbon::parse((string) $value);
        } catch (\Throwable) {
            return null;
        }
    }

    private function pendingDir(): string
    {
        $dir = storage_path('app/pending_orders');
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        return $dir;
    }

    private function pendingPath(string $token): string
    {
        $safe = preg_replace('/[^a-zA-Z0-9_\-]/', '', $token);
        return $this->pendingDir() . DIRECTORY_SEPARATOR . $safe . '.json';
    }

    private function readPendingOrder(string $token): ?array
    {
        $path = $this->pendingPath($token);
        if (!is_file($path)) {
            return null;
        }
        $data = json_decode((string) @file_get_contents($path), true);
        if (!is_array($data)) {
            @unlink($path);
            return null;
        }
        if (!empty($data['expiresAt']) && time() > (int) $data['expiresAt']) {
            @unlink($path);
            return null;
        }
        return $data;
    }

    private function writePendingOrder(array $record): void
    {
        $token = $record['token'] ?? '';
        if ($token === '') {
            return;
        }
        @file_put_contents(
            $this->pendingPath($token),
            json_encode($record, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)
        );
    }

    private function deletePendingOrder(string $token): void
    {
        $path = $this->pendingPath($token);
        if (is_file($path)) {
            @unlink($path);
        }
    }

    private function listAllPendingOrders(): array
    {
        $dir = $this->pendingDir();
        $files = glob($dir . DIRECTORY_SEPARATOR . '*.json') ?: [];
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

        usort($list, fn ($a, $b) => ($b['createdAt'] ?? 0) <=> ($a['createdAt'] ?? 0));
        return $list;
    }

    public function index(Request $request): JsonResponse
    {
        $query = Order::with([
            'restaurant',
            'branch',
            'customer',
            'driver.driverProfile',
            'items.options',
            'items.menuItem',
            'delivery.driver.driverProfile',
        ])->latest();

        $customerId = $request->query('customer_id');
        $phone = $request->query('phone');
        $email = $request->query('email');
        $restaurantId = $request->query('restaurant_id');
        $branchId = $request->query('branch_id');
        $driverId = $request->query('driver_id');

        if ($customerId || $phone || $email) {
            $cleanPhone = $phone ? preg_replace('/[^0-9]/', '', $phone) : '';
            $query->where(function ($q) use ($customerId, $phone, $cleanPhone, $email) {
                if ($customerId) {
                    $q->where('customer_id', $customerId);
                }
                if ($phone) {
                    $q->orWhere('delivery_recipient_phone', $phone);
                    if (strlen($cleanPhone) >= 8) {
                        $q->orWhere('delivery_recipient_phone', 'like', "%{$cleanPhone}%");
                    }
                }
                if ($email) {
                    $q->orWhereHas('customer', function ($cq) use ($email) {
                        $cq->where('email', strtolower($email));
                    });
                }
            });
        } elseif (
            $request->user() &&
            !$restaurantId &&
            !$branchId &&
            !$driverId &&
            !$request->query('available_for_driver')
        ) {
            $roleVal = $request->user()->role instanceof \BackedEnum
                ? $request->user()->role->value
                : (string) ($request->user()->role ?? '');
            if ($roleVal === 'client') {
                $query->where('customer_id', $request->user()->id);
            }
        }

        $restaurantId = $request->query('restaurant_id');
        $branchId = $request->query('branch_id');
        $allBrandIds = [];

        if ($branchId && is_numeric($branchId)) {
            $bId = (int) $branchId;
            $query->where(function ($q) use ($bId) {
                $q->where('branch_id', $bId)
                  ->orWhere('restaurant_id', $bId);
            });
        } elseif ($restaurantId) {
            $resolvedId = is_numeric($restaurantId)
                ? (int) $restaurantId
                : (int) Restaurant::where('slug', $restaurantId)->value('id');

            if ($resolvedId > 0) {
                $childIds = Restaurant::where('parent_restaurant_id', $resolvedId)
                    ->pluck('id')
                    ->all();
                $allBrandIds = array_unique(array_merge([$resolvedId], $childIds));

                $query->where(function ($q) use ($allBrandIds) {
                    $q->whereIn('restaurant_id', $allBrandIds)
                      ->orWhereIn('branch_id', $allBrandIds);
                });
            }
        }

        if ($driverId = $request->query('driver_id')) {
            $query->where(function ($q) use ($driverId) {
                $q->where('driver_id', $driverId)
                  ->orWhereHas('delivery', function ($dq) use ($driverId) {
                      $dq->where('driver_id', $driverId);
                  });
            });
        }

        if ($request->query('available_for_driver')) {
            $query->whereIn('status', [
                OrderStatus::Accepted,
                OrderStatus::Preparing,
                OrderStatus::ReadyForPickup,
            ]);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $dbOrders = $query->take(100)->get()->map(fn (Order $order) => $this->formatOrderRecord($order))->all();

        $pendingOrders = [];
        if (!$customerId && !$phone && !$email && !$driverId) {
            foreach ($this->listAllPendingOrders() as $p) {
                if (in_array($p['rawStatus'] ?? '', ['rejected', 'cancelled'], true)) {
                    continue;
                }
                if ($branchId && is_numeric($branchId)) {
                    $pBranch = (string) ($p['branchId'] ?? '');
                    $pRest = (string) ($p['restaurantId'] ?? '');
                    if ($pBranch !== (string) $branchId && $pRest !== (string) $branchId) {
                        continue;
                    }
                } elseif (!empty($allBrandIds)) {
                    $pRest = (int) ($p['restaurantId'] ?? 0);
                    $pBranch = (int) ($p['branchId'] ?? 0);
                    if (!in_array($pRest, $allBrandIds, true) && !in_array($pBranch, $allBrandIds, true)) {
                        continue;
                    }
                }
                if ($request->query('available_for_driver')) {
                    if (!in_array($p['rawStatus'] ?? '', ['accepted', 'preparing', 'ready_for_pickup'], true)) {
                        continue;
                    }
                }
                $pendingOrders[] = $p;
            }
        }

        return response()->json(array_merge($pendingOrders, $dbOrders));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->json()->all();
        if (empty($data)) {
            $data = $request->all();
        }
        if (empty($data)) {
            $data = json_decode($request->getContent(), true) ?: [];
        }

        $restaurant = null;
        if (!empty($data['restaurantId'])) {
            $restaurant = Restaurant::find($data['restaurantId'])
                ?? Restaurant::where('slug', $data['restaurantId'])->first();
        }
        if (!$restaurant && !empty($data['restaurantName'])) {
            $restaurant = Restaurant::where('name', 'like', "%{$data['restaurantName']}%")->first();
        }
        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant introuvable.',
            ], 422);
        }

        $addressData = $data['address'] ?? [];
        $neighborhood = is_array($addressData)
            ? ($addressData['neighborhood'] ?? ($data['neighborhood'] ?? ''))
            : ($data['neighborhood'] ?? '');
        $street = is_array($addressData)
            ? ($addressData['street'] ?? ($data['street'] ?? ''))
            : ($data['street'] ?? '');
        $building = is_array($addressData)
            ? ($addressData['buildingNameNumber'] ?? ($data['buildingNameNumber'] ?? ''))
            : ($data['buildingNameNumber'] ?? '');
        $floor = is_array($addressData)
            ? ($addressData['floorNumber'] ?? ($data['floorNumber'] ?? ''))
            : ($data['floorNumber'] ?? '');
        $door = is_array($addressData)
            ? ($addressData['doorNumber'] ?? ($data['doorNumber'] ?? ''))
            : ($data['doorNumber'] ?? '');
        $instructions = is_array($addressData)
            ? ($addressData['instructions'] ?? ($data['instructions'] ?? ''))
            : ($data['instructions'] ?? '');

        $rawLat = is_array($addressData)
            ? ($addressData['lat'] ?? $addressData['latitude'] ?? $data['lat'] ?? $data['latitude'] ?? $data['deliveryLat'] ?? null)
            : ($data['lat'] ?? $data['latitude'] ?? $data['deliveryLat'] ?? null);
        $rawLng = is_array($addressData)
            ? ($addressData['lng'] ?? $addressData['longitude'] ?? $data['lng'] ?? $data['longitude'] ?? $data['deliveryLng'] ?? null)
            : ($data['lng'] ?? $data['longitude'] ?? $data['deliveryLng'] ?? null);

        $lat = $rawLat !== null ? (float) $rawLat : 30.4278;
        $lng = $rawLng !== null ? (float) $rawLng : -9.5981;

        $branchId = !empty($data['branchId']) && is_numeric($data['branchId'])
            ? (int) $data['branchId']
            : null;

        if ($restaurant->parent_restaurant_id) {
            $branchId = $branchId ?: (int) $restaurant->id;
            $parentRestaurant = Restaurant::find($restaurant->parent_restaurant_id);
            if ($parentRestaurant) {
                $restaurant = $parentRestaurant;
            }
        }

        if (!$branchId) {
            $addressStr = is_string($addressData) ? $addressData : '';
            $searchText = trim($neighborhood . ' ' . $addressStr . ' ' . $street);
            $branchId = $this->resolveNearestBranchId($restaurant->id, $lat, $lng, $searchText);
        }

        $branchModel = $branchId ? Restaurant::find($branchId) : null;
        $effectiveShop = $branchModel ?? $restaurant;

        $setting = PlatformSetting::current();

        $itemsData = $data['items'] ?? [];
        if (is_string($itemsData)) {
            $itemsData = json_decode($itemsData, true) ?: [];
        }

        $itemsSubtotal = 0.0;
        $normalizedItems = [];
        foreach ($itemsData as $item) {
            $price = (float) ($item['price'] ?? 0);
            $qty = (int) ($item['quantity'] ?? 1);
            $itemsSubtotal += ($price * $qty);
            $optionsStr = '';
            if (!empty($item['selectedOptions']) && is_array($item['selectedOptions'])) {
                $optionsStr = implode(', ', array_filter(array_values($item['selectedOptions'])));
            } elseif (!empty($item['options']) && is_string($item['options'])) {
                $optionsStr = $item['options'];
            }
            $normalizedItems[] = [
                'dishId' => $item['dishId'] ?? null,
                'name' => $item['name'] ?? 'Plat Foodi',
                'quantity' => $qty,
                'price' => $price,
                'selectedOptions' => is_array($item['selectedOptions'] ?? null) ? $item['selectedOptions'] : [],
                'options' => $optionsStr,
                'image' => $item['image'] ?? '/images/cuisines/bigmac.png',
            ];
        }
        if ($itemsSubtotal <= 0 && isset($data['subtotal'])) {
            $itemsSubtotal = (float) $data['subtotal'];
        }

        $smallOrderThreshold = $setting ? (float) $setting->small_order_threshold : 50.0;
        $smallOrderFeeRate = $setting ? (float) $setting->small_order_fee : 5.0;
        $smallOrderFee = ($itemsSubtotal < $smallOrderThreshold) ? $smallOrderFeeRate : 0.0;

        $deliveryFee = isset($data['deliveryFee'])
            ? (float) $data['deliveryFee']
            : (float) ($restaurant->base_delivery_fee ?? 10.0);
        $tipAmount = isset($data['tipAmount']) ? (float) $data['tipAmount'] : 0.0;
        $totalAmount = isset($data['total'])
            ? (float) $data['total']
            : ($itemsSubtotal + $deliveryFee + $smallOrderFee + $tipAmount);

        $customerId = $this->resolveCustomerId($request, $data);
        if (!$customerId) {
            return response()->json([
                'success' => false,
                'message' => 'Client non identifié. Veuillez vous connecter.',
            ], 401);
        }

        $incomingToken = !empty($data['token'])
            ? (string) $data['token']
            : (!empty($data['requestId']) ? (string) $data['requestId'] : '');
        $incomingOrderNumber = !empty($data['id']) ? (string) $data['id'] : '';

        // Build deterministic idempotency key for rapid double-clicks (same customer + restaurant + items within 15s)
        $fingerprint = sha1(json_encode([
            'c' => $customerId,
            'r' => $restaurant->id,
            'b' => $branchId,
            's' => round($itemsSubtotal, 2),
            'i' => array_map(fn ($x) => [$x['dishId'], $x['name'], $x['quantity'], $x['price']], $normalizedItems),
        ]));
        $lockKey = 'order_submit_lock:' . ($incomingToken !== '' ? $incomingToken : $fingerprint);

        return Cache::lock($lockKey, 10)->block(5, function () use (
            $data,
            $restaurant,
            $branchId,
            $branchModel,
            $effectiveShop,
            $neighborhood,
            $street,
            $building,
            $floor,
            $door,
            $instructions,
            $lat,
            $lng,
            $normalizedItems,
            $itemsSubtotal,
            $deliveryFee,
            $smallOrderFee,
            $tipAmount,
            $totalAmount,
            $customerId,
            $incomingToken,
            $incomingOrderNumber
        ) {
            // 1. Check if this order already exists in DB (by token, order_number, or identical order within 15s)
            $existingDbOrder = Order::where(function ($q) use ($incomingToken, $incomingOrderNumber, $customerId, $restaurant, $itemsSubtotal) {
                if ($incomingToken !== '') {
                    $q->where('token', $incomingToken);
                }
                if ($incomingOrderNumber !== '') {
                    $q->orWhere('order_number', $incomingOrderNumber);
                }
                if ($incomingToken === '' && $incomingOrderNumber === '') {
                    $q->where('customer_id', $customerId)
                      ->where('restaurant_id', $restaurant->id)
                      ->where('items_subtotal', $itemsSubtotal)
                      ->where('created_at', '>=', now()->subSeconds(15));
                }
            })
            ->with(['restaurant', 'branch', 'customer', 'items.options', 'items.menuItem', 'delivery.driver.driverProfile'])
            ->first();

            if ($existingDbOrder) {
                $formatted = $this->formatOrderRecord($existingDbOrder);
                return response()->json([
                    'success' => true,
                    'status' => 'success',
                    'message' => 'Commande déjà enregistrée.',
                    'order' => $formatted,
                    'data' => $formatted,
                ], 200);
            }

            // 2. Check if an identical pending request already exists in storage
            if ($incomingToken !== '') {
                $existingPending = $this->readPendingOrder($incomingToken);
                if ($existingPending) {
                    return response()->json([
                        'success' => true,
                        'status' => 'success',
                        'message' => 'En attente de confirmation du restaurant',
                        'order' => $existingPending,
                        'data' => $existingPending,
                    ], 200);
                }
            }

            foreach ($this->listAllPendingOrders() as $candidate) {
                if ($incomingOrderNumber !== '' && ($candidate['id'] ?? '') === $incomingOrderNumber) {
                    return response()->json([
                        'success' => true,
                        'status' => 'success',
                        'message' => 'En attente de confirmation du restaurant',
                        'order' => $candidate,
                        'data' => $candidate,
                    ], 200);
                }
                $ageMs = (int) round(microtime(true) * 1000) - (int) ($candidate['createdAt'] ?? 0);
                if (
                    $ageMs >= 0 && $ageMs <= 15000 &&
                    (int) ($candidate['customerId'] ?? 0) === $customerId &&
                    (string) ($candidate['restaurantId'] ?? '') === (string) $restaurant->id &&
                    abs((float) ($candidate['subtotal'] ?? 0) - $itemsSubtotal) < 0.01
                ) {
                    return response()->json([
                        'success' => true,
                        'status' => 'success',
                        'message' => 'En attente de confirmation du restaurant',
                        'order' => $candidate,
                        'data' => $candidate,
                    ], 200);
                }
            }

            $customerUser = User::find($customerId);
            $orderNumber = $incomingOrderNumber !== '' ? $incomingOrderNumber : ('CMD-AGD-' . mt_rand(1000, 9999));
            $token = $incomingToken !== '' ? $incomingToken : ('trk_' . Str::random(32));
            $pickupPin = str_pad((string) mt_rand(0, 9999), 4, '0', STR_PAD_LEFT);

            $isAutoAccept = empty($data['forcePending']) && (bool) (
                ($branchModel?->auto_accept_orders ?? false)
                || ($restaurant->auto_accept_orders ?? false)
                || ($data['status'] ?? '') === 'accepted'
            );

            $cookingTime = (int) ($data['cookingTime'] ?? ($restaurant->estimated_prep_time_minutes ?? 15));
            $travelTime = (int) ($data['travelTime'] ?? 10);

            $orderRecord = [
                'id' => $orderNumber,
                'dbId' => null,
                'token' => $token,
                'requestId' => $token,
                'isPendingConfirmation' => !$isAutoAccept,
                'expiresAt' => time() + 75,
                'customerId' => $customerId,
                'restaurantId' => (string) $restaurant->id,
                'branchId' => $branchId ? (string) $branchId : null,
                'restaurantName' => $restaurant->name ?? 'Restaurant Foodi',
                'shopBranchName' => $branchModel?->branch_name ?? $branchModel?->name ?? null,
                'restaurantLogo' => $restaurant->logo_path ?? '/images/restaurants/McDonalds.png',
                'neighborhood' => $neighborhood ?: 'Agadir',
                'street' => $street,
                'buildingNameNumber' => $building,
                'floorNumber' => $floor,
                'doorNumber' => $door,
                'date' => now()->format('d/m/Y à H:i'),
                'deliveredAt' => null,
                'rawStatus' => $isAutoAccept ? 'accepted' : 'pending',
                'delivery_status' => $isAutoAccept ? 'searching_courier' : 'unassigned',
                'status' => $isAutoAccept ? 'searching_driver' : 'pending_confirmation',
                'statusLabel' => $isAutoAccept
                    ? 'Restaurant confirmé ! Recherche du livreur le plus proche...'
                    : 'En attente de confirmation du restaurant...',
                'cookingTime' => $cookingTime,
                'travelTime' => $travelTime,
                'totalTime' => $cookingTime + $travelTime,
                'customerName' => $data['customerName'] ?? ($customerUser?->name ?? 'Client Foodi'),
                'customerPhone' => $data['customerPhone'] ?? ($customerUser?->phone_number ?? ''),
                'courierId' => null,
                'driver_id' => null,
                'courierName' => null,
                'courierPhone' => null,
                'courierVehicle' => null,
                'courierPhoto' => '/images/ui/driver-reference.jpg',
                'courierLat' => (float) ($effectiveShop->latitude ?? 30.4180) - 0.005,
                'courierLng' => (float) ($effectiveShop->longitude ?? -9.5580) + 0.004,
                'shopLat' => (float) ($effectiveShop->latitude ?? 30.4278),
                'shopLng' => (float) ($effectiveShop->longitude ?? -9.5981),
                'shopNeighborhood' => $effectiveShop->neighborhood ?? 'Agadir',
                'lat' => $lat,
                'lng' => $lng,
                'instructions' => $instructions,
                'pickupVerificationCode' => $pickupPin,
                'driverArrivedAt' => null,
                'paymentMethod' => $data['paymentMethod'] ?? 'card',
                'paymentLabel' => ($data['paymentMethod'] ?? 'card') === 'cash'
                    ? 'Espèces à la livraison'
                    : 'Paiement sécurisé Foodi',
                'subtotal' => $itemsSubtotal,
                'deliveryFee' => $deliveryFee,
                'smallOrderFee' => $smallOrderFee,
                'tipAmount' => $tipAmount,
                'total' => $totalAmount,
                'address' => trim("{$neighborhood}, {$street} " . ($floor ? "Étage {$floor}" : '')),
                'items' => $normalizedItems,
                'createdAt' => (int) round(microtime(true) * 1000),
            ];

            if ($isAutoAccept) {
                $order = $this->persistConfirmedOrderToDatabase($orderRecord);
                $order->load(['restaurant', 'branch', 'customer', 'items.options', 'items.menuItem', 'delivery.driver.driverProfile']);
                $formatted = $this->formatOrderRecord($order);

                return response()->json([
                    'success' => true,
                    'status' => 'success',
                    'message' => 'Commande confirmée et enregistrée.',
                    'order' => $formatted,
                    'data' => $formatted,
                ], 201);
            }

            $this->writePendingOrder($orderRecord);

            return response()->json([
                'success' => true,
                'status' => 'success',
                'message' => 'En attente de confirmation du restaurant',
                'order' => $orderRecord,
                'data' => $orderRecord,
            ], 201);
        });
    }

    public function createPendingRequest(Request $request): JsonResponse
    {
        $payload = $request->json()->all();
        if (empty($payload)) {
            $payload = $request->all();
        }
        if (empty($payload)) {
            $payload = json_decode($request->getContent(), true) ?: [];
        }

        $payload['status'] = 'pending_confirmation';
        $payload['forcePending'] = true;

        $subRequest = Request::create(
            $request->getUri(),
            'POST',
            $payload,
            $request->cookies->all(),
            [],
            $request->server->all(),
            json_encode($payload)
        );
        $subRequest->headers->replace($request->headers->all());
        $subRequest->setUserResolver($request->getUserResolver());

        $response = $this->store($subRequest);
        if ($response->getStatusCode() >= 400) {
            return $response;
        }

        $body = json_decode((string) $response->getContent(), true) ?: [];
        $orderRecord = $body['order'] ?? $body['data'] ?? null;

        if (is_array($orderRecord) && !empty($orderRecord['token'])) {
            $requestId = $orderRecord['token'];

            // If it was already accepted in DB, return accepted immediately
            if (!empty($orderRecord['dbId'])) {
                return response()->json([
                    'success' => true,
                    'status' => 'accepted',
                    'requestId' => $requestId,
                    'request_id' => $requestId,
                    'token' => $requestId,
                    'order' => $orderRecord,
                    'data' => $orderRecord,
                ], 200);
            }

            return response()->json([
                'success' => true,
                'status' => 'pending',
                'requestId' => $requestId,
                'request_id' => $requestId,
                'token' => $requestId,
                'order' => $orderRecord,
                'data' => $orderRecord,
            ], $response->getStatusCode());
        }

        return $response;
    }

    public function pendingRequest(Request $request): JsonResponse
    {
        return $this->createPendingRequest($request);
    }

    public function checkPendingRequest(string $requestId): JsonResponse
    {
        try {
            $pending = $this->readPendingOrder($requestId);
            if ($pending) {
                $raw = $pending['rawStatus'] ?? $pending['status'] ?? 'pending';
                if (in_array($raw, ['rejected', 'cancelled', 'canceled'], true)) {
                    return response()->json([
                        'success' => true,
                        'status' => 'rejected',
                        'requestId' => $requestId,
                        'reason' => $pending['cancellationReason'] ?? 'Le restaurant a refusé la commande.',
                        'order' => $pending,
                    ]);
                }

                return response()->json([
                    'success' => true,
                    'status' => 'pending',
                    'requestId' => $requestId,
                    'order' => $pending,
                    'data' => $pending,
                ]);
            }

            $order = Order::where('token', $requestId)
                ->orWhere('order_number', $requestId)
                ->first();

            if ($order) {
                $statusVal = $order->status instanceof \BackedEnum
                    ? $order->status->value
                    : (string) $order->status;

                try {
                    $order->load([
                        'restaurant',
                        'branch',
                        'customer',
                        'items.options',
                        'items.menuItem',
                        'delivery.driver.driverProfile',
                    ]);
                    $formatted = $this->formatOrderRecord($order);
                } catch (\Throwable $e) {
                    Log::warning('checkPendingRequest formatOrderRecord fallback: ' . $e->getMessage());
                    $formatted = [
                        'id' => $order->order_number,
                        'dbId' => $order->id,
                        'token' => $order->token,
                        'status' => 'searching_driver',
                        'rawStatus' => $statusVal,
                        'total' => (float) ($order->total_amount ?? 0),
                    ];
                }

                if (in_array($statusVal, ['cancelled', 'rejected'], true)) {
                    return response()->json([
                        'success' => true,
                        'status' => 'rejected',
                        'requestId' => $requestId,
                        'reason' => $order->cancellation_reason ?? 'Commande refusée.',
                        'order' => $formatted,
                    ]);
                }

                return response()->json([
                    'success' => true,
                    'status' => 'accepted',
                    'requestId' => $requestId,
                    'order' => $formatted,
                    'data' => $formatted,
                ]);
            }

            return response()->json([
                'success' => false,
                'status' => 'expired',
                'message' => 'Identifiant de demande invalide ou expiré.',
            ], 404);
        } catch (\Throwable $e) {
            Log::error('checkPendingRequest fatal: ' . $e->getMessage(), ['trace' => $e->getTraceAsString()]);
            return response()->json([
                'success' => false,
                'status' => 'error',
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    public function respondPendingRequest(Request $request, string $requestId): JsonResponse
    {
        $action = strtolower((string) ($request->input('action') ?? $request->input('decision') ?? $request->input('status') ?? ''));
        $isReject = in_array($action, ['reject', 'rejected', 'decline', 'refuse', 'cancel', 'cancelled'], true);

        $forward = new Request([
            'token' => $requestId,
            'id' => $requestId,
            'status' => $isReject ? 'rejected' : 'accepted',
            'notes' => (string) ($request->input('reason') ?? $request->input('notes') ?? ''),
        ]);

        return $this->updateStatus($forward);
    }

    public function cancelPendingRequest(string $requestId): JsonResponse
    {
        $this->deletePendingOrder($requestId);

        return response()->json([
            'success' => true,
            'status' => 'cancelled',
            'requestId' => $requestId,
            'message' => 'Demande annulée par le client.',
        ]);
    }

    public function discard(Request $request): JsonResponse
    {
        $token = (string) ($request->input('token') ?? $request->query('token') ?? '');
        if ($token !== '') {
            $this->deletePendingOrder($token);
        }

        return response()->json([
            'success' => true,
            'message' => 'Commande non confirmée supprimée.',
        ]);
    }


    public function downloadReceiptPdf(Request $request, $orderId)
    {
        $user = $request->user();
        if (!$user) {
            $id = $request->query('user_id') ?? $request->header('X-User-Id');
            if (!empty($id) && is_numeric($id)) {
                $user = User::find((int) $id);
            }
            if (!$user && $request->cookie('foodi_session')) {
                $decoded = json_decode(urldecode($request->cookie('foodi_session')), true);
                if (!empty($decoded['id']) && is_numeric($decoded['id'])) {
                    $user = User::find((int) $decoded['id']);
                }
            }
        }

        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Non autorisé'], 401);
        }

        $order = Order::with(['items.options', 'restaurant', 'branch', 'driver', 'delivery.driver', 'customer'])
            ->where(function ($q) use ($orderId) {
                if (is_numeric($orderId)) {
                    $q->where('id', (int) $orderId);
                }
                $q->orWhere('order_number', (string) $orderId)
                  ->orWhere('token', (string) $orderId);
            })
            ->firstOrFail();

        $roleVal = $user->role instanceof \BackedEnum ? $user->role->value : (string) ($user->role ?? '');
        if ((int) $order->customer_id !== (int) $user->id && $roleVal !== 'admin') {
            return response()->json(['success' => false, 'message' => 'Accès refusé à ce reçu'], 403);
        }

        $statusVal = strtolower((string) ($order->status instanceof \BackedEnum ? $order->status->value : $order->status));
        $delivStatus = strtolower((string) ($order->delivery_status ?? ''));
        $isFinished = in_array($statusVal, ['completed', 'delivered'], true) || $delivStatus === 'delivered';

        if (!$isFinished) {
            return response()->json([
                'success' => false,
                'message' => 'Le reçu officiel PDF est disponible uniquement une fois la commande livrée.',
            ], 422);
        }

        $logoBase64 = null;
        $logoFile = public_path('images/brand/logo.png');
        if (!file_exists($logoFile)) {
            $logoFile = public_path('images/logo.png');
        }
        if (file_exists($logoFile)) {
            $logoBase64 = 'data:image/png;base64,' . base64_encode(file_get_contents($logoFile));
        }

        $mappedItems = $order->items->map(function ($item) {
            $qty = (int) ($item->quantity ?? 1);
            $unit = (float) ($item->unit_price ?? 0);
            $optionsStr = $item->options ? $item->options->pluck('value_name')->filter()->join(', ') : '';
            return [
                'name' => $item->item_name ?? 'Article',
                'quantity' => $qty,
                'unitPrice' => $unit,
                'lineTotal' => (float) ($item->subtotal ?? ($qty * $unit)),
                'notes' => $optionsStr ?: null,
            ];
        })->toArray();

        $subtotal = (float) ($order->items_subtotal ?? collect($mappedItems)->sum('lineTotal'));
        $deliveryFee = (float) ($order->delivery_fee ?? 0);
        $smallOrderFee = (float) ($order->small_order_fee ?? 0);
        $tipAmount = (float) ($order->tip_amount ?? 0);
        $totalAmount = (float) ($order->total_amount ?? ($subtotal + $deliveryFee + $smallOrderFee + $tipAmount));

        $orderCode = $order->order_number ?: ('CMD-AGD-' . str_pad((string) $order->id, 4, '0', STR_PAD_LEFT));
        $shop = $order->branch ?? $order->restaurant;
        $driver = $order->delivery?->driver ?? $order->driver;

        $addressParts = array_filter([
            $order->delivery_neighborhood,
            $order->delivery_street_address,
            $order->delivery_building_or_apartment ? 'Imm. ' . $order->delivery_building_or_apartment : null,
            $order->delivery_floor ? 'Étage ' . $order->delivery_floor : null,
            $order->delivery_door ? 'Porte ' . $order->delivery_door : null,
        ]);

        $createdDt = $this->parseDateSafe($order->created_at) ?? now();
        $deliveredDt = $this->parseDateSafe($order->delivered_at) ?? $this->parseDateSafe($order->updated_at);

        $pdf = \Barryvdh\DomPDF\Facade\Pdf::loadView('pdf.order_receipt', [
            'orderNumber' => $orderCode,
            'orderedAt' => $createdDt->format('d/m/Y à H:i'),
            'deliveredAt' => $deliveredDt?->format('d/m/Y à H:i'),
            'restaurantName' => $order->restaurant?->name ?? 'Restaurant Partenaire Foodi',
            'restaurantAddress' => $shop?->address ?? 'Agadir, Maroc',
            'restaurantIce' => $order->restaurant?->ice_number ?? null,
            'customerName' => $order->delivery_recipient_name ?? $order->customer?->name ?? $user->name ?? 'Client Foodi',
            'customerPhone' => $order->delivery_recipient_phone ?? $order->customer?->phone_number ?? $user->phone_number ?? null,
            'deliveryAddress' => implode(', ', $addressParts) ?: 'Agadir',
            'items' => $mappedItems,
            'subtotal' => $subtotal,
            'deliveryFee' => $deliveryFee,
            'smallOrderFee' => $smallOrderFee,
            'tipAmount' => $tipAmount,
            'totalAmount' => $totalAmount,
            'paymentMethod' => 'Paiement sécurisé Foodi',
            'driverName' => $driver?->name ?? null,
            'logoBase64' => $logoBase64,
        ])->setPaper('a4', 'portrait');

        return $pdf->download('recu-foodi-' . Str::slug($orderCode) . '.pdf');
    }
    
    private function persistConfirmedOrderToDatabase(array $pending, ?int $driverUserId = null): Order
    {
        return DB::transaction(function () use ($pending, $driverUserId) {
            $existing = Order::where('token', $pending['token'])
                ->orWhere('order_number', $pending['id'])
                ->first();
            if ($existing) {
                $this->deletePendingOrder($pending['token']);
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
                'delivery_status' => $driverUserId ? 'courier_assigned' : 'searching_courier',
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
            if ($driverUserId) {
                $order->driver_id = $driverUserId;
            }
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
                'changed_by' => $customerId,
                'notes' => 'Commande confirmée par le restaurant',
                'created_at' => now(),
            ]);

            Delivery::create([
                'order_id' => $order->id,
                'driver_id' => $driverUserId,
                'status' => $driverUserId ? DeliveryStatus::Assigned : DeliveryStatus::PendingAssignment,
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
            } catch (\Throwable) {
            }

            $this->deletePendingOrder($pending['token']);

            return $order;
        });
    }

    public function updateStatus(Request $request): JsonResponse
    {
        $token = (string) ($request->input('token') ?? '');
        $id = (string) ($request->input('id') ?? '');
        $newStatus = (string) ($request->input('status') ?? '');
        $notes = trim((string) $request->input('notes', ''));
        $courierId = $request->input('courierId') ?? $request->input('driver_id');

        $pending = $token !== '' ? $this->readPendingOrder($token) : null;
        if (!$pending && $id !== '') {
            foreach ($this->listAllPendingOrders() as $candidate) {
                if (($candidate['id'] ?? '') === $id || ($candidate['token'] ?? '') === $id) {
                    $pending = $candidate;
                    break;
                }
            }
        }

        if ($pending) {
            if (in_array($newStatus, ['cancelled', 'canceled', 'rejected'], true)) {
                $pending['rawStatus'] = $newStatus === 'rejected' ? 'rejected' : 'cancelled';
                $pending['status'] = $newStatus === 'rejected' ? 'rejected' : 'cancelled';
                $pending['statusLabel'] = 'Commande refusée par le restaurant.';
                $pending['expiresAt'] = time() + 15;
                $this->writePendingOrder($pending);

                return response()->json([
                    'success' => true,
                    'status' => $pending['status'],
                    'order' => $pending,
                    'message' => 'Commande refusée par le restaurant.',
                ]);
            }

            if (in_array($newStatus, ['confirmed', 'accepted', 'preparing', 'in_prep', 'in_kitchen', 'searching_driver', 'ready', 'ready_for_pickup', 'heading_to_restaurant', 'courier_assigned'], true)) {
                $driverUser = $courierId ? User::find($courierId) : null;
                $order = $this->persistConfirmedOrderToDatabase($pending, $driverUser?->id);
                $order->load(['restaurant', 'branch', 'customer', 'items.options', 'items.menuItem', 'delivery.driver.driverProfile']);
                $formatted = $this->formatOrderRecord($order);

                return response()->json([
                    'success' => true,
                    'order' => $formatted,
                    'data' => $formatted,
                ]);
            }

            $this->writePendingOrder($pending);

            return response()->json([
                'success' => true,
                'order' => $pending,
                'data' => $pending,
            ]);
        }

        $order = Order::where(function ($q) use ($token, $id) {
            if ($token !== '') {
                $q->where('token', $token);
            }
            if ($id !== '') {
                $q->orWhere('order_number', $id);
                if (is_numeric($id)) {
                    $q->orWhere('id', (int) $id);
                }
            }
        })->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Commande introuvable',
            ], 404);
        }

        $previousStatus = $order->status instanceof \BackedEnum ? $order->status->value : (string) $order->status;

        if ($newStatus !== '') {
            $mappedStatus = match ($newStatus) {
                'pending', 'pending_confirmation' => OrderStatus::Pending,
                'confirmed', 'accepted' => OrderStatus::Accepted,
                'preparing', 'in_prep', 'in_kitchen' => OrderStatus::Preparing,
                'searching_driver', 'ready', 'ready_for_pickup' => OrderStatus::ReadyForPickup,
                'heading_to_restaurant', 'in_delivery', 'picked_up' => OrderStatus::ReadyForPickup,
                'delivered', 'completed' => OrderStatus::Completed,
                'rejected' => OrderStatus::Rejected,
                'cancelled', 'canceled' => OrderStatus::Cancelled,
                default => null,
            };

            if ($mappedStatus) {
                $order->status = $mappedStatus;

                if ($mappedStatus === OrderStatus::Accepted) {
                    $order->confirmed_at = $order->confirmed_at ?? now();
                    if (!$order->driver_id) {
                        $order->delivery_status = 'searching_courier';
                    }
                } elseif ($mappedStatus === OrderStatus::Preparing) {
                    $order->confirmed_at = $order->confirmed_at ?? now();
                    $order->preparing_at = now();
                } elseif ($mappedStatus === OrderStatus::ReadyForPickup && !in_array($newStatus, ['in_delivery', 'picked_up'], true)) {
                    $order->confirmed_at = $order->confirmed_at ?? now();
                    $order->preparing_at = $order->preparing_at ?? now();
                    $order->ready_at = now();
                } elseif (in_array($newStatus, ['in_delivery', 'picked_up'], true)) {
                    $order->picked_up_at = now();
                    $order->delivery_status = 'picked_up';
                    if ($order->delivery) {
                        $order->delivery->status = DeliveryStatus::PickedUp;
                        $order->delivery->picked_up_at = now();
                        $order->delivery->save();
                    }
                } elseif ($mappedStatus === OrderStatus::Completed) {
                    $order->delivered_at = now();
                    $order->delivery_status = 'delivered';
                    if ($order->delivery) {
                        $order->delivery->status = DeliveryStatus::Delivered;
                        $order->delivery->delivered_at = now();
                        $order->delivery->save();
                    }
                } elseif (in_array($mappedStatus, [OrderStatus::Cancelled, OrderStatus::Rejected], true)) {
                    $order->cancelled_at = now();
                    $order->delivery_status = 'delivery_failed';
                    if (!empty($notes)) {
                        $order->cancellation_reason = $notes;
                    }
                    if ($order->delivery) {
                        $order->delivery->status = DeliveryStatus::Failed;
                        $order->delivery->save();
                    }
                }

                $order->save();

                OrderStatusLog::create([
                    'order_id' => $order->id,
                    'from_status' => $previousStatus,
                    'to_status' => $mappedStatus->value,
                    'changed_by' => $request->input('actorId') ?? $courierId ?? $order->customer_id,
                    'notes' => $notes ?: 'Statut mis à jour',
                    'created_at' => now(),
                ]);
            }
        }

        if ($courierId) {
            $driverUser = User::find($courierId);
            if ($driverUser) {
                $order->driver_id = $driverUser->id;
                $order->delivery_status = 'courier_assigned';
                $order->save();

                if ($order->delivery) {
                    $order->delivery->driver_id = $driverUser->id;
                    $order->delivery->status = DeliveryStatus::Assigned;
                    $order->delivery->save();
                }
            }
        }

        $order->load(['restaurant', 'branch', 'customer', 'items.options', 'items.menuItem', 'delivery.driver.driverProfile']);
        $formatted = $this->formatOrderRecord($order);

        return response()->json([
            'success' => true,
            'order' => $formatted,
            'data' => $formatted,
        ]);
    }

    public function track(string $token): JsonResponse
    {
        $pending = $this->readPendingOrder($token);
        if ($pending) {
            return response()->json([
                'status' => 'success',
                'data' => $pending,
                'order' => $pending,
            ]);
        }

        $order = Order::where('token', $token)
            ->orWhere('order_number', $token)
            ->with([
                'restaurant',
                'branch',
                'customer',
                'items.options',
                'items.menuItem',
                'delivery.driver.driverProfile',
            ])
            ->first();

        if (!$order) {
            return response()->json([
                'status' => 'error',
                'message' => 'Commande introuvable ou expirée',
            ], 404);
        }

        $formatted = $this->formatOrderRecord($order);

        return response()->json([
            'status' => 'success',
            'data' => $formatted,
            'order' => $formatted,
        ]);
    }

    private function resolveNearestBranchId(int $parentRestaurantId, float $lat, float $lng, string $locationText): ?int
    {
        $branches = Restaurant::where('parent_restaurant_id', $parentRestaurantId)->get();
        if ($branches->isEmpty()) {
            return null;
        }

        $cleanText = mb_strtolower(trim($locationText));
        if ($cleanText !== '') {
            foreach ($branches as $b) {
                $bHood = mb_strtolower(trim((string) ($b->neighborhood ?? '')));
                $bName = mb_strtolower(trim((string) ($b->branch_name ?? $b->name ?? '')));
                if ($bHood !== '' && (str_contains($cleanText, $bHood) || str_contains($bHood, $cleanText))) {
                    return (int) $b->id;
                }
                $tokens = array_filter(preg_split('/[\s,\-\'\(\)]+/', $bHood . ' ' . $bName), function ($w) {
                    return mb_strlen($w) >= 4 && !in_array($w, ['mcdo', 'mcdonald', 'mcdonalds', 'agadir', 'branch', 'restaurant', 'cafe', 'tacos', 'burger']);
                });
                foreach ($tokens as $tok) {
                    if (str_contains($cleanText, $tok)) {
                        return (int) $b->id;
                    }
                }
            }
        }

        $closest = null;
        $minDist = PHP_FLOAT_MAX;

        foreach ($branches as $b) {
            $bLat = (float) ($b->latitude ?? 0);
            $bLng = (float) ($b->longitude ?? 0);
            if ($bLat == 0.0 && $bLng == 0.0) {
                continue;
            }
            $dist = hypot($lat - $bLat, $lng - $bLng);
            if ($dist < $minDist) {
                $minDist = $dist;
                $closest = $b;
            }
        }

        return $closest ? (int) $closest->id : (int) $branches->first()->id;
    }

    private function resolveCustomerId(Request $request, array $data): ?int
    {
        $customerId = $data['customerId'] ?? $request->user()?->id;
        if (!empty($customerId) && is_numeric($customerId)) {
            return (int) $customerId;
        }

        if (!empty($data['customerEmail'])) {
            $id = User::where('email', strtolower(trim($data['customerEmail'])))->value('id');
            if ($id) {
                return (int) $id;
            }
        }

        if (!empty($data['customerPhone'])) {
            $cleanP = preg_replace('/[^0-9]/', '', $data['customerPhone']);
            if (strlen($cleanP) >= 8) {
                $id = User::where('phone_number', $data['customerPhone'])
                    ->orWhere('phone_number', 'like', "%{$cleanP}%")
                    ->value('id');
                if ($id) {
                    return (int) $id;
                }
            }
        }

        $rawCookie = $request->cookie('foodi_session');
        if ($rawCookie) {
            $decoded = json_decode(urldecode($rawCookie), true);
            if (!empty($decoded['id']) && is_numeric($decoded['id'])) {
                return (int) $decoded['id'];
            }
        }

        return null;
    }

    private function formatOrderRecord(Order $order): array
    {
        $branch = $order->branch ?? $order->restaurant;
        $delivery = $order->delivery;
        $driver = $delivery?->driver ?? $order->driver;
        $driverProfile = $driver?->driverProfile;

        $statusVal = $order->status instanceof \BackedEnum ? $order->status->value : (string) $order->status;
        $delivStatus = (string) ($order->delivery_status ?? '');

        $pickedUpDt = $this->parseDateSafe($order->picked_up_at);
        $driverArrivedDt = $this->parseDateSafe($order->driver_arrived_at);
        $deliveredDt = $this->parseDateSafe($order->delivered_at);
        $createdDt = $this->parseDateSafe($order->created_at) ?? now();

        if ($statusVal === 'pending') {
            $frontendStatus = 'pending_confirmation';
        } elseif ($statusVal === 'completed') {
            $frontendStatus = 'delivered';
        } elseif (in_array($statusVal, ['cancelled', 'rejected'], true)) {
            $frontendStatus = 'cancelled';
        } elseif ($pickedUpDt || $delivStatus === 'picked_up') {
            $frontendStatus = 'in_delivery';
        } elseif ($order->driver_id) {
            $frontendStatus = ($driverArrivedDt || $delivStatus === 'arrived_at_store')
                ? 'arrived_at_restaurant'
                : 'heading_to_restaurant';
        } else {
            $frontendStatus = 'searching_driver';
        }

        $statusLabels = [
            'pending_confirmation' => 'En attente de confirmation du restaurant...',
            'preparing' => 'Le restaurant prépare votre commande',
            'searching_driver' => 'Restaurant confirmé ! Recherche du livreur le plus proche...',
            'heading_to_restaurant' => 'Livreur en route vers le restaurant',
            'arrived_at_restaurant' => 'Livreur arrivé au restaurant',
            'in_delivery' => 'Commande en cours de livraison',
            'delivered' => 'Commande livrée avec succès',
            'cancelled' => 'Commande annulée',
        ];

        $vehicleLabel = $driverProfile
            ? trim("{$driverProfile->vehicle_brand} {$driverProfile->vehicle_model}")
            : null;

        return [
            'id' => $order->order_number,
            'dbId' => $order->id,
            'token' => $order->token,
            'restaurantId' => (string) $order->restaurant_id,
            'branchId' => $order->branch_id ? (string) $order->branch_id : null,
            'restaurantName' => $order->restaurant?->name ?? 'Restaurant Foodi',
            'shopBranchName' => $order->branch?->branch_name ?? $order->branch?->name ?? null,
            'restaurantLogo' => $order->restaurant?->logo_path ?? '/images/restaurants/McDonalds.png',
            'neighborhood' => $order->delivery_neighborhood ?? 'Talborjt',
            'street' => $order->delivery_street_address ?? '',
            'buildingNameNumber' => $order->delivery_building_or_apartment ?? '',
            'floorNumber' => $order->delivery_floor ?? '',
            'doorNumber' => $order->delivery_door ?? '',
            'date' => $createdDt->format('d/m/Y à H:i'),
            'deliveredAt' => $deliveredDt?->format('d/m/Y à H:i'),
            'rawStatus' => $statusVal,
            'delivery_status' => $delivStatus,
            'status' => $frontendStatus,
            'statusLabel' => $statusLabels[$frontendStatus] ?? 'En traitement',
            'cookingTime' => (int) ($order->cooking_time_minutes ?? 15),
            'travelTime' => (int) ($order->travel_time_minutes ?? 10),
            'totalTime' => (int) (($order->cooking_time_minutes ?? 15) + ($order->travel_time_minutes ?? 10)),
            'customerName' => $order->delivery_recipient_name ?? $order->customer?->name ?? 'Client Foodi',
            'customerPhone' => $order->delivery_recipient_phone ?? $order->customer?->phone_number ?? '',
            'courierId' => $driver?->id ? (string) $driver->id : null,
            'courierName' => $driver?->name,
            'courierPhone' => $driver?->phone_number,
            'courierVehicle' => $vehicleLabel ?: null,
'courierPhoto' => ($driver && $driverProfile?->avatar_path)
                ? "/api/secure/drivers/{$driver->id}/avatar"
                : '/images/ui/driver-reference.jpg',
                            'courierLat' => (float) ($driverProfile?->current_latitude ?? ($branch ? $branch->latitude - 0.005 : 30.4180)),
            'courierLng' => (float) ($driverProfile?->current_longitude ?? ($branch ? $branch->longitude + 0.004 : -9.5580)),
            'shopLat' => (float) ($branch?->latitude ?? 30.4278),
            'shopLng' => (float) ($branch?->longitude ?? -9.5981),
            'shopNeighborhood' => $branch?->neighborhood ?? 'Agadir',
            'lat' => (float) ($order->delivery_latitude ?? 30.4210),
            'lng' => (float) ($order->delivery_longitude ?? -9.5850),
            'instructions' => $order->delivery_notes ?? '',
            'pickupVerificationCode' => $order->pickup_verification_code ?? $order->pickup_code ?? $delivery?->verification_code,
            'driverArrivedAt' => $driverArrivedDt?->toISOString(),
            'paymentMethod' => 'card',
            'paymentLabel' => 'Paiement sécurisé Foodi',
            'subtotal' => (float) $order->items_subtotal,
            'deliveryFee' => (float) $order->delivery_fee,
            'smallOrderFee' => (float) $order->small_order_fee,
            'total' => (float) $order->total_amount,
            'address' => trim("{$order->delivery_neighborhood}, {$order->delivery_street_address} " . ($order->delivery_floor ? "Étage {$order->delivery_floor}" : '')),
            'items' => $order->items->map(function ($item) {
                $optionsStr = $item->options->pluck('value_name')->join(', ');
                return [
                    'name' => $item->item_name,
                    'quantity' => (int) $item->quantity,
                    'price' => (float) $item->unit_price,
                    'options' => $optionsStr ?: '',
                    'image' => $item->menuItem?->image_path ?? '/images/cuisines/bigmac.png',
                ];
            })->all(),
            'createdAt' => $createdDt->timestamp * 1000,
        ];
    }
}