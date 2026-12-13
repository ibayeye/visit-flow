<?php

use App\Http\Controllers\Api\ActivityController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\EntityController;
use App\Http\Controllers\Api\SalesController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);

    Route::middleware('auth:api')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/refresh', [AuthController::class, 'refresh']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

Route::middleware('auth:api')->group(function () {
    Route::get('/activities', [ActivityController::class, 'index']);
    Route::post('/activities', [ActivityController::class, 'store']);
    Route::patch('/activities/{id}', [ActivityController::class, 'update']);

    Route::get('/entities', [EntityController::class, 'index']);
    Route::get('/sales', [SalesController::class, 'index']);

    Route::middleware('supervisor')->group(function () {
        Route::get('/entities/manage', [EntityController::class, 'manage']);
        Route::post('/entities', [EntityController::class, 'store']);
        Route::patch('/entities/{id}', [EntityController::class, 'update']);
        Route::delete('/entities/{id}', [EntityController::class, 'destroy']);

        Route::get('/sales/manage', [SalesController::class, 'manage']);
        Route::post('/sales', [SalesController::class, 'store']);
        Route::patch('/sales/{id}', [SalesController::class, 'update']);
        Route::patch('/sales/{id}/status', [SalesController::class, 'updateStatus']);
    });
});
