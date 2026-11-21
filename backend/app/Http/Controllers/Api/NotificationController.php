<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $userId = $this->resolveUserId($request);

        if (!$userId) {
            return response()->json([]);
        }

        $records = DB::table('notifications')
            ->where(function ($q) use ($userId) {
                $q->where('notifiable_id', $userId)
                  ->orWhereNull('notifiable_id')
                  ->orWhere('notifiable_id', 0);
            })
            ->latest('created_at')
            ->take(30)
            ->get();

        if ($records->isEmpty()) {
            $newId = (string) Str::uuid();
            DB::table('notifications')->insert([
                'id' => $newId,
                'type' => 'App\Notifications\WelcomeNotification',
                'notifiable_type' => 'App\Models\User',
                'notifiable_id' => $userId,
                'data' => json_encode([
                    'title' => 'Bienvenue sur Foodi !',
                    'message' => "Découvrez les meilleures enseignes d'Agadir livrées chez vous en quelques clics.",
                    'type' => 'system',
                ]),
                'read_at' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $records = DB::table('notifications')->where('id', $newId)->get();
        }

        $notifications = $records->map(function ($row) {
            $data = json_decode($row->data, true) ?: [];
            $createdAt = Carbon::parse($row->created_at)->locale('fr');

            return [
                'id' => (string) $row->id,
                'title' => $data['title'] ?? 'Notification Foodi',
                'message' => $data['message'] ?? '',
                'time' => $createdAt->diffForHumans(),
                'isRead' => $row->read_at !== null,
                'type' => $data['type'] ?? 'system',
                'created_at' => $row->created_at,
            ];
        });

        return response()->json($notifications);
    }

    public function markRead(Request $request): JsonResponse
    {
        $id = $request->input('id');
        $all = (bool) $request->input('all', false);
        $userId = $this->resolveUserId($request);

        if ($all) {
            if (!$userId) {
                return response()->json(['success' => false, 'message' => 'Utilisateur non identifié'], 401);
            }

            DB::table('notifications')
                ->where(function ($q) use ($userId) {
                    $q->where('notifiable_id', $userId)
                      ->orWhereNull('notifiable_id')
                      ->orWhere('notifiable_id', 0);
                })
                ->whereNull('read_at')
                ->update(['read_at' => now()]);
        } elseif ($id) {
            DB::table('notifications')
                ->where('id', $id)
                ->when($userId, function ($q) use ($userId) {
                    $q->where(function ($sub) use ($userId) {
                        $sub->where('notifiable_id', $userId)
                            ->orWhereNull('notifiable_id')
                            ->orWhere('notifiable_id', 0);
                    });
                })
                ->update(['read_at' => now()]);
        }

        return response()->json(['success' => true, 'message' => 'Notification marquée comme lue']);
    }

    public function store(Request $request): JsonResponse
    {
        $title = $request->input('title', 'Alerte Foodi');
        $message = $request->input('message', '');
        $type = $request->input('type', 'system');
        $userId = $this->resolveUserId($request);

        if (!$userId) {
            return response()->json(['success' => false, 'message' => 'user_id requis'], 422);
        }

        $id = (string) Str::uuid();

        DB::table('notifications')->insert([
            'id' => $id,
            'type' => 'App\Notifications\GenericNotification',
            'notifiable_type' => 'App\Models\User',
            'notifiable_id' => $userId,
            'data' => json_encode([
                'title' => $title,
                'message' => $message,
                'type' => $type,
            ]),
            'read_at' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'notification' => [
                'id' => $id,
                'title' => $title,
                'message' => $message,
                'time' => "À l'instant",
                'isRead' => false,
                'type' => $type,
            ],
        ], 201);
    }

    private function resolveUserId(Request $request): ?int
    {
        if ($request->user()?->id) {
            return (int) $request->user()->id;
        }

        $id = $request->input('user_id')
            ?? $request->query('user_id')
            ?? $request->header('X-User-Id');

        if (!empty($id) && is_numeric($id)) {
            return (int) $id;
        }

        $rawCookie = $request->cookie('foodi_session');
        if ($rawCookie) {
            $decoded = json_decode(urldecode($rawCookie), true);
            if (!empty($decoded['id']) && is_numeric($decoded['id'])) {
                return (int) $decoded['id'];
            }
        }

        return null;
    }
}