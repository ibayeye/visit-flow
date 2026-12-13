<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\Entity;
use App\Services\EntityDirectoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EntityController extends Controller
{
    public function __construct(
        private readonly EntityDirectoryService $entityDirectory
    ) {}

    /**
     * Directory lookup for visit planning (master-first + history fallback + dedupe).
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'segment' => ['nullable', 'string', Rule::in(Entity::SEGMENTS)],
            'search' => ['nullable', 'string', 'max:120'],
        ], [
            'segment.in' => 'Segmen harus B2G atau B2B.',
        ]);

        $result = $this->entityDirectory->search(
            $validated['segment'] ?? null,
            $validated['search'] ?? null
        );

        return response()->json([
            'data' => $result['items'],
            'meta' => [
                'source' => $result['source'],
                'total' => count($result['items']),
            ],
        ]);
    }

    /**
     * Supervisor master data listing (includes active & inactive entities).
     */
    public function manage(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'segment' => ['nullable', 'string', Rule::in(Entity::SEGMENTS)],
            'search' => ['nullable', 'string', 'max:120'],
        ], [
            'segment.in' => 'Segmen harus B2G atau B2B.',
        ]);

        $query = Entity::query();

        if (! empty($validated['segment'])) {
            $query->where('segment', $validated['segment']);
        }

        if (! empty($validated['search'])) {
            $like = '%'.mb_strtolower(trim($validated['search'])).'%';
            $query->where(function ($q) use ($like) {
                $q->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(type) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(region) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(id) LIKE ?', [$like]);
            });
        }

        $entities = $query
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->orderBy('type')
            ->get();

        return response()->json([
            'data' => $entities->map(fn (Entity $e) => $this->formatMasterEntity($e))->values(),
            'meta' => [
                'total' => $entities->count(),
                'active' => $entities->where('is_active', true)->count(),
                'inactive' => $entities->where('is_active', false)->count(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:160'],
            'type' => ['required', 'string', 'min:2', 'max:80'],
            'segment' => ['required', 'string', Rule::in(Entity::SEGMENTS)],
            'region' => ['required', 'string', 'min:2', 'max:100'],
            'isActive' => ['sometimes', 'boolean'],
        ], [
            'name.required' => 'Nama entitas wajib diisi.',
            'name.min' => 'Nama entitas minimal 2 karakter.',
            'type.required' => 'Jenis entitas wajib diisi.',
            'type.min' => 'Jenis entitas minimal 2 karakter.',
            'segment.required' => 'Segmen wajib dipilih.',
            'segment.in' => 'Segmen harus B2G atau B2B.',
            'region.required' => 'Wilayah wajib diisi.',
            'region.min' => 'Wilayah minimal 2 karakter.',
        ]);

        $name = trim($validated['name']);
        $type = trim($validated['type']);
        $segment = $validated['segment'];
        $region = trim($validated['region']);

        if ($this->hasDuplicate($name, $type, $segment)) {
            return response()->json([
                'message' => 'Entitas dengan nama, jenis, dan segmen yang sama sudah terdaftar.',
                'errors' => [
                    'name' => ['Kombinasi nama, jenis entitas, dan segmen sudah ada.'],
                ],
            ], 422);
        }

        $entity = Entity::create([
            'id' => $this->generateNextEntityId(),
            'name' => $name,
            'type' => $type,
            'segment' => $segment,
            'region' => $region,
            'is_active' => $validated['isActive'] ?? true,
        ]);

        return response()->json([
            'message' => 'Entitas berhasil ditambahkan.',
            'data' => $this->formatMasterEntity($entity),
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $entity = Entity::query()->where('id', $id)->first();
        if ($entity === null) {
            return response()->json([
                'message' => 'Entitas tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:160'],
            'type' => ['required', 'string', 'min:2', 'max:80'],
            'segment' => ['required', 'string', Rule::in(Entity::SEGMENTS)],
            'region' => ['required', 'string', 'min:2', 'max:100'],
            'isActive' => ['sometimes', 'boolean'],
        ], [
            'name.required' => 'Nama entitas wajib diisi.',
            'type.required' => 'Jenis entitas wajib diisi.',
            'segment.required' => 'Segmen wajib dipilih.',
            'segment.in' => 'Segmen harus B2G atau B2B.',
            'region.required' => 'Wilayah wajib diisi.',
        ]);

        $name = trim($validated['name']);
        $type = trim($validated['type']);
        $segment = $validated['segment'];

        if ($this->hasDuplicate($name, $type, $segment, $entity->id)) {
            return response()->json([
                'message' => 'Entitas dengan nama, jenis, dan segmen yang sama sudah terdaftar.',
                'errors' => [
                    'name' => ['Kombinasi nama, jenis entitas, dan segmen sudah ada.'],
                ],
            ], 422);
        }

        $entity->fill([
            'name' => $name,
            'type' => $type,
            'segment' => $segment,
            'region' => trim($validated['region']),
        ]);

        if (array_key_exists('isActive', $validated)) {
            $entity->is_active = (bool) $validated['isActive'];
        }

        $entity->save();

        return response()->json([
            'message' => 'Entitas berhasil diperbarui.',
            'data' => $this->formatMasterEntity($entity),
        ]);
    }

    public function destroy(string $id): JsonResponse
    {
        $entity = Entity::query()->where('id', $id)->first();
        if ($entity === null) {
            return response()->json([
                'message' => 'Entitas tidak ditemukan.',
            ], 404);
        }

        $entity->delete();

        return response()->json([
            'message' => 'Entitas berhasil dihapus dari master data.',
        ]);
    }

    private function generateNextEntityId(): string
    {
        $maxNumber = 0;

        $allIds = Entity::query()
            ->pluck('id')
            ->merge(Activity::query()->distinct()->pluck('entity_id'));

        foreach ($allIds as $id) {
            if (preg_match('/^ent-(\d+)$/', (string) $id, $matches)) {
                $num = (int) $matches[1];
                if ($num > $maxNumber) {
                    $maxNumber = $num;
                }
            }
        }

        return sprintf('ent-%03d', $maxNumber + 1);
    }

    private function hasDuplicate(string $name, string $type, string $segment, ?string $ignoreId = null): bool
    {
        $query = Entity::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->whereRaw('LOWER(type) = ?', [mb_strtolower($type)])
            ->where('segment', $segment);

        if ($ignoreId !== null) {
            $query->where('id', '!=', $ignoreId);
        }

        return $query->exists();
    }

    /**
     * @return array<string, mixed>
     */
    private function formatMasterEntity(Entity $entity): array
    {
        return [
            'id' => $entity->id,
            'name' => $entity->name,
            'type' => $entity->type,
            'segment' => $entity->segment,
            'region' => $entity->region,
            'isActive' => (bool) $entity->is_active,
            'createdAt' => $entity->created_at?->toIso8601String(),
            'updatedAt' => $entity->updated_at?->toIso8601String(),
        ];
    }
}
