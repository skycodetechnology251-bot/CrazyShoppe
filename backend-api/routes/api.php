<?php

/*
 | CrazyShoppe mobile app API (JSON). Base URL: https://your-shop/api/v1
 | Sign in with POST /auth/login, then send "Authorization: Bearer <token>".
 */

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\TailorController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:240,1')->group(function () {
    // Open to everyone; a bearer token, if sent, signs the shopper in.
    Route::middleware('api.auth')->group(function () {
        Route::get('config', [CatalogController::class, 'config']);
        Route::get('home', [CatalogController::class, 'home']);
        Route::get('categories', [CatalogController::class, 'categories']);
        Route::get('products', [CatalogController::class, 'products']);
        Route::get('products/{product}', [CatalogController::class, 'product']);
        Route::get('search/suggest', [CatalogController::class, 'suggest'])->middleware('throttle:120,1');
        Route::get('stores', [CatalogController::class, 'stores']);
        Route::get('stores/{store}', [CatalogController::class, 'store']);
        Route::get('studio', [TailorController::class, 'studio']);
        Route::get('tailors', [TailorController::class, 'index']);
        Route::get('tailors/{tailor}', [TailorController::class, 'show']);
        Route::post('cart/quote', [CheckoutController::class, 'quote']);
        Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
        Route::post('auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    });

    // Signed-in shoppers only.
    Route::middleware('api.auth:required')->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);
        Route::put('me', [AuthController::class, 'update']);
        Route::post('checkout', [CheckoutController::class, 'place']);
        Route::post('orders/{order}/pay', [CheckoutController::class, 'pay']);
        Route::post('orders/{order}/verify', [CheckoutController::class, 'verify']);
        Route::get('orders', [AccountController::class, 'orders']);
        Route::get('orders/{order}', [AccountController::class, 'order']);
        Route::get('notifications', [AccountController::class, 'notifications']);
        Route::post('notifications/read', [AccountController::class, 'readNotifications']);
        Route::post('products/{product}/reviews', [CatalogController::class, 'review']);
        Route::post('stores/{store}/follow', [CatalogController::class, 'follow']);
        Route::post('tailors/{tailor}/reviews', [TailorController::class, 'review']);
    });
});
