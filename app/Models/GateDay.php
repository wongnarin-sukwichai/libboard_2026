<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** ยอดเข้า–ออกของวันที่จบแล้ว ต่ออาคาร (ระบบประตู · App\Support\GateStats) · date เก็บเป็นข้อความ Y-m-d (ไม่ cast เป็น date: sqlite จะต่อเวลาท้ายแล้วค้นช่วงวันที่ผิด) */
class GateDay extends Model
{
    protected $fillable = ['date', 'gate', 'entries', 'exits'];

    protected function casts(): array
    {
        return ['entries' => 'integer', 'exits' => 'integer'];
    }
}
