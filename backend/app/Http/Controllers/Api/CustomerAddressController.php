<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomerAddress;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerAddressController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $this->resolveUser($request);
        if (!$user) {
            return response()->json([
                'status' => 'success',
                'data' => [],
            ]);
        }

        $addresses = CustomerAddress::where('user_id', $user->id)
            ->orderByDesc('is_default')
            ->latest('updated_at')
            ->get()
            ->map(fn (CustomerAddress $a) => $this->formatAddress($a));

        return response()->json([
            'status' => 'success',
            'data' => $addresses,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => 'nullable',
            'user_id' => 'nullable',
            'type' => 'nullable|string',
            'neighborhood' => 'nullable|string',
            'street' => 'nullable|string',
            'city' => 'nullable|string',
            'lat' => 'nullable|numeric',
            'lng' => 'nullable|numeric',
            'buildingNameNumber' => 'nullable|string',
            'floorNumber' => 'nullable|string',
            'doorNumber' => 'nullable|string',
            'instructions' => 'nullable|string',
            'isDefault' => 'nullable|boolean',
        ]);

        $user = $this->resolveUser($request);
        if (!$user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Utilisateur non authentifié.',
            ], 401);
        }

        $userId = $user->id;
        $isDefault = !empty($validated['isDefault']) || $request->input('isDefault') === true;

        $id = $request->input('id');
        $address = null;

        if (!empty($id) && is_numeric($id)) {
            $address = CustomerAddress::where('id', (int) $id)
                ->where('user_id', $userId)
                ->first();
        }

        // Look up existing default BEFORE resetting is_default flags
        if (!$address && $isDefault) {
            $address = CustomerAddress::where('user_id', $userId)
                ->where('is_default', true)
                ->first();
        }

        if ($isDefault) {
            CustomerAddress::where('user_id', $userId)
                ->when($address, fn ($q) => $q->where('id', '!=', $address->id))
                ->update(['is_default' => false]);
        }

        $rawType = $request->input('type');
        $validType = in_array($rawType, ['apartment', 'house', 'office', 'other'], true)
            ? $rawType
            : 'apartment';

        $addressData = [
            'user_id' => $userId,
            'label' => $request->input('label') ?: 'Maison',
            'type' => $validType,
            'recipient_name' => $request->input('recipientName') ?: ($user->name ?: 'Client Foodi'),
            'recipient_phone' => $request->input('recipientPhone') ?: ($user->phone_number ?: ''),
            'neighborhood' => $request->input('neighborhood') ?: 'Talborjt',
            'street_address' => $request->input('street') ?: 'Agadir',
            'city' => $request->input('city') ?: 'Agadir',
            'latitude' => (float) ($request->input('lat') ?? 30.4278),
            'longitude' => (float) ($request->input('lng') ?? -9.5981),
            'building_or_apartment' => $request->input('buildingNameNumber') ?: '',
            'floor' => $request->input('floorNumber') ?: '',
            'door_number' => $request->input('doorNumber') ?: '',
            'delivery_instructions' => $request->input('instructions') ?: '',
            'is_default' => $isDefault,
        ];

        if ($address) {
            $address->update($addressData);
        } else {
            $address = CustomerAddress::create($addressData);
        }

        $formatted = $this->formatAddress($address);

        return response()->json([
            'status' => 'success',
            'message' => 'Adresse enregistrée avec succès dans MySQL',
            'address' => $formatted,
            'data' => $formatted,
        ], 200);
    }

    private function resolveUser(Request $request): ?User
    {
        if ($request->user()) {
            return $request->user();
        }

        $id = $request->input('user_id')
            ?? $request->query('user_id')
            ?? $request->header('X-User-Id');

        if (!empty($id) && is_numeric($id)) {
            $user = User::find((int) $id);
            if ($user) return $user;
        }

        $email = $request->input('email') ?? $request->query('email');
        if (!empty($email)) {
            $user = User::where('email', strtolower(trim($email)))->first();
            if ($user) return $user;
        }

        // Fallback: parse foodi_session cookie set by frontend
        $rawCookie = $request->cookie('foodi_session');
        if ($rawCookie) {
            $decoded = json_decode(urldecode($rawCookie), true);
            if (!empty($decoded['id']) && is_numeric($decoded['id'])) {
                return User::find((int) $decoded['id']);
            }
            if (!empty($decoded['email'])) {
                return User::where('email', strtolower(trim($decoded['email'])))->first();
            }
        }

        return null;
    }

    private function formatAddress(CustomerAddress $a): array
    {
        return [
            'id' => (string) $a->id,
            'type' => $a->type ?? 'apartment',
            'neighborhood' => $a->neighborhood ?? 'Talborjt',
            'street' => $a->street_address ?? '',
            'city' => $a->city ?? 'Agadir',
            'lat' => (float) ($a->latitude ?? 30.4278),
            'lng' => (float) ($a->longitude ?? -9.5981),
            'buildingNameNumber' => $a->building_or_apartment ?? '',
            'floorNumber' => (string) ($a->floor ?? ''),
            'doorNumber' => (string) ($a->door_number ?? ''),
            'instructions' => $a->delivery_instructions ?? '',
            'isDefault' => (bool) $a->is_default,
        ];
    }
}