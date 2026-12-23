<?php

namespace Database\Seeders;

use App\Models\User;
use App\Support\Pins;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * บัญชีผู้ดูแลระบบตั้งต้น (login ได้ทั้ง Google และรหัสผ่านสำรอง)
     * รันซ้ำได้: อัปเดตตามอีเมล ไม่สร้างซ้ำ
     */
    public function run(): void
    {
        User::query()->updateOrCreate(
            ['email' => 'wongnarin.s@msu.ac.th'],
            [
                'name' => 'Wongnarin S.',
                'role' => 'admin',
                'password' => 'w123',
                'is_active' => true,
            ],
        );

        // PIN หน้าแรก / สำนักงานเลขานุการ เริ่มต้น 1234 (ตั้งเฉพาะที่ยังไม่มี ไม่ทับที่ admin ตั้งไว้) — เปลี่ยนในหลังบ้าน "ตั้งค่า PIN" ก่อนใช้จริง
        Pins::seedDefaults();
    }
}
