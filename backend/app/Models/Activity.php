<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Activity extends Model
{
    use HasUuids;

    public const STATUS_NOT_VISITED = 'NOT_VISITED';
    public const STATUS_VISITED = 'VISITED';
    public const STATUSES = [self::STATUS_NOT_VISITED, self::STATUS_VISITED];

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'user_id',
        'entity_id',
        'entity_name',
        'entity_type',
        'region',
        'segment',
        'sales_name',
        'visit_date',
        'status',
        'notes',
        'visited_at',
    ];

    protected function casts(): array
    {
        return [
            'visit_date' => 'date:Y-m-d',
            'visited_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function toApiArray(): array
    {
        return [
            'id' => $this->id,
            'entityId' => $this->entity_id,
            'entityName' => $this->entity_name,
            'entityType' => $this->entity_type,
            'region' => $this->region,
            'segment' => $this->segment,
            'salesName' => $this->sales_name,
            'visitDate' => $this->visit_date?->format('Y-m-d'),
            'status' => $this->status,
            'notes' => $this->notes,
            'visitedAt' => $this->visited_at?->toIso8601String(),
            'createdBy' => $this->user_id,
            'createdAt' => $this->created_at?->toIso8601String(),
            'updatedAt' => $this->updated_at?->toIso8601String(),
        ];
    }
}
