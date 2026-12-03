<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\DriverProfile;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $identifier = trim((string) ($request->input('identifier') ?? $request->input('email') ?? $request->input('phone') ?? ''));
        $password = (string) $request->input('password', '');
        $otpCode = trim((string) ($request->input('otp_code') ?? $request->input('code') ?? ''));

        if (empty($identifier) || empty($password)) {
            return response()->json([
                'success' => false,
                'message' => 'Veuillez saisir votre identifiant et votre mot de passe.',
            ], 422);
        }

        $user = null;
        if (str_contains($identifier, '@')) {
            $user = User::where('email', strtolower($identifier))->first();
        } else {
            $cleanPhone = preg_replace('/[^0-9]/', '', $identifier);
            if (strlen($cleanPhone) < 8) {
                return response()->json([
                    'success' => false,
                    'message' => 'Numéro de téléphone invalide.',
                ], 422);
            }
            $user = User::where(function ($q) use ($identifier, $cleanPhone) {
                $q->where('phone_number', $identifier)
                  ->orWhere('phone_number', 'like', "%{$cleanPhone}%");
            })->first();
        }

        if (!$user || !Hash::check($password, $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Identifiant ou mot de passe incorrect.',
            ], 401);
        }

        $statusVal = $user->status instanceof \BackedEnum ? $user->status->value : (string) $user->status;
        if (in_array($statusVal, ['suspended', 'banned'], true) || !empty($user->banned_at)) {
            $msg = !empty($user->ban_reason)
                ? 'Votre compte est suspendu: ' . $user->ban_reason
                : 'Votre compte est suspendu. Veuillez contacter le support Foodi Agadir.';
            return response()->json([
                'success' => false,
                'message' => $msg,
            ], 403);
        }

        $risk = $this->calculateLoginRiskScore($request, $user);

        if ($risk['score'] >= 50) {
            if ($locked = $this->checkLockout($request, $user->email)) {
                return $locked;
            }

            if (empty($otpCode)) {
                $code = (string) random_int(100000, 999999);
                $now = now();

                DB::table('email_verification_codes')
                    ->where('email', $user->email)
                    ->whereNull('verified_at')
                    ->delete();

                DB::table('email_verification_codes')->insert([
                    'email'              => $user->email,
                    'user_id'            => $user->id,
                    'code'               => hash('sha256', $code),
                    'type'               => 'login',
                    'device_fingerprint' => $this->getDeviceFingerprint($request),
                    'attempts'           => 0,
                    'expires_at'         => $now->copy()->addMinutes(5),
                    'created_at'         => $now,
                    'updated_at'         => $now,
                ]);

                $mailer = $this->makeMailer();
                $mailer->sendLoginVerificationEmail($user->email, $user->name, $code);

                return response()->json([
                    'success'      => false,
                    'requires_otp' => true,
                    'email'        => $user->email,
                    'risk_reasons' => $risk['reasons'],
                    'message'      => in_array('inactive_30_days', $risk['reasons'], true)
                        ? 'Votre compte est inactif depuis plus de 30 jours. Saisissez le code envoyé par e-mail.'
                        : 'Nouvel appareil ou nouvelle adresse IP détectée. Saisissez le code envoyé par e-mail.',
                ], 202);
            }

            $record = DB::table('email_verification_codes')
                ->where('email', $user->email)
                ->whereNull('verified_at')
                ->where('expires_at', '>', now())
                ->orderByDesc('id')
                ->first();

            if (!$record) {
                return response()->json([
                    'success'      => false,
                    'requires_otp' => true,
                    'message'      => 'Code expiré ou introuvable. Reconnectez-vous pour recevoir un nouveau code.',
                ], 422);
            }

            $isValid = strlen($otpCode) === 6 && (
                hash_equals($record->code, hash('sha256', $otpCode)) ||
                hash_equals($record->code, $otpCode)
            );

            if (!$isValid) {
                $newAttempts = ((int) $record->attempts) + 1;
                if ($newAttempts >= 3) {
                    DB::table('email_verification_codes')->where('id', $record->id)->delete();
                    Cache::put(
                        $this->getLockoutKey($request, $user->email),
                        now()->addMinutes(10)->timestamp,
                        now()->addMinutes(10)
                    );
                    return response()->json([
                        'success' => false,
                        'locked'  => true,
                        'message' => '3 codes incorrects. Connexion bloquée pendant 10 minutes. Réessayez plus tard.',
                    ], 429);
                }

                DB::table('email_verification_codes')
                    ->where('id', $record->id)
                    ->update(['attempts' => $newAttempts, 'updated_at' => now()]);

                $remaining = 3 - $newAttempts;
                return response()->json([
                    'success'            => false,
                    'requires_otp'       => true,
                    'attempts_remaining' => $remaining,
                    'message'            => "Code de sécurité incorrect. Il vous reste {$remaining} essai(s).",
                ], 422);
            }

            DB::table('email_verification_codes')
                ->where('id', $record->id)
                ->update(['verified_at' => now(), 'updated_at' => now()]);
        }

        $user->last_login_at = now();
        $user->last_login_ip = (string) $request->ip();
        $user->last_device_fingerprint = $this->getDeviceFingerprint($request);

        $currentRole = $user->role instanceof \BackedEnum ? $user->role->value : (string) $user->role;

        if ($currentRole === UserRole::Customer->value) {
            $hasApprovedDriver = DriverProfile::where('user_id', $user->id)
                ->where('approval_status', 'approved')
                ->exists();
            if ($hasApprovedDriver) {
                $user->role = UserRole::Driver;
            } else {
                $hasManagedRestau = Schema::hasTable('restaurant_managers') && DB::table('restaurant_managers')
                    ->join('restaurants', 'restaurants.id', '=', 'restaurant_managers.restaurant_id')
                    ->where('restaurant_managers.user_id', $user->id)
                    ->where('restaurants.approval_status', 'approved')
                    ->where('restaurants.status', 'active')
                    ->exists();

                $hasApprovedRestau = $hasManagedRestau || Restaurant::where('created_by', $user->id)
                    ->where('approval_status', 'approved')
                    ->where('status', 'active')
                    ->exists();

                if ($hasApprovedRestau) {
                    $user->role = UserRole::RestaurantManager;
                }
            }
        }

        $user->save();

        $token = 'tok_' . Str::random(40);
        $serializedUser = $this->serializeUser($user);

        $userRestaurant = null;
        if (!empty($serializedUser['restaurantId'])) {
            $userRestaurant = Restaurant::find($serializedUser['restaurantId']);
        }
        if (!$userRestaurant) {
            $userRestaurant = Restaurant::where('created_by', $user->id)->first();
        }

        $restaurantData = null;
        if ($userRestaurant) {
            $restaurantData = [
                'id'              => (string) $userRestaurant->id,
                'name'            => $userRestaurant->name,
                'slug'            => $userRestaurant->slug,
                'approval_status' => $userRestaurant->approval_status,
                'status'          => $userRestaurant->status,
                'logo'            => $userRestaurant->logo_path,
                'cover'           => $userRestaurant->cover_image_path,
            ];
        }

        return response()->json([
            'success'    => true,
            'message'    => 'Connexion réussie',
            'token'      => $token,
            'user'       => $serializedUser,
            'restaurant' => $restaurantData,
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $name = trim((string) $request->input('name', ''));
        $email = strtolower(trim((string) $request->input('email', '')));
        $phone = trim((string) ($request->input('phone') ?? $request->input('phone_number') ?? ''));
        $password = (string) $request->input('password', '');
        $code = trim((string) $request->input('code', ''));

        if ($locked = $this->checkLockout($request, $email)) {
            return $locked;
        }

        if (strlen($name) < 3 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
            return response()->json(['success' => false, 'message' => 'Informations invalides.'], 422);
        }

        if (User::where('email', $email)->exists()) {
            return response()->json(['success' => false, 'message' => 'Cette adresse email est déjà utilisée.'], 422);
        }

        $record = DB::table('email_verification_codes')
            ->where('email', $email)
            ->whereNull('verified_at')
            ->where('expires_at', '>', now())
            ->orderByDesc('id')
            ->first();

        if (!$record) {
            return response()->json([
                'success' => false,
                'message' => 'Code expiré ou introuvable. Veuillez demander un nouveau code.',
            ], 422);
        }

        $inputHash = hash('sha256', $code);
        $isValid = strlen($code) === 6 && (hash_equals($record->code, $inputHash) || hash_equals($record->code, $code));

        if (!$isValid) {
            $newAttempts = ((int) $record->attempts) + 1;

            if ($newAttempts >= 3) {
                DB::table('email_verification_codes')->where('id', $record->id)->delete();
                Cache::put(
                    $this->getLockoutKey($request, $email),
                    now()->addMinutes(10)->timestamp,
                    now()->addMinutes(10)
                );

                return response()->json([
                    'success' => false,
                    'locked'  => true,
                    'message' => '3 codes incorrects. Création de compte bloquée pendant 10 minutes. Réessayez plus tard.',
                ], 429);
            }

            DB::table('email_verification_codes')
                ->where('id', $record->id)
                ->update(['attempts' => $newAttempts, 'updated_at' => now()]);

            $remaining = 3 - $newAttempts;
            return response()->json([
                'success'            => false,
                'attempts_remaining' => $remaining,
                'message'            => "Code incorrect. Il vous reste {$remaining} essai(s).",
            ], 422);
        }

        DB::table('email_verification_codes')
            ->where('id', $record->id)
            ->update(['verified_at' => now(), 'updated_at' => now()]);

        $user = User::create([
            'name'                    => $name,
            'email'                   => $email,
            'phone_number'            => $phone ?: ('+212 6 ' . mt_rand(10, 99) . ' ' . mt_rand(10, 99) . ' ' . mt_rand(10, 99)),
            'password'                => Hash::make($password),
            'role'                    => UserRole::Customer,
            'status'                  => UserStatus::Active,
            'email_verified_at'       => now(),
            'last_login_at'           => now(),
            'last_login_ip'           => (string) $request->ip(),
            'last_device_fingerprint' => $this->getDeviceFingerprint($request),
        ]);

        try {
            DB::table('notifications')->insert([
                'id'              => (string) Str::uuid(),
                'type'            => 'App\Notifications\WelcomeNotification',
                'notifiable_type' => 'App\Models\User',
                'notifiable_id'   => $user->id,
                'data'            => json_encode([
                    'title'   => 'Bienvenue sur Foodi !',
                    'message' => "Bonjour {$name}, votre compte client a été créé avec succès sur Foodi Agadir !",
                    'type'    => 'system',
                ]),
                'read_at'    => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (\Throwable $e) {}

        return response()->json([
            'success' => true,
            'message' => 'Compte créé avec succès',
            'token'   => 'tok_' . Str::random(40),
            'user'    => $this->serializeUser($user),
        ], 201);
    }

    public function sendEmailOtp(Request $request): JsonResponse
    {
        $targetEmail = strtolower(trim((string) ($request->input('new_email') ?? $request->input('email') ?? '')));
        if (empty($targetEmail) || !filter_var($targetEmail, FILTER_VALIDATE_EMAIL)) {
            return response()->json(['success' => false, 'message' => 'Adresse e-mail invalide.'], 422);
        }

        if ($locked = $this->checkLockout($request, $targetEmail)) {
            return $locked;
        }

        $type = $request->input('type', $request->filled('new_email') ? 'email_change' : 'register');

        if (in_array($type, ['register', 'email_change'], true)) {
            $exists = User::where('email', $targetEmail)
                ->when($request->filled('user_id'), fn ($q) => $q->where('id', '!=', $request->input('user_id')))
                ->exists();

            if ($exists) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cette adresse e-mail est déjà utilisée par un compte.',
                ], 422);
            }
        }

        $user = $request->filled('user_id') ? User::find($request->input('user_id')) : null;
        $recipientName = trim((string) ($request->input('name') ?? ($user?->name ?: 'Client Foodi')));
        $code = (string) random_int(100000, 999999);
        $now = now();

        DB::table('email_verification_codes')
            ->where('email', $targetEmail)
            ->whereNull('verified_at')
            ->delete();

        DB::table('email_verification_codes')->insert([
            'email'              => $targetEmail,
            'user_id'            => $user?->id,
            'code'               => hash('sha256', $code),
            'type'               => $type === 'register' ? 'registration' : $type,
            'device_fingerprint' => $this->getDeviceFingerprint($request),
            'attempts'           => 0,
            'expires_at'         => $now->copy()->addMinutes(5),
            'created_at'         => $now,
            'updated_at'         => $now,
        ]);

        $mailer = $this->makeMailer();
        $sent = match ($type) {
            'email_change' => $mailer->sendEmailChangeVerificationEmail($targetEmail, $recipientName, $code),
            'login'        => $mailer->sendLoginVerificationEmail($targetEmail, $recipientName, $code),
            default        => $mailer->sendVerificationEmail($targetEmail, $recipientName, $code),
        };

        if (!$sent) {
            return response()->json(['success' => false, 'message' => 'Erreur SMTP : ' . $mailer->getLastError()], 500);
        }

        return response()->json(['success' => true, 'message' => 'Code de vérification envoyé par e-mail.']);
    }

    public function verifyEmailOtp(Request $request): JsonResponse
    {
        $targetEmail = strtolower(trim((string) ($request->input('new_email') ?? $request->input('email') ?? '')));
        $code = trim((string) $request->input('code', ''));

        if (empty($targetEmail) || !filter_var($targetEmail, FILTER_VALIDATE_EMAIL)) {
            return response()->json(['success' => false, 'message' => 'Adresse email manquante ou invalide.'], 422);
        }

        if ($locked = $this->checkLockout($request, $targetEmail)) {
            return $locked;
        }

        if (strlen($code) !== 6) {
            return response()->json(['success' => false, 'message' => 'Veuillez saisir le code complet à 6 chiffres.'], 422);
        }

        $record = DB::table('email_verification_codes')
            ->where('email', $targetEmail)
            ->whereNull('verified_at')
            ->where('expires_at', '>', now())
            ->orderByDesc('id')
            ->first();

        if (!$record) {
            return response()->json([
                'success' => false,
                'message' => 'Le code de vérification a expiré ou est invalide. Veuillez renvoyer un nouveau code.',
            ], 422);
        }

        $inputHash = hash('sha256', $code);
        $isMatch = hash_equals($record->code, $inputHash) || hash_equals($record->code, $code);

        if (!$isMatch) {
            $newAttempts = ((int) $record->attempts) + 1;

            if ($newAttempts >= 3) {
                DB::table('email_verification_codes')->where('id', $record->id)->delete();
                Cache::put(
                    $this->getLockoutKey($request, $targetEmail),
                    now()->addMinutes(10)->timestamp,
                    now()->addMinutes(10)
                );

                return response()->json([
                    'success' => false,
                    'locked'  => true,
                    'message' => '3 codes incorrects. Action bloquée pendant 10 minutes. Réessayez plus tard.',
                ], 429);
            }

            DB::table('email_verification_codes')
                ->where('id', $record->id)
                ->update(['attempts' => $newAttempts, 'updated_at' => now()]);

            $remaining = 3 - $newAttempts;
            return response()->json([
                'success'            => false,
                'attempts_remaining' => $remaining,
                'message'            => "Code incorrect. Il vous reste {$remaining} essai(s).",
            ], 422);
        }

        DB::table('email_verification_codes')
            ->where('id', $record->id)
            ->update(['verified_at' => now(), 'updated_at' => now()]);

        $userId = $request->input('user_id');
        $user = $userId ? User::find($userId) : null;
        if (!$user && $request->filled('current_email')) {
            $user = User::where('email', strtolower(trim((string) $request->input('current_email'))))->first();
        }

        if ($user) {
            $user->email = $targetEmail;
            $user->email_verified_at = now();
            $user->save();
        }

        return response()->json([
            'success' => true,
            'message' => 'Adresse e-mail vérifiée et mise à jour avec succès.',
            'user'    => $user ? $this->serializeUser($user) : null,
        ]);
    }

    public function sendPasswordResetLink(Request $request): JsonResponse
    {
        $email = strtolower(trim((string) $request->input('email', '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return response()->json(['success' => false, 'message' => 'Adresse e-mail invalide.'], 422);
        }

        if ($locked = $this->checkLockout($request, $email)) {
            return $locked;
        }

        $user = User::where('email', $email)->first();

        if ($user) {
            $plainToken = Str::random(64);
            $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:3000'), '/');
            $resetLink = "{$frontendUrl}/reset-password?token={$plainToken}&email=" . urlencode($email);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $email],
                [
                    'token'              => hash('sha256', $plainToken),
                    'ip_address'         => (string) $request->ip(),
                    'device_fingerprint' => $this->getDeviceFingerprint($request),
                    'expires_at'         => now()->addMinutes(5),
                    'created_at'         => now(),
                ]
            );

            $mailer = $this->makeMailer();
            $mailer->sendPasswordResetEmail($email, $user->name, $resetLink);
        }

        return response()->json([
            'success' => true,
            'message' => 'Si un compte existe avec cet e-mail, un lien de réinitialisation valide 5 minutes a été envoyé.',
        ]);
    }

    public function resetPasswordWithToken(Request $request): JsonResponse
    {
        $email = strtolower(trim((string) $request->input('email', '')));
        $token = trim((string) $request->input('token', ''));
        $newPassword = (string) $request->input('password', '');

        if (strlen($newPassword) < 6) {
            return response()->json(['success' => false, 'message' => 'Le mot de passe doit comporter au moins 6 caractères.'], 422);
        }

        $row = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (!$row || Carbon::parse($row->expires_at)->isPast()) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();
            return response()->json([
                'success' => false,
                'message' => 'Ce lien de réinitialisation a expiré (validité 5 minutes) ou a déjà été utilisé.',
            ], 422);
        }

        if (!hash_equals($row->token, hash('sha256', $token))) {
            return response()->json(['success' => false, 'message' => 'Lien de réinitialisation invalide.'], 422);
        }

        $user = User::where('email', $email)->first();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur introuvable.'], 404);
        }

        $user->password = Hash::make($newPassword);
        $user->last_login_ip = (string) $request->ip();
        $user->last_device_fingerprint = $this->getDeviceFingerprint($request);
        $user->save();

        DB::table('password_reset_tokens')->where('email', $email)->delete();

        return response()->json([
            'success' => true,
            'message' => 'Mot de passe réinitialisé avec succès. Vous pouvez maintenant vous connecter.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $id = $request->user()?->id ?? $request->query('id') ?? $request->header('X-User-Id');
        $user = $id ? User::find($id) : null;

        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur introuvable'], 404);
        }

        return response()->json([
            'success' => true,
            'user'    => $this->serializeUser($user),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $id = $request->input('id');
        $user = null;

        if ($id && is_numeric($id)) {
            $user = User::find($id);
        }
        if (!$user && $request->filled('current_email')) {
            $user = User::where('email', strtolower(trim((string) $request->input('current_email'))))->first();
        }
        if (!$user && $request->filled('old_email')) {
            $user = User::where('email', strtolower(trim((string) $request->input('old_email'))))->first();
        }
        if (!$user && $request->filled('email')) {
            $user = User::where('email', strtolower(trim((string) $request->input('email'))))->first();
        }
        if (!$user && $request->filled('current_phone')) {
            $cleanP = preg_replace('/[^0-9]/', '', (string) $request->input('current_phone'));
            if (strlen($cleanP) >= 8) {
                $user = User::where('phone_number', trim((string) $request->input('current_phone')))
                    ->orWhere('phone_number', 'like', "%{$cleanP}%")
                    ->first();
            }
        }
        if (!$user && $request->filled('phone')) {
            $cleanP = preg_replace('/[^0-9]/', '', (string) $request->input('phone'));
            if (strlen($cleanP) >= 8) {
                $user = User::where('phone_number', trim((string) $request->input('phone')))
                    ->orWhere('phone_number', 'like', "%{$cleanP}%")
                    ->first();
            }
        }
        if (!$user && $request->user()) {
            $user = $request->user();
        }

        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur non trouvé'], 404);
        }

        if ($request->filled('name') && strlen(trim((string) $request->input('name'))) >= 2) {
            $user->name = trim((string) $request->input('name'));
        }

        if ($request->filled('new_email')) {
            $newEmail = strtolower(trim((string) $request->input('new_email')));
            $existing = User::where('email', $newEmail)->where('id', '!=', $user->id)->first();
            if ($existing) {
                return response()->json(['success' => false, 'message' => 'Cette adresse e-mail est déjà utilisée.'], 422);
            }
            $user->email = $newEmail;
        } elseif ($request->filled('email')) {
            $targetEmail = strtolower(trim((string) $request->input('email')));
            if ($targetEmail !== strtolower($user->email)) {
                $existing = User::where('email', $targetEmail)->where('id', '!=', $user->id)->first();
                if ($existing) {
                    return response()->json(['success' => false, 'message' => 'Cette adresse e-mail est déjà utilisée.'], 422);
                }
                $user->email = $targetEmail;
            }
        }

        if ($request->filled('phone')) {
            $user->phone_number = trim((string) $request->input('phone'));
        } elseif ($request->filled('phone_number')) {
            $user->phone_number = trim((string) $request->input('phone_number'));
        }

        if ($request->filled('password') && strlen((string) $request->input('password')) >= 6) {
            $user->password = Hash::make((string) $request->input('password'));
        }

        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Profil mis à jour avec succès dans MySQL',
            'user'    => $this->serializeUser($user),
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $email = strtolower(trim((string) ($request->input('email') ?? '')));
        $id = $request->input('id') ?? $request->input('user_id');

        $user = $id ? User::find($id) : null;
        if (!$user && !empty($email)) {
            $user = User::where('email', $email)->first();
        }
        if (!$user && $request->user()) {
            $user = $request->user();
        }

        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Utilisateur introuvable.'], 404);
        }

        $currentPassword = (string) ($request->input('currentPassword') ?? $request->input('current_password') ?? '');
        $newPassword = (string) ($request->input('newPassword') ?? $request->input('new_password') ?? $request->input('password') ?? '');

        if (!empty($currentPassword) && !Hash::check($currentPassword, $user->password)) {
            return response()->json(['success' => false, 'message' => 'Le mot de passe actuel est incorrect.'], 422);
        }

        if (strlen($newPassword) < 6) {
            return response()->json(['success' => false, 'message' => 'Le nouveau mot de passe doit comporter au moins 6 caractères.'], 422);
        }

        $user->password = Hash::make($newPassword);
        $user->save();

        return response()->json(['success' => true, 'message' => 'Mot de passe mis à jour avec succès.']);
    }

    private function makeMailer(): \EmailSender
    {
        $senderFile = file_exists(base_path('storage/EmailSender/EmailSender.php'))
            ? base_path('storage/EmailSender/EmailSender.php')
            : base_path('storage/EmailSender.php');
        require_once $senderFile;

        return new \EmailSender();
    }

    private function getDeviceFingerprint(Request $request): string
    {
        $clientFp = (string) ($request->header('X-Device-Fingerprint') ?? $request->input('device_fingerprint', ''));
        $ua = (string) $request->userAgent();
        return hash('sha256', $clientFp . '|' . $ua);
    }

    private function getLockoutKey(Request $request, string $email): string
    {
        $ip = (string) $request->ip();
        $fp = $this->getDeviceFingerprint($request);
        return 'otp_lockout_' . hash('sha256', strtolower(trim($email)) . '|' . $ip . '|' . $fp);
    }

    private function checkLockout(Request $request, string $email): ?JsonResponse
    {
        $lockKey = $this->getLockoutKey($request, $email);
        $lockedUntil = Cache::get($lockKey);

        if ($lockedUntil && now()->timestamp < $lockedUntil) {
            $minutesLeft = max(1, (int) ceil(($lockedUntil - now()->timestamp) / 60));
            return response()->json([
                'success'     => false,
                'locked'      => true,
                'retry_after' => $lockedUntil - now()->timestamp,
                'message'     => "Trop de tentatives échouées. Réessayez plus tard (dans {$minutesLeft} min).",
            ], 429);
        }

        return null;
    }

    private function calculateLoginRiskScore(Request $request, User $user): array
    {
        $score = 0;
        $reasons = [];

        if (!$user->last_login_at || Carbon::parse($user->last_login_at)->lt(now()->subDays(30))) {
            $score += 60;
            $reasons[] = 'inactive_30_days';
        }

        $currentIp = (string) $request->ip();
        if (!empty($user->last_login_ip) && $user->last_login_ip !== $currentIp) {
            $score += 30;
            $reasons[] = 'new_ip';
        }

        $currentFp = $this->getDeviceFingerprint($request);
        if (!empty($user->last_device_fingerprint) && !hash_equals($user->last_device_fingerprint, $currentFp)) {
            $score += 35;
            $reasons[] = 'new_device';
        }

        return ['score' => $score, 'reasons' => $reasons];
    }

    private function serializeUser(User $user): array
    {
        $hasAddress = false;
        if (Schema::hasTable('customer_addresses')) {
            $hasAddress = DB::table('customer_addresses')
                ->where('user_id', $user->id)
                ->exists();
        }

        $restaurantId = null;
        $branchId = null;
        $restaurantSlug = null;

        if (Schema::hasTable('restaurant_managers')) {
            $managed = DB::table('restaurant_managers')
                ->join('restaurants', 'restaurants.id', '=', 'restaurant_managers.restaurant_id')
                ->where('restaurant_managers.user_id', $user->id)
                ->whereNull('restaurants.deleted_at')
                ->select(
                    'restaurants.id',
                    'restaurants.parent_restaurant_id',
                    'restaurants.slug'
                )
                ->first();

            if ($managed) {
                $restaurantId = (string) ($managed->parent_restaurant_id ?? $managed->id);
                $branchId = $managed->parent_restaurant_id ? (string) $managed->id : null;
                $restaurantSlug = $managed->slug;
            }
        }

        if (!$restaurantId) {
            $owned = Restaurant::where('created_by', $user->id)->first();
            if ($owned) {
                $restaurantId = (string) ($owned->parent_restaurant_id ?? $owned->id);
                $branchId = $owned->parent_restaurant_id ? (string) $owned->id : null;
                $restaurantSlug = $owned->slug;
            }
        }

        $role = $this->formatFrontendRole($user->role);
        $driverRating = null;
        $driverTotalRatings = 0;

        if ($role === 'driver') {
            $driverProfile = DriverProfile::where('user_id', $user->id)->first();
            if ($driverProfile) {
                $driverRating = $driverProfile->rating_cache !== null
                    ? (float) $driverProfile->rating_cache
                    : null;
                $driverTotalRatings = (int) ($driverProfile->total_ratings ?? 0);
            }
        }

        return [
            'id'             => (string) $user->id,
            'name'           => $user->name,
            'email'          => $user->email,
            'phone'          => $user->phone_number,
            'role'           => $role,
            'status'         => $user->status instanceof \BackedEnum ? $user->status->value : (string) $user->status,
            'avatar_url'     => $user->avatar_url,
            'hasAddress'     => $hasAddress,
            'restaurantId'   => $restaurantId,
            'restaurant_id'  => $restaurantId,
            'branchId'       => $branchId,
            'branch_id'      => $branchId,
            'restaurantSlug' => $restaurantSlug,
            'rating'         => $driverRating,
            'rating_cache'   => $driverRating,
            'total_ratings'  => $driverTotalRatings,
            'isLoggedIn'     => true,
        ];
    }

    private function formatFrontendRole(mixed $role): string
    {
        $roleStr = $role instanceof \BackedEnum ? $role->value : (string) $role;

        return match ($roleStr) {
            'admin' => 'admin',
            'restaurant_manager', 'restaurant' => 'restaurant',
            'driver' => 'driver',
            default => 'client',
        };
    }
}