<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ExportDriverApplicationPdfRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reference' => ['required', 'string', 'max:50'],
            'fullName' => ['required', 'string', 'max:150'],
            'phone' => ['required', 'string', 'max:50'],
            'email' => ['required', 'email', 'max:255'],
            'cinNumber' => ['required', 'string', 'max:30'],
            'licenseNumber' => ['required', 'string', 'max:50'],
            'vehicleBrand' => ['required', 'string', 'max:100'],
            'vehicleModel' => ['required', 'string', 'max:100'],
            'licensePlate' => ['required', 'string', 'max:50'],
        ];
    }
}
