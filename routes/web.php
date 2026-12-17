<?php

use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Auth\GoogleController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\DevLoginController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\SecretaryPinController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// หน้าแรกสาธารณะ: แดชบอร์ดโมเดลอาคาร 3D + ข้อมูลที่หน้าเว็บดึงซ้ำทุก ~10 วินาที
Route::get('/', [HomeController::class, 'index'])->name('home');
Route::get('/data/dashboard', [HomeController::class, 'data'])->middleware('throttle:120,1');
// หมุด 2C สำนักงานเลขานุการ: ตรวจ PIN (จำกัดครั้งใน controller)
Route::post('/secretary/pin', [SecretaryPinController::class, 'store'])->middleware('throttle:30,1');

// [DEV ONLY] URL จำลองเข้าระบบ /dev/login/admin และ /dev/login/staff (เฉพาะ APP_ENV=local) — ลบออกก่อนขึ้น host
if (app()->isLocal()) {
    Route::get('/dev/login/{role}', DevLoginController::class)->whereIn('role', ['admin', 'staff']);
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
    });
});
