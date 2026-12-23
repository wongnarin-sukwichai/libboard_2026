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
 * - URL/token/รอบดึง เก็บในตาราง settings แบบเข้ารหัส (api.{key}.url|token|interval) · ตั้งในหลังบ้านที่เดียว ไม่ใช้ .env (ผู้ใช้ตกลง 2026-12-23 กันสับสน)
 * - ดึงฝั่ง server เท่านั้น หน้าเว็บไม่เห็น URL/token · ข้อมูลล่าสุดเก็บใน source_snapshots (1 แถวต่อระบบ)
 * - refresh(): ดึงเมื่อเก่าเกินรอบที่ตั้ง (interval() ตั้งในหลังบ้านแยกระบบ, 0 = ดึงเมื่อกดปุ่มเท่านั้น) · พลาด = คงค่าเดิม จดข้อผิดพลาดไว้แสดงในหลังบ้าน แล้วเว้น 1 นาทีก่อนลองใหม่
 * - history(): เดือนที่จบแล้วดึงครั้งเดียวเก็บถาวรใน source_months · ล้างเมื่อกด "ดึงข้อมูลใหม่ตอนนี้" หรือเปลี่ยน URL
 * เพิ่มระบบใหม่: ใส่ใน LIST + คลาสที่มี static fetch(?string $month, ?string $url, ?string $token): array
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
    ];

    /** ตัวเลือกรอบดึงข้อมูลอัตโนมัติ (นาที) · 0 = ดึงเมื่อกดปุ่มในหลังบ้านเท่านั้น */
    public const INTERVALS = [1, 5, 10, 15, 30, 60, 0];

    /** รอบดึงเมื่อยังไม่ได้เลือกในหลังบ้าน (นาที) */
    public const DEFAULT_INTERVAL = 10;

    /** รอบดึงข้อมูล (นาที) · 0 = ไม่ดึงเอง */
    public static function interval(string $key): int
    {
        $stored = self::stored($key, 'interval');

        return $stored !== null ? (int) $stored : self::DEFAULT_INTERVAL;
    }

    public static function setInterval(string $key, int $minutes, ?User $by): void
    {
        Setting::query()->updateOrCreate(['key' => "api.$key.interval"], ['value' => (string) $minutes, 'updated_by' => $by?->id]);
    }

    /** ลบสถิติย้อนหลังที่เก็บไว้ (เปิดดูครั้งหน้าจะดึงจากต้นทางใหม่) */
    public static function forgetHistory(string $key): void
    {
        SourceMonth::where('source', $key)->delete();
    }

    public static function url(string $key): ?string
    {
        return self::stored($key, 'url');
    }

    public static function token(string $key): ?string
    {
        return self::stored($key, 'token');
    }

    public static function configured(string $key): bool
    {
        return self::url($key) && self::token($key);
    }

    public static function save(string $key, string $url, string $token, ?User $by): void
    {
        foreach (['url' => rtrim($url, '/'), 'token' => $token] as $field => $value) {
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
        $url ??= self::url($key);
        $token ??= self::token($key);
        if (! $url || ! $token) {
            throw new SourceError('ยังไม่ได้ตั้ง URL หรือ token');
        }

        $req = Http::acceptJson()->connectTimeout(3)->timeout(10);
        $req = self::LIST[$key]['auth'] === 'x-api-key' ? $req->withHeaders(['X-API-Key' => $token]) : $req->withToken($token);

        try {
            $res = $req->get(rtrim($url, '/').$path, $query);
        } catch (ConnectionException) {
            throw new SourceError('เชื่อมต่อไม่ได้ (ปลายทางไม่ตอบ หรือ URL ผิด)');
        }

        $status = $res->status();
        if ($status === 401 || $status === 403) {
            throw new SourceError("token ไม่ถูกต้องหรือไม่มีสิทธิ์ (HTTP $status)");
        }
        if ($status === 404) {
            throw new SourceError('ไม่พบ API ที่ URL นี้ (HTTP 404) ตรวจว่า URL ไม่ได้ใส่ /api ซ้ำ');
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
     * ดึงข้อมูลเดือนปัจจุบันเก็บลง source_snapshots · $force = ดึงเดี๋ยวนี้ (ปุ่มในหลังบ้าน)
     *
     * @return string|null ข้อความผิดพลาด (null = สำเร็จหรือยังไม่ถึงเวลาดึง)
     */
    public static function refresh(string $key, bool $force = false): ?string
    {
        if (! self::configured($key)) {
            return $force ? 'ยังไม่ได้ตั้ง URL หรือ token' : null;
        }
        if (! $force) {
            $minutes = self::interval($key);
            if ($minutes === 0) {
                return null; // ตั้งไว้ "ดึงเมื่อกดปุ่มเท่านั้น"
            }
            $fetchedAt = SourceSnapshot::where('source', $key)->value('fetched_at');
            if ($fetchedAt && $fetchedAt->gt(now()->subMinutes($minutes))) {
                return null;
            }
            // กันดึงซ้อน + เว้นช่วงหลังดึงพลาด (ดึงสำเร็จแล้ว fetched_at จะกันเอง)
            if (! Cache::add("source:$key:fetching", 1, 60)) {
                return null;
            }
        }

        try {
            $payload = self::LIST[$key]['class']::fetch();
            SourceSnapshot::updateOrCreate(['source' => $key], ['payload' => $payload, 'fetched_at' => now()]);
            Cache::forget("source:$key:error");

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
