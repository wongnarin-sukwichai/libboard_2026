<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\SourceMonth;
use App\Models\SourceSnapshot;
use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * ระบบภายนอกที่ LibBoard ดึงสถิติมาแสดง (ผู้ใช้ตกลง 2026-12-23: ตั้ง URL/token ในหลังบ้าน "เชื่อมต่อระบบ")
 * - URL/token/รอบดึง เก็บในตาราง settings แบบเข้ารหัส (api.{key}.url|token|user|every|hours) · ตั้งในหลังบ้านที่เดียว ไม่ใช้ .env (ผู้ใช้ตกลง 2026-12-23 กันสับสน)
 * - ระบบประตู (gate) ใช้ Basic Auth: user + รหัสผ่าน (เก็บในช่อง token) · ดึงได้ถี่ถึง 10 วิ + จำกัดช่วงเวลาดึงได้ (ผู้ใช้ตกลง 2026-12-24)
 * - ดึงฝั่ง server เท่านั้น หน้าเว็บไม่เห็น URL/token · ข้อมูลล่าสุดเก็บใน source_snapshots (1 แถวต่อระบบ)
 * - refresh(): ดึงเมื่อเก่าเกินรอบที่ตั้ง (interval() วินาที ตั้งในหลังบ้านแยกระบบ, 0 = ดึงเมื่อกดปุ่มเท่านั้น) · พลาด = คงค่าเดิม จดข้อผิดพลาดไว้แสดงในหลังบ้าน แล้วเว้น 1 นาทีก่อนลองใหม่
 * - history(): เดือนที่จบแล้วดึงครั้งเดียวเก็บถาวรใน source_months · ล้างเมื่อกด "ดึงข้อมูลใหม่ตอนนี้" หรือเปลี่ยน URL
 * เพิ่มระบบใหม่: ใส่ใน LIST + คลาสที่มี static fetch(?string $month, ?string $url, ?string $token, ?string $user): array
 * (คลาสที่เก็บย้อนหลังเองมี static forgetHistory() ให้เรียกตอนล้าง) + เพิ่ม key ใน whereIn ของ route /admin/connections/{key}
 */
class Sources
{
    public const LIST = [
        'libroom' => [
            'label' => 'ระบบจองห้อง LibRoom',
            'note' => 'หมุด 3A · 3B · 4B และหน้าต่างสถิติ LibRoom',
            'example' => 'https://liboffice.msu.ac.th/libroom',
            'auth' => 'bearer',
            'class' => LibRoomStats::class,
        ],
        'comlib' => [
            'label' => 'ระบบคอมพิวเตอร์ (ComLib)',
            'note' => 'หมุด 3C สถิติคอมพิวเตอร์ และหน้าต่างสถิติคอมพิวเตอร์',
            'example' => 'https://smartlib.msu.ac.th/comlibmsu',
            'auth' => 'x-api-key',
            'class' => ComLibStats::class,
        ],
        'libwork' => [
            'label' => 'ระบบลงเวลา LibWork',
            'note' => 'แท็บ "บุคคล" ของหมุด 2C (หลังใส่ PIN เลขานุการ)',
            'example' => 'http://202.28.32.99:8083',
            'auth' => 'bearer',
            'class' => LibWorkStats::class,
        ],
        'gate' => [
            'label' => 'ระบบประตูทางเข้า–ออก',
            'note' => 'หมุด 2A, ตัวเลขผู้เข้าใช้บนแถบบนสุด และกราฟชีพจรห้องสมุด',
            'example' => 'http://202.28.34.38:8080',
            'auth' => 'basic', // user + รหัสผ่าน
            'fast' => true, // เลือกดึงทุก 10/30 วินาทีได้
            'hours' => true, // จำกัดช่วงเวลาดึงได้
            'class' => GateStats::class,
        ],
        'etraining' => [
            'label' => 'ระบบ E-TRAINING',
            'note' => 'หมุด 4D ห้อง A410 และหน้าต่างสถิติ E-TRAINING',
            'example' => 'https://smartlib.msu.ac.th/etraining',
            'auth' => 'bearer',
            'class' => ETrainingStats::class,
        ],
    ];

    /** ตัวเลือกรอบดึงข้อมูลอัตโนมัติ (วินาที) · 0 = ดึงเมื่อกดปุ่มในหลังบ้านเท่านั้น */
    public const INTERVALS = [60, 300, 600, 900, 1800, 3600, 0];

    /** ตัวเลือกเพิ่มของระบบที่ข้อมูลเปลี่ยนตลอด (LIST fast) เช่น ระบบประตู */
    public const FAST_INTERVALS = [10, 30];

    /** รอบดึงเมื่อยังไม่ได้เลือกในหลังบ้าน (วินาที) */
    public const DEFAULT_INTERVAL = 600;

    /** @return int[] ตัวเลือกรอบดึงของระบบนี้ (วินาที) */
    public static function intervals(string $key): array
    {
        return ! empty(self::LIST[$key]['fast']) ? [...self::FAST_INTERVALS, ...self::INTERVALS] : self::INTERVALS;
    }

    /** รอบดึงข้อมูล (วินาที) · 0 = ไม่ดึงเอง · ค่าที่ตั้งก่อน 2026-12-24 เก็บเป็นนาทีใน api.{key}.interval */
    public static function interval(string $key): int
    {
        if (($every = self::stored($key, 'every')) !== null) {
            return (int) $every;
        }
        $minutes = self::stored($key, 'interval');

        return $minutes !== null ? (int) $minutes * 60 : self::DEFAULT_INTERVAL;
    }

    public static function setInterval(string $key, int $seconds, ?User $by): void
    {
        Setting::query()->updateOrCreate(['key' => "api.$key.every"], ['value' => (string) $seconds, 'updated_by' => $by?->id]);
    }

    /** ช่วงเวลาที่ดึงอัตโนมัติ ['07:00', '21:00'] · null = ไม่จำกัด (เฉพาะระบบที่ LIST hours) */
    public static function hours(string $key): ?array
    {
        $v = self::stored($key, 'hours');

        return $v && preg_match('/^(\d{2}:\d{2})-(\d{2}:\d{2})$/', $v, $m) ? [$m[1], $m[2]] : null;
    }

    public static function setHours(string $key, ?string $from, ?string $to, ?User $by): void
    {
        Setting::query()->updateOrCreate(['key' => "api.$key.hours"], ['value' => $from && $to ? "$from-$to" : '', 'updated_by' => $by?->id]);
    }

    /** ตอนนี้อยู่ในช่วงเวลาที่ให้ดึงไหม (ไม่ได้ตั้ง = ตลอด) */
    public static function inHours(string $key): bool
    {
        if (! $h = self::hours($key)) {
            return true;
        }
        $now = now()->format('H:i');

        return $h[0] <= $h[1] ? $now >= $h[0] && $now < $h[1] : $now >= $h[0] || $now < $h[1]; // ข้ามเที่ยงคืนได้
    }

    /** ลบสถิติย้อนหลังที่เก็บไว้ (เปิดดูครั้งหน้าจะดึงจากต้นทางใหม่) */
    public static function forgetHistory(string $key): void
    {
        SourceMonth::where('source', $key)->delete();
        if (method_exists($class = self::LIST[$key]['class'], 'forgetHistory')) {
            $class::forgetHistory();
        }
    }

    /** ระบบที่ใช้ user + รหัสผ่าน (Basic Auth) */
    public static function usesUser(string $key): bool
    {
        return self::LIST[$key]['auth'] === 'basic';
    }

    public static function url(string $key): ?string
    {
        return self::stored($key, 'url');
    }

    public static function token(string $key): ?string
    {
        return self::stored($key, 'token');
    }

    public static function user(string $key): ?string
    {
        return self::stored($key, 'user');
    }

    public static function configured(string $key): bool
    {
        return self::url($key) && self::token($key) && (! self::usesUser($key) || self::user($key));
    }

    public static function save(string $key, string $url, string $token, ?User $by, ?string $user = null): void
    {
        $fields = ['url' => rtrim($url, '/'), 'token' => $token] + (self::usesUser($key) ? ['user' => (string) $user] : []);
        foreach ($fields as $field => $value) {
            Setting::query()->updateOrCreate(['key' => "api.$key.$field"], ['value' => $value, 'updated_by' => $by?->id]);
        }
    }

    public static function setting(string $key): ?Setting
    {
        return Setting::query()->with('editor:id,name')->find("api.$key.url");
    }

    private static function stored(string $key, string $field): ?string
    {
        try {
            $value = Setting::query()->find("api.$key.$field")?->value;

            return $value === null || $value === '' ? null : $value;
        } catch (Throwable) {
            return null; // ถอดรหัสไม่ได้ (APP_KEY เปลี่ยน) = ถือว่ายังไม่ได้ตั้ง
        }
    }

    /**
     * GET {url}{path} พร้อม token ตามแบบของระบบนั้น · $url/$token ส่งมาเอง = ทดสอบค่าที่ยังไม่บันทึก
     *
     * @throws SourceError
     */
    public static function get(string $key, string $path, array $query = [], ?string $url = null, ?string $token = null): array
    {
        return self::send($key, 'get', $path, $query, $url, $token);
    }

    /**
     * POST {url}{path} ส่ง body เป็น JSON (ระบบประตู) · $url/$token/$user ส่งมาเอง = ทดสอบค่าที่ยังไม่บันทึก
     *
     * @throws SourceError
     */
    public static function postJson(string $key, string $path, array $body, ?string $url = null, ?string $token = null, ?string $user = null): array
    {
        return self::send($key, 'post', $path, $body, $url, $token, $user);
    }

    /** @throws SourceError */
    private static function send(string $key, string $method, string $path, array $data, ?string $url, ?string $token, ?string $user = null): array
    {
        $url ??= self::url($key);
        $token ??= self::token($key);
        $basic = self::usesUser($key);
        $user ??= $basic ? self::user($key) : null;
        if (! $url || ! $token || ($basic && ! $user)) {
            throw new SourceError($basic ? 'ยังไม่ได้ตั้ง URL, user หรือรหัสผ่าน' : 'ยังไม่ได้ตั้ง URL หรือ token');
        }

        // ระบบประตูเรียกถี่ (ถึงทุก 10 วิ) จึงรอไม่นาน ไม่ไปซ้ำเติมตอนต้นทางช้า
        $req = Http::acceptJson()->connectTimeout(3)->timeout($basic ? 6 : 10);
        $req = match (self::LIST[$key]['auth']) {
            'x-api-key' => $req->withHeaders(['X-API-Key' => $token]),
            'basic' => $req->withBasicAuth($user, $token),
            default => $req->withToken($token),
        };

        try {
            $full = rtrim($url, '/').$path;
            $res = $method === 'post' ? $req->post($full, $data) : $req->get($full, $data);
        } catch (ConnectionException) {
            throw new SourceError('เชื่อมต่อไม่ได้ (ปลายทางไม่ตอบ หรือ URL ผิด)');
        }

        $status = $res->status();
        if ($status === 401 || $status === 403) {
            throw new SourceError(($basic ? 'user หรือรหัสผ่านไม่ถูกต้อง' : 'token ไม่ถูกต้องหรือไม่มีสิทธิ์')." (HTTP $status)");
        }
        if ($status === 404) {
            throw new SourceError($basic ? 'ไม่พบ API ที่ URL นี้ (HTTP 404) ใส่แค่ http://เครื่อง:พอร์ต' : 'ไม่พบ API ที่ URL นี้ (HTTP 404) ตรวจว่า URL ไม่ได้ใส่ /api ซ้ำ');
        }
        if (! $res->successful()) {
            throw new SourceError("ระบบปลายทางตอบกลับผิดพลาด (HTTP $status)");
        }
        $json = $res->json();
        if (! is_array($json)) {
            throw new SourceError('ข้อมูลที่ได้ไม่ใช่ JSON');
        }

        return $json;
    }

    /**
     * ดึงข้อมูลปัจจุบันเก็บลง source_snapshots · $force = ดึงเดี๋ยวนี้ (ปุ่มในหลังบ้าน)
     *
     * @return string|null ข้อความผิดพลาด (null = สำเร็จหรือยังไม่ถึงเวลาดึง)
     */
    public static function refresh(string $key, bool $force = false): ?string
    {
        if (! self::configured($key)) {
            return $force ? 'ยังไม่ได้ตั้งค่าการเชื่อมต่อให้ครบ' : null;
        }
        if (! $force) {
            $seconds = self::interval($key);
            if ($seconds === 0 || ! self::inHours($key)) {
                return null; // ตั้งไว้ "ดึงเมื่อกดปุ่มเท่านั้น" หรือนอกช่วงเวลาที่ให้ดึง
            }
            $fetchedAt = SourceSnapshot::where('source', $key)->value('fetched_at');
            // เผื่อ 2 วิ: หน้าเว็บถามทุก 10 วิ ตั้งดึงทุก 10 วิแล้วต้องไม่หลุดไปรอบถัดไป
            if ($fetchedAt && $fetchedAt->gt(now()->subSeconds(max(1, $seconds - 2)))) {
                return null;
            }
            // กันดึงซ้อน + เว้นช่วงหลังดึงพลาด (สำเร็จแล้วปลดล็อก ให้ fetched_at คุมรอบถัดไป)
            if (! Cache::add("source:$key:fetching", 1, 60)) {
                return null;
            }
        }

        try {
            $payload = self::LIST[$key]['class']::fetch();
            SourceSnapshot::updateOrCreate(['source' => $key], ['payload' => $payload, 'fetched_at' => now()]);
            Cache::forget("source:$key:error");
            Cache::forget("source:$key:fetching");

            return null;
        } catch (Throwable $e) {
            $message = $e instanceof SourceError ? $e->getMessage() : 'เกิดข้อผิดพลาดที่ไม่คาดคิด';
            Cache::put("source:$key:error", ['message' => $message, 'at' => now()->toIso8601String()], now()->addWeek());
            Log::warning("ดึงสถิติ {$key} ไม่สำเร็จ: ".$e->getMessage());

            return $message;
        }
    }

    /** ดึงรอบล่าสุดไม่สำเร็จ (หน้าเว็บแสดงว่าเป็นค่าเก่า) · ['message', 'at'] หรือ null */
    public static function lastError(string $key): ?array
    {
        return Cache::get("source:$key:error");
    }

    public static function snapshot(string $key): ?SourceSnapshot
    {
        return SourceSnapshot::where('source', $key)->first();
    }

    /**
     * สถิติช่วงที่จบแล้ว: มีในฐานแล้วใช้เลย ไม่มีค่อยดึงครั้งเดียวแล้วเก็บถาวร (จบแล้วไม่เปลี่ยน · ผู้ใช้ตกลง 2026-12-23)
     * $month = Y-m (หรือรหัสช่วงอื่น เช่น fy2569 ต้องส่ง $closed เอง) · ช่วงที่ยังไม่จบไม่เก็บ · null = ดึงไม่ได้
     */
    public static function history(string $key, string $month, callable $fetch, ?bool $closed = null): ?array
    {
        if (! ($closed ?? $month < now()->format('Y-m'))) {
            return null;
        }
        if ($stored = SourceMonth::where('source', $key)->where('month', $month)->first()) {
            return $stored->payload;
        }
        try {
            $data = $fetch();
            SourceMonth::updateOrCreate(['source' => $key, 'month' => $month], ['payload' => $data, 'fetched_at' => now()]);

            return $data;
        } catch (Throwable $e) {
            Log::warning("ดึงสถิติย้อนหลัง {$key} {$month} ไม่สำเร็จ: ".$e->getMessage());

            return null;
        }
    }
}
