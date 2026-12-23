<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * สถิติคอมพิวเตอร์ทั้งอาคาร จากระบบ ComLib (GET {url}/api/admin/stats/usage?year=&month=&limit=10, header X-API-Key)
 * แสดงที่หมุด 3C "สถิติคอมพิวเตอร์" (ครอบทุกโซน ผู้ใช้ตกลง 2026-12-23) + หน้าต่างสถิติคอมพิวเตอร์ (ComputerModal.vue)
 * - ต้นทางส่ง topUsers (อีเมล/รหัสนิสิตรายคน) มาด้วย → **ตัดทิ้งทันทีใน fetch() ไม่เก็บลงฐาน ไม่ส่งถึงหน้าเว็บ (PDPA)**
 * - เดือนนี้: ดึงทุก refresh_minutes เก็บ source_snapshots ผ่าน Sources · ย้อนหลัง 2 เดือน: history() ดึงเมื่อมีคนเลือก แล้วแคช
 * - โซน DLP อยู่อีกอาคาร ไม่มีในโมเดล แต่นับรวมในสถิติ (ผู้ใช้ตกลง)
 */
class ComLibStats
{
    private const SOURCE = 'comlib';

    /** กราฟรายชั่วโมงของแดชบอร์ด: 08–20 น. = 13 ช่อง (เหมือนแผง LibRoom) */
    private const HOURS = [8, 20];

    /** ชื่อโซน: [ชื่อสั้นในแผงขวา, ชื่อเต็ม] · โซนใหม่ที่ไม่มีในนี้แสดงรหัสตามที่ API ส่งมา */
    private const ZONES = [
        'A-407' => ['A407', 'A407 · International House ชั้น 4'],
        'A-412' => ['A412', 'A412 · ห้องอบรมคอมพิวเตอร์ ชั้น 4'],
        'A-410' => ['A410', 'A410 · ห้องอบรมคอมพิวเตอร์ ชั้น 4'],
        'ชั้น-3' => ['ชั้น 3', 'ห้องคอมพิวเตอร์ ชั้น 3'],
        'DLP' => ['DLP', 'DLP'],
        'pavilion' => ['Pavilion', 'Pavilion'],
    ];

    private const THAI_MONTHS = [1 => 'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

    /**
     * @param  string|null  $month  Y-m (ไม่ส่ง = เดือนนี้)
     *
     * @throws SourceError
     */
    public static function fetch(?string $month = null, ?string $url = null, ?string $token = null): array
    {
        $m = $month ? CarbonImmutable::createFromFormat('!Y-m', $month) : now();
        $raw = Sources::get(self::SOURCE, '/api/admin/stats/usage', ['year' => $m->year, 'month' => $m->month, 'limit' => 10], $url, $token);
        unset($raw['topUsers']); // ข้อมูลรายบุคคล ห้ามเก็บ

        $keep = array_intersect_key($raw, array_flip(['month', 'generatedAt', 'totals', 'previous', 'change', 'leadingZone', 'zones', 'topMachines', 'hourly']));
        if (! self::valid($keep)) {
            throw new SourceError('ข้อมูลที่ได้ไม่ตรงรูปแบบที่ตกลงไว้');
        }

        return $keep;
    }

    public static function refreshIfStale(): void
    {
        Sources::refresh(self::SOURCE);
    }

    /** เดือนนี้ (แผง 3C + หน้าต่าง) · null = ยังไม่เคยดึงสำเร็จ */
    public static function dashboard(): ?array
    {
        $snapshot = Sources::snapshot(self::SOURCE);
        if (! $snapshot || ! self::valid($snapshot->payload)) {
            return null;
        }

        return self::view($snapshot->payload, $snapshot->fetched_at, Sources::lastError(self::SOURCE) !== null);
    }

    /** เดือนที่ผ่านมา (หน้าต่างสถิติ) · null = ดึงไม่ได้ */
    public static function history(string $month): ?array
    {
        $data = Sources::history(self::SOURCE, $month, fn () => self::fetch($month));

        return $data ? self::view($data, now(), false) : null;
    }

    private static function view(array $p, $fetchedAt, bool $stale): array
    {
        $t = $p['totals'];
        $m = CarbonImmutable::createFromFormat('!Y-m', $p['month']);
        $hourly = array_fill_keys(range(...self::HOURS), 0);
        foreach ($p['hourly'] ?? [] as $h) {
            if (isset($hourly[$h['hour']])) {
                $hourly[$h['hour']] = (int) $h['sessionCount'];
            }
        }
        $zones = array_map(fn ($z) => [
            'code' => $z['zone'],
            'short' => self::ZONES[$z['zone']][0] ?? $z['zone'],
            'label' => self::ZONES[$z['zone']][1] ?? $z['zone'],
            'sessions' => (int) $z['sessionCount'],
            'machines' => (int) $z['machineCount'],
            'share' => (float) ($z['share'] ?? 0),
        ], $p['zones']);
        $lead = $p['leadingZone'] ?? null;

        return [
            'month' => $p['month'],
            'monthText' => self::THAI_MONTHS[$m->month].' '.($m->year + 543),
            'sessions' => (int) $t['sessions'],
            'hours' => (float) ($t['hours'] ?? 0),
            'uniqueUsers' => (int) ($t['uniqueUsers'] ?? 0),
            'machineCount' => (int) $t['machineCount'],
            'activeMachines' => (int) ($t['activeMachines'] ?? 0),
            'activeZones' => (int) ($t['activeZones'] ?? count(array_filter($zones, fn ($z) => $z['sessions'] > 0))),
            'zoneCount' => (int) ($t['zoneCount'] ?? count($zones)),
            'previous' => isset($p['previous']['sessions']) ? (int) $p['previous']['sessions'] : null,
            'change' => isset($p['change']['sessions']) ? (float) $p['change']['sessions'] : null, // % เทียบเดือนก่อน
            'leading' => $lead && ($lead['sessionCount'] ?? 0) > 0 ? [
                'short' => self::ZONES[$lead['zone']][0] ?? $lead['zone'],
                'label' => self::ZONES[$lead['zone']][1] ?? $lead['zone'],
                'sessions' => (int) $lead['sessionCount'],
                'share' => (float) ($lead['share'] ?? 0),
            ] : null,
            'zones' => $zones,
            'top' => array_map(fn ($x) => [
                'id' => $x['machineId'],
                'zone' => self::ZONES[$x['zone']][0] ?? $x['zone'],
                'sessions' => (int) $x['sessionCount'],
            ], $p['topMachines']),
            'hourly' => array_values($hourly),
            'fetchedAt' => CarbonImmutable::parse($fetchedAt)->toIso8601String(),
            'stale' => $stale,
        ];
    }

    private static function valid(mixed $p): bool
    {
        if (! is_array($p) || ! is_string($p['month'] ?? null) || ! preg_match('/^\d{4}-\d{2}$/', $p['month'])
            || ! isset($p['totals']['sessions'], $p['totals']['machineCount'], $p['zones'], $p['topMachines'])
            || ! is_array($p['zones']) || ! is_array($p['topMachines'])) {
            return false;
        }

        return collect($p['zones'])->every(fn ($z) => isset($z['zone'], $z['sessionCount'], $z['machineCount']))
            && collect($p['topMachines'])->every(fn ($x) => isset($x['machineId'], $x['zone'], $x['sessionCount']))
            && collect($p['hourly'] ?? [])->every(fn ($h) => isset($h['hour'], $h['sessionCount']));
    }
}
