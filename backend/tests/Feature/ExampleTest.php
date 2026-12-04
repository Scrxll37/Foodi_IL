<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_application_health_endpoint_returns_a_successful_response(): void
    {
        $this->getJson('/api/health')->assertOk();
    }
}
