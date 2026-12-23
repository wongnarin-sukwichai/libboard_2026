<?php

namespace App\Http\Middleware;

use App\Support\Pins;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** ข้อมูลของหน้าแรก (/data/dashboard, PIN 2C) ต้องใส่ PIN หน้าแรกหรือล็อกอินก่อน · ไม่ผ่าน = 401 (หน้าเว็บโหลดใหม่ → หน้าใส่ PIN) */
class EnsureHomeUnlocked
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(Pins::homeUnlocked($request), 401, 'กรุณาใส่ PIN หน้าแรก');

        return $next($request);
    }
}
