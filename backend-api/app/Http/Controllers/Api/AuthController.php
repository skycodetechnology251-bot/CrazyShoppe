<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ApiToken;
use App\Models\User;
use App\Support\ApiPresenter as P;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/** Mobile app sign-in with bearer tokens. */
class AuthController extends Controller
{
    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string', 'device_name' => 'nullable|string|max:120']);
        $user = User::where('email', $data['email'])->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
        }
        if (! $user->is_active) {
            throw ValidationException::withMessages(['email' => 'Your account has been disabled.']);
        }
        return response()->json(['token' => ApiToken::issue($user, $data['device_name'] ?? 'mobile'), 'user' => P::user($user)]);
    }

    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:190|unique:users',
            'password' => ['required', 'confirmed', Password::min(8)],
            'phone' => 'nullable|string|max:40',
            'device_name' => 'nullable|string|max:120',
        ]);
        $user = User::create(['name' => $data['name'], 'email' => $data['email'], 'password' => $data['password'], 'phone' => $data['phone'] ?? null, 'role' => 'customer']);
        $user->notify_('Welcome to '.setting('site_name', 'Crazy Shoppe').'!', 'Use code WELCOME10 for 10% off your first order.', route('explore'), 'celebration', 'promo');
        return response()->json(['token' => ApiToken::issue($user, $data['device_name'] ?? 'mobile'), 'user' => P::user($user)], 201);
    }

    public function logout(Request $request)
    {
        $request->attributes->get('api_token')?->delete();
        return response()->json(['ok' => true]);
    }

    public function me(Request $request)
    {
        $user = $request->user();
        return response()->json(['user' => P::user($user) + [
            'unread_notifications' => $user->appNotifications()->whereNull('read_at')->count(),
            'orders_count' => $user->orders()->count(),
        ]]);
    }

    public function update(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => 'sometimes|required|string|max:120',
            'phone' => 'nullable|string|max:40',
            'address' => 'nullable|string|max:255',
            'city' => 'nullable|string|max:120',
            'postcode' => 'nullable|string|max:20',
            'country' => 'nullable|string|max:80',
            'current_password' => 'required_with:password|nullable|string',
            'password' => ['nullable', 'confirmed', Password::min(8)],
        ]);
        if (! empty($data['password'])) {
            if (! Hash::check((string) $data['current_password'], $user->password)) {
                throw ValidationException::withMessages(['current_password' => 'Your current password is not right.']);
            }
            $user->password = $data['password'];
        }
        unset($data['password'], $data['current_password'], $data['password_confirmation']);
        $user->fill($data)->save();
        return response()->json(['user' => P::user($user)]);
    }
}
