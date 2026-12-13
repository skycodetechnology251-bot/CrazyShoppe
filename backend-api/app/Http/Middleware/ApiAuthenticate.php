<?php

namespace App\Http\Middleware;

use App\Models\ApiToken;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Mobile app API: signs the request in from "Authorization: Bearer <token>" when one is sent.
 * Use "api.auth:required" on routes that need a signed-in shopper (401 otherwise).
 *
 * Each API request also gets its own empty in-memory session, so shared code that keeps
 * state in the session (the cart, the applied coupon) works without cookies and never leaks between requests.
 */
class ApiAuthenticate
{
    public function handle(Request $request, Closure $next, string $mode = 'optional'): Response
    {
        config(['session.driver' => 'array']);
        $manager = app('session');
        $manager->forgetDrivers();
        $session = $manager->driver();
        $session->flush();
        $session->start();
        $request->setLaravelSession($session);

        $token = ApiToken::findPlain($request->bearerToken());
        $user = $token?->user;
        if ($user && $user->is_active) {
            Auth::setUser($user);
            $request->setUserResolver(fn () => $user);
            $request->attributes->set('api_token', $token);
            if (! $token->last_used_at || $token->last_used_at->lt(now()->subMinutes(5))) {
                $token->forceFill(['last_used_at' => now()])->saveQuietly();
            }
        } elseif ($mode === 'required') {
            return response()->json(['message' => 'Please sign in to continue.'], 401);
        }

        return $next($request);
    }
}
