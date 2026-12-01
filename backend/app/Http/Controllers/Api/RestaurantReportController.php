<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ExportApplicationPdfRequest;
use App\Http\Requests\ExportReceiptPdfRequest;
use App\Http\Requests\ExportStatisticsPdfRequest;
use Barryvdh\DomPDF\Facade\Pdf;

class RestaurantReportController extends Controller
{
    public function exportStatisticsPdf(ExportStatisticsPdfRequest $request)
    {
        $validated = $request->validated();

        $data = array_merge($validated, [
            'generatedAt' => now()->format('d/m/Y à H:i'),
        ]);

        $pdf = Pdf::loadView('pdf.restaurant-statistics', $data)
            ->setPaper('a4', 'portrait');

        $filename = 'rapport-foodi-' . str()->slug($validated['restaurantName']) . '-' . now()->format('Y-m-d') . '.pdf';

        return $pdf->download($filename);
    }

    public function exportApplicationPdf(ExportApplicationPdfRequest $request)
    {
        $validated = $request->validated();

        $logoBase64 = null;
        if (extension_loaded('gd') && file_exists(public_path('images/logo.png'))) {
            $logoBase64 = 'data:image/png;base64,' . base64_encode(file_get_contents(public_path('images/logo.png')));
        }

        $data = array_merge([
            'openingHours' => '11:00 - 23:30',
            'avgPrepMinutes' => 20,
            'ibanRib' => '',
        ], $validated, [
            'submittedAt' => now()->format('d/m/Y à H:i'),
            'logoBase64' => $logoBase64,
        ]);

        $pdf = Pdf::loadView('pdf.restaurant-application', $data)
            ->setPaper('a4', 'portrait');

        $filename = 'recepisse-foodi-' . \Illuminate\Support\Str::slug($validated['restaurantName']) . '.pdf';

        return $pdf->download($filename);
    }


    public function exportReceiptPdf(ExportReceiptPdfRequest $request)
    {
        $validated = $request->validated();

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