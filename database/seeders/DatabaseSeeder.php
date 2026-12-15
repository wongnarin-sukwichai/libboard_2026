<?php

namespace Database\Seeders;

use App\Models\User;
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
    }
}
