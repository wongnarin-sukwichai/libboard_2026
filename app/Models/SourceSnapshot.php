<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SourceSnapshot extends Model
{
    protected $fillable = ['source', 'payload', 'fetched_at'];

    protected function casts(): array
    {
        return ['payload' => 'array', 'fetched_at' => 'datetime'];
    }
}
