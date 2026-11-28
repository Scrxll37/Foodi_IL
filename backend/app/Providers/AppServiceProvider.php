<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
   
    public function register(): void
    {
        //
    }

    
    public function boot(): void
    {
         RateLimiter::for('auth', function (Request $request) {
            $email = strtolower(trim((string) $request->input('email', '')));
            $key = 'auth:' . ($email ?: 'guest') . '|' . $request->ip();

            return Limit::perMinute(5)->by($key)->response(function (Request $request, array $headers) {
                $retry = (int) ($headers['Retry-After'] ?? 60);

                return response()->json([
                    'success' => false,
                    'message' => "Trop de tentatives. Veuillez réessayer dans {$retry} secondes.",
                    'retry_after' => $retry,
                ], 429, $headers);
            });
        });

         RateLimiter::for('forgot-password', function (Request $request) {
            $email = strtolower(trim((string) $request->input('email', '')));
            $key = $email ?: $request->ip();

            return [
                Limit::perMinute(1)->by('fp-1m:' . $key)->response(function (Request $request, array $headers) {
                    $retry = (int) ($headers['Retry-After'] ?? 60);

                    return response()->json([
                        'success' => false,
                        'message' => "Veuillez patienter {$retry} secondes avant de renvoyer un e-mail.",
                        'retry_after' => $retry,
                    ], 429, $headers);
                }),
                Limit::perMinutes(15, 3)->by('fp-15m:' . $key)->response(function (Request $request, array $headers) {
                    $retry = (int) ($headers['Retry-After'] ?? 900);
                    $mins = max(1, (int) ceil($retry / 60));

                    return response()->json([
                        'success' => false,
                        'message' => "Trop de demandes d'e-mail. Réessayez dans {$mins} minute(s).",
                        'retry_after' => $retry,
                    ], 429, $headers);
                }),
            ];
        });

         RateLimiter::for('sensitive-submit', function (Request $request) {
            $key = 'submit:' . ($request->user()?->id ?: $request->ip());

            return Limit::perMinute(5)->by($key)->response(function (Request $request, array $headers) {
                $retry = (int) ($headers['Retry-After'] ?? 60);

                return response()->json([
                    'success' => false,
                    'message' => "Trop de requêtes envoyées. Patientez {$retry} secondes.",
                    'retry_after' => $retry,
                ], 429, $headers);
            });
        });
    }
}