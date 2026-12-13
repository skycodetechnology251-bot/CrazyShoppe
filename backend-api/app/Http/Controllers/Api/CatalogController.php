<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\CheckoutController as WebCheckout;
use App\Http\Controllers\Controller;
use App\Http\Controllers\ShopController;
use App\Models\Banner;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\Product;
use App\Models\Review;
use App\Models\Store;
use App\Support\ApiPresenter as P;
use App\Support\Razorpay;
use Illuminate\Http\Request;

/** Mobile app: shop settings, home feed, categories, Explore, live search, products and makers. */
class CatalogController extends Controller
{
    public function config()
    {
        $code = setting('currency_code', \App\Support\Currency::DEFAULT);
        return response()->json([
            'site_name' => setting('site_name', 'Crazy Shoppe'),
            'logo' => media_url(setting('logo_image') ?: setting('logo_image_dark')),
            'logo_icon' => media_url(setting('logo_icon')),
            'currency' => ['code' => $code, 'symbol' => setting('currency_symbol', \App\Support\Currency::symbol($code))],
            'free_shipping_min' => (float) setting('free_shipping_min', 999),
            'shipping_flat' => (float) setting('shipping_flat', 49),
            'tax_rate' => (float) setting('tax_rate', 0),
            'payment_methods' => array_keys(WebCheckout::methods()),
            'razorpay' => ['enabled' => Razorpay::enabled(), 'key_id' => Razorpay::enabled() ? Razorpay::keyId() : null, 'test_mode' => Razorpay::testMode()],
            'support_email' => setting('support_email'),
            'support_phone' => setting('support_phone'),
            'web_url' => url('/'),
            'version' => json_decode((string) @file_get_contents(base_path('version.json')), true)['version'] ?? null,
        ]);
    }

    public function home()
    {
        $categories = Category::where('is_active', true)->whereNull('parent_id')->orderBy('sort')->get();
        $images = $this->categoryImages($categories);
        $list = fn ($q) => $q->get()->map(fn ($p) => P::productCard($p))->values();
        return response()->json([
            'banners' => [
                'hero' => Banner::for('hero')->map(fn ($b) => P::banner($b))->values(),
                'promo' => Banner::for('promo')->map(fn ($b) => P::banner($b))->values(),
                'strip' => Banner::for('strip')->map(fn ($b) => P::banner($b))->values(),
                'popup' => ($b = Banner::for('popup')->first()) ? P::banner($b) : null,
            ],
            'categories' => $categories->map(fn ($c) => P::category($c, $images[$c->id] ?? null))->values(),
            'flash' => $list(Product::visible()->with('store')->where('is_flash_deal', true)->whereNotNull('compare_price')->take(8)),
            'trending' => $list(Product::visible()->with('store')->orderByDesc('is_featured')->orderByDesc('sales_count')->take(10)),
            'newest' => $list(Product::visible()->with('store')->latest()->take(10)),
            'makers' => Store::approved()->orderByDesc('is_verified')->orderByDesc('followers')->take(6)->get()->map(fn ($s) => P::storeCard($s))->values(),
        ]);
    }

    public function categories()
    {
        $all = Category::where('is_active', true)->orderBy('sort')->orderBy('name')->get();
        $top = $all->whereNull('parent_id');
        $images = $this->categoryImages($top);
        return response()->json(['data' => $top->map(fn ($c) => P::category($c, $images[$c->id] ?? null) + [
            'children' => $all->where('parent_id', $c->id)->map(fn ($s) => P::category($s))->values(),
        ])->values()]);
    }

    /** Explore: same filters and sorting as the website's Explore page, plus the filter options. */
    public function products(Request $request)
    {
        $category = $request->filled('category') ? Category::where('slug', $request->category)->first() : null;
        if ($category && ! $category->is_active) {
            abort(404);
        }
        // With a known category, browse it and its sub-categories; else fall back to the slug filter.
        if ($category) {
            $request->query->remove('category');
            $request->request->remove('category');
        }
        [$scope, $q] = ShopController::exploreQuery($request, $category);
        $perPage = min(max((int) $request->input('per_page', 20), 1), 50);
        $page = $q->paginate($perPage);
        $facets = $request->boolean('facets', true) ? ShopController::facets($scope) : null;
        return response()->json([
            'data' => collect($page->items())->map(fn ($p) => P::productCard($p))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total(), 'per_page' => $page->perPage()],
            'category' => $category ? P::category($category) + [
                'children' => Category::where('is_active', true)->where('parent_id', $category->parent_id ?? $category->id)->orderBy('sort')->get()->map(fn ($c) => P::category($c))->values(),
            ] : null,
            'facets' => $facets ? [
                'price' => ['min' => (float) ($facets['price']->lo ?? 0), 'max' => (float) ($facets['price']->hi ?? 0)],
                'sizes' => $facets['sizes']->values(),
                'colors' => collect($facets['colors'])->map(fn ($hex, $name) => ['name' => $name, 'hex' => $hex])->values(),
                'makers' => $facets['makers']->map(fn ($s) => ['name' => $s->name, 'slug' => $s->slug, 'count' => (int) $s->products_count])->values(),
            ] : null,
        ]);
    }

    /** Live search while typing: products, categories and makers. */
    public function suggest(Request $request)
    {
        $term = mb_substr(trim(preg_replace('/\s+/', ' ', (string) $request->query('q'))), 0, 80);
        if (mb_strlen($term) < 2) {
            return response()->json(['products' => [], 'categories' => [], 'stores' => [], 'total' => 0]);
        }
        $products = Product::visible()->with('store:id,name,slug,is_verified');
        foreach (ShopController::words($term) as $w) {
            ShopController::matchWord($products, $w, true);
        }
        $total = (clone $products)->count();
        $like = '%'.ShopController::escapeLike($term).'%';
        $products = $products
            ->orderByRaw("CASE WHEN name LIKE ? ESCAPE '!' THEN 0 WHEN name LIKE ? ESCAPE '!' THEN 1 ELSE 2 END", [ShopController::escapeLike($term).'%', $like])
            ->orderByDesc('rating')->orderByDesc('id')->take(6)->get();
        $categories = Category::where('is_active', true)->whereRaw("name LIKE ? ESCAPE '!'", [$like])->orderByRaw('parent_id IS NOT NULL')->orderBy('name')->take(4)->get();
        $stores = Store::approved()->whereRaw("name LIKE ? ESCAPE '!'", [$like])->orderByDesc('rating')->take(3)->get();
        return response()->json([
            'products' => $products->map(fn ($p) => P::productCard($p))->values(),
            'categories' => $categories->map(fn ($c) => P::category($c))->values(),
            'stores' => $stores->map(fn ($s) => P::storeCard($s))->values(),
            'total' => $total,
        ]);
    }

    public function product(Product $product)
    {
        abort_unless($product->status === 'active' && $product->store?->isApproved(), 404);
        $product->load('store', 'category.parent', 'category.sizeChart', 'sizeChart', 'variants', 'reviews.user');
        $related = Product::visible()->with('store')->where('id', '!=', $product->id)->where('category_id', $product->category_id)
            ->orderByRaw('store_id = ?', [$product->store_id])->orderByDesc('rating')->take(8)->get();
        $fromStore = Product::visible()->with('store')->where('store_id', $product->store_id)->where('id', '!=', $product->id)
            ->whereNotIn('id', $related->pluck('id'))->orderByDesc('sales_count')->take(6)->get();
        $offers = Coupon::where('is_active', true)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->where(fn ($q) => $q->whereNull('store_id')->orWhere('store_id', $product->store_id))
            ->orderByDesc('store_id')->take(4)->get();
        return response()->json(['data' => P::product($product) + [
            'related' => $related->map(fn ($p) => P::productCard($p))->values(),
            'from_store' => $fromStore->map(fn ($p) => P::productCard($p))->values(),
            'offers' => $offers->map(fn ($c) => ['code' => $c->code, 'description' => $c->description, 'min_total' => (float) $c->min_total])->values(),
            'can_review' => ($u = auth()->user()) ? $u->orders()->whereHas('items', fn ($i) => $i->where('product_id', $product->id))->exists() : false,
        ]]);
    }

    public function review(Request $request, Product $product)
    {
        $data = $request->validate(['rating' => 'required|integer|min:1|max:5', 'comment' => 'nullable|string|max:2000']);
        $user = $request->user();
        if (! $user->orders()->whereHas('items', fn ($i) => $i->where('product_id', $product->id))->exists()) {
            return response()->json(['message' => 'Only verified buyers can review this product.'], 403);
        }
        Review::updateOrCreate(['product_id' => $product->id, 'user_id' => $user->id], $data);
        $product->update(['rating' => round($product->reviews()->avg('rating'), 2), 'reviews_count' => $product->reviews()->count()]);
        return response()->json(['message' => 'Thanks for your review!', 'rating' => (float) $product->rating, 'reviews_count' => (int) $product->reviews_count]);
    }

    public function stores()
    {
        $page = Store::approved()->orderByDesc('is_verified')->orderByDesc('followers')->paginate(24);
        return response()->json([
            'data' => collect($page->items())->map(fn ($s) => P::storeCard($s))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function store(Request $request, Store $store)
    {
        abort_unless($store->isApproved(), 404);
        $q = $store->products()->where('status', 'active')->with('store');
        if ($request->filled('category')) {
            $q->whereHas('category', fn ($c) => $c->where('slug', $request->category));
        }
        match ($request->get('sort')) {
            'price_asc' => $q->orderBy('price'), 'price_desc' => $q->orderByDesc('price'), 'rating' => $q->orderByDesc('rating'),
            default => $q->orderByDesc('sales_count'),
        };
        $page = $q->paginate(20);
        $user = auth()->user();
        return response()->json([
            'data' => P::store($store) + [
                'following' => $user ? $store->followers_()->where('user_id', $user->id)->exists() : false,
                'categories' => Category::whereIn('id', $store->products()->where('status', 'active')->pluck('category_id'))->get()->map(fn ($c) => P::category($c))->values(),
            ],
            'products' => collect($page->items())->map(fn ($p) => P::productCard($p))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function follow(Request $request, Store $store)
    {
        abort_unless($store->isApproved(), 404);
        $user = $request->user();
        $following = $store->followers_()->where('user_id', $user->id)->exists();
        if ($following) {
            $store->followers_()->detach($user->id);
            $store->decrement('followers');
        } else {
            $store->followers_()->attach($user->id);
            $store->increment('followers');
        }
        return response()->json(['following' => ! $following, 'followers' => (int) $store->fresh()->followers]);
    }

    /** Round category pictures: the category's own image, or its best product photo. */
    protected function categoryImages($categories): array
    {
        return Product::visible()->whereIn('category_id', $categories->pluck('id'))->whereNotNull('image')->orderByDesc('rating')->get(['category_id', 'image'])
            ->unique('category_id')->mapWithKeys(fn ($p) => [$p->category_id => $p->imageUrl()])->all();
    }
}
