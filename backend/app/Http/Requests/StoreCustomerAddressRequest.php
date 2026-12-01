<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCustomerAddressRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'id' => ['nullable'],
            'user_id' => ['nullable'],
            'type' => ['nullable', 'string'],
            'neighborhood' => ['nullable', 'string'],
            'street' => ['nullable', 'string'],
            'city' => ['nullable', 'string'],
            'lat' => ['nullable', 'numeric'],
            'lng' => ['nullable', 'numeric'],
            'buildingNameNumber' => ['nullable', 'string'],
            'floorNumber' => ['nullable', 'string'],
            'doorNumber' => ['nullable', 'string'],
            'instructions' => ['nullable', 'string'],
            'isDefault' => ['nullable', 'boolean'],
        ];
    }
}
