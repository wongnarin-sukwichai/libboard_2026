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
        $this->unlockHome()->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Home', false)
                ->where('dashboard.gate', null) // ยังไม่ได้ตั้งระบบประตู = ไม่มีตัวเลขปลอม
                ->missing('dashboard.rooms.list')
                ->missing('dashboard.booths.list')
                ->where('openLogin', false));
    }

    public function test_login_url_opens_modal_on_home(): void
    {
        $this->unlockHome()->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Home', false)->where('openLogin', true));
    }

    public function test_data_endpoint_returns_json(): void
    {
        $this->unlockHome()->getJson('/data/dashboard')
            ->assertOk()
            ->assertJsonMissingPath('gate.by_floor')
            ->assertJsonMissingPath('isan')
            ->assertJsonPath('gate', null)
            ->assertJsonStructure(['circulation', 'carrels' => ['seats', 'hourly_in_use'], 'booths', 'nap', 'rooms', 'usage', 'lab']);
    }
}
