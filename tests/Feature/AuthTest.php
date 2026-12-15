<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeded_admin_can_login_with_password(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->post('/login', ['email' => 'wongnarin.s@msu.ac.th', 'password' => 'w123'])
            ->assertRedirect('/admin');

        $this->assertAuthenticated();
        $this->assertSame('admin', auth()->user()->role);
    }

    public function test_wrong_password_is_rejected(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->post('/login', ['email' => 'wongnarin.s@msu.ac.th', 'password' => 'nope'])
            ->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_inactive_user_cannot_login(): void
    {
        User::factory()->inactive()->create(['email' => 'x@msu.ac.th', 'password' => 'secret']);

        $this->post('/login', ['email' => 'x@msu.ac.th', 'password' => 'secret'])->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_guest_is_sent_to_login(): void
    {
        $this->get('/admin')->assertRedirect('/login');
    }

    public function test_staff_cannot_open_admin_only_pages(): void
    {
        $staff = User::factory()->staff()->create();

        $this->actingAs($staff)->get('/admin')->assertOk();
        $this->actingAs($staff)->get('/admin/users')->assertForbidden();
    }

    public function test_google_redirect_without_config_returns_to_login(): void
    {
        config(['services.google.client_id' => null]);

        $this->get('/auth/google/redirect')->assertRedirect('/login')->assertSessionHas('error');
    }

    public function test_dev_login_route_is_not_registered_outside_local(): void
    {
        // phpunit ใช้ APP_ENV=testing → route [DEV ONLY] ต้องไม่มี
        $this->get('/dev/login/admin')->assertNotFound();
    }
}
