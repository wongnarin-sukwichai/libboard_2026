<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * สถิติ E-TRAINING (หลักสูตรออนไลน์ AI) จาก GET {url}/api/public/analytics/ (Bearer token · ต้องมี / ท้าย ไม่งั้นต้นทางตอบ 308)
 * แสดงที่หมุด 4D (A410) + หน้าต่างสถิติ E-TRAINING (TrainingModal.vue) · ผู้ใช้ตกลง 2026-12-25: เอาเฉพาะข้อมูลที่ API ให้
 * - ยอดรวมสะสมทั้งระบบ ไม่มีข้อมูลรายบุคคล และไม่มีตัวเลือกเดือน (API ไม่รับช่วงเวลา) จึงไม่มี history
 * - monthlyRegistrations = การลงทะเบียนเรียนรายเดือน · เดือนที่ไม่มีคนลงทะเบียน API ไม่ส่งมา → เติม 0
 */
class ETrainingStats
{
    private const SOURCE = 'etraining';

    /** กราฟรายเดือนแสดงไม่เกินกี่เดือนล่าสุด */
    private const MONTHS = 13;

    /** @throws SourceError */
    public static function fetch(?string $month = null, ?string $url = null, ?string $token = null): array
    {
        $raw = Sources::get(self::SOURCE, '/api/public/analytics/', [], $url, $token);
        // เก็บเฉพาะส่วนที่ใช้ เผื่อต้นทางเพิ่มข้อมูลรายบุคคลภายหลังจะไม่หลุดเข้ามา
        $keep = array_intersect_key($raw, array_flip(['generatedAt', 'summary', 'facultyStats', 'categoryStats', 'popularCourses', 'podcasts', 'libraryTalks', 'monthlyRegistrations']));
        if (! self::valid($keep)) {
            throw new SourceError('ข้อมูลที่ได้ไม่ตรงรูปแบบที่ตกลงไว้');
        }

        return $keep;
    }

    public static function refreshIfStale(): void
    {
        Sources::refresh(self::SOURCE);
    }

    /** แผง 4D + หน้าต่าง · null = ยังไม่เคยดึงสำเร็จ */
    public static function dashboard(): ?array
    {
        $snapshot = Sources::snapshot(self::SOURCE);
        if (! $snapshot || ! self::valid($snapshot->payload)) {
            return null;
        }
        $p = $snapshot->payload;
        $s = $p['summary'];

        return [
            'learners' => (int) $s['learners'],
            'courses' => (int) $s['courses'],
            'enrollments' => [
                'total' => (int) $s['enrollments']['total'],
                'completed' => (int) $s['enrollments']['completed'],
                'inProgress' => (int) $s['enrollments']['inProgress'],
                'rate' => (float) $s['enrollments']['completionRate'],
            ],
            'quiz' => [
                'total' => (int) $s['quizAttempts']['total'],
                'passed' => (int) $s['quizAttempts']['passed'],
                'rate' => (float) $s['quizAttempts']['passRate'],
            ],
            'faculties' => self::desc(array_map(fn ($f) => ['name' => self::text($f['name']), 'count' => (int) $f['count']], $p['facultyStats'])),
            'categories' => self::desc(array_map(fn ($c) => [
                'name' => self::text($c['name']),
                'count' => (int) $c['count'],
                'courses' => self::desc(array_map(fn ($x) => ['title' => self::text($x['title']), 'count' => (int) $x['count']], $c['courses'] ?? [])),
            ], $p['categoryStats'])),
            'popular' => self::desc(array_map(fn ($c) => [
                'title' => self::text($c['title']),
                'category' => self::text($c['categoryName'] ?? ''),
                'count' => (int) $c['enrollments'],
            ], $p['popularCourses'])),
            'podcasts' => self::videos($p['podcasts'] ?? []),
            'talks' => self::videos($p['libraryTalks'] ?? []),
            'monthly' => self::monthly($p['monthlyRegistrations'] ?? []),
            'fetchedAt' => $snapshot->fetched_at->toIso8601String(),
            'stale' => Sources::lastError(self::SOURCE) !== null,
        ];
    }

    private static function videos(array $v): array
    {
        return [
            'published' => (int) ($v['totalPublished'] ?? 0),
            'views' => (int) ($v['totalViews'] ?? 0),
            'items' => self::desc(array_map(fn ($x) => ['title' => self::text($x['title'] ?? ''), 'count' => (int) ($x['viewCount'] ?? 0)], $v['videos'] ?? [])),
        ];
    }

    /** เรียงเดือนต่อเนื่อง เติม 0 ในเดือนที่ API ไม่ส่งมา · [['month' => 'Y-m', 'count' => n]] */
    private static function monthly(array $rows): array
    {
        $counts = [];
        foreach ($rows as $r) {
            if (preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', (string) ($r['month'] ?? ''))) {
                $counts[$r['month']] = (int) ($r['count'] ?? 0);
            }
        }
        if (! $counts) {
            return [];
        }
        ksort($counts);
        $first = array_key_first($counts);
        $out = [];
        for ($m = CarbonImmutable::createFromFormat('!Y-m', array_key_last($counts)); count($out) < self::MONTHS && $m->format('Y-m') >= $first; $m = $m->subMonthNoOverflow()) {
            $out[] = ['month' => $m->format('Y-m'), 'count' => $counts[$m->format('Y-m')] ?? 0];
        }

        return array_reverse($out);
    }

    private static function desc(array $rows): array
    {
        usort($rows, fn ($a, $b) => $b['count'] <=> $a['count']);

        return $rows;
    }

    private static function text(?string $s): string
    {
        return trim(preg_replace('/\s+/u', ' ', (string) $s));
    }

    private static function valid(mixed $p): bool
    {
        if (! is_array($p) || ! isset(
            $p['summary']['learners'], $p['summary']['courses'],
            $p['summary']['enrollments']['total'], $p['summary']['enrollments']['completed'], $p['summary']['enrollments']['inProgress'], $p['summary']['enrollments']['completionRate'],
            $p['summary']['quizAttempts']['total'], $p['summary']['quizAttempts']['passed'], $p['summary']['quizAttempts']['passRate'],
        )) {
            return false;
        }
        foreach (['facultyStats' => ['name', 'count'], 'categoryStats' => ['name', 'count'], 'popularCourses' => ['title', 'enrollments']] as $list => $fields) {
            if (! is_array($p[$list] ?? null) || ! collect($p[$list])->every(fn ($r) => is_array($r) && isset($r[$fields[0]], $r[$fields[1]]))) {
                return false;
            }
        }

        return collect($p['categoryStats'])->every(fn ($c) => collect($c['courses'] ?? [])->every(fn ($x) => isset($x['title'], $x['count'])));
    }
}
