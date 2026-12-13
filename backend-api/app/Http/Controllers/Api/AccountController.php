<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\Order;
use App\Support\ApiPresenter as P;
use Illuminate\Http\Request;

/** Mobile app: the shopper's orders and notifications. */
class AccountController extends Controller
{
    public function orders(Request $request)
    {
        $q = $request->user()->orders()->with('items')->latest();
        if ($s = $request->query('status')) {
            $q->where('status', $s);
        }
        $page = $q->paginate(15);
        return response()->json([
            'data' => collect($page->items())->map(fn ($o) => P::orderSummary($o))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function order(Request $request, Order $order)
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        $order->load('items.store', 'items.product', 'events', 'invoice');
        return response()->json(['data' => P::order($order)]);
    }

    public function notifications(Request $request)
    {
        $page = $request->user()->appNotifications()->paginate(20);
        return response()->json([
            'data' => collect($page->items())->map(fn (AppNotification $n) => [
                'id' => $n->id, 'type' => $n->type, 'icon' => $n->icon, 'title' => $n->title, 'body' => $n->body,
                'url' => $n->url, 'target' => P::linkTarget($n->url), 'read' => (bool) $n->read_at, 'at' => $n->created_at?->toIso8601String(),
            ])->values(),
            'unread' => $request->user()->appNotifications()->whereNull('read_at')->count(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage()],
        ]);
    }

    public function readNotifications(Request $request)
    {
        $request->user()->appNotifications()->whereNull('read_at')
            ->when($request->filled('id'), fn ($q) => $q->whereKey($request->integer('id')))
            ->update(['read_at' => now()]);
        return response()->json(['unread' => $request->user()->appNotifications()->whereNull('read_at')->count()]);
    }
}
