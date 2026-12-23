<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** สถิติเดือนที่จบแล้วของระบบต้นทาง (เก็บถาวร ไม่ดึงซ้ำ) */
class SourceMonth extends Model
{
    protected $fillable = ['source', 'month', 'payload', 'fetched_at'];

    protected function casts(): array
    {
        return ['payload' => 'array', 'fetched_at' => 'datetime'];
    }
}
