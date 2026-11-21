<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlatformSettingController extends Controller
{
    public function index(): JsonResponse
    {
        $setting = PlatformSetting::current();

        if (!$setting) {
            return response()->json([
                'pricePerKm' => 4.0,
                'minDeliveryFee' => 8.0,
                'smallOrderThreshold' => 50.0,
                'smallOrderFee' => 5.0,
                'defaultCommissionRate' => 15.0,
                'serviceStatus' => 'active',
                'currency' => 'MAD',
                'supportPhone' => '+212 5 28 84 92 10',
                'supportEmail' => 'supervision@foodi.ma',
            ]);
        }

        return response()->json($this->formatSettings($setting));
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pricePerKm' => 'nullable|numeric|min:0',
            'minDeliveryFee' => 'nullable|numeric|min:0',
            'smallOrderThreshold' => 'nullable|numeric|min:0',
            'smallOrderFee' => 'nullable|numeric|min:0',
            'defaultCommissionRate' => 'nullable|numeric|min:0|max:100',
            'serviceStatus' => 'nullable|string|in:active,maintenance,closed',
            'supportPhone' => 'nullable|string|max:50',
            'supportEmail' => 'nullable|email|max:255',
        ]);

        $setting = PlatformSetting::current() ?? new PlatformSetting();

        if (isset($validated['pricePerKm'])) {
            $setting->price_per_km = $validated['pricePerKm'];
        }
        if (isset($validated['minDeliveryFee'])) {
            $setting->min_delivery_fee = $validated['minDeliveryFee'];
        }
        if (isset($validated['smallOrderThreshold'])) {
            $setting->small_order_threshold = $validated['smallOrderThreshold'];
        }
        if (isset($validated['smallOrderFee'])) {
            $setting->small_order_fee = $validated['smallOrderFee'];
        }
        if (isset($validated['defaultCommissionRate'])) {
            $setting->default_commission_rate = $validated['defaultCommissionRate'];
        }
        if (isset($validated['serviceStatus'])) {
            $setting->service_status = $validated['serviceStatus'];
        }
        if (isset($validated['supportPhone'])) {
            $setting->support_phone = $validated['supportPhone'];
        }
        if (isset($validated['supportEmail'])) {
            $setting->support_email = $validated['supportEmail'];
        }

        $setting->save();

        return response()->json([
            'success' => true,
            'message' => 'Paramètres enregistrés avec succès',
            'data' => $this->formatSettings($setting),
        ]);
    }

    private function formatSettings(PlatformSetting $setting): array
    {
        return [
            'pricePerKm' => (float) $setting->price_per_km,
            'minDeliveryFee' => (float) $setting->min_delivery_fee,
            'smallOrderThreshold' => (float) $setting->small_order_threshold,
            'smallOrderFee' => (float) $setting->small_order_fee,
            'defaultCommissionRate' => (float) $setting->default_commission_rate,
            'serviceStatus' => $setting->service_status,
            'currency' => $setting->currency ?? 'MAD',
            'supportPhone' => $setting->support_phone ?? '+212 5 28 84 92 10',
            'supportEmail' => $setting->support_email ?? 'supervision@foodi.ma',
        ];
    }
}