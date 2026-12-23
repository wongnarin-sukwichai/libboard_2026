<?php

namespace Tests;

use App\Support\Pins;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /** ตั้ง PIN หน้าแรก + ใส่คุกกี้เหมือนใส่ PIN ถูกแล้ว (ต้องใช้กับ RefreshDatabase) */
    protected function unlockHome(string $pin = '1234'): static
    {
        Pins::set('home', $pin);

        return $this->withCredentials()->withCookie(Pins::HOME_COOKIE, Pins::homePass()); // withCredentials: getJson ส่งคุกกี้ด้วย
    }
}
