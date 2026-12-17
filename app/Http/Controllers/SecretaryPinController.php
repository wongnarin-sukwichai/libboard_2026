<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/**
 * หมุด 2C สำนักงานเลขานุการ (หน้าแรก): ตรวจ PIN 4 หลักกับ SECRETARY_PIN ใน .env
 * ผิดได้ 5 ครั้ง/นาที ต่อ IP · ถูกแล้วตอนนี้แจ้งให้ทราบเท่านั้น (หน้าข้อมูลการเงิน/โครงการรอออกแบบในหลังบ้าน)
 */
class SecretaryPinController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate(
            ['pin' => ['required', 'digits:4']],
            ['pin.required' => 'กรุณาใส่ PIN', 'pin.digits' => 'PIN ต้องเป็นตัวเลข 4 หลัก'],
        );

        $key = 'secretary-pin:'.$request->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            $sec = RateLimiter::availableIn($key);
            throw ValidationException::withMessages(['pin' => "ใส่ PIN ผิดหลายครั้ง กรุณารอ {$sec} วินาที"]);
        }

        $pin = (string) config('services.secretary_pin');
        if ($pin === '' || ! hash_equals($pin, $data['pin'])) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['pin' => 'PIN ไม่ถูกต้อง']);
        }

        RateLimiter::clear($key);

        return back()->with('success', 'PIN ถูกต้อง · หน้าข้อมูลสำนักงานเลขานุการกำลังออกแบบในระบบหลังบ้าน');
    }
}
