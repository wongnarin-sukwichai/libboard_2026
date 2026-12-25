<?php

namespace App\Support;

/**
 * ข้อมูลของหน้าแดชบอร์ด (โครง JSON เดียวกับ DATA ในต้นแบบ ref/msu-library-dashboard)
 *
 * ข้อมูลจริง: แผง 3A/3B/4B + modal สถิติ มาจาก LibRoomStats (LibRoom) · 3C + หน้าต่างสถิติคอมพิวเตอร์ มาจาก ComLibStats · 2A/KPI ผู้เข้าใช้/ชีพจร มาจาก GateStats (ระบบประตู) · 4D + หน้าต่างสถิติ E-TRAINING มาจาก ETrainingStats · ที่เหลือยังเป็น **ข้อมูลจำลอง** — เมื่อมี API จริงของแต่ละระบบ ให้แทนที่เมธอดย่อย (gate, circulation, ...)
 * ด้วยการเรียก API/ฐานข้อมูลจริง โดยคืนโครงเดิม หน้าเว็บไม่ต้องแก้
 * ค่ารายชั่วโมงคือช่วง 08:00–20:00 รวม 13 ช่อง
 */
class DashboardData
{
    /** ทุกระบบรวมกัน (ส่งให้หน้าแรกทาง Inertia prop และ GET /data/dashboard) */
    public static function current(): array
    {
        $libroom = LibRoomStats::dashboard(); // ข้อมูลจริง · null = ยังดึงไม่ได้

        return [
            'mock' => true, // ยกเว้น gate (ระบบประตู), booths, nap, rooms, usage (LibRoom), complab (ComLib) และ a410 (E-TRAINING)
            'updated_at' => now()->toIso8601String(),
            'gate' => GateStats::dashboard(), // ข้อมูลจริง (ระบบประตู) · null = ยังดึงไม่ได้
            'circulation' => self::circulation(),
            'booths' => $libroom['booths'] ?? null,
            'nap' => $libroom['nap'] ?? null,
            'complab' => ComLibStats::dashboard(), // ข้อมูลจริง (ระบบคอมพิวเตอร์ ComLib) · null = ยังดึงไม่ได้
            'carrels' => self::carrels(),
            'rooms' => $libroom['rooms'] ?? null,
            'usage' => $libroom['usage'] ?? null,
            'lab' => self::lab(),
            'a410' => ETrainingStats::dashboard(), // ข้อมูลจริง (ระบบ E-TRAINING) · null = ยังดึงไม่ได้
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
