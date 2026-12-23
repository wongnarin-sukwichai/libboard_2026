<?php

use App\Http\Middleware\EnsureHomeUnlocked;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SignOutInactive;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

// ห้ามเขียน .env ลง environment ของโปรเซส: Apache บน Windows (XAMPP) เป็น thread ใช้ร่วมกันทุกเว็บ
// ตอน LibBoard เรียก API ของ LibRoom บนเครื่องเดียวกัน ค่า DB_DATABASE จะรั่วไปทำให้ LibRoom เปิดฐานข้อมูลผิดตัว
Illuminate\Support\Env::disablePutenv();

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            SignOutInactive::class,
            HandleInertiaRequests::class,
        ]);

        $middleware->alias([
            'role' => EnsureRole::class,
            'home.unlocked' => EnsureHomeUnlocked::class,
        ]);

        $middleware->redirectGuestsTo('/login');
        $middleware->redirectUsersTo(fn ($request) => $request->user()->homePath());
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
