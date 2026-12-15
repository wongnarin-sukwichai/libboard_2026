<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_renders_dashboard_with_data(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Home', false)
                ->has('dashboard.gate.hourly', 13)
                ->has('dashboard.rooms.list', 12)
                ->where('openLogin', false));
    }

    public function test_login_url_opens_modal_on_home(): void
    {
        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Home', false)->where('openLogin', true));
    }

    public function test_data_endpoint_returns_json(): void
    {
        $this->getJson('/data/dashboard')
            ->assertOk()
            ->assertJsonStructure(['gate' => ['in_today', 'hourly', 'by_floor'], 'circulation', 'seating', 'rooms' => ['list'], 'lab']);
    }
}
