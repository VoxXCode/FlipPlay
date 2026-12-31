<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RecentlyViewedResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'media_id' => $this->media_id,
            'visited_at' => $this->visited_at?->toISOString(),
            'media' => new MediaResource($this->whenLoaded('media')),
        ];
    }
}
