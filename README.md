# AutoParts

AutoParts is a vehicle-fitment parts storefront for the Pakistani market. Browse the catalog, search by part or SKU, or select a make, model, year and variant to see compatible parts. Sign in to add parts to your cart, place a simulated cash-on-delivery order in PKR, and view or cancel your pending orders.

## Start with Docker Compose

With Docker and the Compose plugin installed, run these commands from the repository root.

```sh
cp -n .env.example .env
docker compose up --build
```

In a separate terminal, load the development catalog and demo accounts. Run the same seed command when upgrading an existing Phase 2 database to attach the new catalog illustrations.

```sh
docker compose exec backend python -m app.seed
```

| Local service | URL |
| --- | --- |
| Storefront | [localhost:3000](http://localhost:3000) |
| All parts | [localhost:3000/products](http://localhost:3000/products) |
| Search | [localhost:3000/search?q=brake](http://localhost:3000/search?q=brake) |
| Cart and checkout | [Cart](http://localhost:3000/cart), [checkout](http://localhost:3000/checkout) |
| Order history | [localhost:3000/account/orders](http://localhost:3000/account/orders) |
| Administration | [localhost:3000/admin](http://localhost:3000/admin) |
| Sign in | [localhost:3000/login](http://localhost:3000/login) |
| Create an account | [localhost:3000/register](http://localhost:3000/register) |
| API and database readiness | [localhost:8000/api/v1/health](http://localhost:8000/api/v1/health) |
| Swagger UI | [localhost:8000/docs](http://localhost:8000/docs) |

Compose applies Alembic migrations before starting FastAPI. Both web ports bind to loopback and PostgreSQL uses a named volume. `docker compose down` stops the stack and retains its data.

## Run without Docker

Use Python 3.12, Node.js 22 with npm, and PostgreSQL 16. Create a local database and role. Set `AUTOPARTS_DATABASE_URL` in `backend/.env` to match and URL-encode reserved characters in the password.

Start the backend in one terminal.

```sh
cd backend
cp -n .env.example .env
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
alembic upgrade head
python -m app.seed
python -m uvicorn app.main:create_app --factory --reload --port 8000
```

Start the frontend in a separate terminal.

```sh
cd frontend
cp -n .env.example .env.local
npm ci
npm run dev -- --hostname 127.0.0.1
```

## Demo dataset

The seed creates 120 products in 7 categories, 5 manufacturers, 12 vehicle models, 72 make/model/year/variant combinations and 648 fitments. Toyota, Honda, Suzuki, Hyundai and Kia nameplates reflect the Pakistani market. The parts, part brands, SKUs, descriptions, prices, stock levels and fitment assignments are original synthetic fixtures. Vehicle coverage is illustrative. Use the data for development and demonstrations only. Actual part selection requires a verified fitment source.

`python -m app.seed` requires `AUTOPARTS_ENVIRONMENT=development`. It inserts missing fixtures in one transaction using stable keys and preserves existing rows. Products use `DEMO-` SKUs and an `is_demo` flag. The seed attaches original generated illustrations by part type and fills missing illustration URLs on existing demo records while preserving images already assigned. The two accounts below are for the local demo.

| Role | Email | Development-only password |
| --- | --- | --- |
| Customer | `customer@autoparts-demo.example.com` | `AutoPartsDemoCustomer!26` |
| Administrator | `admin@autoparts-demo.example.com` | `AutoPartsDemoAdmin!26` |

## Catalog and fitment

The catalog offers search, sort, and filters for category, brand, price range, stock and exact vehicle fitment. A selected vehicle includes its make, model, year and variant. Change or clear it from the results or detail page. Share or bookmark the URL to keep the selected vehicle, query, filters and page.

| Public endpoint under `/api/v1` | Use |
| --- | --- |
| `GET /products` | Search and filter with `q`, `category_id`, `brand`, `min_price`, `max_price`, `availability`, `vehicle_id`, `sort`, `page` and `page_size` |
| `GET /products/{id}` | Part details and compatibility with an optional `vehicle_id` |
| `GET /categories`, `GET /categories/{id}` | Active categories and their product counts |
| `GET /brands` | Brands represented in the active catalog |
| `GET /vehicles`, `GET /vehicles/{id}` | Vehicle records, with optional sequential make, model, year and variant filters |

For example, request `/api/v1/products?q=brake&availability=in_stock&sort=price_asc&page_size=12`. Swagger documents the accepted filters and value ranges.

## Authentication

The storefront uses an HTTP-only session cookie. Sessions last 30 minutes by default, and users sign in again after expiry. The FastAPI endpoints are available under `/api/v1`. Direct API clients pass the returned JWT as an `Authorization: Bearer …` header.

| Endpoint | Access |
| --- | --- |
| `POST /auth/register` | Public, creates a customer and signs them in |
| `POST /auth/login` | Public, starts a session |
| `POST /auth/logout` | Bearer JWT, revokes its session |
| `GET /auth/me` | Authenticated, returns the caller’s profile |
| `PATCH /auth/me` | Authenticated, updates the caller’s display name |
| `GET /admin/access` | Administrators only |

For production, serve the storefront and API over HTTPS. Set `AUTOPARTS_ENVIRONMENT=production` and provide a private random `AUTOPARTS_JWT_SECRET` of at least 32 bytes to every API process. Keep `AUTH_COOKIE_SECURE` enabled in Next.js. Demo accounts are disabled in production. To provision a production administrator, an authorized database operator promotes an independently verified, non-demo account by user ID. `AUTOPARTS_CORS_ORIGINS` lists allowed browser origins as JSON. Set `AUTOPARTS_DOCS_ENABLED=false` to disable Swagger and OpenAPI routes.

## Cart, checkout and orders

Use a signed-in account to shop. For a seeded purchase, search for `DEMO-TY-YAR-END`, add the part, open the cart, and enter a recipient name, phone number, street address and city at checkout. The checkout summary uses server prices and quantities. Select **Place demo order** to create a Pending order using **Simulated cash on delivery**. Order history shows the prices and totals from checkout.

| Protected endpoint under `/api/v1` | Use |
| --- | --- |
| `GET /cart` | Read the caller’s cart, line prices and subtotals, total, unit count and opaque `quote_version`. Unavailable lines include an issue and can be removed. |
| `POST /cart/items` | Add `quantity` units to the line identified by `product_id`. |
| `PATCH /cart/items/{product_id}` | Set the line to an absolute `quantity`. |
| `DELETE /cart/items/{product_id}` | Remove the line. |
| `POST /checkout` | Send a UUID `idempotency_key`, the last reviewed `quote_version`, `recipient_name`, `phone`, `address` and `city`. |
| `GET /orders`, `GET /orders/{order_id}` | List and view the caller’s orders. |
| `POST /orders/{order_id}/cancel` | Cancel the caller’s Pending order. |
| `PATCH /admin/orders/{order_id}/status` | Administrator-only status update. Send a `status` string. |

Quantities must be JSON integers from 1 to 99, subject to stock. Cart mutations return the updated cart. Checkout returns 201 for a new order and 200 when replaying the same key and normalized request. A changed quote or unavailable stock returns 409 with the current cart. Using a successful key with different input also returns 409. Orders belonging to someone else return 404 on customer endpoints.

Administrators can advance Pending → Confirmed → Shipped → Delivered and cancel Pending or Confirmed orders. Cancellation restores inventory once, and repeated cancellation returns the already Cancelled order. Delivered and Cancelled orders are terminal.

Purchase screenshots are available for [mobile](docs/screenshots/phase-4/mobile-cart.jpg), [tablet](docs/screenshots/phase-4/tablet-checkout.jpg) and [desktop](docs/screenshots/phase-4/desktop-confirmation.jpg). [Full screenshot set](docs/screenshots/phase-4/)

## Administration

Sign in with the development administrator account and open **Administration**. Use **Products** to edit part details, set available stock, change visibility and assign vehicle fitments. Use **Categories** and **Vehicles** to maintain the records used by the storefront. Use **Orders** to filter by status or order number, view delivery details and apply the permitted status changes.

| Administrator endpoint under `/api/v1/admin` | Use |
| --- | --- |
| `GET /products`, `POST /products` | Search all products, including inactive records, or create a listing with initial stock. |
| `GET /products/{id}`, `PUT /products/{id}` | View or save part details. The edit form accepts an optional illustration path under `/catalog/`. |
| `PATCH /products/{id}/stock` | Send an absolute `stock` and the last observed `expected_stock`. A stale quantity returns 409 so the administrator can review the current stock. |
| `POST /products/{id}/fitments`, `DELETE /products/{id}/fitments/{vehicle_id}` | Assign or remove an exact make, model, year and variant record using its `vehicle_id`. |
| `GET /categories`, `POST /categories`, `GET /categories/{id}`, `PUT /categories/{id}` | List, create, view or rename a category. |
| `PATCH /products/{id}/availability`, `PATCH /categories/{id}/availability` | Set `is_active` to control storefront visibility. |
| `GET /vehicles`, `POST /vehicles`, `GET /vehicles/{id}`, `PUT /vehicles/{id}`, `DELETE /vehicles/{id}` | Search, create, view, edit or delete an unused vehicle. Remove its fitments before deleting it. |
| `GET /orders`, `GET /orders/{id}`, `PATCH /orders/{id}/status` | List orders across customers, review details and manage fulfillment. |

The product, vehicle and order lists support `page` and `page_size`. Product and vehicle searches use `q`. Order filters use `status` and `order_id`. Duplicate SKUs, category names and exact vehicle records return 409. The API returns 401 when a session is missing or expired and 403 when a signed-in customer requests administrator access.

## Verification

Use a separate, disposable PostgreSQL database for integration tests. From `backend/` with the virtual environment active, set `AUTOPARTS_TEST_DATABASE_URL` to its connection URL, then run the checks.

```sh
AUTOPARTS_DATABASE_URL="$AUTOPARTS_TEST_DATABASE_URL" alembic upgrade head
AUTOPARTS_DATABASE_URL="$AUTOPARTS_TEST_DATABASE_URL" alembic check
ruff check .
ruff format --check .
python -m pytest
```

From `frontend/`, run the checks below. For Playwright, keep the local API running with the development dataset seeded. With `PLAYWRIGHT_BASE_URL` omitted, Playwright starts the production frontend on port 3000.

```sh
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
npx --no-install playwright install chromium
npm run test:browser
```

Playwright covers account and catalog flows, a seeded purchase, changed quote and delivery validation recovery, order cancellation, administrator catalog and inventory changes, and order fulfillment. It runs at 375, 390, 768, 1024 and 1440 CSS px. Set `AUTOPARTS_SCREENSHOT_DIR` to save purchase screenshots from the 390, 768 and 1440 px projects or `AUTOPARTS_ADMIN_SCREENSHOT_DIR` to save administrator screenshots from the 390 and 1440 px projects. Use absolute paths. CI also checks the Alembic downgrade and re-upgrade on a fresh PostgreSQL database. [CI workflow](.github/workflows/phase-one.yml)

## Zero-cost deployment

The release blueprint deploys the FastAPI container to a Render Free web service and connects it to Neon PostgreSQL. The Next.js app deploys separately to Vercel with the project root set to `frontend`. No payment provider is configured. Checkout remains simulated cash on delivery.

As checked on 2026-12-30, Render Free web services share 750 instance hours per workspace each month and spin down after 15 idle minutes. Free Render PostgreSQL is limited to 1 GB and expires 30 days after creation, so this deployment uses Neon instead. Neon Free currently includes 1 GB per project, 100 compute hours and 5 GB network transfer per month. Its compute scales to zero after five idle minutes. Neon Free keeps a six-hour restore window, one manual snapshot and no scheduled backups. These limits make it a low-cost demo deployment, not a backup or availability guarantee. [Render Free limits](https://render.com/docs/free), [Neon Free limits and snapshots](https://neon.com/docs/introduction/plans)

Vercel Hobby is free for personal, non-commercial use. Its current monthly allowances include 100 GB fast transfer, one million function invocations and 4 CPU-hours. It can pause features after usage caps. Use this plan only while AutoParts remains a non-commercial demo. [Vercel Hobby plan](https://vercel.com/docs/plans/hobby), [Vercel terms](https://vercel.com/legal/terms)

Configure the services in this order:

1. Create a Neon Free project and copy its pooled connection string. Set `AUTOPARTS_DATABASE_URL` in Render to the Neon URL using the `postgresql://` scheme. The API converts it to SQLAlchemy’s `postgresql+asyncpg` driver, translates `sslmode` to asyncpg TLS, and drops libpq-only `channel_binding`. Neon rejects non-TLS database connections.
2. Create the Render Blueprint from [`render.yaml`](render.yaml). Set the Neon connection string and the exact Vercel production origin when prompted for `AUTOPARTS_DATABASE_URL` and `AUTOPARTS_CORS_ORIGINS`. Render generates `AUTOPARTS_JWT_SECRET`. The container applies Alembic migrations at startup and binds to Render’s `PORT`.
3. Import this repository into Vercel with `frontend` as the root directory. Set `API_INTERNAL_URL` and `API_PUBLIC_URL` to the Render HTTPS URL, and set `AUTH_COOKIE_SECURE=true`.
4. After Vercel assigns the production URL, set Render’s `AUTOPARTS_CORS_ORIGINS` to a JSON array containing only that HTTPS origin.
5. Register the intended administrator through the storefront and verify the account owner out of band. A trusted Neon operator can then promote that exact account:

   ```sql
   UPDATE users
   SET role = 'admin'
   WHERE email = lower('owner@example.com') AND is_demo = false
   RETURNING id, email, role;
   ```

   Verify that the returned row matches the intended account. Public registration always creates a customer. The demo administrator credentials in this README are disabled in production.

Keep the Neon connection string and signing key in provider-managed secret variables. Do not commit production credentials. The public API disables Swagger and OpenAPI in the Render blueprint. The storefront and API use provider HTTPS, and only the API process receives the database URL. Neon IP allowlisting is not included on its Free plan, so access relies on TLS and the secret database credential; never expose that credential to Vercel or the browser.

## Project references

- [Architecture](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN.md)
- [Roadmap and verification](ROADMAP.md)
