<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(prepend: [\App\Http\Middleware\EnsureInstalled::class]);
        $middleware->validateCsrfTokens(except: ['razorpay/webhook']);
        // System Update keeps working while the site is in maintenance mode during an update.
        $middleware->preventRequestsDuringMaintenance(except: ['admin/system-update', 'admin/system-update/*']);
        $middleware->alias([
            'role' => \App\Http\Middleware\RoleMiddleware::class,
            'vendor.ready' => \App\Http\Middleware\VendorApproved::class,
            'api.auth' => \App\Http\Middleware\ApiAuthenticate::class,
        ]);
        // Guests who hit a page that needs an account go back to the shop page they came from, where the
        // sign-in popup opens; after signing in they continue to the page they wanted (url.intended).
        $middleware->redirectGuestsTo(function (Request $r) {
            $back = (string) $r->headers->get('referer');
            $sameSite = $back !== '' && parse_url($back, PHP_URL_HOST) === $r->getHost();
            $path = $sameSite ? '/'.ltrim((string) parse_url($back, PHP_URL_PATH), '/') : '';
            $isShopPage = $sameSite && ! preg_match('#^/(login|register|admin|vendor|install)(/|$)#', $path);
            if ($isShopPage && ! $r->expectsJson()) {
                $r->session()->flash('auth_popup', 'login');
                return $back;
            }
            return route('login');
        });
        $middleware->redirectUsersTo(fn (Request $r) => $r->user()?->isAdmin() ? route('admin.dashboard') : ($r->user()?->isVendor() ? route('vendor.dashboard') : route('home')));
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
