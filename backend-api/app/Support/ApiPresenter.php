<?php

namespace App\Support;

use App\Models\Banner;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\SizeChart;
use App\Models\Store;
use App\Models\Tailor;
use App\Models\User;

/** Turns models into the plain JSON the mobile app reads. Prices are numbers in the shop currency. */
class ApiPresenter
{
    public static function user(User $u): array
    {
        return [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'role' => $u->role,
            'phone' => $u->phone,
            'avatar' => $u->avatarUrl(),
            'initials' => $u->initials(),
            'address' => $u->address,
            'city' => $u->city,
            'postcode' => $u->postcode,
            'country' => $u->country,
        ];
    }

    public static function category(Category $c, ?string $image = null): array
    {
        return [
            'id' => $c->id,
            'name' => $c->name,
            'slug' => $c->slug,
            'icon' => $c->icon,
            'image' => $c->image ? media_url($c->image) : $image,
            'parent_id' => $c->parent_id,
            'is_apparel' => (bool) $c->is_apparel,
        ];
    }

    public static function banner(Banner $b): array
    {
        return [
            'id' => $b->id,
            'placement' => $b->placement,
            'layout' => $b->layoutMode(),
            'title' => $b->title,
            'subtitle' => $b->subtitle,
            'badge' => $b->badge,
            'button_text' => $b->button_text,
            'link' => $b->link,
            'target' => self::linkTarget($b->link),
            'coupon_code' => $b->coupon_code,
            'image' => $b->imageUrl(),
            'mobile_image' => $b->mobileImageUrl(),
            'bg_color' => $b->bg_color,
            'text_color' => $b->text_color,
        ];
    }

    /**
     * Where a banner link points inside the shop, so the app can open its own screen:
     * {type: product|category|store|tailor|order|explore|studio|url, value}.
     */
    public static function linkTarget(?string $link): ?array
    {
        if (! $link) {
            return null;
        }
        $path = (string) parse_url($link, PHP_URL_PATH);
        $host = parse_url($link, PHP_URL_HOST);
        $ours = ! $host || $host === parse_url((string) config('app.url'), PHP_URL_HOST) || $host === request()->getHost();
        if ($ours) {
            if (preg_match('#^/(product|category|store|tailor)/([^/]+)/?$#', $path, $m)) {
                return ['type' => $m[1], 'value' => urldecode($m[2])];
            }
            if (preg_match('#^/(account/orders|checkout/success|checkout/pay)/([^/]+)/?$#', $path, $m)) {
                return ['type' => 'order', 'value' => urldecode($m[2])];
            }
            if (preg_match('#^/explore/?$#', $path)) {
                parse_str((string) parse_url($link, PHP_URL_QUERY), $query);
                return ['type' => 'explore', 'value' => $query];
            }
            if (preg_match('#^/(tailors|studio(/.*)?)$#', $path)) {
                return ['type' => 'studio', 'value' => null];
            }
        }
        return ['type' => 'url', 'value' => $link];
    }

    public static function storeCard(?Store $s): ?array
    {
        if (! $s) {
            return null;
        }
        return [
            'id' => $s->id,
            'name' => $s->name,
            'slug' => $s->slug,
            'logo' => $s->logoUrl(),
            'initials' => $s->initials(),
            'location' => $s->location,
            'tagline' => $s->tagline,
            'rating' => (float) $s->rating,
            'followers' => (int) $s->followers,
            'is_verified' => (bool) $s->is_verified,
        ];
    }

    public static function store(Store $s): array
    {
        return self::storeCard($s) + [
            'banner' => $s->bannerUrl(),
            'description' => $s->description,
            'reviews_count' => (int) $s->reviews_count,
            'positive_rate' => (float) $s->positive_rate,
            'local_pickup' => (bool) $s->pickup_address,
            'whatsapp' => $s->whatsapp,
        ];
    }

    /** Product as shown on cards and lists. */
    public static function productCard(Product $p): array
    {
        return [
            'id' => $p->id,
            'name' => $p->name,
            'slug' => $p->slug,
            'image' => $p->imageUrl(),
            'price' => (float) $p->price,
            'compare_price' => $p->discountPercent() ? (float) $p->compare_price : null,
            'discount_percent' => $p->discountPercent(),
            'rating' => (float) $p->rating,
            'reviews_count' => (int) $p->reviews_count,
            'badge' => $p->badge,
            'in_stock' => $p->stock > 0,
            'is_flash_deal' => (bool) $p->is_flash_deal,
            'local_pickup' => (bool) $p->local_pickup,
            'store' => $p->relationLoaded('store') && $p->store ? ['name' => $p->store->name, 'slug' => $p->store->slug, 'is_verified' => (bool) $p->store->is_verified] : null,
        ];
    }

    public static function variant(ProductVariant $v, Product $p): array
    {
        return [
            'id' => $v->id,
            'size' => $v->size,
            'color' => $v->color,
            'color_hex' => $v->color_hex,
            'label' => $v->label(),
            'price' => (float) ($v->price ?? $p->price),
            'stock' => (int) $v->stock,
        ];
    }

    public static function sizeChart(?SizeChart $c): ?array
    {
        if (! $c) {
            return null;
        }
        return [
            'name' => $c->name,
            'unit' => $c->unit,
            'columns' => array_values($c->columns ?? []),
            'rows' => array_values($c->rows ?? []),
            'notes' => $c->notes,
            'image' => $c->image ? media_url($c->image) : null,
        ];
    }

    /** Full product page. Expects store, category, variants and reviews.user loaded. */
    public static function product(Product $p): array
    {
        $isBespoke = $p->category?->slug === 'bespoke-tailoring';
        $isApparel = (bool) ($p->category?->is_apparel || $p->category?->parent?->is_apparel);
        return self::productCard($p) + [
            'description' => $p->description,
            'sku' => $p->sku,
            'gallery' => $p->galleryUrls(),
            'stock' => (int) $p->stock,
            'options' => (object) ($p->options ?? []),
            'specs' => (object) ($p->specs ?? []),
            'shipping_label' => $p->shippingLabel(),
            'shipping_note' => $p->shipping_note,
            'category' => $p->category ? ['name' => $p->category->name, 'slug' => $p->category->slug] : null,
            'store' => self::storeCard($p->store),
            'variants' => $p->variants->map(fn ($v) => self::variant($v, $p))->values(),
            'sizes' => $p->variantSizes(),
            'colors' => collect($p->variantColors())->map(fn ($hex, $name) => ['name' => $name, 'hex' => $hex])->values(),
            'size_chart' => self::sizeChart($p->resolvedSizeChart()),
            'is_bespoke' => $isBespoke,
            'can_try_on' => $isApparel || $isBespoke,
            'reviews' => $p->reviews->take(10)->map(fn ($r) => [
                'id' => $r->id,
                'rating' => (int) $r->rating,
                'comment' => $r->comment,
                'user' => $r->user?->name,
                'date' => $r->created_at?->toDateString(),
            ])->values(),
            'rating_counts' => (object) $p->reviews->countBy('rating')->all(),
            'web_url' => route('product.show', $p),
        ];
    }

    public static function tailorCard(Tailor $t): array
    {
        return [
            'id' => $t->id,
            'shop_name' => $t->shop_name,
            'slug' => $t->slug,
            'photo' => $t->photoUrl(),
            'cover' => $t->coverUrl(),
            'initials' => $t->initials(),
            'tagline' => $t->tagline,
            'city' => $t->city,
            'specialities' => array_values($t->specialities ?? []),
            'experience_years' => (int) $t->experience_years,
            'turnaround_days' => (int) $t->turnaround_days,
            'starting_price' => $t->lowestPrice(),
            'home_visit' => (bool) $t->home_visit,
            'accepts_studio' => (bool) $t->accepts_studio,
            'rating' => (float) $t->rating,
            'reviews_count' => (int) $t->reviews_count,
            'is_verified' => (bool) $t->is_verified,
        ];
    }

    public static function tailor(Tailor $t): array
    {
        return self::tailorCard($t) + [
            'bio' => $t->bio,
            'languages' => array_values($t->languages ?? []),
            'state' => $t->state,
            'price_list' => collect($t->prices())->map(fn ($r) => ['item' => $r['item'], 'price' => is_numeric($r['price'] ?? null) ? (float) $r['price'] : null, 'note' => $r['note'] ?? null])->values(),
            'portfolio' => collect($t->gallery())->map(fn ($g) => ['image' => media_url($g[0]), 'caption' => $g[1]])->values(),
            'whatsapp_link' => $t->whatsappLink('Hi '.$t->shop_name.', I found you on '.setting('site_name', 'Crazy Shoppe').'.'),
            'web_url' => route('tailors.show', $t),
        ];
    }

    public static function orderItem(OrderItem $i): array
    {
        return [
            'id' => $i->id,
            'name' => $i->name,
            'image' => $i->imageUrl(),
            'product_slug' => $i->product?->slug,
            'options' => (object) ($i->options ?? []),
            'price' => (float) $i->price,
            'quantity' => (int) $i->quantity,
            'total' => (float) $i->total,
            'status' => $i->status,
            'carrier' => $i->carrier ?? null,
            'tracking_number' => $i->tracking_number ?? null,
            'tailor_stage' => $i->tailor_stage,
            'store' => $i->relationLoaded('store') && $i->store ? ['name' => $i->store->name, 'slug' => $i->store->slug] : null,
        ];
    }

    public static function orderSummary(Order $o): array
    {
        return [
            'number' => $o->number,
            'status' => $o->status,
            'payment_status' => $o->payment_status,
            'payment_method' => $o->payment_method,
            'total' => (float) $o->total,
            'items_count' => (int) $o->items->sum('quantity'),
            'first_image' => $o->items->first()?->imageUrl(),
            'first_name' => $o->items->first()?->name,
            'placed_at' => $o->created_at?->toIso8601String(),
            'awaiting_payment' => $o->awaitingOnlinePayment(),
        ];
    }

    public static function order(Order $o): array
    {
        return self::orderSummary($o) + [
            'customer_name' => $o->customer_name,
            'email' => $o->email,
            'phone' => $o->phone,
            'delivery_method' => $o->delivery_method,
            'address' => $o->address,
            'city' => $o->city,
            'postcode' => $o->postcode,
            'country' => $o->country,
            'subtotal' => (float) $o->subtotal,
            'discount' => (float) $o->discount,
            'shipping' => (float) $o->shipping,
            'tax' => (float) $o->tax,
            'coupon_code' => $o->coupon_code,
            'notes' => $o->notes,
            'paid_at' => $o->paid_at?->toIso8601String(),
            'items' => $o->items->map(fn ($i) => self::orderItem($i))->values(),
            'events' => $o->relationLoaded('events') ? $o->events->map(fn ($e) => ['status' => $e->status, 'title' => $e->title, 'note' => $e->note, 'at' => $e->created_at?->toIso8601String()])->values() : [],
            'invoice_url' => $o->relationLoaded('invoice') && $o->invoice ? route('invoice.show', $o->invoice) : null,
        ];
    }
}
