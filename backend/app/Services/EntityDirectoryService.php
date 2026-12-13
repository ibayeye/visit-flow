<?php

namespace App\Services;

use App\Models\Activity;
use App\Models\Entity;
use Illuminate\Support\Collection;

class EntityDirectoryService
{
    /**
     * Retrieve entity choices with master-first lookup, visit-history fallback,
     * deduplication, and type-based disambiguation for similar names.
     *
     * @return array{items: array<int, array<string, mixed>>, source: string}
     */
    public function search(?string $segment = null, ?string $search = null): array
    {
        $normalizedSearch = $search !== null ? trim($search) : null;
        if ($normalizedSearch === '') {
            $normalizedSearch = null;
        }

        $masterQuery = Entity::query()->where('is_active', true);

        if ($segment !== null && $segment !== '') {
            $masterQuery->where('segment', $segment);
        }

        if ($normalizedSearch !== null) {
            $like = '%'.mb_strtolower($normalizedSearch).'%';
            $masterQuery->where(function ($q) use ($like) {
                $q->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(type) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(region) LIKE ?', [$like]);
            });
        }

        $masterRows = $masterQuery
            ->orderBy('name')
            ->orderBy('type')
            ->get()
            ->map(fn (Entity $entity): array => [
                'id' => $entity->id,
                'name' => $entity->name,
                'type' => $entity->type,
                'segment' => $entity->segment,
                'region' => $entity->region,
                'source' => 'master',
            ]);

        if ($masterRows->isNotEmpty()) {
            return [
                'items' => $this->deduplicateAndFormat($masterRows),
                'source' => 'master',
            ];
        }

        // Fallback to visit history when master data has no relevant choices.
        $historyQuery = Activity::query()
            ->select(['entity_id', 'entity_name', 'entity_type', 'segment', 'region'])
            ->orderByDesc('visit_date');

        if ($segment !== null && $segment !== '') {
            $historyQuery->where('segment', $segment);
        }

        if ($normalizedSearch !== null) {
            $like = '%'.mb_strtolower($normalizedSearch).'%';
            $historyQuery->where(function ($q) use ($like) {
                $q->whereRaw('LOWER(entity_name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(entity_type) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(region) LIKE ?', [$like]);
            });
        }

        $historyRows = $historyQuery
            ->get()
            ->map(fn (Activity $activity): array => [
                'id' => $activity->entity_id,
                'name' => $activity->entity_name,
                'type' => $activity->entity_type,
                'segment' => $activity->segment,
                'region' => $activity->region,
                'source' => 'history',
            ]);

        if ($historyRows->isNotEmpty()) {
            return [
                'items' => $this->deduplicateAndFormat($historyRows),
                'source' => 'history',
            ];
        }

        return [
            'items' => [],
            'source' => 'empty',
        ];
    }

    /**
     * Resolve an entity by ID from master data first, falling back to visit history.
     *
     * @return array{id: string, name: string, type: string, segment: string, region: string, source: string}|null
     */
    public function resolveById(string $entityId): ?array
    {
        $entity = Entity::query()->where('id', $entityId)->first();
        if ($entity !== null) {
            return [
                'id' => $entity->id,
                'name' => $entity->name,
                'type' => $entity->type,
                'segment' => $entity->segment,
                'region' => $entity->region,
                'source' => 'master',
            ];
        }

        $historical = Activity::query()
            ->where('entity_id', $entityId)
            ->orderByDesc('visit_date')
            ->first();

        if ($historical !== null) {
            return [
                'id' => $historical->entity_id,
                'name' => $historical->entity_name,
                'type' => $historical->entity_type,
                'segment' => $historical->segment,
                'region' => $historical->region,
                'source' => 'history',
            ];
        }

        return null;
    }

    /**
     * Deduplicate entity options by (name, type, segment) and distinguish
     * identical/similar names using their entity type.
     *
     * @param  Collection<int, array<string, mixed>>  $rows
     * @return array<int, array<string, mixed>>
     */
    private function deduplicateAndFormat(Collection $rows): array
    {
        $unique = [];

        foreach ($rows as $row) {
            $dedupeKey = implode('|', [
                mb_strtolower(trim((string) $row['name'])),
                mb_strtolower(trim((string) $row['type'])),
                strtoupper(trim((string) $row['segment'])),
            ]);

            if (! isset($unique[$dedupeKey])) {
                $unique[$dedupeKey] = $row;
            }
        }

        $items = array_values($unique);

        // Count occurrences of each normalized entity name to flag disambiguation.
        $nameCounts = [];
        foreach ($items as $item) {
            $normName = mb_strtolower(trim((string) $item['name']));
            $nameCounts[$normName] = ($nameCounts[$normName] ?? 0) + 1;
        }

        return array_map(function (array $item) use ($nameCounts): array {
            $normName = mb_strtolower(trim((string) $item['name']));
            $needsDisambiguation = ($nameCounts[$normName] ?? 0) > 1;

            return [
                ...$item,
                'needsDisambiguation' => $needsDisambiguation,
                'displayLabel' => $needsDisambiguation
                    ? sprintf('%s (%s)', $item['name'], $item['type'])
                    : $item['name'],
            ];
        }, $items);
    }
}
