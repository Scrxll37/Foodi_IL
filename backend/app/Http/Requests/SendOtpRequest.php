<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SendOtpRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'email' => ['nullable', 'email'],
            'new_email' => ['nullable', 'email'],
            'user_id' => ['nullable'],
            'name' => ['nullable', 'string'],
            'type' => ['nullable', 'in:email_change,register,login'],
        ];
    }
}
