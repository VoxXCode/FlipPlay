<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\RecentlyViewedController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register']);
    Route::post('login', [AuthController::class, 'login']);
    Route::post('google', [AuthController::class, 'google']);

    Route::middleware('auth:api')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

Route::apiResource('media', MediaController::class)->only(['index', 'show'])->parameters(['media' => 'media']);

Route::middleware('auth:api')->group(function () {
    Route::apiResource('users', UserController::class)->only(['index', 'show', 'store']);

    Route::get('users/{user}/collection', [CollectionController::class, 'index']);
    Route::post('users/{user}/collection', [CollectionController::class, 'store']);
    Route::delete('users/{user}/collection/{media}', [CollectionController::class, 'destroy']);

    Route::get('recently-viewed', [RecentlyViewedController::class, 'index']);
    Route::post('recently-viewed', [RecentlyViewedController::class, 'store']);
    Route::delete('recently-viewed', [RecentlyViewedController::class, 'destroyAll']);
    Route::delete('recently-viewed/{recentlyViewed}', [RecentlyViewedController::class, 'destroy']);

    Route::middleware('role:creator')->group(function () {
        Route::apiResource('media', MediaController::class)->except(['index', 'show'])->parameters(['media' => 'media']);

        Route::prefix('creator-studio')->group(function () {
            Route::apiResource('media', MediaController::class)->parameters(['media' => 'media'])->names('creator.media');
        });
    });
});
