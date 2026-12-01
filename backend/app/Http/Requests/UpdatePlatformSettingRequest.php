<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePlatformSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'pricePerKm' => ['nullable', 'numeric', 'min:0'],
            'minDeliveryFee' => ['nullable', 'numeric', 'min:0'],
            'smallOrderThreshold' => ['nullable', 'numeric', 'min:0'],
            'smallOrderFee' => ['nullable', 'numeric', 'min:0'],
            'defaultCommissionRate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'serviceStatus' => ['nullable', 'string', 'in:active,maintenance,closed'],
            'supportPhone' => ['nullable', 'string', 'max:50'],
            'supportEmail' => ['nullable', 'email', 'max:255'],
        ];
    }
}
