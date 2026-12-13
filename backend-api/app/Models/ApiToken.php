<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/** A mobile app sign-in. The plain token is shown once at sign-in; only its SHA-256 hash is stored. */
class ApiToken extends Model
{
    protected $guarded = [];

    protected $casts = ['last_used_at' => 'datetime', 'expires_at' => 'datetime'];

    public function user() { return $this->belongsTo(User::class); }

    /** Creates a token for $user and returns the plain text value ("<id>|<secret>"). */
    public static function issue(User $user, string $name = 'mobile'): string
    {
        $secret = Str::random(48);
        $token = static::create([
            'user_id' => $user->id,
            'name' => mb_substr($name ?: 'mobile', 0, 120),
            'token' => hash('sha256', $secret),
            'expires_at' => now()->addDays((int) setting('api_token_days', 180)),
        ]);
        return $token->id.'|'.$secret;
    }

    /** The live token matching a plain "<id>|<secret>" value, or null. */
    public static function findPlain(?string $plain): ?self
    {
        if (! $plain || ! str_contains($plain, '|')) {
            return null;
        }
        [$id, $secret] = explode('|', $plain, 2);
        $token = ctype_digit($id) ? static::find((int) $id) : null;
        if (! $token || ! hash_equals($token->token, hash('sha256', $secret))) {
            return null;
        }
        if ($token->expires_at && $token->expires_at->isPast()) {
            return null;
        }
        return $token;
    }
}
