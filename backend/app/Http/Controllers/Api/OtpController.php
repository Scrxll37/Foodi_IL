<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

require_once base_path('storage/EmailSender/EmailSender.php');

class OtpController extends Controller
{
    public function send(Request $request): JsonResponse
    {
        $request->validate([
            'email'     => ['nullable', 'email'],
            'new_email' => ['nullable', 'email'],
            'user_id'   => ['nullable'],
            'name'      => ['nullable', 'string'],
            'type'      => ['nullable', 'in:email_change,register,login'],
        ]);

        $isEmailChange = $request->filled('new_email') || $request->input('type') === 'email_change';
        $targetEmail = strtolower(trim($request->input('new_email') ?? $request->input('email', '')));

        if (!$targetEmail) {
            return response()->json(['success' => false, 'message' => 'Adresse e-mail requise.'], 422);
        }

        // Prevent using an email already taken by another user
        if ($isEmailChange) {
            $exists = User::where('email', $targetEmail)
                ->when($request->filled('user_id'), fn ($q) => $q->where('id', '!=', $request->input('user_id')))
                ->exists();

            if ($exists) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cette adresse e-mail est déjà utilisée par un autre compte.',
                ], 422);
            }
        }

        // 30-second cooldown per email
        $cooldownKey = 'otp_cooldown_' . sha1($targetEmail);
        if (Cache::has($cooldownKey)) {
            return response()->json([
                'success' => false,
                'message' => 'Veuillez patienter 30 secondes avant de demander un nouveau code.',
            ], 429);
        }

        // Resolve recipient display name
        $user = $request->filled('user_id') ? User::find($request->input('user_id')) : null;
        $recipientName = trim($request->input('name') ?? ($user?->name ?: 'Client Foodi'));

        $code = (string) random_int(100000, 999999);
        $cacheKey = 'otp_code_' . sha1($targetEmail);

        Cache::put($cacheKey, [
            'code'     => $code,
            'attempts' => 0,
        ], now()->addMinutes(10));

        Cache::put($cooldownKey, true, now()->addSeconds(30));

        // Call the matching method on your EmailSender class
        $mailer = new \EmailSender();
        $type = $request->input('type', $isEmailChange ? 'email_change' : 'register');

        $sent = match ($type) {
            'email_change' => $mailer->sendEmailChangeVerificationEmail($targetEmail, $recipientName, $code),
            'login'        => $mailer->sendLoginVerificationEmail($targetEmail, $recipientName, $code),
            default        => $mailer->sendVerificationEmail($targetEmail, $recipientName, $code),
        };

        if (!$sent) {
            Cache::forget($cooldownKey);
            return response()->json([
                'success' => false,
                'message' => "Échec de l'envoi de l'e-mail. Vérifiez votre configuration SMTP.",
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Code de vérification envoyé par e-mail.',
        ]);
    }

    public function verify(Request $request): JsonResponse
    {
        $request->validate([
            'email'     => ['nullable', 'email'],
            'new_email' => ['nullable', 'email'],
            'code'      => ['required', 'digits:6'],
            'user_id'   => ['nullable'],
        ]);

        $targetEmail = strtolower(trim($request->input('new_email') ?? $request->input('email', '')));
        $cacheKey = 'otp_code_' . sha1($targetEmail);
        $record = Cache::get($cacheKey);

        if (!$record) {
            return response()->json([
                'success' => false,
                'message' => 'Code expiré ou introuvable. Veuillez en demander un nouveau.',
            ], 422);
        }

        if (($record['attempts'] ?? 0) >= 5) {
            Cache::forget($cacheKey);
            return response()->json([
                'success' => false,
                'message' => 'Trop de tentatives échouées. Demandez un nouveau code.',
            ], 429);
        }

        if ((string) $record['code'] !== (string) $request->input('code')) {
            $record['attempts'] = ($record['attempts'] ?? 0) + 1;
            Cache::put($cacheKey, $record, now()->addMinutes(10));

            return response()->json([
                'success' => false,
                'message' => 'Code invalide. Vérifiez le code reçu par e-mail.',
            ], 422);
        }

        Cache::forget($cacheKey);

        if ($request->filled('user_id') && $request->filled('new_email')) {
            $user = User::find($request->input('user_id'));
            if ($user) {
                $user->email = $targetEmail;
                $user->email_verified_at = now();
                $user->save();
            }
        }

        return response()->json([
            'success' => true,
            'email'   => $targetEmail,
            'message' => 'Adresse e-mail vérifiée avec succès.',
        ]);
    }
}