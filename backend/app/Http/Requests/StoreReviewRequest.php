<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'order_id' => ['required'],
            'restaurant_rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'restaurant_comment' => ['nullable', 'string', 'max:20'],
            'driver_rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'driver_comment' => ['nullable', 'string', 'max:20'],
        ];
    }
}
