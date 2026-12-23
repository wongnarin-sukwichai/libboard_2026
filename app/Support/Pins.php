<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * PIN 4 หลักที่ admin ตั้งในหลังบ้าน (หน้า "ตั้งค่า PIN") เก็บในตาราง settings แบบเข้ารหัส
 * - home      = เข้าชมหน้าแรก (นโยบายไม่เผยแพร่แดชบอร์ดสาธารณะ 2026-12-23) · ผู้ที่ล็อกอินอยู่ข้ามได้
 *               ถูกแล้วจำในคุกกี้แบบ session (หายเมื่อปิดเบราว์เซอร์) ค่าในคุกกี้ผูกกับ PIN → เปลี่ยน PIN แล้วทุกเครื่องต้องใส่ใหม่
 * - secretary = แผง 2C สำนักงานเลขานุการ (ใส่ทุกครั้งที่เปิดแผง)
 * ยังไม่ได้ตั้ง = ไม่มีใครใส่ผ่าน · seeder ตั้งค่าเริ่มต้น 1234 (ต้องเปลี่ยนก่อนใช้จริง)
 */
class Pins
{
    public const LABELS = [
        'home' => 'หน้าแรก (เข้าชมแดชบอร์ด)',
        'secretary' => 'สำนักงานเลขานุการ (หมุด 2C)',
    ];

    public const DEFAULT = '1234';

    public const HOME_COOKIE = 'libboard_pass';

    /** คุกกี้หลังใส่ PIN เลขานุการถูก (แบบ session: ปิดเบราว์เซอร์แล้วต้องใส่ใหม่ · ผู้ใช้ตกลง 2026-12-23) · ล็อกอินก็ไม่ข้าม */
    public const SECRETARY_COOKIE = 'libboard_sec';

    public static function setting(string $key): ?Setting
    {
        return Setting::query()->with('editor:id,name')->find("pin.$key");
    }

    public static function get(string $key): ?string
    {
        try {
            return self::setting($key)?->value;
        } catch (Throwable) {
            return null; // ถอดรหัสไม่ได้ (APP_KEY เปลี่ยน) = ถือว่ายังไม่ได้ตั้ง
        }
    }

    public static function set(string $key, string $pin, ?User $by = null): void
    {
        Setting::query()->updateOrCreate(['key' => "pin.$key"], ['value' => $pin, 'updated_by' => $by?->id]);
    }

    /** ตั้งค่าเริ่มต้นเฉพาะคีย์ที่ยังไม่มี (seeder รันซ้ำแล้วไม่ทับ PIN ที่ admin ตั้งไว้) */
    public static function seedDefaults(): void
    {
        foreach (array_keys(self::LABELS) as $key) {
            Setting::query()->firstOrCreate(['key' => "pin.$key"], ['value' => self::DEFAULT]);
        }
    }

    /** ตรวจ PIN · ผิดได้ 5 ครั้ง/นาที ต่อ IP ต่อคีย์ · ไม่ผ่าน = ValidationException ที่ช่อง pin */
    public static function verify(Request $request, string $key): void
    {
        $data = $request->validate(
            ['pin' => ['required', 'digits:4']],
            ['pin.required' => 'กรุณาใส่ PIN', 'pin.digits' => 'PIN ต้องเป็นตัวเลข 4 หลัก'],
        );

        $limit = "pin-$key:".$request->ip();
        if (RateLimiter::tooManyAttempts($limit, 5)) {
            $sec = RateLimiter::availableIn($limit);
            throw ValidationException::withMessages(['pin' => "ใส่ PIN ผิดหลายครั้ง กรุณารอ {$sec} วินาที"]);
        }

        $pin = (string) self::get($key);
        if ($pin === '' || ! hash_equals($pin, $data['pin'])) {
            RateLimiter::hit($limit, 60);
            throw ValidationException::withMessages(['pin' => 'PIN ไม่ถูกต้อง']);
        }

        RateLimiter::clear($limit);
    }

    /** ค่าที่เก็บในคุกกี้หลังใส่ PIN หน้าแรกถูก (ไม่ใช่ตัว PIN) · null = ยังไม่ได้ตั้ง PIN */
    public static function homePass(): ?string
    {
        $pin = self::get('home');

        return $pin ? hash_hmac('sha256', 'home-pin|'.$pin, (string) config('app.key')) : null;
    }

    /** ค่าในคุกกี้เลขานุการ (เปลี่ยน PIN แล้วทุกเครื่องต้องใส่ใหม่) */
    public static function secretaryPass(): ?string
    {
        $pin = self::get('secretary');

        return $pin ? hash_hmac('sha256', 'secretary-pin|'.$pin, (string) config('app.key')) : null;
    }

    public static function secretaryUnlocked(Request $request): bool
    {
        $pass = self::secretaryPass();
        $cookie = $request->cookie(self::SECRETARY_COOKIE);

        return $pass !== null && is_string($cookie) && hash_equals($pass, $cookie);
    }

    /** เข้าชมหน้าแรกได้ไหม: ล็อกอินอยู่ หรือมีคุกกี้ที่ตรงกับ PIN ปัจจุบัน */
    public static function homeUnlocked(Request $request): bool
    {
        if ($request->user()) {
            return true;
        }
        $pass = self::homePass();
        $cookie = $request->cookie(self::HOME_COOKIE);

        return $pass !== null && is_string($cookie) && hash_equals($pass, $cookie);
    }
}
