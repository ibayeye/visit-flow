<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class SalesController extends Controller
{
    /**
     * Return distinct sales names for filter/autocomplete options.
     */
    public function index(): JsonResponse
    {
        /** @var User $user */
        $user = Auth::guard('api')->user();

        if (! $user->isSupervisor()) {
            return response()->json([
                'data' => [$user->name],
            ]);
        }

        $fromActivities = Activity::query()
            ->distinct()
            ->pluck('sales_name')
            ->filter();

        $fromUsers = User::query()
            ->where('role', User::ROLE_SALES)
            ->pluck('name')
            ->filter();

        $names = $fromActivities
            ->merge($fromUsers)
            ->map(fn ($name) => trim((string) $name))
            ->unique(fn ($name) => mb_strtolower($name))
            ->sort()
            ->values();

        return response()->json([
            'data' => $names,
        ]);
    }

    /**
     * Supervisor listing of sales team accounts with activity counts.
     */
    public function manage(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
        ]);

        $query = User::query()
            ->where('role', User::ROLE_SALES)
            ->withCount([
                'activities',
                'activities as visited_count' => fn ($q) => $q->where('status', Activity::STATUS_VISITED),
            ]);

        if (! empty($validated['search'])) {
            $like = '%'.mb_strtolower(trim($validated['search'])).'%';
            $query->where(function ($q) use ($like) {
                $q->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(email) LIKE ?', [$like]);
            });
        }

        $salesUsers = $query
            ->orderByDesc('activities_count')
            ->orderByDesc('visited_count')
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $salesUsers->map(fn (User $u) => $this->formatSalesUser($u))->values(),
            'meta' => [
                'total' => $salesUsers->count(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6', 'max:72'],
        ], [
            'name.required' => 'Nama sales wajib diisi.',
            'name.min' => 'Nama sales minimal 2 karakter.',
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'email.unique' => 'Email sudah terdaftar.',
            'password.required' => 'Password wajib diisi.',
            'password.min' => 'Password minimal 6 karakter.',
        ]);

        $user = User::create([
            'name' => trim($validated['name']),
            'email' => mb_strtolower(trim($validated['email'])),
            'password' => Hash::make($validated['password']),
            'role' => User::ROLE_SALES,
            'is_active' => true,
        ]);

        $user->setAttribute('activities_count', 0);
        $user->setAttribute('visited_count', 0);

        return response()->json([
            'message' => 'Akun sales berhasil ditambahkan.',
            'data' => $this->formatSalesUser($user),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $salesUser = User::query()
            ->where('id', $id)
            ->where('role', User::ROLE_SALES)
            ->first();

        if ($salesUser === null) {
            return response()->json([
                'message' => 'Akun sales tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'email', 'max:160', Rule::unique('users', 'email')->ignore($salesUser->id)],
            'password' => ['nullable', 'string', 'min:6', 'max:72'],
            'isActive' => ['sometimes', 'boolean'],
        ], [
            'name.required' => 'Nama sales wajib diisi.',
            'name.min' => 'Nama sales minimal 2 karakter.',
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'email.unique' => 'Email sudah digunakan oleh akun lain.',
            'password.min' => 'Password minimal 6 karakter.',
        ]);

        $newName = trim($validated['name']);
        $nameChanged = $newName !== $salesUser->name;

        $salesUser->name = $newName;
        $salesUser->email = mb_strtolower(trim($validated['email']));
        if (! empty($validated['password'])) {
            $salesUser->password = Hash::make($validated['password']);
        }
        if (array_key_exists('isActive', $validated)) {
            $salesUser->is_active = (bool) $validated['isActive'];
        }
        $salesUser->save();

        // Keep existing activities owned by this sales user consistent with their updated name.
        if ($nameChanged) {
            Activity::query()
                ->where('user_id', $salesUser->id)
                ->update(['sales_name' => $newName]);
        }

        $salesUser->loadCount([
            'activities',
            'activities as visited_count' => fn ($q) => $q->where('status', Activity::STATUS_VISITED),
        ]);

        return response()->json([
            'message' => 'Data sales berhasil diperbarui.',
            'data' => $this->formatSalesUser($salesUser),
        ]);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $salesUser = User::query()
            ->where('id', $id)
            ->where('role', User::ROLE_SALES)
            ->first();

        if ($salesUser === null) {
            return response()->json([
                'message' => 'Akun sales tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'isActive' => ['required', 'boolean'],
        ]);

        $salesUser->is_active = (bool) $validated['isActive'];
        $salesUser->save();

        $salesUser->loadCount([
            'activities',
            'activities as visited_count' => fn ($q) => $q->where('status', Activity::STATUS_VISITED),
        ]);

        return response()->json([
            'message' => $salesUser->is_active
                ? "Akun sales {$salesUser->name} berhasil diaktifkan kembali."
                : "Akun sales {$salesUser->name} berhasil dinonaktifkan.",
            'data' => $this->formatSalesUser($salesUser),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatSalesUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'isActive' => (bool) $user->is_active,
            'activitiesCount' => (int) ($user->activities_count ?? 0),
            'visitedCount' => (int) ($user->visited_count ?? 0),
            'createdAt' => $user->created_at?->toIso8601String(),
        ];
    }
}
