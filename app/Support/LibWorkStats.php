<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * สถิติงานบุคคล จากระบบลงเวลา LibWork (libwork_new · GET {url}/api/stats/summary?fy=, Bearer token จากแท็บ "API token" ของ LibWork)
 * - แสดงในแท็บ "บุคคล" ของหมุด 2C หลังใส่ PIN เลขานุการเท่านั้น (GET /secretary/personnel) — ห้ามใส่ใน /data/dashboard (ผู้ใช้ตกลง 2026-12-23)
 * - นับตามปีงบประมาณ (ต.ค.–ก.ย.) เหมือน LibWork · ปีงบนี้: ดึงตามรอบที่ตั้งเก็บ source_snapshots · ปีงบก่อน 2 ปี: ดึงครั้งเดียวเก็บ source_months (key fyYYYY)
 * - ต้นทางส่งยอดรวมเท่านั้น · เก็บเฉพาะ key ที่รู้จัก · กลุ่มงานที่มีน้อยกว่า MIN_GROUP คนตัดทิ้งก่อนเก็บ (ค่าเฉลี่ยต่อคน = ตัวเลขของคนนั้น · PDPA)
 */
class LibWorkStats
{
    public const SOURCE = 'libwork';

    public const MIN_GROUP = 3;

    /** ปีงบที่เลือกดูได้ (ปีงบนี้ + ก่อนหน้า) */
    public const YEARS = 3;

    public static function currentFy(): int
    {
        $d = CarbonImmutable::now();

        return $d->year + 543 + ($d->month >= 10 ? 1 : 0);
    }

    /** @throws SourceError */
    public static function fetch(?string $fy = null, ?string $url = null, ?string $token = null): array
    {
        $raw = Sources::get(self::SOURCE, '/api/stats/summary', $fy ? ['fy' => $fy] : [], $url, $token);
        if (! self::valid($raw)) {
            throw new SourceError('ข้อมูลที่ได้ไม่ตรงรูปแบบสถิติของ LibWork');
        }
        if ($fy && (int) $raw['fiscal_year'] !== (int) $fy) {
            throw new SourceError("LibWork ส่งปีงบ {$raw['fiscal_year']} มาแทนปีงบ {$fy}");
        }

        return self::clean($raw);
    }

    /** ปีงบนี้ (ดึงใหม่ถ้าถึงรอบ) · null = ยังไม่ได้ตั้ง/ยังไม่เคยดึงได้ */
    public static function current(): ?array
    {
        Sources::refresh(self::SOURCE);
        $snap = Sources::snapshot(self::SOURCE);
        if (! $snap || ! self::valid($snap->payload)) {
            return null;
        }

        return self::view($snap->payload, $snap->fetched_at, Sources::lastError(self::SOURCE) !== null);
    }

    /** ปีงบที่จบแล้ว · null = ดึงไม่ได้ */
    public static function history(int $fy): ?array
    {
        $data = Sources::history(self::SOURCE, "fy$fy", fn () => self::fetch((string) $fy), $fy < self::currentFy());

        return $data ? self::view($data, now(), false) : null;
    }

    private static function view(array $p, $fetchedAt, bool $stale): array
    {
        return $p + [
            'years' => range(self::currentFy(), self::currentFy() - self::YEARS + 1),
            'min_group' => self::MIN_GROUP,
            'fetched_at' => $fetchedAt?->toIso8601String(),
            'stale' => $stale,
        ];
    }

    private static function valid(mixed $p): bool
    {
        return is_array($p) && isset($p['fiscal_year'], $p['from'], $p['to'], $p['headcount']['total'], $p['today'])
            && is_array($p['months'] ?? null) && is_array($p['departments'] ?? null) && is_array($p['headcount']['by_type'] ?? null);
    }

    /** เก็บเฉพาะยอดรวมที่รู้จัก · ตัดกลุ่มงานเล็ก */
    private static function clean(array $p): array
    {
        $leave = fn (array $l) => array_map('floatval', array_intersect_key($l, array_flip(['sick', 'personal', 'vacation', 'other'])) + ['sick' => 0, 'personal' => 0, 'vacation' => 0, 'other' => 0]);
        $t = $p['totals'] ?? null;
        $today = $p['today'];

        return [
            'fiscal_year' => (int) $p['fiscal_year'],
            'from' => (string) $p['from'],
            'to' => (string) $p['to'],
            'generated_at' => (string) ($p['generated_at'] ?? ''),
            'headcount' => [
                'total' => (int) $p['headcount']['total'],
                'by_type' => array_values(array_map(fn ($r) => ['name' => (string) $r['name'], 'count' => (int) $r['count']], $p['headcount']['by_type'])),
            ],
            'today' => [
                'date' => (string) ($today['date'] ?? ''),
                'workday' => (bool) ($today['workday'] ?? false),
                ...array_map('intval', array_intersect_key($today, array_flip(['total', 'present', 'late', 'leave', 'duty', 'not_checked_in', 'ot']))),
            ],
            'totals' => $t ? [
                'people' => (int) ($t['people'] ?? 0),
                'workdays' => (int) ($t['workdays'] ?? 0),
                'present_days' => (float) ($t['present_days'] ?? 0),
                'absent_days' => (float) ($t['absent_days'] ?? 0),
                'late_count' => (int) ($t['late_count'] ?? 0),
                'leave_days' => $leave($t['leave_days'] ?? []),
                'leave_total' => (float) ($t['leave_total'] ?? 0),
                'duty_days' => (float) ($t['duty_days'] ?? 0),
                'ot_hours' => (float) ($t['ot_hours'] ?? 0),
            ] : null,
            'months' => array_values(array_map(fn ($m) => [
                'month' => (string) $m['month'],
                'leave_days' => $leave($m['leave_days'] ?? []),
                'leave_total' => (float) ($m['leave_total'] ?? 0),
                'duty_days' => (float) ($m['duty_days'] ?? 0),
                'late_count' => (int) ($m['late_count'] ?? 0),
                'ot_hours' => (float) ($m['ot_hours'] ?? 0),
            ], $p['months'])),
            'departments' => array_values(array_map(fn ($d) => [
                'name' => (string) $d['name'],
                'people' => (int) $d['people'],
                'per_person' => array_map('floatval', array_intersect_key($d['per_person'] ?? [], array_flip(['leave_days', 'late_count', 'absent_days', 'ot_hours']))),
            ], array_filter($p['departments'], fn ($d) => (int) ($d['people'] ?? 0) >= self::MIN_GROUP))),
            'departments_hidden' => count(array_filter($p['departments'], fn ($d) => (int) ($d['people'] ?? 0) < self::MIN_GROUP)),
        ];
    }
}
