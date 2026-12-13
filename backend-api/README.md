# Laravel API for the mobile app (website version 1.12.0)

These are the files added or changed in the CrazyShoppe Laravel marketplace to give the app its JSON API.
They are already inside the full website package **crazyshoppe-laravel.zip v1.12.0**; install that through
**Admin → System Update** (it runs the new migration for you). This folder is here for reference and code review.

| File | Change |
| --- | --- |
| `routes/api.php` | New. All `/api/v1/...` routes |
| `bootstrap/app.php` | Loads `routes/api.php`; registers the `api.auth` middleware |
| `app/Http/Middleware/ApiAuthenticate.php` | New. Bearer-token sign-in, and a fresh in-memory session per request so the shared cart code works without cookies |
| `app/Models/ApiToken.php` + migration `2026_01_01_001000_create_api_tokens_table.php` | New. App sign-in tokens (only SHA-256 hashes stored, 180-day expiry) |
| `app/Http/Controllers/Api/*` | New. Catalogue, cart quote and checkout (incl. Razorpay), account, tailors |
| `app/Support/ApiPresenter.php` | New. Turns models into JSON for the app |
| `app/Http/Controllers/ShopController.php` | The Explore query and filter options moved into reusable static methods (`exploreQuery`, `facets`), used by both the website and the API. No change to the website's behaviour |
| `tests/Feature/MobileApiTest.php` | New. 6 tests (catalogue, auth, cart pricing, COD checkout, Razorpay checkout, tailors) |

## Endpoints

Open to everyone (a token, if sent, signs the shopper in): `GET config`, `GET home`, `GET categories`,
`GET products` (q, category, sort, min, max, size[], color[], maker[], discount, rating, deals, pickup, verified,
in_stock, page, per_page), `GET products/{slug}`, `GET search/suggest?q=`, `GET stores`, `GET stores/{slug}`,
`GET studio`, `GET tailors`, `GET tailors/{slug}`, `POST cart/quote`, `POST auth/login`, `POST auth/register`.

Signed in: `POST auth/logout`, `GET|PUT me`, `POST checkout`, `POST orders/{number}/pay`,
`POST orders/{number}/verify`, `GET orders`, `GET orders/{number}`, `GET notifications`, `POST notifications/read`,
`POST products/{slug}/reviews`, `POST stores/{slug}/follow`, `POST tailors/{slug}/reviews`.
