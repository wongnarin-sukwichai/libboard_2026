<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * [DEV ONLY] URL จำลองเข้าระบบสำหรับทดสอบบนเครื่องพัฒนาเท่านั้น (APP_ENV=local)
 *   GET /dev/login/admin  → เข้าเป็น admin คนแรก (บัญชีจาก seeder)
 *   GET /dev/login/staff  → เข้าเป็น staff คนแรก (ไม่มีจะสร้าง staff@libboard.test ให้)
 * route ลงทะเบียนเฉพาะ local และ abort ซ้ำอีกชั้น — ก่อนขึ้น host ลบไฟล์นี้ + route + บล็อก DEV ONLY (ค้นคำว่า "DEV ONLY")
 */
class DevLoginController extends Controller
{
    public function __invoke(Request $request, string $role): RedirectResponse
    {
        abort_unless(app()->isLocal(), 404);

        $user = User::query()->where('role', $role)->where('is_active', true)->orderBy('id')->first()
            ?? User::query()->create([
                'name' => $role === 'admin' ? 'ผู้ดูแลทดสอบ' : 'เจ้าหน้าที่ทดสอบ',
                'email' => "{$role}@libboard.test",
                'role' => $role,
                'is_active' => true,
            ]);

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect($user->homePath())->with('success', "ทางลัดทดสอบ: เข้าสู่ระบบเป็น {$user->name} ({$role})");
    }
}
