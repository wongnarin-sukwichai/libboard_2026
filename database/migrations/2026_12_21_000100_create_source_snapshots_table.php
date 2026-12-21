<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** ข้อมูลล่าสุดที่ดึงได้จากระบบอื่น (1 แถวต่อ 1 ระบบ) — ระบบต้นทางล่มก็ยังแสดงค่าล่าสุดได้ */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('source_snapshots', function (Blueprint $table) {
            $table->id();
            $table->string('source', 50)->unique(); // เช่น libroom
            $table->longText('payload');            // JSON ตามที่ระบบต้นทางส่งมา (ยอดรวมเท่านั้น)
            $table->timestamp('fetched_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('source_snapshots');
    }
};
