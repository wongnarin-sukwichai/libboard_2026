<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Controllers\HomeController;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Response;

class LoginController extends Controller
{
    /** /login = หน้าแรกที่เปิด modal เข้าสู่ระบบไว้ */
    public function show(Request $request, HomeController $home): Response
    {
        return $home->index($request, openLogin: true);
    }

    /** ช่องทางเข้าสู่ระบบที่เปิดอยู่ (แชร์ให้ modal ผ่าน Inertia) */
    public static function options(): array
    {
        return [
            'google' => filled(config('services.google.client_id')),
            'password' => self::passwordEnabled(),
        ];
    }

    public static function passwordEnabled(): bool
    {
        return (bool) config('services.password_login') || app()->isLocal();
    }

    /** login ด้วยรหัสผ่านสำรอง */
    public function store(Request $request): RedirectResponse
    {
        abort_unless(self::passwordEnabled(), 404);

        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ], [], ['email' => 'อีเมล', 'password' => 'รหัสผ่าน']);

        $key = 'login:'.strtolower($data['email']).'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['email' => 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่']);
        }

        $ok = Auth::attempt(['email' => strtolower($data['email']), 'password' => $data['password'], 'is_active' => true], true);
        if (! $ok) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['email' => 'อีเมลหรือรหัสผ่านไม่ถูกต้อง']);
        }

        RateLimiter::clear($key);
        $request->session()->regenerate();
        /** @var User $user */
        $user = Auth::user();
        $user->forceFill(['last_login_at' => now()])->save();

        return redirect()->intended($user->homePath())->with('success', "ยินดีต้อนรับ {$user->name}");
    }

    public function destroy(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/')->with('success', 'ออกจากระบบแล้ว');
    }
}
