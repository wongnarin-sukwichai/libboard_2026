<?php

use App\Http\Controllers\Admin\ConnectionController;
use App\Http\Controllers\Admin\PinController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Auth\GoogleController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\DevLoginController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\HomePinController;
use App\Http\Controllers\SecretaryPinController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// หน้าแรก: แดชบอร์ดโมเดลอาคาร 3D + ข้อมูลที่หน้าเว็บดึงซ้ำทุก ~10 วินาที
// ต้องใส่ PIN หน้าแรก (หรือล็อกอิน) ก่อน: ยังไม่ใส่ GET / = หน้าใส่ PIN, ข้อมูลตอบ 401 (home.unlocked)
Route::get('/', [HomeController::class, 'index'])->name('home');
Route::post('/home/pin', [HomePinController::class, 'store'])->middleware('throttle:30,1');
Route::middleware('home.unlocked')->group(function () {
    Route::get('/data/dashboard', [HomeController::class, 'data'])->middleware('throttle:120,1');
    // หน้าต่างสถิติ LibRoom / คอมพิวเตอร์ / ประตู: ดูเดือนก่อน ๆ (และปีก่อนของ LibRoom และประตู)
    Route::get('/data/history/{source}', [HomeController::class, 'history'])->whereIn('source', ['libroom', 'comlib', 'gate'])->middleware('throttle:30,1');
    // หมุด 2C สำนักงานเลขานุการ: ตรวจ PIN (จำกัดครั้งใน App\Support\Pins)
    Route::post('/secretary/pin', [SecretaryPinController::class, 'store'])->middleware('throttle:30,1');
    // แท็บ "บุคคล" ของ 2C (ต้องมีคุกกี้ PIN เลขานุการด้วย ตรวจใน controller)
    Route::post('/secretary/lock', [SecretaryPinController::class, 'lock']);
    Route::get('/secretary/personnel', [SecretaryPinController::class, 'personnel'])->middleware('throttle:60,1');
});

// [DEV ONLY] URL จำลองเข้าระบบ /dev/login/admin และ /dev/login/staff (เฉพาะ APP_ENV=local) — ลบออกก่อนขึ้น host
if (app()->isLocal()) {
    Route::get('/dev/login/{role}', DevLoginController::class)->whereIn('role', ['admin', 'staff']);
    // [DEV ONLY] หน้าตัวอย่างนโยบายและแผน (ข้อมูลสมมุติ · ผู้ใช้ขอ 2026-12-24) ลบพร้อม Pages/Dev/PlanPreview.vue เมื่อทำระบบจริง
    Route::get('/dev/preview/plan', fn () => Inertia::render('Dev/PlanPreview'));
    Route::get('/dev/preview/plan/overview', fn () => Inertia::render('Dev/PlanOverview'));
}

Route::middleware('guest')->group(function () {
    Route::get('/login', [LoginController::class, 'show'])->name('login');
    Route::post('/login', [LoginController::class, 'store'])->middleware('throttle:20,1');
    Route::get('/auth/google/redirect', [GoogleController::class, 'redirect'])->name('google.redirect');
    Route::get('/auth/google/callback', [GoogleController::class, 'callback']);
});

Route::middleware('auth')->group(function () {
    Route::post('/logout', [LoginController::class, 'destroy'])->name('logout');

    // หลังบ้าน: admin + staff (รายละเอียดเมนูรอคุยกับผู้ใช้)
    Route::prefix('admin')->middleware('role:admin,staff')->group(function () {
        Route::get('/', fn () => Inertia::render('Admin/Overview'));
    });

    // หลังบ้าน: admin เท่านั้น
    Route::prefix('admin')->middleware('role:admin')->group(function () {
        Route::get('/users', [UserController::class, 'index']);
        Route::post('/users', [UserController::class, 'store']);
        Route::put('/users/{user}', [UserController::class, 'update']);
        Route::post('/users/{user}/toggle', [UserController::class, 'toggle']);
        Route::get('/pins', [PinController::class, 'index']);
        Route::put('/pins/{key}', [PinController::class, 'update'])->whereIn('key', ['home', 'secretary']);
        Route::get('/connections', [ConnectionController::class, 'index']);
        Route::middleware('throttle:20,1')->group(function () {
            Route::put('/connections/{key}', [ConnectionController::class, 'update'])->whereIn('key', ['libroom', 'comlib', 'libwork', 'gate', 'etraining']);
            Route::post('/connections/{key}/refresh', [ConnectionController::class, 'refresh'])->whereIn('key', ['libroom', 'comlib', 'libwork', 'gate', 'etraining']);
            Route::put('/connections/{key}/interval', [ConnectionController::class, 'interval'])->whereIn('key', ['libroom', 'comlib', 'libwork', 'gate', 'etraining']);
            Route::put('/connections/{key}/hours', [ConnectionController::class, 'hours'])->whereIn('key', ['gate']);
        });
    });
});
