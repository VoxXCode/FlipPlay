<?php

namespace App\Http\Controllers;

use App\Http\Requests\GoogleAuthRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => $request->password,
        ]);

        $user->refresh();

        return response()->json([
            'message' => 'User registered successfully',
            'user' => $user,
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->only('email', 'password');

        $token = auth('api')->attempt($credentials);

        if (! $token) {
            return response()->json([
                'message' => 'Invalid email or password',
            ], 401);
        }

        return response()->json([
            'message' => 'Login successfully',
            'user' => auth('api')->user(),
            'token' => $token,
        ], 200);
    }

    public function google(GoogleAuthRequest $request): JsonResponse
    {
        $clientId = config('services.google.client_id');

        if (! $clientId) {
            return response()->json([
                'message' => 'Google Auth belum dikonfigurasi di server.',
            ], 503);
        }

        $response = Http::timeout(10)->get('https://oauth2.googleapis.com/tokeninfo', [
            'id_token' => $request->string('credential')->toString(),
        ]);

        if (! $response->successful()) {
            return response()->json([
                'message' => 'Token Google tidak valid.',
            ], 401);
        }

        $payload = $response->json();
        $email = $payload['email'] ?? null;
        $googleId = $payload['sub'] ?? null;
        $issuer = $payload['iss'] ?? '';
        $audience = $payload['aud'] ?? '';
        $expiresAt = (int) ($payload['exp'] ?? 0);
        $emailVerified = filter_var($payload['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if (
            ! $email
            || ! $googleId
            || ! $emailVerified
            || $audience !== $clientId
            || ! in_array($issuer, ['https://accounts.google.com', 'accounts.google.com'], true)
            || $expiresAt <= time()
        ) {
            return response()->json([
                'message' => 'Verifikasi token Google gagal.',
            ], 401);
        }

        $user = User::where('google_id', $googleId)->orWhere('email', $email)->first();

        if ($user) {
            if (! $user->google_id) {
                $user->google_id = $googleId;
            }
            if (! $user->email_verified_at) {
                $user->email_verified_at = now();
            }
            if ($user->isDirty()) {
                $user->save();
            }
        } else {
            $user = User::create([
                'name' => $payload['name'] ?? Str::before($email, '@'),
                'email' => $email,
                'google_id' => $googleId,
                'email_verified_at' => now(),
                'password' => Str::random(32),
            ]);
            $user->refresh();
        }

        $token = auth('api')->login($user);
        $userData = $user->toArray();
        $userData['avatar'] = $payload['picture'] ?? null;

        return response()->json([
            'message' => 'Login successfully',
            'user' => $userData,
            'token' => $token,
        ], 200);
    }

    public function me(): JsonResponse
    {
        return response()->json([
            'user' => auth('api')->user(),
        ], 200);
    }

    public function logout(): JsonResponse
    {
        auth('api')->logout();

        return response()->json([
            'message' => 'Successfully logged out',
        ], 200);
    }
}
