<?php

namespace App\Http\Controllers;

use App\Support\ComLibStats;
use App\Support\DashboardData;
use App\Support\ETrainingStats;
use App\Support\GateStats;
use App\Support\LibRoomStats;
use App\Support\Pins;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    /**
     * หน้าแรก: แดชบอร์ดโมเดลอาคาร 3D · $openLogin = เปิด modal เข้าสู่ระบบไว้ (/login)
     * ยังไม่ได้ใส่ PIN หน้าแรก (และไม่ได้ล็อกอิน) = หน้าใส่ PIN (Pages/HomeLock.vue) ไม่ส่งข้อมูลแดชบอร์ดมาเลย
     */
    public function index(Request $request, bool $openLogin = false): Response
    {
        if (! Pins::homeUnlocked($request)) {
            return Inertia::render('HomeLock', ['openLogin' => $openLogin]);
        }

        return Inertia::render('Home', [
            'dashboard' => DashboardData::current(),
            'pollSeconds' => 10,
            'openLogin' => $openLogin,
            'secretaryOpen' => Pins::secretaryUnlocked($request), // ใส่ PIN 2C แล้วในเบราว์เซอร์นี้ = เปิดแผงได้เลย
        ]);
    }

    /** ข้อมูลล่าสุดให้หน้าแรกดึงซ้ำเป็นระยะ (route อยู่หลัง home.unlocked) */
    public function data(): JsonResponse
    {
        LibRoomStats::refreshIfStale();
        ComLibStats::refreshIfStale();
        GateStats::refreshIfStale();
        ETrainingStats::refreshIfStale();

        return response()->json(DashboardData::current())->header('Cache-Control', 'no-store');
    }

    /**
     * หน้าต่างสถิติดูย้อนหลัง (ผู้ใช้ตกลง 2026-12-23): GET /data/history/{libroom|comlib|gate}?month=Y-m
     * เลือกได้เฉพาะ 2 เดือนก่อนหน้า (เดือนนี้ใช้ข้อมูลใน /data/dashboard) · LibRoom และประตูดูปีก่อนได้ด้วย = ธันวาคมของปีก่อน
     */
    public function history(Request $request, string $source): JsonResponse
    {
        $now = CarbonImmutable::now()->startOfMonth();
        $allowed = [$now->subMonthNoOverflow()->format('Y-m'), $now->subMonthsNoOverflow(2)->format('Y-m')];
        if ($source === 'libroom' || $source === 'gate') {
            $allowed[] = $now->subYear()->format('Y').'-12';
        }
        $month = (string) $request->query('month');
        abort_unless(in_array($month, $allowed, true), 422, 'เลือกได้เฉพาะช่วงที่กำหนด');

        $data = match ($source) {
            'libroom' => LibRoomStats::history($month),
            'gate' => GateStats::history($month),
            default => ComLibStats::history($month),
        };
        abort_unless($data, 503, 'ดึงข้อมูลย้อนหลังไม่สำเร็จ กรุณาลองใหม่ภายหลัง');

        return response()->json($data);
    }
}
