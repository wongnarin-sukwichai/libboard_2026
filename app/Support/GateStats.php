<?php

namespace App\Support;

use App\Models\GateDay;
use App\Models\Setting;
use App\Models\SourceMonth;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * สถิติผู้เข้าใช้จากระบบประตู (ASP.NET ของ PenNueng · ผู้ใช้ตกลง 2026-12-24)
 * API: POST {url}/Action/GetDataacc · Basic Auth (บัญชีที่เจ้าของระบบให้ LibBoard) · body JSON (ดู body())
 *   วันที่ต้องเป็น **MM/dd/yyyy** (ส่ง 24/12/2026 = HTTP 500) · ตอบ [{Column1: "2026-12-24T00:00:00", gate_name, total, status}] ยอดรายวัน
 *   status 1 = เข้า, 0 = ออก (เทียบกับจอระบบประตูแล้ว) · ไม่มีรายชั่วโมง · อาคารเอแทบไม่มีขาออก → ไม่คำนวณ "อยู่ในอาคารตอนนี้"
 * - วันนี้: ดึงซ้ำตามรอบในหลังบ้าน (ถึงทุก 10 วิ) ส่งแค่วันนี้ เก็บ source_snapshots + จุดชีพจร (cache gate:pulse)
 * - วันที่จบแล้ว: เก็บถาวรตาราง gate_days ดึงครั้งเดียว (ผู้ใช้สั่ง: ลดการรบกวนเซิร์ฟเวอร์) · ครั้งแรกดึงปีนี้ทั้งปี (+2 เดือนก่อนถ้าข้ามปี)
 *   ปีก่อนดึงเมื่อมีคนเลือกดู · ข้ามวันแล้วดึงเมื่อวานซ้ำครั้งเดียวให้ได้ยอดสุดท้าย
 * - ยอดรวมทุกอาคาร "รวม MSU Space" (ผู้ใช้ตกลง) · ปีปฏิทิน ม.ค.–ธ.ค. เหมือน LibRoom
 */
class GateStats
{
    private const SOURCE = 'gate';

    private const PATH = '/Action/GetDataacc';

    /** ชื่อในระบบประตู (ตัวเล็ก) → [key, ชื่อเต็ม, ชื่อสั้น, รหัสอาคารสำหรับสี (locationStyle.js เดียวกับ LibRoom)] */
    private const GATES = [
        'อาคารเอ' => ['A', 'อาคารเอ', 'อาคาร A', 1],
        'อาคารบี' => ['B', 'อาคารบี', 'อาคาร B', 2],
        'msu space' => ['S', 'MSU Space', 'MSU SPACE', 3],
    ];

    /** กราฟชีพจร: ย้อนหลังกี่วินาที */
    private const PULSE_WINDOW = 3600;

    private const THAI_MONTHS = [1 => 'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

    private const THAI_SHORT = [1 => 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

    /**
     * ยอดวันนี้ (Sources::refresh และปุ่มทดสอบในหลังบ้าน) · ไม่ได้ส่ง $url = รอบปกติ: เก็บจุดชีพจร + เติมวันที่จบแล้วที่ยังขาด
     *
     * @throws SourceError
     */
    public static function fetch(?string $month = null, ?string $url = null, ?string $token = null, ?string $user = null): array
    {
        $today = CarbonImmutable::today();
        $gates = self::request($today, $today, $url, $token, $user)[$today->toDateString()] ?? [];
        $payload = ['date' => $today->toDateString(), 'gates' => $gates];

        if ($url === null) {
            self::addPulse(array_map(fn ($g) => $g['in'], $gates));
            self::sync();
        }

        return $payload;
    }

    public static function refreshIfStale(): void
    {
        Sources::refresh(self::SOURCE);
    }

    /** ล้างยอดรายวันที่เก็บไว้ (ปุ่ม "ดึงข้อมูลใหม่ตอนนี้" / เปลี่ยน URL) · รอบหน้าดึงใหม่ทั้งปีในคำขอเดียว */
    public static function forgetHistory(): void
    {
        GateDay::query()->delete();
        Setting::query()->whereKey('api.gate.synced')->delete();
        Cache::forget('gate:pulse');
    }

    /** จำนวนวันที่เก็บไว้ (แสดงในหลังบ้าน) */
    public static function storedDays(): int
    {
        return GateDay::query()->distinct()->count('date');
    }

    /**
     * POST ช่วงวันที่ → [Y-m-d => [key => ['in' => n, 'out' => n]]]
     *
     * @throws SourceError
     */
    private static function request(CarbonImmutable $from, CarbonImmutable $to, ?string $url = null, ?string $token = null, ?string $user = null): array
    {
        $rows = Sources::postJson(self::SOURCE, self::PATH, self::body($from, $to), $url, $token, $user);
        if (! array_is_list($rows)) {
            throw new SourceError('ข้อมูลที่ได้ไม่ตรงรูปแบบที่ตกลงไว้');
        }

        $out = [];
        foreach ($rows as $r) {
            if (! is_array($r) || ! is_string($r['Column1'] ?? null) || ! is_string($r['gate_name'] ?? null) || ! is_numeric($r['total'] ?? null) || ! isset($r['status'])) {
                throw new SourceError('ข้อมูลที่ได้ไม่ตรงรูปแบบที่ตกลงไว้');
            }
            try {
                $date = CarbonImmutable::parse($r['Column1'])->toDateString();
            } catch (Throwable) {
                throw new SourceError('วันที่ในข้อมูลอ่านไม่ได้');
            }
            $key = self::gateKey($r['gate_name']);
            $out[$date][$key] ??= ['in' => 0, 'out' => 0];
            $out[$date][$key][(int) $r['status'] === 1 ? 'in' : 'out'] += max(0, (int) $r['total']);
        }

        return $out;
    }

    /** body ตามที่เจ้าของระบบประตูให้มา · ช่องอื่นต้องว่าง (memberno = รายบุคคล ห้ามส่ง) */
    private static function body(CarbonImmutable $from, CarbonImmutable $to): array
    {
        return [
            'Type' => 'H', 'mode' => 'D',
            'startdate' => $from->format('m/d/Y'), 'Enddate' => $to->format('m/d/Y'),
            'startyear' => '', 'endyear' => '', 'startmonth' => '', 'endmonth' => '',
            'membertype' => '', 'mbmembgroup' => '', 'Gateinout' => '', 'gatename' => '', 'memberno' => '',
        ];
    }

    private static function gateKey(string $name): string
    {
        return self::GATES[mb_strtolower(trim($name))][0] ?? mb_substr(trim($name), 0, 50);
    }

    /** เก็บวันที่จบแล้วลง gate_days */
    private static function store(array $days): void
    {
        foreach ($days as $date => $gates) {
            foreach ($gates as $gate => $v) {
                GateDay::query()->updateOrCreate(['date' => $date, 'gate' => $gate], ['entries' => $v['in'], 'exits' => $v['out']]);
            }
        }
    }

    /**
     * เติมวันที่จบแล้วที่ยังไม่มี (ถึงเมื่อวาน) ในคำขอเดียว · ครั้งแรก = ต้นปี (หรือ 2 เดือนก่อนถ้าเพิ่งข้ามปี)
     * พลาด = ข้ามไป รอบหน้าลองใหม่ (ไม่ทำให้ยอดวันนี้พัง)
     */
    private static function sync(): void
    {
        $yesterday = CarbonImmutable::yesterday();
        $synced = Setting::query()->find('api.gate.synced')?->value;
        $from = $synced ? CarbonImmutable::parse($synced)->addDay() : self::firstDay();
        if ($from->gt($yesterday) || ! Cache::add('gate:syncing', 1, 120)) {
            return;
        }
        try {
            $days = self::request($from, $yesterday);
            self::store($days);
            Setting::query()->updateOrCreate(['key' => 'api.gate.synced'], ['value' => $yesterday->toDateString()]);
        } catch (Throwable $e) {
            Log::warning('ดึงยอดย้อนหลังระบบประตูไม่สำเร็จ: '.$e->getMessage());
        } finally {
            Cache::forget('gate:syncing');
        }
    }

    /** วันแรกที่ต้องมีในฐาน: 1 ม.ค. ปีนี้ หรือต้นเดือนของ 2 เดือนก่อน (ให้ดูย้อนหลัง 3 เดือนได้ตอนต้นปี) */
    private static function firstDay(): CarbonImmutable
    {
        $now = CarbonImmutable::today();

        return $now->startOfYear()->min($now->startOfMonth()->subMonthsNoOverflow(2));
    }

    /** ปีก่อน ๆ ทั้งปี: ดึงครั้งเดียวเมื่อมีคนเลือกดู แล้วจดไว้ใน source_months (month = ปี ค.ศ.) */
    private static function ensureYear(int $year): bool
    {
        if ($year >= now()->year || SourceMonth::where('source', self::SOURCE)->where('month', (string) $year)->exists()) {
            return true;
        }
        try {
            $start = CarbonImmutable::create($year, 1, 1);
            self::store(self::request($start, $start->endOfYear()->startOfDay()));
            SourceMonth::updateOrCreate(['source' => self::SOURCE, 'month' => (string) $year], ['payload' => ['year' => $year], 'fetched_at' => now()]);

            return true;
        } catch (Throwable $e) {
            Log::warning("ดึงยอดปี {$year} ระบบประตูไม่สำเร็จ: ".$e->getMessage());

            return false;
        }
    }

    /* ---------- ชีพจร: ยอดเข้าสะสมวันนี้ทุกครั้งที่ดึง → ส่วนต่าง = คนเข้าในช่วงนั้น (ข้อมูลจริงล้วน ไม่เติมค่าระหว่างรอบ) ---------- */

/** $byGate = [key => ยอดเข้าสะสมวันนี้] */
    private static function addPulse(array $byGate): void
    {
        $now = now()->getTimestamp();
        $list = array_values(array_filter(Cache::get('gate:pulse', []), fn ($p) => $p[0] > $now - self::PULSE_WINDOW - 600));
        $list[] = [$now, array_sum($byGate), now()->toDateString(), $byGate];
        Cache::put('gate:pulse', $list, now()->addHours(2));
    }

    /**
     * [[วินาที unix, คนเข้าตั้งแต่จุดก่อนหน้า (รวม), [แยกอาคารตามลำดับ $keys]], ...] ในชั่วโมงล่าสุด
     * ข้ามวัน / ยอดลด = ไม่นับช่วงนั้น · แยกอาคารให้กราฟชีพจร 3 แถบ (ผู้ใช้ตกลง 2026-12-24)
     */
    private static function pulse(array $keys): array
    {
        $list = Cache::get('gate:pulse', []);
        $since = now()->getTimestamp() - self::PULSE_WINDOW;
        $out = [];
        for ($i = 1, $n = count($list); $i < $n; $i++) {
            [$t, $total, $day, $by] = $list[$i] + [3 => null];
            [, $prev, $prevDay, $prevBy] = $list[$i - 1] + [3 => null];
            if ($t >= $since && $day === $prevDay && $total >= $prev && is_array($by) && is_array($prevBy)) {
                $out[] = [$t, $total - $prev, array_map(fn ($k) => max(0, ($by[$k] ?? 0) - ($prevBy[$k] ?? 0)), $keys)];
            }
        }

        return $out;
    }

    /* ---------- มุมมองให้หน้าเว็บ ---------- */

    /** หน้าแรก (แผง 2A, KPI, ชีพจร, หน้าต่างสถิติประตู) · null = ยังไม่เคยดึงสำเร็จ */
    public static function dashboard(): ?array
    {
        $snap = Sources::snapshot(self::SOURCE);
        if (! $snap || ! is_string($snap->payload['date'] ?? null)) {
            return null;
        }
        $today = CarbonImmutable::today();
        $live = $snap->payload['date'] === $today->toDateString() ? ($snap->payload['gates'] ?? []) : [];
        $extra = [$today->toDateString() => $live];
        if ($snap->payload['date'] < $today->toDateString()) {
            $extra[$snap->payload['date']] = $snap->payload['gates'] ?? []; // เมื่อวานยังไม่ได้ยอดสุดท้าย ใช้ค่าล่าสุดไปก่อน
        }

        $view = self::view($today->format('Y-m'), $extra);
        $gates = array_column($view['gates'], 'key');
        $yesterday = self::days($today->subDay(), $today->subDay(), $extra)[$today->subDay()->toDateString()] ?? [];

        return $view + [
            'today' => array_map(fn ($g) => $live[$g]['in'] ?? 0, $gates),
            'in_today' => array_sum(array_column($live, 'in')),
            'yesterday' => array_sum(array_column($yesterday, 'in')),
            'pulse' => self::pulse($gates),
            'pulse_window' => self::PULSE_WINDOW,
            'every' => Sources::interval(self::SOURCE),
            'fetchedAt' => $snap->fetched_at->toIso8601String(),
            'stale' => Sources::lastError(self::SOURCE) !== null,
        ];
    }

    /** เดือนก่อน ๆ / ปีก่อน (หน้าต่างสถิติประตู) · null = ดึงปีนั้นไม่ได้ */
    public static function history(string $month): ?array
    {
        $m = CarbonImmutable::createFromFormat('!Y-m', $month);
        if (! self::ensureYear($m->year)) {
            return null;
        }

        return self::view($month, []) + ['fetchedAt' => now()->toIso8601String(), 'stale' => false];
    }

    /** ยอดเข้ารายวันของเดือน + รายเดือนของปีนั้น แยกอาคาร · $extra = วันที่ยังไม่อยู่ใน gate_days (วันนี้) */
    private static function view(string $month, array $extra): array
    {
        $m = CarbonImmutable::createFromFormat('!Y-m', $month);
        $today = CarbonImmutable::today();
        $year = self::days($m->startOfYear(), $m->endOfYear()->startOfDay(), $extra);

        $keys = array_values(array_unique([...array_column(self::GATES, 0), ...array_merge(...array_map('array_keys', array_values($year) ?: [[]]))]));
        $gates = array_map(function ($k) {
            $g = collect(self::GATES)->first(fn ($x) => $x[0] === $k);

            return ['key' => $k, 'title' => $g[1] ?? $k, 'short' => $g[2] ?? $k, 'loc' => $g[3] ?? $k];
        }, $keys);

        $lastDay = $m->isSameMonth($today) ? $today->day : $m->daysInMonth;
        $daily = $monthly = [];
        foreach ($keys as $k) {
            $daily[] = array_map(fn ($d) => $year[$m->day($d)->toDateString()][$k]['in'] ?? 0, range(1, $lastDay));
            $monthly[] = array_map(function ($mm) use ($year, $k, $m) {
                $prefix = sprintf('%04d-%02d-', $m->year, $mm);

                return array_sum(array_map(fn ($date, $g) => str_starts_with($date, $prefix) ? ($g[$k]['in'] ?? 0) : 0, array_keys($year), $year));
            }, range(1, 12));
        }
        $endMonth = $m->year === $today->year ? $today->month : 12;

        return [
            'month' => $month,
            'monthText' => self::THAI_MONTHS[$m->month].' '.($m->year + 543),
            'yearText' => $m->year === $today->year && $endMonth < 12 ? 'มกราคม – '.self::THAI_MONTHS[$endMonth].' '.($m->year + 543) : 'มกราคม – ธันวาคม '.($m->year + 543),
            'gates' => $gates,
            'days' => range(1, $lastDay),
            'daily' => $daily,
            'months' => array_slice(array_values(self::THAI_SHORT), 0, $endMonth),
            'monthly' => array_map(fn ($row) => array_slice($row, 0, $endMonth), $monthly),
            'in_month' => array_sum(array_map('array_sum', $daily)),
            'in_year' => array_sum(array_map('array_sum', $monthly)),
        ];
    }

    /** [Y-m-d => [gate => ['in', 'out']]] จาก gate_days + $extra (ทับ) */
    private static function days(CarbonImmutable $from, CarbonImmutable $to, array $extra): array
    {
        $out = [];
        GateDay::query()->whereBetween('date', [$from->toDateString(), $to->toDateString()])->get()
            ->each(function (GateDay $d) use (&$out) {
                $out[substr((string) $d->date, 0, 10)][$d->gate] = ['in' => $d->entries, 'out' => $d->exits];
            });
        foreach ($extra as $date => $gates) {
            if ($date >= $from->toDateString() && $date <= $to->toDateString()) {
                $out[$date] = $gates;
            }
        }

        return $out;
    }
}
