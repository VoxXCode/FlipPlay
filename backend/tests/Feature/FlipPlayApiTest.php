<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\RecentlyViewed;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FlipPlayApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function getTokenFor(string $email, string $password = 'password123'): string
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => $email,
            'password' => $password,
        ]);

        auth('api')->forgetUser();
        auth('api')->unsetToken();

        return $response->json('token');
    }

    public function test_user_can_register_with_default_role_user(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Andi Pratama',
            'email' => 'andi@flipplay.test',
            'password' => 'secret123',
            'role' => 'creator',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('message', 'User registered successfully')
            ->assertJsonPath('user.role', 'user');

        $this->assertDatabaseHas('users', [
            'email' => 'andi@flipplay.test',
            'role' => 'user',
        ]);
    }

    public function test_register_validation_failure(): void
    {
        $response = $this->postJson('/api/auth/register', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_user_can_login_and_get_me_and_logout(): void
    {
        $login = $this->postJson('/api/auth/login', [
            'email' => 'budi@flipplay.test',
            'password' => 'password123',
        ]);

        $login->assertStatus(200)
            ->assertJsonStructure(['message', 'user', 'token']);

        $token = $login->json('token');

        $me = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/auth/me');

        $me->assertStatus(200)
            ->assertJsonPath('user.email', 'budi@flipplay.test');

        $logout = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/auth/logout');

        $logout->assertStatus(200)
            ->assertJsonPath('message', 'Successfully logged out');

        auth('api')->forgetUser();

        $afterLogout = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/auth/me');

        $afterLogout->assertStatus(401);
    }

    public function test_login_fails_with_invalid_credentials(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => 'budi@flipplay.test',
            'password' => 'wrongpassword',
        ]);

        $response->assertStatus(401)
            ->assertJsonPath('message', 'Invalid email or password');
    }

    public function test_public_can_list_filter_and_show_media(): void
    {
        $list = $this->getJson('/api/media');
        $list->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'title', 'type', 'score', 'year', 'synopsis', 'image', 'file_path', 'file_url'],
                ],
            ]);

        $search = $this->getJson('/api/media?title=Frieren');
        $search->assertStatus(200);
        $this->assertEquals('Sousou no Frieren', $search->json('data.0.title'));

        $media = Media::where('title', 'Sousou no Frieren')->first();
        $show = $this->getJson('/api/media/' . $media->id);
        $show->assertStatus(200)
            ->assertJsonPath('data.id', $media->id)
            ->assertJsonStructure(['data' => ['id', 'title', 'collected_by_users']]);
    }

    public function test_show_non_existent_media_returns_404(): void
    {
        $response = $this->getJson('/api/media/9999');

        $response->assertStatus(404);
    }

    public function test_unauthenticated_request_to_protected_routes_returns_401(): void
    {
        $this->getJson('/api/auth/me')->assertStatus(401);
        $this->getJson('/api/creator-studio/media')->assertStatus(401);
        $this->postJson('/api/creator-studio/media', [])->assertStatus(401);
        $this->getJson('/api/users/1/collection')->assertStatus(401);
    }

    public function test_regular_user_cannot_access_creator_studio_returns_403(): void
    {
        $userToken = $this->getTokenFor('budi@flipplay.test');
        $media = Media::first();

        $this->withHeader('Authorization', 'Bearer ' . $userToken)
            ->getJson('/api/creator-studio/media')
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer ' . $userToken)
            ->postJson('/api/creator-studio/media', [
                'title' => 'Unauthorized Anime',
                'type' => 'TV',
                'score' => 8.5,
                'year' => 2025,
            ])
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer ' . $userToken)
            ->patchJson('/api/creator-studio/media/' . $media->id, ['score' => 9.5])
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer ' . $userToken)
            ->deleteJson('/api/creator-studio/media/' . $media->id)
            ->assertStatus(403);
    }

    public function test_creator_can_crud_media_with_file_upload_in_creator_studio(): void
    {
        Storage::fake('public');

        $creatorToken = $this->getTokenFor('creator@flipplay.test');
        $pngContent = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $file = UploadedFile::fake()->createWithContent('cover.png', $pngContent);

        $create = $this->withHeader('Authorization', 'Bearer ' . $creatorToken)
            ->post('/api/creator-studio/media', [
                'title' => 'Solo Leveling Arise',
                'type' => 'TV Series',
                'score' => 9.10,
                'year' => 2025,
                'genre' => 'Action, Fantasy',
                'synopsis' => 'Sung Jinwoo bangkit sebagai Shadow Monarch.',
                'file_path' => $file,
            ], ['Accept' => 'application/json']);

        $create->assertStatus(201)
            ->assertJsonPath('data.title', 'Solo Leveling Arise');

        $filePath = $create->json('data.file_path');
        $fileUrl = $create->json('data.file_url');
        $mediaId = $create->json('data.id');

        $this->assertNotNull($filePath);
        $this->assertStringContainsString('/storage/media/', $fileUrl);
        Storage::disk('public')->assertExists($filePath);

        $this->withHeader('Authorization', 'Bearer ' . $creatorToken)
            ->getJson('/api/creator-studio/media')
            ->assertStatus(200);

        $this->withHeader('Authorization', 'Bearer ' . $creatorToken)
            ->patchJson('/api/creator-studio/media/' . $mediaId, ['score' => 9.85])
            ->assertStatus(200)
            ->assertJsonPath('data.score', 9.85);

        $newFile = UploadedFile::fake()->createWithContent('cover2.png', $pngContent);
        $updateWithFile = $this->withHeader('Authorization', 'Bearer ' . $creatorToken)
            ->post('/api/creator-studio/media/' . $mediaId, [
                '_method' => 'PATCH',
                'file_path' => $newFile,
            ], ['Accept' => 'application/json']);

        $updateWithFile->assertStatus(200);
        $newFilePath = $updateWithFile->json('data.file_path');
        $this->assertNotEquals($filePath, $newFilePath);
        Storage::disk('public')->assertMissing($filePath);
        Storage::disk('public')->assertExists($newFilePath);

        $this->withHeader('Authorization', 'Bearer ' . $creatorToken)
            ->deleteJson('/api/creator-studio/media/' . $mediaId)
            ->assertStatus(200)
            ->assertJsonPath('message', 'Media berhasil dihapus');

        Storage::disk('public')->assertMissing($newFilePath);
        $this->assertDatabaseMissing('media', ['id' => $mediaId]);
    }

    public function test_creator_upload_invalid_file_returns_422(): void
    {
        Storage::fake('public');

        $creatorToken = $this->getTokenFor('creator@flipplay.test');
        $badFile = UploadedFile::fake()->create('exploit.php', 100, 'application/x-php');

        $response = $this->withHeader('Authorization', 'Bearer ' . $creatorToken)
            ->post('/api/creator-studio/media', [
                'title' => 'Invalid File Media',
                'type' => 'TV',
                'score' => 8.0,
                'year' => 2024,
                'file_path' => $badFile,
            ], ['Accept' => 'application/json']);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['file_path']);
    }

    public function test_creator_validation_and_duplicate_title_returns_422(): void
    {
        $creatorToken = $this->getTokenFor('creator@flipplay.test');

        $this->withHeader('Authorization', 'Bearer ' . $creatorToken)
            ->postJson('/api/creator-studio/media', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title', 'type', 'score', 'year']);

        $this->withHeader('Authorization', 'Bearer ' . $creatorToken)
            ->postJson('/api/creator-studio/media', [
                'title' => 'Sousou no Frieren',
                'type' => 'TV',
                'score' => 9.0,
                'year' => 2023,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title']);
    }

    public function test_authenticated_user_can_manage_collection(): void
    {
        $user = User::where('email', 'budi@flipplay.test')->first();
        $userToken = $this->getTokenFor('budi@flipplay.test');

        $existingMedia = $user->media()->first();
        $newMedia = Media::whereDoesntHave('users', fn ($q) => $q->where('users.id', $user->id))->first();

        $this->withHeader('Authorization', 'Bearer ' . $userToken)
            ->postJson("/api/users/{$user->id}/collection", ['media_id' => $newMedia->id])
            ->assertStatus(201)
            ->assertJsonPath('message', 'Media berhasil ditambahkan ke koleksi');

        $this->withHeader('Authorization', 'Bearer ' . $userToken)
            ->postJson("/api/users/{$user->id}/collection", ['media_id' => $existingMedia->id])
            ->assertStatus(409)
            ->assertJsonPath('message', 'Media sudah ada di koleksi');

        $this->withHeader('Authorization', 'Bearer ' . $userToken)
            ->getJson("/api/users/{$user->id}/collection")
            ->assertStatus(200)
            ->assertJsonStructure(['data']);

        $this->withHeader('Authorization', 'Bearer ' . $userToken)
            ->deleteJson("/api/users/{$user->id}/collection/{$existingMedia->id}")
            ->assertStatus(200)
            ->assertJsonPath('message', 'Media berhasil dihapus dari koleksi');
    }

    public function test_google_auth_creates_user_with_default_role_and_returns_jwt(): void
    {
        config(['services.google.client_id' => 'test-client-id.apps.googleusercontent.com']);

        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'sub' => 'google-sub-12345',
                'email' => 'googleuser@flipplay.test',
                'email_verified' => 'true',
                'name' => 'Google User',
                'iss' => 'https://accounts.google.com',
                'aud' => 'test-client-id.apps.googleusercontent.com',
                'exp' => (string) (time() + 3600),
            ], 200),
        ]);

        $response = $this->postJson('/api/auth/google', [
            'credential' => 'valid-google-id-token',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('message', 'Login successfully')
            ->assertJsonPath('user.email', 'googleuser@flipplay.test')
            ->assertJsonPath('user.role', 'user')
            ->assertJsonStructure(['message', 'user', 'token']);

        $this->assertDatabaseHas('users', [
            'email' => 'googleuser@flipplay.test',
            'google_id' => 'google-sub-12345',
            'role' => 'user',
        ]);
    }

    public function test_google_auth_links_existing_creator_and_preserves_role(): void
    {
        config(['services.google.client_id' => 'test-client-id.apps.googleusercontent.com']);

        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'sub' => 'google-creator-999',
                'email' => 'creator@flipplay.test',
                'email_verified' => 'true',
                'name' => 'FlipPlay Creator',
                'iss' => 'accounts.google.com',
                'aud' => 'test-client-id.apps.googleusercontent.com',
                'exp' => (string) (time() + 3600),
            ], 200),
        ]);

        $response = $this->postJson('/api/auth/google', [
            'credential' => 'valid-creator-token',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('user.role', 'creator');

        $this->assertDatabaseHas('users', [
            'email' => 'creator@flipplay.test',
            'google_id' => 'google-creator-999',
            'role' => 'creator',
        ]);
    }

    public function test_google_auth_rejects_invalid_token_and_wrong_audience(): void
    {
        config(['services.google.client_id' => 'test-client-id.apps.googleusercontent.com']);

        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'sub' => 'google-sub-bad',
                'email' => 'attacker@flipplay.test',
                'email_verified' => 'true',
                'iss' => 'https://accounts.google.com',
                'aud' => 'other-app.apps.googleusercontent.com',
                'exp' => (string) (time() + 3600),
            ], 200),
        ]);

        $this->postJson('/api/auth/google', ['credential' => 'wrong-aud-token'])
            ->assertStatus(401);

        $this->postJson('/api/auth/google', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['credential']);
    }

    public function test_google_auth_returns_503_when_client_id_not_configured(): void
    {
        config(['services.google.client_id' => null]);

        $this->postJson('/api/auth/google', ['credential' => 'any-token'])
            ->assertStatus(503);
    }

    public function test_unauthenticated_recently_viewed_returns_401(): void
    {
        $this->getJson('/api/recently-viewed')->assertStatus(401);
        $this->postJson('/api/recently-viewed', ['media_id' => 1])->assertStatus(401);
        $this->deleteJson('/api/recently-viewed')->assertStatus(401);
        $this->deleteJson('/api/recently-viewed/1')->assertStatus(401);
    }

    public function test_recently_viewed_records_deduplicates_and_orders_latest_first(): void
    {
        $user = User::where('email', 'budi@flipplay.test')->first();
        $token = $this->getTokenFor('budi@flipplay.test');
        $otherUser = User::where('email', 'siti@flipplay.test')->first();
        $mediaList = Media::take(2)->get();
        $mediaA = $mediaList[0];
        $mediaB = $mediaList[1];

        $firstVisit = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/recently-viewed', [
                'media_id' => $mediaA->id,
                'user_id' => $otherUser->id,
                'visited_at' => '2000-01-01 00:00:00',
            ]);

        $firstVisit->assertStatus(201)
            ->assertJsonPath('data.user_id', $user->id)
            ->assertJsonPath('data.media_id', $mediaA->id);

        $firstRecord = RecentlyViewed::where('user_id', $user->id)
            ->where('media_id', $mediaA->id)
            ->first();
        $firstRecord->update(['visited_at' => now()->subMinutes(10)]);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/recently-viewed', ['media_id' => $mediaB->id])
            ->assertStatus(201);

        $secondRecord = RecentlyViewed::where('user_id', $user->id)
            ->where('media_id', $mediaB->id)
            ->first();
        $secondRecord->update(['visited_at' => now()->subMinutes(5)]);

        $revisit = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/recently-viewed', ['media_id' => $mediaA->id]);
        $revisit->assertStatus(200);

        $history = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/recently-viewed');

        $history->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.media_id', $mediaA->id)
            ->assertJsonPath('data.1.media_id', $mediaB->id);

        $this->assertEquals(1, RecentlyViewed::where('user_id', $user->id)->where('media_id', $mediaA->id)->count());
    }

    public function test_recently_viewed_validation_failure_returns_422(): void
    {
        $token = $this->getTokenFor('budi@flipplay.test');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/recently-viewed', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['media_id']);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/recently-viewed', ['media_id' => 999999])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['media_id']);
    }

    public function test_user_can_only_view_and_delete_own_recently_viewed(): void
    {
        $budi = User::where('email', 'budi@flipplay.test')->first();
        $budiToken = $this->getTokenFor('budi@flipplay.test');
        $sitiToken = $this->getTokenFor('siti@flipplay.test');
        $media = Media::take(2)->get();

        $created = $this->withHeader('Authorization', 'Bearer ' . $budiToken)
            ->postJson('/api/recently-viewed', ['media_id' => $media[0]->id])
            ->assertStatus(201);

        $budiHistoryId = $created->json('data.id');
        auth('api')->forgetUser();
        auth('api')->unsetToken();

        $this->withHeader('Authorization', 'Bearer ' . $sitiToken)
            ->postJson('/api/recently-viewed', ['media_id' => $media[1]->id])
            ->assertStatus(201);

        $this->withHeader('Authorization', 'Bearer ' . $sitiToken)
            ->getJson('/api/recently-viewed')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.media_id', $media[1]->id);

        $this->withHeader('Authorization', 'Bearer ' . $sitiToken)
            ->deleteJson("/api/recently-viewed/{$budiHistoryId}")
            ->assertStatus(403);

        $this->assertDatabaseHas('recently_viewed', ['id' => $budiHistoryId]);

        auth('api')->forgetUser();
        auth('api')->unsetToken();

        $this->withHeader('Authorization', 'Bearer ' . $budiToken)
            ->deleteJson("/api/recently-viewed/{$budiHistoryId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('recently_viewed', ['id' => $budiHistoryId]);

        $this->withHeader('Authorization', 'Bearer ' . $budiToken)
            ->postJson('/api/recently-viewed', ['media_id' => $media[0]->id])
            ->assertStatus(201);

        $this->withHeader('Authorization', 'Bearer ' . $budiToken)
            ->deleteJson('/api/recently-viewed')
            ->assertStatus(200);

        $this->assertEquals(0, RecentlyViewed::where('user_id', $budi->id)->count());
        $this->assertEquals(1, RecentlyViewed::count());
    }
}
