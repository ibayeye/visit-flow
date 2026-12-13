<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreActivityRequest;
use App\Http\Requests\UpdateActivityRequest;
use App\Models\Activity;
use App\Models\Entity;
use App\Models\User;
use App\Services\EntityDirectoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

class ActivityController extends Controller
{
    public function __construct(
        private readonly EntityDirectoryService $entityDirectory
    ) {}

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'segment' => ['nullable', 'string', Rule::in(Entity::SEGMENTS)],
            'status' => ['nullable', 'string', Rule::in(Activity::STATUSES)],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'search' => ['nullable', 'string', 'max:120'],
            'sales' => ['nullable', 'string', 'max:120'],
        ], [
            'segment.in' => 'Filter segmen harus B2G atau B2B.',
            'status.in' => 'Filter status harus VISITED atau NOT_VISITED.',
            'from.date_format' => 'Format tanggal mulai harus YYYY-MM-DD.',
            'to.date_format' => 'Format tanggal akhir harus YYYY-MM-DD.',
            'to.after_or_equal' => 'Tanggal akhir tidak boleh lebih awal dari tanggal mulai.',
        ]);

        /** @var User $user */
        $user = Auth::guard('api')->user();

        $query = Activity::query();

        // Scope non-supervisor users strictly to their own records to prevent URL tampering.
        if (! $user->isSupervisor()) {
            $query->where('user_id', $user->id);
        }

        if (! empty($validated['segment'])) {
            $query->where('segment', $validated['segment']);
        }

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        if (! empty($validated['from'])) {
            $query->whereDate('visit_date', '>=', $validated['from']);
        }

        if (! empty($validated['to'])) {
            $query->whereDate('visit_date', '<=', $validated['to']);
        }

        if (! empty($validated['sales']) && $user->isSupervisor()) {
            $salesLike = '%'.mb_strtolower(trim($validated['sales'])).'%';
            $query->whereRaw('LOWER(sales_name) LIKE ?', [$salesLike]);
        }

        if (! empty($validated['search'])) {
            $searchLike = '%'.mb_strtolower(trim($validated['search'])).'%';
            $query->where(function ($q) use ($searchLike) {
                $q->whereRaw('LOWER(entity_name) LIKE ?', [$searchLike])
                    ->orWhereRaw('LOWER(sales_name) LIKE ?', [$searchLike])
                    ->orWhereRaw('LOWER(region) LIKE ?', [$searchLike]);
            });
        }

        $activities = $query
            ->orderByDesc('visit_date')
            ->orderByDesc('created_at')
            ->get();

        $visitedCount = $activities->where('status', Activity::STATUS_VISITED)->count();
        $notVisitedCount = $activities->where('status', Activity::STATUS_NOT_VISITED)->count();

        return response()->json([
            'data' => $activities->map(fn (Activity $a) => $a->toApiArray())->values(),
            'summary' => [
                'total' => $activities->count(),
                'visited' => $visitedCount,
                'notVisited' => $notVisitedCount,
            ],
            'meta' => [
                'filters' => [
                    'segment' => $validated['segment'] ?? null,
                    'status' => $validated['status'] ?? null,
                    'from' => $validated['from'] ?? null,
                    'to' => $validated['to'] ?? null,
                    'search' => $validated['search'] ?? null,
                    'sales' => $user->isSupervisor() ? ($validated['sales'] ?? null) : $user->name,
                ],
            ],
        ]);
    }

    public function store(StoreActivityRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $entity = $this->entityDirectory->resolveById($validated['entityId']);
        if ($entity === null) {
            return response()->json([
                'message' => 'Entitas tidak ditemukan di master data maupun riwayat kunjungan.',
                'errors' => [
                    'entityId' => ['Entitas tidak ditemukan.'],
                ],
            ], 422);
        }

        if ($entity['segment'] !== $validated['segment']) {
            return response()->json([
                'message' => 'Segmen yang dipilih tidak sesuai dengan segmen entitas.',
                'errors' => [
                    'segment' => [sprintf('Entitas ini terdaftar pada segmen %s.', $entity['segment'])],
                ],
            ], 422);
        }

        /** @var User $user */
        $user = Auth::guard('api')->user();

        $salesName = $user->isSupervisor()
            ? trim($validated['salesName'])
            : $user->name;

        $activity = Activity::create([
            'user_id' => $user->id,
            'entity_id' => $entity['id'],
            'entity_name' => $entity['name'],
            'entity_type' => $entity['type'],
            'region' => $entity['region'],
            'segment' => $validated['segment'],
            'sales_name' => $salesName,
            'visit_date' => $validated['visitDate'],
            'status' => Activity::STATUS_NOT_VISITED,
            'notes' => isset($validated['notes']) ? trim((string) $validated['notes']) : null,
            'visited_at' => null,
        ]);

        return response()->json([
            'message' => 'Rencana kunjungan berhasil ditambahkan.',
            'data' => $activity->toApiArray(),
        ], 201);
    }

    public function update(UpdateActivityRequest $request, string $id): JsonResponse
    {
        $activity = Activity::query()->where('id', $id)->first();
        if ($activity === null) {
            return response()->json([
                'message' => 'Data kunjungan tidak ditemukan.',
            ], 404);
        }

        /** @var User $user */
        $user = Auth::guard('api')->user();

        if (! $user->isSupervisor() && $activity->user_id !== $user->id) {
            return response()->json([
                'message' => 'Anda tidak memiliki izin untuk mengubah kunjungan ini.',
            ], 403);
        }

        $validated = $request->validated();

        $activity->status = $validated['status'];
        $activity->visited_at = $validated['status'] === Activity::STATUS_VISITED ? now() : null;

        if ($user->isSupervisor() && array_key_exists('salesName', $validated)) {
            $activity->sales_name = trim($validated['salesName']);
        }

        if (array_key_exists('notes', $validated)) {
            $activity->notes = $validated['notes'] !== null ? trim((string) $validated['notes']) : null;
        }

        $activity->save();

        return response()->json([
            'message' => 'Status kunjungan berhasil diperbarui.',
            'data' => $activity->toApiArray(),
        ]);
    }
}
