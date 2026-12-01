<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ApplyDriverRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'cin_number' => ['required', 'string', 'regex:/^[A-Za-z]{1,2}\d{5,7}$/'],
            'vehicle_type' => ['required', 'string', 'in:motorcycle'],
            'license_number' => ['required', 'string', 'min:3', 'max:50'],
            'vehicle_brand' => ['required', 'string', 'min:2', 'max:100'],
            'vehicle_model' => ['required', 'string', 'min:1', 'max:100'],
            'license_plate' => ['required', 'string', 'min:3', 'max:50'],
            'user_id' => ['nullable'],
            'phone' => ['required', 'string', 'min:9', 'max:50'],
            'full_name' => ['required', 'string', 'min:3', 'max:150'],
            'email' => ['required', 'email:rfc', 'max:255'],
            'avatar_path' => ['required', 'string'],
            'license_photo_path' => ['required', 'string'],
            'cin_photo_path' => ['required', 'string'],
            'vehicle_photo_path' => ['nullable', 'string'],
            'registration_card_path' => ['required', 'string'],
        ];
    }
}
