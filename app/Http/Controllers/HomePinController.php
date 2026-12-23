<?php

namespace App\Http\Controllers;

use App\Support\Pins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * หน้าใส่ PIN ก่อนเข้าหน้าแรก (Pages/HomeLock.vue) · ตรวจกับ PIN "หน้าแรก" ที่ตั้งในหลังบ้าน
 * ถูกแล้วให้คุกกี้แบบ session (อายุ 0 = หายเมื่อปิดเบราว์เซอร์)
 * หน้าเว็บส่งแบบ JSON (fetch) → ตอบ {ok: true} แล้วหน้าเว็บเปิด "/" เอง (ให้ loading ค้างจนหน้าแดชบอร์ดขึ้น) · ผิด = 422
 */
class HomePinController extends Controller
{
    public function store(Request $request): JsonResponse|RedirectResponse
    {
        Pins::verify($request, 'home');

        $cookie = cookie(Pins::HOME_COOKIE, Pins::homePass(), 0);
        $request->session()->flash('success', 'ยินดีต้อนรับสู่แดชบอร์ดสำนักวิทยบริการ');

        return $request->expectsJson()
            ? response()->json(['ok' => true])->withCookie($cookie)
            : redirect()->route('home')->withCookie($cookie);
    }
}
