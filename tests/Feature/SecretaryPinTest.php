<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Support\Pins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class SecretaryPinTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->unlockHome('5555');
        Pins::set('secretary', '1234');
        RateLimiter::clear('pin-secretary:127.0.0.1');
    }

    public function test_correct_pin_flashes_success(): void
    {
        $this->from('/')->post('/secretary/pin', ['pin' => '1234'])
            ->assertRedirect('/')
            ->assertSessionHas('success')
            ->assertSessionHasNoErrors();
    }

    public function test_wrong_pin_is_rejected(): void
    {
        $this->from('/')->post('/secretary/pin', ['pin' => '9999'])
            ->assertRedirect('/')
            ->assertSessionHasErrors(['pin' => 'PIN ไม่ถูกต้อง']);
    }

    public function test_home_pin_does_not_open_secretary(): void
    {
        $this->from('/')->post('/secretary/pin', ['pin' => '5555'])->assertSessionHasErrors('pin');
    }

    public function test_pin_must_be_four_digits(): void
    {
        $this->from('/')->post('/secretary/pin', ['pin' => '12a4'])->assertSessionHasErrors('pin');
        $this->from('/')->post('/secretary/pin', ['pin' => '12345'])->assertSessionHasErrors('pin');
    }

    public function test_blocks_after_five_wrong_attempts(): void
    {
        foreach (range(1, 5) as $i) {
            $this->from('/')->post('/secretary/pin', ['pin' => '0000']);
        }

        // แม้ PIN ถูกก็ยังถูกบล็อกจนครบเวลา
        $this->from('/')->post('/secretary/pin', ['pin' => '1234'])
            ->assertSessionHasErrors('pin')
            ->assertSessionMissing('success');
    }

    public function test_unset_pin_disables_access(): void
    {
        Setting::query()->whereKey('pin.secretary')->delete();

        $this->from('/')->post('/secretary/pin', ['pin' => '1234'])->assertSessionHasErrors('pin');
    }
}
