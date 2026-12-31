<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreRecentlyViewedRequest;
use App\Http\Resources\RecentlyViewedResource;
use App\Models\RecentlyViewed;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class RecentlyViewedController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $user = auth('api')->user();

        $history = RecentlyViewed::with('media')
            ->where('user_id', $user->id)
            ->orderByDesc('visited_at')
            ->orderByDesc('id')
            ->get()
            ->unique('media_id')
            ->values();

        return RecentlyViewedResource::collection($history);
    }

    public function store(StoreRecentlyViewedRequest $request): JsonResponse
    {
        $user = auth('api')->user();
        $mediaId = $request->integer('media_id');

        $record = RecentlyViewed::updateOrCreate(
            [
                'user_id' => $user->id,
                'media_id' => $mediaId,
            ],
            [
                'visited_at' => now(),
            ]
        );

        $wasCreated = $record->wasRecentlyCreated;
        $record->load('media');

        return response()->json([
            'message' => 'Riwayat kunjungan berhasil dicatat',
            'data' => new RecentlyViewedResource($record),
        ], $wasCreated ? 201 : 200);
    }

    public function destroy(RecentlyViewed $recentlyViewed): JsonResponse
    {
        $user = auth('api')->user();

        if ($recentlyViewed->user_id !== $user->id) {
            return response()->json([
                'message' => 'Forbidden',
            ], 403);
        }

        $recentlyViewed->delete();

        return response()->json([
            'message' => 'Riwayat kunjungan berhasil dihapus',
        ], 200);
    }

    public function destroyAll(): JsonResponse
    {
        $user = auth('api')->user();

        RecentlyViewed::where('user_id', $user->id)->delete();

        return response()->json([
            'message' => 'Semua riwayat kunjungan berhasil dihapus',
        ], 200);
    }
}
