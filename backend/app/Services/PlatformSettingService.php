<?php

namespace App\Services;

use App\Models\PlatformSetting;

class PlatformSettingService
{
    public const DEFAULTS = [
        'price_per_km' => 4.00,
        'min_delivery_fee' => 8.00,
        'small_order_threshold' => 50.00,
        'small_order_fee' => 5.00,
        'default_commission_rate' => 15.00,
        'service_status' => 'active',
        'support_phone' => '+212 5 28 84 92 10',
        'support_email' => 'supervision@foodi.ma',
        'currency' => 'MAD',
    ];

    public function current(): PlatformSetting
    {
        return PlatformSetting::query()->firstOrCreate(['id' => 1], self::DEFAULTS);
    }

    public function getFormatted(): array
    {
        return $this->format($this->current());
    }

    public function updateSettings(array $validated): array
    {
        $setting = $this->current();

        $fieldMap = [
            'pricePerKm' => 'price_per_km',
            'minDeliveryFee' => 'min_delivery_fee',
            'smallOrderThreshold' => 'small_order_threshold',
            'smallOrderFee' => 'small_order_fee',
            'defaultCommissionRate' => 'default_commission_rate',
            'serviceStatus' => 'service_status',
            'supportPhone' => 'support_phone',
            'supportEmail' => 'support_email',
        ];

        foreach ($fieldMap as $inputKey => $column) {
            if (array_key_exists($inputKey, $validated) && $validated[$inputKey] !== null) {
                $setting->{$column} = $validated[$inputKey];
            }
        }

        $setting->save();

        return $this->format($setting);
    }

    public function format(PlatformSetting $setting): array
    {
        return [
            'pricePerKm' => (float) $setting->price_per_km,
            'minDeliveryFee' => (float) $setting->min_delivery_fee,
            'smallOrderThreshold' => (float) $setting->small_order_threshold,
            'smallOrderFee' => (float) $setting->small_order_fee,
            'defaultCommissionRate' => (float) $setting->default_commission_rate,
            'serviceStatus' => $setting->service_status,
            'currency' => $setting->currency ?? 'MAD',
            'supportPhone' => $setting->support_phone ?? self::DEFAULTS['support_phone'],
            'supportEmail' => $setting->support_email ?? self::DEFAULTS['support_email'],
        ];
    }
}
