<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** ค่าตั้งระบบที่ admin แก้ได้จากหลังบ้าน (เช่น PIN หน้าแรก / PIN สำนักงานเลขานุการ) · value เก็บแบบเข้ารหัส */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $table) {
            $table->string('key', 50)->primary(); // เช่น pin.home, pin.secretary
            $table->text('value');                // เข้ารหัสด้วย APP_KEY (cast encrypted)
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
    }
};
