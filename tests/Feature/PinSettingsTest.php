<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Pins;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** หลังบ้าน "ตั้งค่า PIN" (admin เท่านั้น) */
class PinSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeder_sets_default_without_overwriting(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->assertSame('1234', Pins::get('home'));
        $this->assertSame('1234', Pins::get('secretary'));

        Pins::set('home', '8888');
        $this->seed(DatabaseSeeder::class);
        $this->assertSame('8888', Pins::get('home'));
    }

    public function test_pin_is_stored_encrypted(): void
    {
        Pins::set('home', '8888');

        $this->assertNotSame('8888', DB::table('settings')->where('key', 'pin.home')->value('value'));
    }

    public function test_admin_sees_and_changes_pins(): void
    {
        $admin = User::factory()->admin()->create(['name' => 'ผู้ดูแล']);
        Pins::set('home', '1234');

        $this->actingAs($admin)->get('/admin/pins')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Admin/Pins')->where('pins.0.key', 'home')->where('pins.0.value', '1234'));

        $this->actingAs($admin)->from('/admin/pins')->put('/admin/pins/home', ['pin' => '2468', 'pin_confirmation' => '2468'])
            ->assertRedirect('/admin/pins')->assertSessionHas('success');
        $this->assertSame('2468', Pins::get('home'));
        $this->assertSame($admin->id, Pins::setting('home')->updated_by);
    }

    public function test_validation(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->put('/admin/pins/home', ['pin' => '2468', 'pin_confirmation' => '1357'])->assertSessionHasErrors('pin');
        $this->actingAs($admin)->put('/admin/pins/home', ['pin' => '12a4', 'pin_confirmation' => '12a4'])->assertSessionHasErrors('pin');
        $this->actingAs($admin)->put('/admin/pins/other', ['pin' => '1234', 'pin_confirmation' => '1234'])->assertNotFound();
    }

    public function test_staff_cannot_manage_pins(): void
    {
        $staff = User::factory()->staff()->create();

        $this->actingAs($staff)->get('/admin/pins')->assertForbidden();
        $this->actingAs($staff)->put('/admin/pins/home', ['pin' => '1111', 'pin_confirmation' => '1111'])->assertForbidden();
    }
}
