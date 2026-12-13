<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureSupervisor
{
    public function handle(Request $request, Closure $next): Response
    {
        /** @var User|null $user */
        $user = Auth::guard('api')->user();

        if (! $user || ! $user->isSupervisor()) {
            return response()->json([
                'message' => 'Akses ditolak. Fitur ini hanya tersedia untuk Supervisor.',
            ], 403);
        }

        return $next($request);
    }
}
