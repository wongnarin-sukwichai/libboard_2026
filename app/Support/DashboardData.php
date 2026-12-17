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
            'booths' => self::booths(),
            'nap' => self::nap(),
            'complab' => self::complab(),
            'carrels' => self::carrels(),
            'rooms' => self::rooms(),
            'lab' => self::lab(),
            'isan' => self::isan(),
        ];
    }

    /** ศูนย์สารนิเทศอีสานสิรินธร (หมุด 2D) · ยังไม่มีระบบจริง — ต่อไป: GET /api/isan/summary?date=today */
    public static function isan(): array
    {
        return [
            'visitors_today' => 74,
            'inside_now' => self::jitter(9, 2, 0, 30),
            'items_used' => 41,
            'hourly' => [0, 4, 9, 8, 5, 6, 10, 11, 9, 7, 3, 2, 0],
            'by_type' => ['นิสิต' => 52, 'อาจารย์/นักวิจัย' => 13, 'บุคคลภายนอก' => 9],
            'top' => ['ผ้าไหมและผ้าทออีสาน', 'วรรณกรรมอีสาน (หนังสือผูก/ใบลาน)', 'ประวัติศาสตร์ท้องถิ่นมหาสารคาม'],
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

    /** ห้องย่อย ROOM 01–07 ชั้น 3 (จุด 3A) · ต่อไป: GET /api/booths/status · status: use | soon | free */
    public static function booths(): array
    {
        return [
            'uses_today' => 26,
            'avg_minutes' => 74,
            'hourly_in_use' => [1, 3, 5, 6, 6, 7, 6, 7, 6, 5, 4, 3, 1],
            'list' => [
                ['ROOM 01', 'use', 'ถึง 11:30'], ['ROOM 02', 'free', 'ว่าง'], ['ROOM 03', 'use', 'ถึง 12:00'], ['ROOM 04', 'soon', 'จอง 11:00'],
                ['ROOM 05', 'use', 'ถึง 13:00'], ['ROOM 06', 'free', 'ว่าง'], ['ROOM 07', 'use', 'ถึง 11:30'],
            ],
        ];
    }

    /** Nap Zone ชั้น 3 (จุด 3B) · ต่อไป: GET /api/nap/summary?date=today */
    public static function nap(): array
    {
        return [
            'beds' => 6,
            'in_use' => self::jitter(4, 1, 0, 6),
            'users_today' => 47,
            'avg_minutes' => 36,
            'hourly_in_use' => [0, 1, 2, 2, 4, 5, 6, 5, 4, 3, 2, 1, 0],
            'by_type' => ['ปริญญาตรี' => 39, 'บัณฑิตศึกษา' => 6, 'บุคลากร' => 2],
        ];
    }

    /** ห้องคอมพิวเตอร์ ชั้น 3 (จุด 3C) · ต่อไป: GET /api/complab/summary?date=today */
    public static function complab(): array
    {
        return [
            'pcs' => 12,
            'in_use' => self::jitter(8, 2, 0, 12),
            'users_today' => 74,
            'avg_minutes' => 48,
            'hourly_in_use' => [2, 5, 8, 10, 7, 8, 10, 11, 10, 8, 5, 3, 1],
            'by_use' => [['สืบค้น/ทำรายงาน', 34], ['พิมพ์งาน', 22], ['ฐานข้อมูลออนไลน์', 18]],
        ];
    }

    /** ห้องเรียนรู้ ชั้น 4 · ต่อไป: GET /api/libroom/rooms/status · status: use | soon | free */
    public static function rooms(): array
    {
        return [
            'bookings_today' => 64,
            'no_show' => 3,
            'hourly_in_use' => [3, 9, 12, 14, 15, 16, 15, 17, 15, 13, 10, 6, 3],
            // ลำดับตรงกับโมเดล (buildingScene.js ชั้น 4): C1–C5, B1–B8, A1–A8
            'list' => [
                ['C1', 'use', 'ถึง 12:00'], ['C2', 'free', 'ว่าง'], ['C3', 'use', 'ถึง 11:30'], ['C4', 'soon', 'จอง 11:00'], ['C5', 'free', 'ว่าง'],
                ['B1', 'soon', 'จอง 11:00'], ['B2', 'use', 'ถึง 12:30'], ['B3', 'free', 'ว่าง'], ['B4', 'use', 'ถึง 14:00'],
                ['B5', 'use', 'ถึง 12:00'], ['B6', 'free', 'ว่าง'], ['B7', 'use', 'ถึง 13:30'], ['B8', 'free', 'ว่าง'],
                ['A1', 'use', 'ถึง 11:30'], ['A2', 'free', 'ว่าง'], ['A3', 'use', 'ถึง 12:00'], ['A4', 'soon', 'จอง 11:30'],
                ['A5', 'use', 'ถึง 13:00'], ['A6', 'use', 'ถึง 12:30'], ['A7', 'free', 'ว่าง'], ['A8', 'use', 'ถึง 14:00'],
            ],
        ];
    }

    /** ห้องอ่านเดี่ยว (carrel) หน้าห้องเรียนรู้ ชั้น 4 (จุด 4C) · ของจริง 21 ห้อง (แถว 3·7·7·4) · ต่อไป: GET /api/carrels/summary?date=today */
    public static function carrels(): array
    {
        return [
            'seats' => 21,
            'in_use' => self::jitter(13, 3, 0, 21),
            'users_today' => 96,
            'avg_minutes' => 65,
            'hourly_in_use' => [2, 6, 10, 13, 12, 11, 14, 16, 15, 12, 9, 6, 2],
            'by_type' => ['ปริญญาตรี' => 71, 'บัณฑิตศึกษา' => 19, 'บุคลากร' => 6],
        ];
    }

    /** ห้องอบรมคอมพิวเตอร์ A412 (จุด 4A) · ต่อไป: GET /api/lab/summary?date=today */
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
