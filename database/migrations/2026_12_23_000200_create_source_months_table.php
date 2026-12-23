<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * สถิติของเดือนที่จบแล้ว (หน้าต่างสถิติดูย้อนหลัง) — ดึงจากระบบต้นทางครั้งเดียวแล้วเก็บถาวร (ผู้ใช้ตกลง 2026-12-23)
 * ล้างเมื่อกด "ดึงข้อมูลใหม่ตอนนี้" หรือเปลี่ยน URL ในหลังบ้าน
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('source_months', function (Blueprint $table) {
            $table->id();
            $table->string('source', 50);
            $table->string('month', 7); // Y-m
            $table->longText('payload'); // ยอดรวมเท่านั้น
            $table->timestamp('fetched_at');
            $table->timestamps();
            $table->unique(['source', 'month']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('source_months');
    }
};
