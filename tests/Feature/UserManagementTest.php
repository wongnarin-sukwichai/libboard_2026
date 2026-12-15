<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_adds_user_with_lowercased_email(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->post('/admin/users', ['name' => 'สมชาย', 'email' => 'Somchai@MSU.ac.th', 'role' => 'staff'])
            ->assertSessionHas('success');

        $this->assertDatabaseHas('users', ['email' => 'somchai@msu.ac.th', 'role' => 'staff', 'password' => null]);
    }

    public function test_duplicate_email_is_rejected(): void
    {
        $admin = User::factory()->admin()->create(['email' => 'a@msu.ac.th']);

        $this->actingAs($admin)->post('/admin/users', ['name' => 'ซ้ำ', 'email' => 'a@msu.ac.th', 'role' => 'staff'])
            ->assertSessionHasErrors('email');
    }

    public function test_admin_cannot_demote_or_suspend_self(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->put("/admin/users/{$admin->id}", ['name' => $admin->name, 'email' => $admin->email, 'role' => 'staff'])
            ->assertSessionHas('error');
        $this->actingAs($admin)->post("/admin/users/{$admin->id}/toggle")->assertSessionHas('error');

        $this->assertSame('admin', $admin->fresh()->role);
        $this->assertTrue($admin->fresh()->is_active);
    }

    public function test_suspended_user_is_signed_out(): void
    {
        $staff = User::factory()->staff()->create();
        $this->actingAs($staff)->get('/admin')->assertOk();

        $staff->update(['is_active' => false]);
        $this->actingAs($staff)->get('/admin')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_blank_password_on_update_keeps_old_one(): void
    {
        $admin = User::factory()->admin()->create();
        $staff = User::factory()->staff()->create(['password' => 'old-pass']);
        $hash = $staff->password;

        $this->actingAs($admin)->put("/admin/users/{$staff->id}", ['name' => 'ใหม่', 'email' => $staff->email, 'role' => 'staff', 'password' => ''])
            ->assertSessionHas('success');

        $this->assertSame($hash, $staff->fresh()->password);
        $this->assertSame('ใหม่', $staff->fresh()->name);
    }
}
