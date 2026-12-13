<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ], [
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'password.required' => 'Password wajib diisi.',
        ]);

        /** @var string|false $token */
        $token = Auth::guard('api')->attempt($credentials);

        if (! $token) {
            return response()->json([
                'message' => 'Email atau password salah.',
            ], 401);
        }

        /** @var User $user */
        $user = Auth::guard('api')->user();

        if (! $user->is_active) {
            Auth::guard('api')->logout();

            return response()->json([
                'message' => 'Akun Anda sedang dinonaktifkan. Hubungi Supervisor untuk mengaktifkan kembali.',
            ], 403);
        }

        return $this->respondWithToken($token, $user);
    }

    public function me(): JsonResponse
    {
        /** @var User $user */
        $user = Auth::guard('api')->user();

        if (! $user->is_active) {
            Auth::guard('api')->logout();

            return response()->json([
                'message' => 'Akun Anda telah dinonaktifkan.',
            ], 401);
        }

        return response()->json([
            'user' => $this->formatUser($user),
        ]);
    }

    public function refresh(): JsonResponse
    {
        /** @var string $token */
        $token = Auth::guard('api')->refresh();
        /** @var User $user */
        $user = Auth::guard('api')->user();

        return $this->respondWithToken($token, $user);
    }

    public function logout(): JsonResponse
    {
        Auth::guard('api')->logout();

        return response()->json([
            'message' => 'Berhasil keluar dari sesi.',
        ]);
    }

    private function respondWithToken(string $token, User $user): JsonResponse
    {
        return response()->json([
            'accessToken' => $token,
            'tokenType' => 'Bearer',
            'expiresIn' => Auth::guard('api')->factory()->getTTL() * 60,
            'user' => $this->formatUser($user),
        ]);
    }

    /**
     * @return array{id: int, name: string, email: string, role: string}
     */
    private function formatUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
        ];
    }
}
