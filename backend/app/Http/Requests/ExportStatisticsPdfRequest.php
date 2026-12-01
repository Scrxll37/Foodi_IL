<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ExportStatisticsPdfRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'restaurantName' => ['required', 'string', 'max:255'],
            'isSiege' => ['required', 'boolean'],
            'scopeLabel' => ['required', 'string', 'max:255'],
            'periodLabel' => ['required', 'string', 'max:100'],
            'totalFoodSales' => ['required', 'numeric'],
            'orderCount' => ['required', 'integer'],
            'avgBasket' => ['required', 'numeric'],
            'rating' => ['nullable', 'numeric'],
            'reviewCount' => ['required', 'integer'],
            'branchBreakdown' => ['nullable', 'array'],
            'recentOrders' => ['nullable', 'array'],
        ];
    }
}
