<?php

namespace App\Services;

use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\Restaurant;

class HealthCheckService
{
    public function __construct(
        private readonly PlatformSettingService $platformSettings
    ) {}

    public function getStatus(): array
    {
        return [
            'status' => 'ok',
            'app' => 'Foodi Backend API',
            'timestamp' => now()->toISOString(),
            'database' => [
                'connected' => true,
                'tables' => [
                    'restaurants' => Restaurant::count(),
                    'orders' => Order::count(),
                    'drivers' => DriverProfile::count(),
                ],
                'settings' => $this->platformSettings->current(),
            ],
        ];
    }
}
