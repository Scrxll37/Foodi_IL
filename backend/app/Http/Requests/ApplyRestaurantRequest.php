<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ApplyRestaurantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:150'],
            'manager_name' => ['required', 'string', 'min:3', 'max:150'],
            'manager_cin' => ['required', 'string', 'regex:/^[A-Za-z]{1,2}\d{5,7}$/'],
            'phone_number' => ['required', 'string', 'min:9', 'max:50'],
            'manager_phone' => ['required', 'string', 'min:9', 'max:50'],
            'email' => ['required', 'email:rfc', 'max:255'],
            'address' => ['required', 'string', 'min:6', 'max:255'],
            'neighborhood' => ['required', 'string', 'min:2', 'max:100'],
            'latitude' => ['nullable', 'numeric', 'between:30.25,30.60'],
            'longitude' => ['nullable', 'numeric', 'between:-9.75,-9.40'],
            'lat' => ['nullable', 'numeric', 'between:30.25,30.60'],
            'lng' => ['nullable', 'numeric', 'between:-9.75,-9.40'],
            'cuisine' => ['required', 'string', 'min:2', 'max:100'],
            'opening_hours' => ['required', 'string', 'max:100'],
            'avg_prep_minutes' => ['required', 'integer', 'min:5', 'max:90'],
            'rc_number' => ['required', 'string', 'min:3', 'max:100'],
            'ice_number' => ['required', 'string', 'regex:/^\d{15}$/'],
            'iban_rib' => ['nullable', 'string', 'regex:/^\d{24}$/'],
            'description' => ['nullable', 'string', 'max:1000'],
            'user_id' => ['nullable'],
            'logo_path' => ['required', 'string'],
            'cover_image_path' => ['required', 'string'],
            'menu_image_path' => ['required', 'string'],
        ];
    }
}
