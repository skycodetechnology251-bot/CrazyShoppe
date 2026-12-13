<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Product;
use App\Models\Review;
use App\Models\Store;
use Illuminate\Http\Request;

class ShopController extends Controller
{
    public function home()
    {
        $categories = Category::where('is_active', true)->whereNull('parent_id')->orderBy('sort')->get();
        $makers = Store::approved()->orderByDesc('is_verified')->orderByDesc('followers')->take(4)->get();
        $trending = Product::visible()->with('store')->orderByDesc('is_featured')->orderByDesc('sales_count')->take(8)->get();
        $flash = Product::visible()->with('store')->where('is_flash_deal', true)->whereNotNull('compare_price')->take(4)->get();
        $newest = Product::visible()->with('store')->latest()->take(4)->get();
        $heroBanners = \App\Models\Banner::for('hero');
        $promoBanners = \App\Models\Banner::for('promo');
        $popupBanner = \App\Models\Banner::for('popup')->first();
        return view('shop.home', compact('categories', 'makers', 'trending', 'flash', 'newest', 'heroBanners', 'promoBanners', 'popupBanner'));
    }

    public function explore(Request $request, ?Category $category = null)
    {
        [$scope, $q, $sizes, $colors, $makers] = self::exploreQuery($request, $category);
        $makerCount = (clone $q)->reorder()->distinct()->count('store_id');
        $products = $q->paginate(16)->withQueryString();
        $facets = self::facets($scope);

        $categories = Category::where('is_active', true)->whereNull('parent_id')->orderBy('sort')->get();
        $subcategories = $category ? Category::where('is_active', true)->where('parent_id', $category->parent_id ?? $category->id)->orderBy('sort')->get() : collect();
        // Round category pictures: the category's own image, or its best product photo.
        $catImages = Product::visible()->whereIn('category_id', $categories->pluck('id'))->whereNotNull('image')->orderByDesc('rating')->get(['category_id', 'image'])
            ->unique('category_id')->mapWithKeys(fn ($p) => [$p->category_id => $p->imageUrl()]);
        $spotlight = Store::approved()->when($category, fn ($s) => $s->whereHas('products', fn ($p) => $p->where('category_id', $category->id)))->orderByDesc('rating')->with(['products' => fn ($p) => $p->where('status', 'active')->take(3)])->first();
        return view('shop.explore', compact('products', 'categories', 'subcategories', 'catImages', 'category', 'spotlight', 'makerCount', 'facets', 'sizes', 'colors', 'makers'));
    }

    /**
     * The Explore query: $scope is what the shopper is browsing (category + search words) and $q is $scope
     * narrowed by the filters and sorted. Shared by the Explore page and the mobile app API.
     *
     * @return array{0: \Illuminate\Database\Eloquent\Builder, 1: \Illuminate\Database\Eloquent\Builder, 2: array, 3: array, 4: array}
     */
    public static function exploreQuery(Request $request, ?Category $category = null): array
    {
        $scope = Product::visible();
        if ($category) {
            abort_unless($category->is_active, 404);
            $scope->whereIn('category_id', $category->children()->pluck('id')->push($category->id));
        } elseif ($request->filled('category')) {
            $scope->whereHas('category', fn ($c) => $c->where('slug', $request->category)->orWhereHas('parent', fn ($p) => $p->where('slug', $request->category)));
        }
        if ($term = trim((string) $request->q)) {
            // Each word must appear in the name, description, store or category (same as the live suggestions).
            foreach (self::words($term) as $word) {
                self::matchWord($scope, $word, true);
            }
        }

        $q = (clone $scope)->with('store', 'category');
        $sizes = array_values(array_filter((array) $request->input('size', []), 'is_string'));
        $colors = array_values(array_filter((array) $request->input('color', []), 'is_string'));
        $makers = array_values(array_filter((array) $request->input('maker', []), 'is_string'));
        if ($request->filled('min')) $q->where('price', '>=', (float) $request->min);
        if ($request->filled('max')) $q->where('price', '<=', (float) $request->max);
        if ($sizes || $colors) {
            $q->whereHas('variants', function ($v) use ($sizes, $colors) {
                $v->where('stock', '>', 0);
                if ($sizes) $v->whereIn('size', $sizes);
                if ($colors) $v->whereIn('color', $colors);
            });
        }
        if ($makers) $q->whereHas('store', fn ($s) => $s->whereIn('slug', $makers));
        if ($d = (int) $request->discount) $q->where('compare_price', '>', 0)->whereRaw('(compare_price - price) * 100 >= ? * compare_price', [$d]);
        if ($r = (float) $request->rating) $q->where('rating', '>=', $r);
        if ($request->boolean('top_rated')) $q->whereHas('store', fn ($s) => $s->where('rating', '>=', 4.5));
        if ($request->boolean('deals')) $q->whereNotNull('compare_price')->whereColumn('compare_price', '>', 'price');
        if ($request->boolean('pickup')) $q->where('local_pickup', true);
        if ($request->boolean('verified')) $q->whereHas('store', fn ($s) => $s->where('is_verified', true));
        if ($request->boolean('in_stock')) $q->where('stock', '>', 0);

        match ($request->get('sort', 'relevance')) {
            'popular' => $q->orderByDesc('sales_count'),
            'price_asc' => $q->orderBy('price'),
            'price_desc' => $q->orderByDesc('price'),
            'rating' => $q->orderByDesc('rating'),
            'newest' => $q->latest(),
            'discount' => $q->orderByRaw('CASE WHEN compare_price > price THEN (compare_price - price) / compare_price ELSE 0 END DESC'),
            default => $q->orderByDesc('is_featured')->orderByDesc('rating'),
        };

        return [$scope, $q, $sizes, $colors, $makers];
    }

    /** Filter options for everything in the current category/search, so they don't vanish as you filter. */
    public static function facets($scope): array
    {
        $ids = (clone $scope)->select('products.id');
        return [
            'price' => (clone $scope)->selectRaw('MIN(price) as lo, MAX(price) as hi')->reorder()->first(),
            'sizes' => \App\Models\ProductVariant::whereIn('product_id', $ids)->whereNotNull('size')->where('size', '!=', '')->distinct()->pluck('size')
                ->sortBy(fn ($s) => [array_search(strtoupper($s), ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL']) === false ? 99 : array_search(strtoupper($s), ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL']), is_numeric($s) ? (float) $s : 0, $s])->values(),
            'colors' => \App\Models\ProductVariant::whereIn('product_id', $ids)->whereNotNull('color')->where('color', '!=', '')->select('color', 'color_hex')->get()->unique('color')->pluck('color_hex', 'color'),
            'makers' => Store::approved()->whereIn('id', (clone $scope)->select('store_id'))->withCount(['products' => fn ($p) => $p->whereIn('id', (clone $scope)->select('products.id'))])->orderByDesc('products_count')->get(['id', 'name', 'slug']),
        ];
    }

    public function category(Request $request, Category $category)
    {
        return $this->explore($request, $category);
    }

    public function product(Product $product)
    {
        abort_unless($product->status === 'active' && $product->store->isApproved() || auth()->user()?->isAdmin() || auth()->id() === $product->store->user_id, 404);
        $product->load('store', 'category.sizeChart', 'sizeChart', 'variants', 'reviews.user');
        // Similar items from the same category (other makers first), and more from this maker.
        $related = Product::visible()->with('store')->where('id', '!=', $product->id)
            ->where('category_id', $product->category_id)
            ->orderByRaw('store_id = ? ', [$product->store_id])->orderByDesc('rating')->take(8)->get();
        $fromStore = Product::visible()->with('store')->where('store_id', $product->store_id)
            ->where('id', '!=', $product->id)->whereNotIn('id', $related->pluck('id'))->orderByDesc('sales_count')->take(4)->get();
        $offers = \App\Models\Coupon::where('is_active', true)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->where(fn ($q) => $q->whereNull('store_id')->orWhere('store_id', $product->store_id))
            ->orderByDesc('store_id')->take(4)->get();
        $ratingCounts = $product->reviews->countBy('rating');
        return view('shop.product', compact('product', 'related', 'fromStore', 'offers', 'ratingCounts'));
    }

    public function makers()
    {
        $stores = Store::approved()->withCount(['products' => fn ($q) => $q->where('status', 'active')])->orderByDesc('is_verified')->orderByDesc('followers')->paginate(24);
        return view('shop.makers', compact('stores'));
    }

    public function store(Request $request, Store $store)
    {
        abort_unless($store->isApproved() || auth()->user()?->isAdmin() || auth()->id() === $store->user_id, 404);
        $categories = Category::whereIn('id', $store->products()->where('status', 'active')->pluck('category_id'))->get();
        $q = $store->products()->where('status', 'active')->with('store');
        if ($request->filled('category')) $q->whereHas('category', fn ($c) => $c->where('slug', $request->category));
        match ($request->get('sort')) {
            'price_asc' => $q->orderBy('price'), 'price_desc' => $q->orderByDesc('price'), 'rating' => $q->orderByDesc('rating'),
            default => $q->orderByDesc('sales_count'),
        };
        $products = $q->paginate(12)->withQueryString();
        $following = auth()->check() && $store->followers_()->where('user_id', auth()->id())->exists();
        $reviews = Review::with('user', 'product')->whereHas('product', fn ($p) => $p->where('store_id', $store->id))->latest()->take(6)->get();
        return view('shop.store', compact('store', 'products', 'categories', 'following', 'reviews'));
    }

    public function follow(Store $store)
    {
        $user = auth()->user();
        if ($store->followers_()->where('user_id', $user->id)->exists()) {
            $store->followers_()->detach($user->id);
            $store->decrement('followers');
            return back()->with('success', 'Unfollowed '.$store->name);
        }
        $store->followers_()->attach($user->id);
        $store->increment('followers');
        return back()->with('success', 'You are now following '.$store->name);
    }

    public function review(Request $request, Product $product)
    {
        $data = $request->validate(['rating' => 'required|integer|min:1|max:5', 'comment' => 'nullable|string|max:2000']);
        $hasBought = auth()->user()->orders()->whereHas('items', fn ($i) => $i->where('product_id', $product->id))->exists();
        if (! $hasBought) {
            return back()->with('error', 'Only verified buyers can review this product.');
        }
        Review::updateOrCreate(['product_id' => $product->id, 'user_id' => auth()->id()], $data);
        $product->update(['rating' => round($product->reviews()->avg('rating'), 2), 'reviews_count' => $product->reviews()->count()]);
        return back()->with('success', 'Thanks for your review!');
    }

    public function sitemap()
    {
        $products = Product::visible()->latest('updated_at')->take(5000)->get(['slug', 'updated_at']);
        $stores = Store::approved()->get(['slug', 'updated_at']);
        $categories = Category::all(['slug', 'updated_at']);
        return response()->view('shop.sitemap', compact('products', 'stores', 'categories'))->header('Content-Type', 'application/xml');
    }

    /** Live search suggestions for the header search bar (GET /search/suggest?q=…). */
    public function suggest(Request $request)
    {
        $term = trim(preg_replace('/\s+/', ' ', (string) $request->query('q')));
        if (mb_strlen($term) < 2) {
            return response()->json(['products' => [], 'categories' => [], 'stores' => [], 'total' => 0, 'all_url' => route('explore')]);
        }
        $term = mb_substr($term, 0, 80);
        $words = self::words($term);
        $products = Product::visible()->with('store:id,name,slug');
        foreach ($words as $w) {
            // Every word must match the name, description, store or category, so "blue kurta" narrows the list.
            self::matchWord($products, $w, true);
        }
        $total = (clone $products)->count();
        $products = $products
            ->orderByRaw("CASE WHEN name LIKE ? ESCAPE '!' THEN 0 WHEN name LIKE ? ESCAPE '!' THEN 1 ELSE 2 END", [self::escapeLike($term).'%', '%'.self::escapeLike($term).'%'])
            ->orderByDesc('rating')->orderByDesc('id')
            ->take(6)->get(['id', 'store_id', 'category_id', 'name', 'slug', 'price', 'compare_price', 'image', 'rating']);

        $categories = Category::whereRaw("name LIKE ? ESCAPE '!'", ['%'.self::escapeLike($term).'%'])->orderByRaw('parent_id IS NOT NULL')->orderBy('name')->take(4)->get(['id', 'name', 'slug', 'parent_id']);
        $stores = Store::approved()->whereRaw("name LIKE ? ESCAPE '!'", ['%'.self::escapeLike($term).'%'])->orderByDesc('rating')->take(3)->get(['id', 'name', 'slug', 'logo', 'location', 'is_verified']);

        return response()->json([
            'products' => $products->map(fn ($p) => [
                'name' => $p->name,
                'url' => route('product.show', $p),
                'image' => $p->imageUrl(),
                'price' => money($p->price),
                'compare' => $p->discountPercent() ? money($p->compare_price) : null,
                'off' => $p->discountPercent(),
                'store' => $p->store?->name,
            ])->values(),
            'categories' => $categories->map(fn ($c) => ['name' => $c->name, 'url' => route('category', $c)])->values(),
            'stores' => $stores->map(fn ($s) => ['name' => $s->name, 'url' => route('store.show', $s), 'logo' => $s->logoUrl(), 'initials' => $s->initials(), 'location' => $s->location, 'verified' => (bool) $s->is_verified])->values(),
            'total' => $total,
            'all_url' => route('explore', ['q' => $term]),
        ])->header('Cache-Control', 'public, max-age=60');
    }

    /** Up to 5 search words from what the shopper typed. */
    public static function words(string $term): array
    {
        return array_slice(array_values(array_filter(explode(' ', preg_replace('/\s+/', ' ', trim(mb_substr($term, 0, 80)))), 'strlen')), 0, 5);
    }

    /** Escape % and _ so they are searched as text (works on MySQL and SQLite). */
    public static function escapeLike(string $v): string
    {
        return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $v);
    }

    /** The product's name, description, store name or category name contains the word. */
    public static function matchWord($query, string $word, bool $description): void
    {
        $l = '%'.self::escapeLike($word).'%';
        $like = "LIKE ? ESCAPE '!'";
        $query->where(function ($w) use ($l, $like, $description) {
            $w->whereRaw("products.name $like", [$l]);
            if ($description) {
                $w->orWhereRaw("products.description $like", [$l]);
            }
            $w->orWhereHas('store', fn ($s) => $s->whereRaw("stores.name $like", [$l]))
              ->orWhereHas('category', fn ($c) => $c->whereRaw("categories.name $like", [$l]));
        });
    }
}
