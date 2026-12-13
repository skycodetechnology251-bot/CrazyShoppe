<?php

namespace Tests\Feature;

use App\Models\ApiToken;
use App\Models\Banner;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\Store;
use App\Models\Tailor;
use App\Models\User;
use App\Support\Razorpay;
use Database\Seeders\CoreSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MobileApiTest extends TestCase
{
    use RefreshDatabase;

    protected Store $store;
    protected Product $kurta;
    protected Product $mug;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CoreSeeder::class);
        Setting::put(['free_shipping_min' => 0, 'shipping_flat' => 50, 'tax_rate' => 0]);
        $v = User::create(['name' => 'Vee', 'email' => 'v@x.test', 'password' => 'password', 'role' => 'vendor', 'is_active' => true]);
        $this->store = Store::create(['user_id' => $v->id, 'name' => 'Loom Co', 'slug' => 'loom-co', 'status' => 'approved', 'onboarding_step' => 4, 'razorpay_account_id' => 'acc_LOOM1']);
        $cat = Category::where('is_active', true)->first();
        $this->kurta = Product::create(['store_id' => $this->store->id, 'category_id' => $cat->id, 'name' => 'Blue Cotton Kurta', 'slug' => 'blue-cotton-kurta', 'description' => 'Hand block printed', 'price' => 1200, 'compare_price' => 1500, 'stock' => 0, 'status' => 'active', 'image' => 'k.jpg']);
        ProductVariant::create(['product_id' => $this->kurta->id, 'size' => 'M', 'color' => 'Indigo', 'color_hex' => '#3F51B5', 'stock' => 3]);
        ProductVariant::create(['product_id' => $this->kurta->id, 'size' => 'L', 'color' => 'Indigo', 'color_hex' => '#3F51B5', 'stock' => 0]);
        $this->kurta->syncStockFromVariants();
        $this->mug = Product::create(['store_id' => $this->store->id, 'category_id' => $cat->id, 'name' => 'Clay Mug', 'slug' => 'clay-mug', 'price' => 300, 'stock' => 5, 'status' => 'active', 'image' => 'm.jpg']);
    }

    protected function token(?User $u = null): array
    {
        $u ??= User::create(['name' => 'Asha Rao', 'email' => 'asha@x.test', 'password' => 'password', 'role' => 'customer', 'is_active' => true]);
        return ['Authorization' => 'Bearer '.ApiToken::issue($u)];
    }

    public function test_config_home_and_catalogue(): void
    {
        Banner::create(['placement' => 'hero', 'title' => 'Big Sale', 'link' => url('/product/clay-mug'), 'is_active' => true]);
        $this->getJson('/api/v1/config')->assertOk()->assertJsonStructure(['site_name', 'currency' => ['code', 'symbol'], 'payment_methods', 'razorpay' => ['enabled']]);
        $this->getJson('/api/v1/home')->assertOk()
            ->assertJsonPath('banners.hero.0.title', 'Big Sale')
            ->assertJsonPath('banners.hero.0.target', ['type' => 'product', 'value' => 'clay-mug'])
            ->assertJsonFragment(['slug' => 'blue-cotton-kurta', 'discount_percent' => 20]);
        $this->getJson('/api/v1/categories')->assertOk()->assertJsonStructure(['data' => [['id', 'name', 'slug', 'children']]]);

        $this->getJson('/api/v1/products?size[]=M&sort=price_asc')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'blue-cotton-kurta')
            ->assertJsonPath('facets.sizes', ['M', 'L'])
            ->assertJsonPath('facets.colors.0', ['name' => 'Indigo', 'hex' => '#3F51B5']);
        $this->getJson('/api/v1/products?size[]=L')->assertOk()->assertJsonCount(0, 'data'); // L is sold out
        $this->getJson('/api/v1/products?q=clay')->assertOk()->assertJsonPath('meta.total', 1);

        $this->getJson('/api/v1/search/suggest?q=kur')->assertOk()->assertJsonPath('products.0.slug', 'blue-cotton-kurta')->assertJsonPath('total', 1);
        $this->getJson('/api/v1/search/suggest?q=k')->assertOk()->assertJsonPath('total', 0);

        $this->getJson('/api/v1/products/blue-cotton-kurta')->assertOk()
            ->assertJsonPath('data.sizes', ['M', 'L'])
            ->assertJsonPath('data.variants.0.stock', 3)
            ->assertJsonPath('data.store.slug', 'loom-co')
            ->assertJsonPath('data.can_review', false);
        $this->getJson('/api/v1/stores/loom-co')->assertOk()->assertJsonPath('data.name', 'Loom Co')->assertJsonPath('meta.total', 2);

        $this->kurta->update(['status' => 'draft']);
        $this->getJson('/api/v1/products/blue-cotton-kurta')->assertNotFound();
    }

    public function test_register_login_me_and_logout(): void
    {
        $res = $this->postJson('/api/v1/auth/register', ['name' => 'Ravi K', 'email' => 'ravi@x.test', 'password' => 'secret123', 'password_confirmation' => 'secret123'])->assertCreated();
        $token = $res->json('token');
        $this->assertStringContainsString('|', $token);
        $this->assertSame(64, strlen(ApiToken::first()->token)); // only the hash is stored

        $this->getJson('/api/v1/me')->assertUnauthorized();
        $this->getJson('/api/v1/me', ['Authorization' => 'Bearer '.$token])->assertOk()->assertJsonPath('user.email', 'ravi@x.test')->assertJsonPath('user.unread_notifications', 1);
        $this->putJson('/api/v1/me', ['city' => 'Pune'], ['Authorization' => 'Bearer '.$token])->assertOk()->assertJsonPath('user.city', 'Pune');

        $this->postJson('/api/v1/auth/login', ['email' => 'ravi@x.test', 'password' => 'nope'])->assertStatus(422);
        $login = $this->postJson('/api/v1/auth/login', ['email' => 'ravi@x.test', 'password' => 'secret123'])->assertOk();
        $this->postJson('/api/v1/auth/logout', [], ['Authorization' => 'Bearer '.$login->json('token')])->assertOk();
        $this->assertSame(1, ApiToken::count());
        $this->getJson('/api/v1/me', ['Authorization' => 'Bearer 999|bogus'])->assertUnauthorized();

        User::where('email', 'ravi@x.test')->update(['is_active' => false]);
        $this->getJson('/api/v1/me', ['Authorization' => 'Bearer '.$token])->assertUnauthorized();
    }

    public function test_cart_quote_prices_lines_and_coupons_without_leaking_between_requests(): void
    {
        Coupon::create(['code' => 'SAVE100', 'type' => 'fixed', 'value' => 100, 'min_total' => 500, 'is_active' => true, 'description' => '₹100 off']);
        $variant = $this->kurta->variants()->where('size', 'M')->first();
        $sold = $this->kurta->variants()->where('size', 'L')->first();

        $res = $this->postJson('/api/v1/cart/quote', ['coupon' => 'save100', 'items' => [
            ['product_id' => $this->kurta->id, 'variant_id' => $variant->id, 'qty' => 5],
            ['product_id' => $this->kurta->id, 'variant_id' => $sold->id, 'qty' => 1],
            ['product_id' => $this->kurta->id, 'qty' => 1],
            ['product_id' => $this->mug->id, 'qty' => 2],
        ]])->assertOk();
        $res->assertJsonCount(2, 'lines')
            ->assertJsonPath('lines.0.qty', 3) // clamped to stock
            ->assertJsonPath('lines.0.options.Size', 'M')
            ->assertJsonPath('totals.subtotal', 4200)
            ->assertJsonPath('totals.discount', 100)
            ->assertJsonPath('totals.shipping', 50)
            ->assertJsonPath('totals.total', 4150)
            ->assertJsonPath('coupon.code', 'SAVE100');
        $this->assertCount(3, $res->json('issues'));

        // A second request starts from an empty cart.
        $this->postJson('/api/v1/cart/quote', ['items' => [['product_id' => $this->mug->id]]])->assertOk()
            ->assertJsonCount(1, 'lines')->assertJsonPath('totals.subtotal', 300)->assertJsonPath('coupon', null);
        $this->postJson('/api/v1/cart/quote', ['coupon' => 'SAVE100', 'items' => [['product_id' => $this->mug->id]]])->assertOk()
            ->assertJsonPath('totals.discount', 0)->assertJsonPath('coupon_error', 'This code needs a subtotal of at least ₹500.00.');
    }

    public function test_cod_checkout_creates_an_app_order_the_buyer_can_see(): void
    {
        $headers = $this->token();
        $variant = $this->kurta->variants()->where('size', 'M')->first();
        $payload = ['items' => [['product_id' => $this->kurta->id, 'variant_id' => $variant->id, 'qty' => 2]], 'customer_name' => 'Asha Rao', 'email' => 'asha@x.test', 'phone' => '9876543210', 'delivery_method' => 'shipping', 'address' => '1 MG Road', 'city' => 'Pune', 'postcode' => '411001', 'payment_method' => 'cod'];
        $this->postJson('/api/v1/checkout', $payload)->assertUnauthorized();
        $res = $this->postJson('/api/v1/checkout', $payload, $headers)->assertCreated()
            ->assertJsonPath('order.total', 2450)->assertJsonPath('order.items.0.options.Size', 'M')->assertJsonPath('payment', null);
        $order = Order::where('number', $res->json('order.number'))->first();
        $this->assertSame('app', $order->channel);
        $this->assertSame(1, $variant->fresh()->stock);

        $this->getJson('/api/v1/orders', $headers)->assertOk()->assertJsonPath('data.0.number', $order->number);
        $this->getJson('/api/v1/orders/'.$order->number, $headers)->assertOk()->assertJsonPath('data.events.0.title', 'Order placed');
        $this->assertSame(['type' => 'order', 'value' => $order->number], \App\Support\ApiPresenter::linkTarget(route('orders.show', $order)));
        $this->getJson('/api/v1/orders/'.$order->number, $this->token(User::create(['name' => 'Other', 'email' => 'o@x.test', 'password' => 'password', 'role' => 'customer', 'is_active' => true])))->assertNotFound();

        // Bought it, so they may review it now.
        $this->postJson('/api/v1/products/blue-cotton-kurta/reviews', ['rating' => 5, 'comment' => 'Lovely'], $headers)->assertOk()->assertJsonPath('reviews_count', 1);
        $this->postJson('/api/v1/products/clay-mug/reviews', ['rating' => 5], $headers)->assertForbidden();
    }

    public function test_razorpay_checkout_from_the_app(): void
    {
        Setting::put(['razorpay_enabled' => 1, 'razorpay_route' => 1, 'razorpay_hold' => 0]);
        Razorpay::saveKeys('rzp_test_ABC123', 'sekret', 'hooksecret');
        Http::fake(['api.razorpay.com/v1/orders' => fn (HttpRequest $r) => Http::response(['id' => 'order_APP1', 'amount' => $r['amount'], 'currency' => 'INR', 'transfers' => []])]);
        $headers = $this->token();
        $this->getJson('/api/v1/config')->assertJsonPath('razorpay.enabled', true)->assertJsonPath('razorpay.key_id', 'rzp_test_ABC123');

        $res = $this->postJson('/api/v1/checkout', ['items' => [['product_id' => $this->mug->id, 'qty' => 1]], 'customer_name' => 'Asha', 'email' => 'asha@x.test', 'delivery_method' => 'shipping', 'address' => '1 MG Road', 'city' => 'Pune', 'payment_method' => 'razorpay'], $headers)
            ->assertCreated()
            ->assertJsonPath('payment.razorpay_order_id', 'order_APP1')
            ->assertJsonPath('payment.amount', 35000)
            ->assertJsonPath('payment.key_id', 'rzp_test_ABC123')
            ->assertJsonPath('order.awaiting_payment', true);
        $number = $res->json('order.number');

        $this->postJson("/api/v1/orders/$number/verify", ['razorpay_payment_id' => 'pay_1', 'razorpay_order_id' => 'order_APP1', 'razorpay_signature' => 'bad'], $headers)->assertStatus(422);
        $sig = hash_hmac('sha256', 'order_APP1|pay_1', 'sekret');
        $this->postJson("/api/v1/orders/$number/verify", ['razorpay_payment_id' => 'pay_1', 'razorpay_order_id' => 'order_APP1', 'razorpay_signature' => $sig], $headers)
            ->assertOk()->assertJsonPath('order.payment_status', 'paid');
        $this->postJson("/api/v1/orders/$number/pay", [], $headers)->assertStatus(409);
    }

    public function test_studio_and_tailors(): void
    {
        $u = User::create(['name' => 'Meena', 'email' => 'meena@x.test', 'password' => 'password', 'role' => 'tailor', 'is_active' => true]);
        Tailor::create(['user_id' => $u->id, 'shop_name' => 'Meena Stitches', 'slug' => 'meena-stitches', 'city' => 'Jaipur', 'status' => 'approved', 'accepts_studio' => true, 'specialities' => ['Blouse'], 'price_list' => [['item' => 'Blouse', 'price' => 650]]]);
        $u2 = User::create(['name' => 'Pend', 'email' => 'pend@x.test', 'password' => 'password', 'role' => 'tailor', 'is_active' => true]);
        Tailor::create(['user_id' => $u2->id, 'shop_name' => 'Pending Tailor', 'slug' => 'pending-tailor', 'status' => 'pending']);

        $this->getJson('/api/v1/studio')->assertOk()->assertJsonPath('tailors.0.slug', 'meena-stitches');
        $this->getJson('/api/v1/tailors?city=Jaipur')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('cities.0.city', 'Jaipur');
        $this->getJson('/api/v1/tailors/meena-stitches')->assertOk()->assertJsonPath('data.price_list.0.price', 650)->assertJsonPath('data.starting_price', 650);
        $this->getJson('/api/v1/tailors/pending-tailor')->assertNotFound();
        $this->postJson('/api/v1/tailors/meena-stitches/reviews', ['rating' => 5], $this->token())->assertForbidden();
    }
}
