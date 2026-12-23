<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Pins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** PIN หน้าแรก: ยังไม่ใส่ = เห็นแค่หน้าใส่ PIN ไม่มีข้อมูลแดชบอร์ด */
class HomePinTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Pins::set('home', '4321');
        RateLimiter::clear('pin-home:127.0.0.1');
    }

    public function test_guest_sees_only_the_lock_page(): void
    {
        $this->get('/')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('HomeLock', false)->missing('dashboard'));
        $this->get('/login')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('HomeLock', false)->where('openLogin', true));
    }

    public function test_data_and_secretary_pin_need_home_pin(): void
    {
        $this->getJson('/data/dashboard')->assertUnauthorized();
        $this->postJson('/secretary/pin', ['pin' => '1234'])->assertUnauthorized();
    }

    public function test_correct_pin_sets_session_cookie_and_opens_home(): void
    {
        $res = $this->post('/home/pin', ['pin' => '4321'])->assertRedirect(route('home'))->assertSessionHas('success');

        $cookie = $res->getCookie(Pins::HOME_COOKIE);
        $this->assertSame(0, $cookie->getExpiresTime()); // หายเมื่อปิดเบราว์เซอร์

        $this->withCookie(Pins::HOME_COOKIE, $cookie->getValue())->get('/')
            ->assertInertia(fn (Assert $page) => $page->component('Home', false)->has('dashboard'));
    }

    public function test_wrong_pin_is_rejected_and_blocks_after_five(): void
    {
        $this->from('/')->post('/home/pin', ['pin' => '0000'])->assertSessionHasErrors(['pin' => 'PIN ไม่ถูกต้อง'])->assertCookieMissing(Pins::HOME_COOKIE);
        foreach (range(1, 4) as $i) {
            $this->from('/')->post('/home/pin', ['pin' => '0000']);
        }
        $this->from('/')->post('/home/pin', ['pin' => '4321'])->assertSessionHasErrors('pin')->assertCookieMissing(Pins::HOME_COOKIE);
    }

    public function test_json_request_used_by_lock_page(): void
    {
        // หน้าใส่ PIN ส่งด้วย fetch: ถูก = 200 + คุกกี้ (หน้าเว็บเปิด "/" เอง) · ผิด = 422 + ข้อความที่ช่อง pin
        $this->postJson('/home/pin', ['pin' => '0000'])->assertStatus(422)->assertJsonPath('errors.pin.0', 'PIN ไม่ถูกต้อง');
        $this->postJson('/home/pin', ['pin' => '4321'])->assertOk()->assertJson(['ok' => true])->assertCookie(Pins::HOME_COOKIE)->assertSessionHas('success');
    }

    public function test_secretary_pin_does_not_open_home(): void
    {
        Pins::set('secretary', '1111');

        $this->from('/')->post('/home/pin', ['pin' => '1111'])->assertSessionHasErrors('pin');
    }

    public function test_changing_pin_invalidates_old_cookie(): void
    {
        $old = Pins::homePass();
        Pins::set('home', '9999');

        $this->withCookie(Pins::HOME_COOKIE, $old)->get('/')
            ->assertInertia(fn (Assert $page) => $page->component('HomeLock', false));
    }

    public function test_logged_in_user_skips_pin(): void
    {
        $this->actingAs(User::factory()->staff()->create())->get('/')
            ->assertInertia(fn (Assert $page) => $page->component('Home', false));
    }

    public function test_unset_pin_lets_nobody_in(): void
    {
        \App\Models\Setting::query()->whereKey('pin.home')->delete();

        $this->from('/')->post('/home/pin', ['pin' => '1234'])->assertSessionHasErrors('pin');
        $this->get('/')->assertInertia(fn (Assert $page) => $page->component('HomeLock', false));
    }
}
