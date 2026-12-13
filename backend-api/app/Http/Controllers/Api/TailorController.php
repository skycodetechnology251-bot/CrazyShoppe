<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Tailor;
use App\Support\ApiPresenter as P;
use Illuminate\Http\Request;

/** Mobile app: Bespoke Studio, the tailor directory, tailor profiles and reviews. */
class TailorController extends Controller
{
    public function studio()
    {
        $products = Product::visible()->with('store')->whereHas('category', fn ($c) => $c->where('slug', 'bespoke-tailoring'))
            ->orderByDesc('is_featured')->orderByDesc('rating')->take(12)->get();
        $tailors = Tailor::live()->where('accepts_studio', true)->orderByDesc('is_verified')->orderByDesc('rating')->take(8)->get();
        return response()->json([
            'products' => $products->map(fn ($p) => P::productCard($p))->values(),
            'tailors' => $tailors->map(fn ($t) => P::tailorCard($t))->values(),
            'specialities' => Tailor::SPECIALITIES,
            'stages' => collect(Tailor::STAGES)->map(fn ($s, $k) => ['key' => $k, 'label' => $s[0]])->values(),
            'measurements' => ['Bust / chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve length', 'Armhole', 'Length', 'Neck'],
        ]);
    }

    public function index(Request $request)
    {
        $q = Tailor::live();
        $cities = (clone $q)->whereNotNull('city')->selectRaw('city, count(*) as n')->groupBy('city')->orderByDesc('n')->pluck('n', 'city');
        $page = $q
            ->when($request->city, fn ($w, $c) => $w->where('city', $c))
            ->when($request->speciality, fn ($w, $s) => $w->whereJsonContains('specialities', (string) $s))
            ->when($request->boolean('home_visit'), fn ($w) => $w->where('home_visit', true))
            ->when($request->boolean('studio'), fn ($w) => $w->where('accepts_studio', true))
            ->when($request->q, function ($w, $t) {
                $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $t).'%';
                $w->where(fn ($x) => $x->whereRaw("shop_name LIKE ? ESCAPE '!'", [$like])->orWhereRaw("city LIKE ? ESCAPE '!'", [$like])->orWhereRaw("tagline LIKE ? ESCAPE '!'", [$like]));
            })
            ->orderByDesc('is_verified')->orderByDesc('rating')->orderByDesc('reviews_count')->latest('id')
            ->paginate(20);
        return response()->json([
            'data' => collect($page->items())->map(fn ($t) => P::tailorCard($t))->values(),
            'cities' => $cities->map(fn ($n, $c) => ['city' => $c, 'count' => (int) $n])->values(),
            'specialities' => Tailor::SPECIALITIES,
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function show(Request $request, Tailor $tailor)
    {
        abort_unless($tailor->isApproved(), 404);
        $me = $request->user();
        $reviews = $tailor->reviews()->with('user')->take(20)->get();
        return response()->json(['data' => P::tailor($tailor) + [
            'reviews' => $reviews->map(fn ($r) => ['id' => $r->id, 'rating' => (int) $r->rating, 'body' => $r->body, 'user' => $r->user?->name, 'date' => $r->created_at?->toDateString()])->values(),
            'rating_counts' => (object) $tailor->reviews()->selectRaw('rating, count(*) as n')->groupBy('rating')->pluck('n', 'rating')->all(),
            'can_review' => $me && $me->id !== $tailor->user_id && OrderItem::where('tailor_id', $tailor->id)->whereHas('order', fn ($o) => $o->where('user_id', $me->id))->exists(),
            'more' => Tailor::live()->where('id', '!=', $tailor->id)->when($tailor->city, fn ($q, $c) => $q->where('city', $c))->orderByDesc('rating')->take(4)->get()->map(fn ($t) => P::tailorCard($t))->values(),
        ]]);
    }

    public function review(Request $request, Tailor $tailor)
    {
        $user = $request->user();
        if (! OrderItem::where('tailor_id', $tailor->id)->whereHas('order', fn ($o) => $o->where('user_id', $user->id))->exists()) {
            return response()->json(['message' => 'Only shoppers who had an order stitched by this tailor can review them.'], 403);
        }
        $data = $request->validate(['rating' => 'required|integer|min:1|max:5', 'body' => 'nullable|string|max:1500']);
        $tailor->reviews()->updateOrCreate(['user_id' => $user->id], $data);
        $tailor->refreshRating();
        $tailor->user?->notify_('New review: '.$data['rating'].'★', $user->name.' reviewed '.$tailor->shop_name.'.', route('tailors.show', $tailor).'#reviews', 'star', 'system');
        return response()->json(['message' => 'Thanks for your review!', 'rating' => (float) $tailor->rating, 'reviews_count' => (int) $tailor->reviews_count]);
    }
}
