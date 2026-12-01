<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ExportReceiptPdfRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'orderId' => ['required', 'string', 'max:100'],
            'date' => ['nullable', 'string', 'max:100'],
            'statusLabel' => ['nullable', 'string', 'max:100'],
            'restaurantName' => ['required', 'string', 'max:255'],
            'restaurantAddress' => ['nullable', 'string', 'max:255'],
            'customerName' => ['nullable', 'string', 'max:255'],
            'neighborhood' => ['nullable', 'string', 'max:255'],
            'courierName' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'subtotal' => ['required', 'numeric'],
            'deliveryFee' => ['nullable', 'numeric'],
            'total' => ['required', 'numeric'],
        ];
    }
}
