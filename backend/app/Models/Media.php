<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Media extends Model
{
    use HasFactory;

    protected $table = 'media';

    protected $fillable = [
        'title',
        'type',
        'score',
        'year',
        'synopsis',
        'image',
        'file_path',
        'genre',
    ];

    protected $casts = [
        'score' => 'float',
        'year' => 'integer',
    ];

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'media_user')->withTimestamps();
    }

    public function recentlyViewed(): HasMany
    {
        return $this->hasMany(RecentlyViewed::class);
    }

    public function scopeSearchTitle($query, ?string $title)
    {
        return $query->when($title, fn ($q) => $q->where('title', 'like', "%{$title}%"));
    }
}
