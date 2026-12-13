<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Entity extends Model
{
    public const SEGMENT_B2G = 'B2G';
    public const SEGMENT_B2B = 'B2B';
    public const SEGMENTS = [self::SEGMENT_B2G, self::SEGMENT_B2B];

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'name',
        'type',
        'segment',
        'region',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }
}
