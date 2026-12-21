<?php

namespace App\Http\Controllers;

use App\Support\DashboardData;
use App\Support\LibRoomStats;
use Illuminate\Http\JsonResponse;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    /** หน้าแรกสาธารณะ: แดชบอร์ดโมเดลอาคาร 3D · $openLogin = เปิด modal เข้าสู่ระบบไว้ (/login) */
    public function index(bool $openLogin = false): Response
    {
        return Inertia::render('Home', [
            'dashboard' => DashboardData::current(),
            'pollSeconds' => 10,
            'openLogin' => $openLogin,
        ]);
    }

    /** ข้อมูลล่าสุดให้หน้าแรกดึงซ้ำเป็นระยะ */
    public function data(): JsonResponse
    {
        LibRoomStats::refreshIfStale();

        return response()->json(DashboardData::current())->header('Cache-Control', 'no-store');
    }
}
