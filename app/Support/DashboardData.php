<?php

namespace App\Support;

/**
 * ข้อมูลของหน้าแดชบอร์ด (โครง JSON เดียวกับ DATA ในต้นแบบ ref/msu-library-dashboard)
 *
 * ตอนนี้เป็น **ข้อมูลจำลอง** ทุกค่า — เมื่อมี API จริงของแต่ละระบบ ให้แทนที่เมธอดย่อย (gate, circulation, ...)
 * ด้วยการเรียก API/ฐานข้อมูลจริง โดยคืนโครงเดิม หน้าเว็บไม่ต้องแก้
 * ค่ารายชั่วโมงคือช่วง 08:00–20:00 รวม 13 ช่อง
 */
class DashboardData
{
    /** ทุกระบบรวมกัน (ส่งให้หน้าแรกทาง Inertia prop และ GET /data/dashboard) */
    public static function current(): array
    {
        return [
            'mock' => true,
            'updated_at' => now()->toIso8601String(),
            'gate' => self::gate(),
            'circulation' => self::circulation(),
            'seating' => self::seating(),
            'rooms' => self::rooms(),
            'lab' => self::lab(),
        ];
    }

    /** ประตูทางเข้า–ออก · ต่อไป: GET /api/gate/summary?date=today */
    public static function gate(): array
    {
        return [
            'in_today' => 1284,
            'out_today' => 1006,
            'vs_yesterday_pct' => 8,
            'hourly' => [42, 118, 96, 88, 104, 132, 168, 150, 121, 98, 76, 54, 37],
            'by_type' => ['นิสิต' => 1046, 'บุคลากร' => 148, 'บุคคลภายนอก' => 90],
            // คนในแต่ละชั้นตอนนี้ (จำลองให้ขยับทุกครั้งที่เรียก)
            'by_floor' => ['2' => self::jitter(58, 6, 20, 120), '3' => self::jitter(146, 6, 60, 220), '4' => self::jitter(74, 4, 20, 120)],
        ];
    }

    /** เคาน์เตอร์ยืม–คืน · ต่อไป: GET /api/circulation/summary?date=today */
    public static function circulation(): array
    {
        return [
            'borrow' => 196,
            'return' => 155,
            'new_members' => 9,
            'fines_baht' => 340,
            'queue_now' => 3,
            'hourly' => [6, 22, 30, 28, 35, 41, 38, 44, 36, 29, 22, 15, 5],
            'top' => ['การเขียนโปรแกรม Python', 'ประวัติศาสตร์อีสาน', 'สถิติเพื่อการวิจัย'],
        ];
    }

    /** ที่นั่งอ่าน ชั้น 3 · ต่อไป: GET /api/seating/live */
    public static function seating(): array
    {
        return [
            'seats' => 220,
            'nap_total' => 16,
            'nap_used' => self::jitter(11, 2, 0, 16),
            'hourly_pct' => [12, 35, 52, 61, 70, 74, 78, 81, 76, 68, 60, 49, 30],
            'zones' => [['Pavilion Zone', 14], ['โต๊ะกลาง', 41], ['ริมชั้นหนังสือ', 19]],
        ];
    }

    /** ห้องเรียนรู้ ชั้น 4 · ต่อไป: GET /api/libroom/rooms/status · status: use | soon | free */
    public static function rooms(): array
    {
        return [
            'bookings_today' => 38,
            'no_show' => 3,
            'hourly_in_use' => [2, 6, 7, 8, 9, 10, 9, 10, 9, 8, 6, 4, 2],
            'list' => [
                ['C1', 'use', 'ถึง 12:00'], ['C2', 'use', 'ถึง 11:30'], ['C3', 'free', 'ว่าง'], ['C4', 'use', 'ถึง 13:00'],
                ['B1', 'soon', 'จอง 11:00'], ['B2', 'use', 'ถึง 12:30'], ['B3', 'free', 'ว่าง'], ['B4', 'use', 'ถึง 14:00'],
                ['A1', 'use', 'ถึง 11:30'], ['A2', 'free', 'ว่าง'], ['A3', 'use', 'ถึง 12:00'], ['A4', 'soon', 'จอง 11:30'],
            ],
        ];
    }

    /** ห้องอบรมคอมพิวเตอร์ · ต่อไป: GET /api/lab/summary?date=today */
    public static function lab(): array
    {
        return [
            'pcs' => 40,
            'in_use' => self::jitter(27, 2, 0, 40),
            'trainees_today' => 86,
            'hourly_in_use' => [4, 30, 34, 33, 12, 8, 26, 28, 27, 10, 6, 4, 2],
            'classes' => [
                ['09:00–12:00', 'การสืบค้นฐานข้อมูล Scopus', '32 คน'],
                ['13:00–15:00', 'EndNote สำหรับบัณฑิตศึกษา', '28 คน'],
                ['15:30–16:30', 'Canva สำหรับงานนำเสนอ', '26 คน'],
            ],
        ];
    }

    /** ค่าจำลองที่ขยับรอบค่าฐาน (ลบออกเมื่อใช้ข้อมูลจริง) */
    private static function jitter(int $base, int $amp, int $lo, int $hi): int
    {
        return max($lo, min($hi, $base + random_int(-$amp, $amp)));
    }
}
