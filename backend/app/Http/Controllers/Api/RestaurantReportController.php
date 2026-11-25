<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;

class RestaurantReportController extends Controller
{
    public function exportStatisticsPdf(Request $request)
    {
        $validated = $request->validate([
            'restaurantName' => 'required|string|max:255',
            'isSiege' => 'required|boolean',
            'scopeLabel' => 'required|string|max:255',
            'periodLabel' => 'required|string|max:100',
            'totalFoodSales' => 'required|numeric',
            'orderCount' => 'required|integer',
            'avgBasket' => 'required|numeric',
            'rating' => 'nullable|numeric',
            'reviewCount' => 'required|integer',
            'branchBreakdown' => 'nullable|array',
            'recentOrders' => 'nullable|array',
        ]);

        $data = array_merge($validated, [
            'generatedAt' => now()->format('d/m/Y à H:i'),
        ]);

        $pdf = Pdf::loadView('pdf.restaurant-statistics', $data)
            ->setPaper('a4', 'portrait');

        $filename = 'rapport-foodi-' . str()->slug($validated['restaurantName']) . '-' . now()->format('Y-m-d') . '.pdf';

        return $pdf->download($filename);
    }


    public function exportReceiptPdf(Request $request)
    {
        $validated = $request->validate([
            'orderId' => 'required|string|max:100',
            'date' => 'nullable|string|max:100',
            'statusLabel' => 'nullable|string|max:100',
            'restaurantName' => 'required|string|max:255',
            'restaurantAddress' => 'nullable|string|max:255',
            'customerName' => 'nullable|string|max:255',
            'neighborhood' => 'nullable|string|max:255',
            'courierName' => 'nullable|string|max:255',
            'items' => 'required|array|min:1',
            'subtotal' => 'required|numeric',
            'deliveryFee' => 'nullable|numeric',
            'total' => 'required|numeric',
        ]);

        $data = array_merge([
            'date' => now()->format('d/m/Y H:i'),
            'statusLabel' => 'Validée',
            'restaurantAddress' => '',
            'customerName' => 'Client Foodi',
            'neighborhood' => '',
            'courierName' => '',
            'deliveryFee' => 0,
        ], $validated);

        $pdf = Pdf::loadView('pdf.order-receipt', $data)
            ->setPaper('a4', 'portrait');

        $filename = 'recu-foodi-' . str()->slug($validated['orderId']) . '.pdf';

        return $pdf->download($filename);
    }
    
}