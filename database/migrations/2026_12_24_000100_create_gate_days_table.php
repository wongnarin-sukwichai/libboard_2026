<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * ยอดเข้า–ออกรายวันจากระบบประตู (หมุด 2A · ผู้ใช้ตกลง 2026-12-24)
 * เก็บเฉพาะวันที่จบแล้ว (ดึงครั้งเดียวเก็บถาวร) · วันนี้อยู่ใน source_snapshots (ดึงซ้ำตามรอบ)
 * ยอดรวมต่ออาคารเท่านั้น ไม่มีข้อมูลรายบุคคล
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gate_days', function (Blueprint $table) {
            $table->id();
            $table->date('date');
            $table->string('gate', 50); // A | B | S (MSU Space) หรือชื่อตามระบบประตูถ้าเป็นอาคารใหม่
            $table->unsignedInteger('entries')->default(0);
            $table->unsignedInteger('exits')->default(0);
            $table->timestamps();
            $table->unique(['date', 'gate']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gate_days');
    }
};
