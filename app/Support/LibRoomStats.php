<?php

namespace App\Support;

use App\Models\SourceSnapshot;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * สถิติจากระบบจองห้อง LibRoom (GET /api/stats/usage/summary ใน libroom_2026)
 *
 * ไม่ใช้ cron (ผู้ใช้ตกลง 2026-12-21): refreshIfStale() ถูกเรียกตอนหน้าแรกดึง GET /data/dashboard
 * ดึงใหม่เมื่อข้อมูลเก่าเกิน refresh_minutes · คนดูพร้อมกันหลายคนมีคนเดียวที่ดึง คนอื่นได้ค่าเดิมทันที
 * ดึงไม่ได้ → คงค่าล่าสุดในตาราง source_snapshots แล้วเว้น 1 นาทีก่อนลองใหม่
 */
class LibRoomStats
{
    private const SOURCE = 'libroom';

    /** หมุดบนโมเดล → zone id ใน LibRoom */
    private const PAVILION = 4;
    private const NAP = 5;
    private const LEARNING = ['ห้อง A' => 1, 'ห้อง B' => 2, 'ห้อง C' => 3];

    /** กราฟรายชั่วโมงของแดชบอร์ด: 08–20 น. = 13 ช่อง */
    private const HOURS = [8, 20];

    private const SHORT_MONTHS = [
        'มกราคม' => 'ม.ค.', 'กุมภาพันธ์' => 'ก.พ.', 'มีนาคม' => 'มี.ค.', 'เมษายน' => 'เม.ย.', 'พฤษภาคม' => 'พ.ค.', 'มิถุนายน' => 'มิ.ย.',
        'กรกฎาคม' => 'ก.ค.', 'สิงหาคม' => 'ส.ค.', 'กันยายน' => 'ก.ย.', 'ตุลาคม' => 'ต.ค.', 'พฤศจิกายน' => 'พ.ย.', 'ธันวาคม' => 'ธ.ค.',
    ];

    public static function refreshIfStale(): void
    {
        $url = config('services.libroom.url');
        $token = config('services.libroom.token');
        if (! $url || ! $token) {
            return;
        }
        $fetchedAt = SourceSnapshot::where('source', self::SOURCE)->value('fetched_at');
        if ($fetchedAt && $fetchedAt->gt(now()->subMinutes(config('services.libroom.refresh_minutes')))) {
            return;
        }
        // กันดึงซ้อน + เว้นช่วงหลังดึงพลาด (ดึงสำเร็จแล้ว fetched_at จะกันเอง)
        if (! Cache::add('libroom:fetching', 1, 60)) {
            return;
        }

        try {
            $payload = Http::withToken($token)->acceptJson()->connectTimeout(3)->timeout(8)
                ->get(rtrim($url, '/').'/api/stats/usage/summary')->throw()->json();
            if (! self::valid($payload)) {
                throw new \UnexpectedValueException('โครงข้อมูลไม่ตรงกับที่ตกลงไว้');
            }
            SourceSnapshot::updateOrCreate(['source' => self::SOURCE], ['payload' => $payload, 'fetched_at' => now()]);
            Cache::forget('libroom:failed');
        } catch (Throwable $e) {
            Cache::put('libroom:failed', 1, now()->addDay());
            Log::warning('ดึงสถิติ LibRoom ไม่สำเร็จ: '.$e->getMessage());
        }
    }

    /**
     * ข้อมูลในรูปแบบที่หน้าเว็บใช้ · null = ยังไม่เคยดึงสำเร็จ (หน้าเว็บขึ้นข้อความแทนตัวเลข ไม่ใส่ตัวเลขปลอม)
     *
     * @return array{booths: array, nap: array, rooms: array, usage: array}|null
     */
    public static function dashboard(): ?array
    {
        $snapshot = SourceSnapshot::where('source', self::SOURCE)->first();
        if (! $snapshot || ! self::valid($snapshot->payload)) {
            return null;
        }
        $data = $snapshot->payload;
        $current = (int) array_search($data['month'], array_column($data['months'], 'key'), true);
        $zones = collect($data['locations'])
            ->flatMap(fn ($l) => array_map(fn ($z) => $z + ['loc' => $l['id']], $l['zones']))
            ->keyBy('id');

        $learning = array_map(fn ($id) => $zones[$id]['monthly'][$current] ?? 0, self::LEARNING);

        return [
            'booths' => self::panel([$zones[self::PAVILION] ?? null]),
            'nap' => self::panel([$zones[self::NAP] ?? null]),
            'rooms' => self::panel(array_map(fn ($id) => $zones[$id] ?? null, array_values(self::LEARNING)), $learning),
            'usage' => self::usage($data, $zones, $current, $snapshot->fetched_at),
        ];
    }

    /** แผง 3A/3B/4B: คนเดือนนี้แยกห้อง, การจองวันนี้, คนรายชั่วโมงของเดือนนี้ */
    private static function panel(array $zones, ?array $byRoom = null): array
    {
        $zones = array_filter($zones);
        $hourly = array_fill_keys(range(...self::HOURS), 0);
        foreach ($zones as $zone) {
            foreach ($zone['hourly'] as $h) {
                if (isset($hourly[$h['hour']])) {
                    $hourly[$h['hour']] += $h['count'];
                }
            }
        }

        return [
            'bookings_today' => array_sum(array_column($zones, 'bookings_today')),
            'by_room' => $byRoom ?? array_merge(...array_map(fn ($z) => array_column($z['rooms'], 'count', 'title'), array_values($zones))),
            'hourly_month' => array_values($hourly),
        ];
    }

    /** modal "สถิติระบบ LibRoom" (resources/js/dashboard/UsageModal.vue) */
    private static function usage(array $data, $zones, int $current, $fetchedAt): array
    {
        $months = array_column($data['months'], 'label');
        $names = array_map(fn ($label) => explode(' ', $label)[0], $months); // ตัดปีออก
        $year = explode(' ', $months[$current])[1] ?? '';
        $mom = $data['month_over_month'];
        $momOf = array_column($mom['locations'], null, 'id');

        return [
            'unit' => $data['unit'],
            'months' => array_map(fn ($n) => self::SHORT_MONTHS[$n] ?? $n, $names),
            'current' => $current,
            'monthText' => $months[$current],
            'yearText' => reset($names).' – '.end($names).' '.$year,
            'mom' => ['current' => strtr($mom['current_range'], self::SHORT_MONTHS), 'previous' => strtr($mom['previous_range'], self::SHORT_MONTHS)],
            'locations' => array_map(fn ($l) => [
                'id' => $l['id'], 'title' => $l['title'],
                'current' => $momOf[$l['id']]['current'] ?? 0, 'previous' => $momOf[$l['id']]['previous'] ?? 0,
            ], $data['locations']),
            'zones' => $zones->map(fn ($z) => ['id' => $z['id'], 'loc' => $z['loc'], 'title' => $z['title'], 'monthly' => $z['monthly']])->values()->all(),
            'fetchedAt' => CarbonImmutable::parse($fetchedAt)->toIso8601String(),
            'stale' => (bool) Cache::get('libroom:failed'), // ดึงรอบล่าสุดไม่สำเร็จ = กำลังแสดงค่าเก่า
        ];
    }

    /** กันหน้าเว็บพังถ้าต้นทางส่งโครงผิด (เช่น หน้า error ที่เป็น JSON) */
    private static function valid(mixed $p): bool
    {
        if (! is_array($p) || ! isset($p['unit'], $p['month'], $p['months'], $p['locations'], $p['month_over_month']['locations'], $p['month_over_month']['current_range'], $p['month_over_month']['previous_range'])) {
            return false;
        }
        $count = count($p['months']);
        $zones = collect($p['locations'])->flatMap(fn ($l) => $l['zones'] ?? []);

        return in_array($p['month'], array_column($p['months'], 'key'), true)
            && $zones->isNotEmpty()
            && $zones->every(fn ($z) => isset($z['id'], $z['title'], $z['monthly'], $z['rooms'], $z['hourly'], $z['bookings_today']) && count($z['monthly']) === $count);
    }
}
