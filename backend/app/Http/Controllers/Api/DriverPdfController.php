<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;

class DriverPdfController extends Controller
{
    private function findOrderByAnyId(string $rawId)
    {
        $columns = Schema::getColumnListing('orders');
        $candidateCols = array_intersect($columns, [
            'id', 'order_number', 'order_code', 'token', 'tracking_token', 'reference', 'uuid'
        ]);

        $order = DB::table('orders')->where(function ($q) use ($rawId, $candidateCols) {
            foreach ($candidateCols as $col) {
                $q->orWhere($col, $rawId);
            }
        })->first();

        if ($order) {
            $this->enrichOrderDisplayFields($order, $columns);
        }

        return $order;
    }

    private function enrichOrderDisplayFields($order, array $orderColumns): void
    {
        if (empty($order->restaurant_name) && empty($order->restaurantName)) {
            if (in_array('restaurant_id', $orderColumns) && !empty($order->restaurant_id) && Schema::hasTable('restaurants')) {
                $rest = DB::table('restaurants')->where('id', $order->restaurant_id)->first();
                if ($rest) {
                    $order->restaurant_name = $rest->name ?? 'Restaurant Foodi';
                    $order->shop_neighborhood = $rest->neighborhood ?? $rest->address ?? 'Agadir';
                }
            }
        }
    }

    public function downloadReceipt(Request $request, $orderId)
    {
        $decodedId = urldecode((string) $orderId);
        $order = $this->findOrderByAnyId($decodedId);

        // Fallback to request data if order uses a virtual/prefixed ID format
        if (!$order) {
            $order = (object) [
                'id'               => $request->query('load_num', $decodedId),
                'status'           => 'delivered',
                'restaurant_name'  => $request->query('restaurant_name', 'Restaurant Foodi'),
                'shop_neighborhood'=> $request->query('restaurant_address', 'Agadir'),
                'customer_name'    => $request->query('customer_name', 'Client Foodi'),
                'delivery_address' => $request->query('customer_address', 'Agadir'),
                'delivery_fee'     => (float) $request->query('earned', 25),
                'distance_km'      => $request->query('distance', '2.5 km'),
            ];
        }

        $earned = (float) ($order->delivery_fee ?? $order->deliveryFee ?? $request->query('earned', 25));
        $baseFee = min(15.0, $earned);
        $distanceBonus = max(0.0, $earned - $baseFee);

        $dt = isset($order->created_at) ? Carbon::parse($order->created_at) : now();
        $courierName = $request->query('courier_name')
            ?? ($order->courier_name ?? $order->courierName ?? 'Coursier Foodi');

        $displayId = $request->query('load_num')
            ?: (preg_replace('/\D/', '', (string) $order->id) ?: $order->id);

        $pdf = Pdf::loadView('pdf.driver-receipt', [
            'order'         => (object) array_merge((array) $order, ['id' => $displayId]),
            'courierName'   => $courierName,
            'statusLabel'   => $request->query('status_label') ?: (($order->status === 'delivered') ? 'Livrée' : 'En transit'),
            'dateStr'       => $request->query('date_str') ?: $dt->format('d/m/Y'),
            'timeStr'       => $request->query('time_str') ?: $dt->format('H:i'),
            'distance'      => $request->query('distance') ?: (($order->distance_km ?? '2.5') . ' km'),
            'baseFee'       => $baseFee,
            'distanceBonus' => $distanceBonus,
            'earned'        => $earned,
        ]);

        return $pdf->download("Recu-Foodi-Course-{$displayId}.pdf");
    }

    public function downloadStatement(Request $request)
    {
        $userId = $request->query('user_id');
        $courierName = $request->query('courier_name', 'Coursier Foodi');
        $statusFilter = $request->query('status', 'all');
        $orderIdsParam = array_filter(explode(',', (string) $request->query('order_ids', '')));

        $columns = Schema::getColumnListing('orders');
        $idMatchCols = array_intersect($columns, ['id', 'order_number', 'order_code', 'token', 'tracking_token']);
        $driverIdCols = array_intersect($columns, ['driver_id', 'courier_id', 'assigned_driver_id', 'delivery_driver_id']);
        $driverNameCols = array_intersect($columns, ['courier_name', 'driver_name']);

        $candidateIds = [];
        if ($userId) {
            $candidateIds[] = $userId;
            if (Schema::hasTable('drivers') && Schema::hasColumn('drivers', 'user_id')) {
                $driverRow = DB::table('drivers')->where('user_id', $userId)->first();
                if ($driverRow && isset($driverRow->id)) {
                    $candidateIds[] = $driverRow->id;
                }
            }
        }
        $candidateIds = array_unique($candidateIds);

        $query = DB::table('orders')->orderByDesc('id');

        if (!empty($orderIdsParam)) {
            $query->where(function ($q) use ($orderIdsParam, $idMatchCols) {
                foreach ($idMatchCols as $col) {
                    $q->orWhereIn($col, $orderIdsParam);
                }
            });
        } else {
            $query->where(function ($q) use ($candidateIds, $courierName, $driverIdCols, $driverNameCols) {
                if (!empty($candidateIds)) {
                    foreach ($driverIdCols as $col) {
                        $q->orWhereIn($col, $candidateIds);
                    }
                }
                if ($courierName) {
                    foreach ($driverNameCols as $col) {
                        $q->orWhere($col, $courierName);
                    }
                }
            });
        }

        if ($statusFilter === 'delivered') {
            $query->where('status', 'delivered');
        } elseif ($statusFilter === 'in_transit') {
            $query->whereIn('status', ['heading_to_restaurant', 'arrived_at_restaurant', 'in_delivery']);
        }

        $orders = $query->get();
        foreach ($orders as $order) {
            $this->enrichOrderDisplayFields($order, $columns);
        }

        $totalEarned = $orders->where('status', 'delivered')->sum(function ($o) {
            return (float) ($o->delivery_fee ?? $o->deliveryFee ?? 25);
        });

        $pdf = Pdf::loadView('pdf.driver-statement', [
            'orders'      => $orders,
            'courierName' => $courierName,
            'totalEarned' => $totalEarned,
        ]);

        return $pdf->download('Releve-Revenus-Foodi-' . now()->format('Y-m-d') . '.pdf');
    }
}