<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_can_login_and_access_profile(): void
    {
        $user = User::create([
            'name' => 'Test Client',
            'email' => 'client@foodi.test',
            'phone_number' => '+212600000001',
            'password' => Hash::make('password123'),
            'role' => UserRole::Customer,
            'status' => UserStatus::Active,
            'last_login_at' => now(),
        ]);

        $login = $this->postJson('/api/auth/login', [
            'identifier' => $user->email,
            'password' => 'password123',
        ]);

        $login->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['token', 'user']);

        $this->withToken($login->json('token'))
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', $user->email);
    }

    public function test_user_id_header_cannot_impersonate_another_user(): void
    {
        $first = User::create([
            'name' => 'First User',
            'email' => 'first@foodi.test',
            'phone_number' => '+212600000002',
            'password' => Hash::make('password123'),
            'role' => UserRole::Customer,
            'status' => UserStatus::Active,
        ]);

        $login = $this->postJson('/api/auth/login', [
            'identifier' => $first->email,
            'password' => 'password123',
        ]);

        $this->withHeaders([
            'Authorization' => 'Bearer invalid-token',
            'X-User-Id' => (string) $first->id,
        ])->getJson('/api/auth/me')->assertUnauthorized();
    }
}
