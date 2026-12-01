<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ExportApplicationPdfRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reference' => ['required', 'string', 'max:100'],
            'restaurantName' => ['required', 'string', 'max:255'],
            'cuisine' => ['required', 'string', 'max:150'],
            'neighborhood' => ['required', 'string', 'max:150'],
            'address' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:50'],
            'email' => ['required', 'email', 'max:255'],
            'openingHours' => ['nullable', 'string', 'max:100'],
            'avgPrepMinutes' => ['nullable', 'integer'],
            'managerName' => ['required', 'string', 'max:255'],
            'managerCin' => ['required', 'string', 'max:50'],
            'managerPhone' => ['required', 'string', 'max:50'],
            'rcNumber' => ['required', 'string', 'max:100'],
            'iceNumber' => ['required', 'string', 'max:20'],
            'ibanRib' => ['nullable', 'string', 'max:50'],
        ];
    }
}
