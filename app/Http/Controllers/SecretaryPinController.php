<?php

namespace App\Http\Controllers;

use App\Support\LibWorkStats;
use App\Support\Pins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * หมุด 2C สำนักงานเลขานุการ (หน้าแรก): ตรวจ PIN "สำนักงานเลขานุการ" ที่ตั้งในหลังบ้าน (App\Support\Pins)
 * ผิดได้ 5 ครั้ง/นาที ต่อ IP · ถูกแล้วได้คุกกี้ session (จำจนปิดเบราว์เซอร์) หน้าเว็บเปิดแผง 2C (แท็บนโยบายและแผน / บุคคล)
 * ข้อมูลในแผงส่งผ่าน personnel() หลังตรวจคุกกี้นี้เท่านั้น ห้ามใส่ใน /data/dashboard
 */
class SecretaryPinController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        Pins::verify($request, 'secretary');

        // ใช้ร่วมกัน: หมุด 2C / เมนูงานนโยบายและแผน / เมนูงานบุคคล (หน้าแรก)
        return back()->with('success', 'PIN ถูกต้อง')->withCookie(cookie(Pins::SECRETARY_COOKIE, Pins::secretaryPass(), 0));
    }

    /** ล็อกกลับ (โหมด kiosk: ไม่มีการใช้งาน 90 วิ ไม่ให้คนถัดไปเห็นข้อมูลต่อ) */
    public function lock(): JsonResponse
    {
        return response()->json(['ok' => true])->withoutCookie(Pins::SECRETARY_COOKIE);
    }

    /**
     * แท็บ "บุคคล": สถิติงานบุคคลจาก LibWork · GET /secretary/personnel?fy=2569 (ไม่ส่ง = ปีงบนี้)
     * stats null = ยังไม่ได้ตั้งค่า/ยังไม่เคยดึงได้ · ปีงบก่อนดึงไม่ได้ = 503
     */
    public function personnel(Request $request): JsonResponse
    {
        abort_unless(Pins::secretaryUnlocked($request), 401, 'กรุณาใส่ PIN สำนักงานเลขานุการ');

        $now = LibWorkStats::currentFy();
        $fy = $request->integer('fy', $now);
        abort_unless($fy <= $now && $fy > $now - LibWorkStats::YEARS, 422, 'ปีงบที่เลือกดูไม่ได้');

        if ($fy === $now) {
            return response()->json(['stats' => LibWorkStats::current()]);
        }
        $stats = LibWorkStats::history($fy);
        abort_if($stats === null, 503, 'ดึงข้อมูลจาก LibWork ไม่สำเร็จ');

        return response()->json(['stats' => $stats]);
    }
}
