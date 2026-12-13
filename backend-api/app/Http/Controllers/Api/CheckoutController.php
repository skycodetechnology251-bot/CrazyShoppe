<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\CheckoutController as WebCheckout;
use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\Product;
use App\Models\Tailor;
use App\Support\ApiPresenter as P;
use App\Support\Cart;
use App\Support\OrderService;
use App\Support\Razorpay;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;

/**
 * Mobile app cart and checkout. The app keeps the cart on the phone and sends its lines with each call;
 * the server prices them with the same rules as the website (variants, stock, coupons, shipping, tax).
 */
class CheckoutController extends Controller
{
    protected const ITEM_RULES = [
        'items' => 'required|array|min:1|max:50',
        'items.*.product_id' => 'required|integer',
        'items.*.variant_id' => 'nullable|integer',
        'items.*.qty' => 'nullable|integer|min:1|max:99',
        'items.*.options' => 'nullable|array',
        'items.*.options.*' => 'nullable|string|max:120',
        'items.*.tailor_id' => 'nullable|integer',
        'coupon' => 'nullable|string|max:40',
    ];

    /** Prices the app's cart: lines, totals, problems with any line, and the payment methods on offer. */
    public function quote(Request $request)
    {
        $request->validate(self::ITEM_RULES);
        [$issues, $couponError] = $this->fill($request);
        $lines = Cart::lines();
        $totals = Cart::totals($lines);
        return response()->json($this->quoteJson($lines, $totals, $issues, $couponError));
    }

    /** Places the order. For Razorpay the response carries what the app needs to open Razorpay Checkout. */
    public function place(Request $request)
    {
        $request->validate(self::ITEM_RULES);
        [$issues] = $this->fill($request);
        $lines = Cart::lines();
        if ($lines->isEmpty()) {
            return response()->json(['message' => 'Your cart is empty or these items are no longer available.', 'issues' => $issues], 422);
        }
        $data = $request->validate([
            'customer_name' => 'required|string|max:120',
            'email' => 'required|email',
            'phone' => 'nullable|string|max:40',
            'delivery_method' => 'required|in:shipping,pickup',
            'address' => 'required_if:delivery_method,shipping|nullable|string|max:255',
            'city' => 'required_if:delivery_method,shipping|nullable|string|max:120',
            'postcode' => 'nullable|string|max:20',
            'country' => 'nullable|string|max:80',
            'payment_method' => ['required', Rule::in(array_keys(WebCheckout::methods()))],
            'notes' => 'nullable|string|max:1000',
            'measurements' => 'nullable|array',
            'measurements.*' => 'nullable|string|max:60',
            'card_number' => 'required_if:payment_method,card|nullable|string|max:25',
        ]);
        if ($data['delivery_method'] === 'pickup' && ! $lines->every(fn ($l) => $l->product->local_pickup)) {
            return response()->json(['message' => 'Some items in your cart cannot be picked up.', 'errors' => ['delivery_method' => ['Some items cannot be picked up.']]], 422);
        }
        $totals = Cart::totals($lines);
        if ($data['delivery_method'] === 'pickup') {
            $totals['total'] = round($totals['total'] - $totals['shipping'], 2);
            $totals['shipping'] = 0;
            $lines->each(fn ($l) => $l->shipping = 0);
        }
        $user = $request->user();
        $order = OrderService::place($lines, [
            'user_id' => $user->id,
            'customer_name' => $data['customer_name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'address' => $data['address'] ?? null,
            'city' => $data['city'] ?? null,
            'postcode' => $data['postcode'] ?? null,
            'country' => $data['country'] ?? null,
            'delivery_method' => $data['delivery_method'],
            'subtotal' => $totals['subtotal'],
            'discount' => $totals['discount'],
            'shipping' => $totals['shipping'],
            'tax' => $totals['tax'],
            'total' => $totals['total'],
            'coupon_code' => $totals['coupon']?->code,
            'payment_method' => $data['payment_method'],
            'payment_status' => $data['payment_method'] === 'card' ? 'paid' : 'pending',
            'measurements' => array_filter($data['measurements'] ?? []) ?: null,
            'notes' => $data['notes'] ?? null,
            'channel' => 'app',
        ]);
        $user->update(array_filter(['phone' => $data['phone'] ?? null, 'address' => $data['address'] ?? null, 'city' => $data['city'] ?? null, 'postcode' => $data['postcode'] ?? null, 'country' => $data['country'] ?? null]));

        $order->load('items.store', 'items.product', 'events', 'invoice');
        $payment = null;
        $paymentError = null;
        if ($order->payment_method === 'razorpay') {
            [$payment, $paymentError] = $this->razorpayPayload($order);
        }
        return response()->json(['order' => P::order($order), 'payment' => $payment, 'payment_error' => $paymentError, 'issues' => $issues], 201);
    }

    /** Starts (or restarts) Razorpay payment for an order that is still waiting for it. */
    public function pay(Request $request, Order $order)
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        if (! $order->awaitingOnlinePayment()) {
            return response()->json(['message' => 'This order does not need an online payment.', 'payment_status' => $order->payment_status], 409);
        }
        [$payment, $error] = $this->razorpayPayload($order);
        return $payment ? response()->json(['payment' => $payment]) : response()->json(['message' => $error], 502);
    }

    /** Razorpay Checkout's success handler result, sent by the app. */
    public function verify(Request $request, Order $order)
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        $data = $request->validate([
            'razorpay_payment_id' => 'required|string|max:40',
            'razorpay_order_id' => 'required|string|max:40',
            'razorpay_signature' => 'required|string|max:128',
        ]);
        if ($data['razorpay_order_id'] !== $order->razorpay_order_id
            || ! Razorpay::verifyPaymentSignature($data['razorpay_order_id'], $data['razorpay_payment_id'], $data['razorpay_signature'])) {
            return response()->json(['message' => 'We could not verify this payment. If money was taken, it will show as paid within a few minutes, or contact support.'], 422);
        }
        Razorpay::markPaid($order, $data['razorpay_payment_id']);
        $order->refresh()->load('items.store', 'items.product', 'events', 'invoice');
        return response()->json(['message' => 'Payment received. Thank you!', 'order' => P::order($order)]);
    }

    /** @return array{0: ?array, 1: ?string} */
    protected function razorpayPayload(Order $order): array
    {
        try {
            $rzpOrderId = Razorpay::createOrder($order);
        } catch (\Throwable $e) {
            Log::error('Razorpay order failed (app)', ['order' => $order->number, 'error' => $e->getMessage()]);
            return [null, 'We could not start the online payment: '.$e->getMessage()];
        }
        return [[
            'provider' => 'razorpay',
            'key_id' => Razorpay::keyId(),
            'razorpay_order_id' => $rzpOrderId,
            'amount' => Razorpay::paise($order->total),
            'currency' => 'INR',
            'name' => setting('site_name', 'Crazy Shoppe'),
            'description' => 'Order '.$order->number,
            'prefill' => ['name' => $order->customer_name, 'email' => $order->email, 'contact' => $order->phone],
            'order_number' => $order->number,
        ], null];
    }

    /**
     * Loads the request's items into this request's (in-memory) cart with the website's add-to-cart rules.
     *
     * @return array{0: array, 1: ?string} problems per line, and why the coupon was refused
     */
    protected function fill(Request $request): array
    {
        $issues = [];
        $products = Product::with('store', 'category', 'variants')->whereIn('id', collect($request->input('items'))->pluck('product_id'))->get()->keyBy('id');
        foreach ($request->input('items') as $i => $item) {
            $p = $products[$item['product_id']] ?? null;
            if (! $p || $p->status !== 'active' || ! $p->store?->isApproved()) {
                $issues[] = ['index' => $i, 'message' => 'This item is no longer available.'];
                continue;
            }
            $variant = null;
            if ($p->variants->isNotEmpty()) {
                $variant = ! empty($item['variant_id']) ? $p->variants->firstWhere('id', (int) $item['variant_id']) : null;
                if (! $variant) {
                    $issues[] = ['index' => $i, 'message' => 'Please choose a size and colour for '.$p->name.'.'];
                    continue;
                }
                if ($variant->stock < 1) {
                    $issues[] = ['index' => $i, 'message' => $p->name.' ('.$variant->label().') is sold out.'];
                    continue;
                }
            } elseif ($p->stock < 1) {
                $issues[] = ['index' => $i, 'message' => $p->name.' is sold out.'];
                continue;
            }
            $qty = (int) ($item['qty'] ?? 1);
            $stock = $variant ? $variant->stock : $p->stock;
            if ($qty > $stock) {
                $issues[] = ['index' => $i, 'message' => 'Only '.$stock.' left of '.$p->name.'.'];
            }
            $options = collect($item['options'] ?? [])->filter(fn ($v, $k) => isset($p->options[$k]) && in_array($v, $p->options[$k], true))->all();
            foreach ($p->options ?? [] as $name => $values) {
                $options[$name] ??= $values[0] ?? null;
            }
            $tailor = null;
            if (! empty($item['tailor_id']) && $p->category?->slug === 'bespoke-tailoring') {
                $tailor = Tailor::live()->where('accepts_studio', true)->find((int) $item['tailor_id']);
                if ($tailor) {
                    $options['Tailor'] = $tailor->shop_name;
                }
            }
            Cart::add($p, $qty, array_filter($options) + ($variant?->optionMap() ?? []), $variant, $tailor?->id);
        }

        $couponError = null;
        if ($code = strtoupper(trim((string) $request->input('coupon')))) {
            $coupon = Coupon::where('code', $code)->first();
            $subtotal = Cart::totals()['subtotal'];
            if ($coupon && $coupon->isUsable($subtotal)) {
                session(['cs_coupon' => $coupon->code]);
            } else {
                $couponError = $coupon ? 'This code needs a subtotal of at least '.money($coupon->min_total).'.' : 'That code is not valid.';
            }
        }
        return [$issues, $couponError];
    }

    protected function quoteJson($lines, array $totals, array $issues, ?string $couponError): array
    {
        return [
            'lines' => $lines->map(fn ($l) => [
                'key' => $l->key,
                'product' => P::productCard($l->product),
                'variant' => $l->variant ? P::variant($l->variant, $l->product) : null,
                'options' => (object) ($l->options ?? []),
                'tailor_id' => $l->tailor_id,
                'price' => (float) $l->price,
                'qty' => (int) $l->qty,
                'total' => (float) $l->total,
                'shipping' => (float) ($l->shipping ?? 0),
                'local_pickup' => (bool) $l->product->local_pickup,
            ])->values(),
            'totals' => [
                'subtotal' => $totals['subtotal'],
                'compare' => $totals['compare'],
                'discount' => $totals['discount'],
                'shipping' => $totals['shipping'],
                'tax' => $totals['tax'],
                'tax_rate' => $totals['taxRate'],
                'total' => $totals['total'],
                'savings' => $totals['savings'],
                'count' => (int) $totals['count'],
                'free_shipping_min' => $totals['freeMin'],
            ],
            'coupon' => $totals['coupon'] && $totals['discount'] > 0 ? ['code' => $totals['coupon']->code, 'description' => $totals['coupon']->description] : null,
            'coupon_error' => $couponError,
            'issues' => $issues,
            'needs_measurements' => $lines->contains(fn ($l) => $l->product->category?->slug === 'bespoke-tailoring'),
            'pickup_available' => $lines->isNotEmpty() && $lines->every(fn ($l) => $l->product->local_pickup),
            'payment_methods' => array_keys(WebCheckout::methods()),
        ];
    }
}
