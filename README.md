# AutoParts

[![AutoParts homepage with part search and a vehicle selector](docs/screenshots/final/desktop-home.jpg)](https://autoparts-storefront-sigma.vercel.app)

AutoParts is a vehicle-fitment storefront for the Pakistani market. Search by part or SKU, find compatible parts by vehicle, and place simulated cash-on-delivery orders in PKR. Administrators manage the catalog, stock, and fulfillment.

**[Live storefront](https://autoparts-storefront-sigma.vercel.app)** · [Five-minute demo](docs/DEMO.md) · [Screenshot gallery](docs/screenshots/final/README.md)

**Jump to** [Docker setup](#start-with-docker-compose) · [Native setup](#run-without-docker) · [Demo accounts](#demo-dataset) · [Architecture](#architecture-and-technology-stack) · [Testing](#verification) · [Deployment](#zero-cost-deployment)

## Project preview

| Find parts that fit | Manage the catalog |
| --- | --- |
| [![Desktop catalog filtered to parts for a Toyota Corolla](docs/screenshots/final/desktop-fitment.jpg)](docs/screenshots/final/desktop-fitment.jpg) | [![Desktop administrator product editor with stock and fitment controls](docs/screenshots/final/desktop-admin-product.jpg)](docs/screenshots/final/desktop-admin-product.jpg) |

## Architecture and technology stack

| Tier | Stack | Responsibilities |
| --- | --- | --- |
| Presentation | Next.js 16 App Router, React 19, TypeScript and Tailwind CSS 4 | Renders the storefront and administrator UI, keeps the session in an HttpOnly cookie, and calls FastAPI over REST. The desktop home page loads Three.js and React Three Fiber on request. |
| Application | Python 3.12, FastAPI, Pydantic and SQLAlchemy with asyncpg | Validates requests, enforces roles and order ownership, and coordinates checkout, stock and fulfillment transactions. |
| Data | PostgreSQL 16 for local development and CI, Neon PostgreSQL for the live demo, Alembic for schema migrations | Stores the catalog, exact vehicle fitments, accounts, inventory and orders. FastAPI is the only web service with database access. |

Docker Compose runs all three tiers locally. Vercel Hobby builds and runs the storefront and API as separate OCI container images, with Neon Free PostgreSQL for persistence. GitHub Actions runs the Compose stack, builds and runs release images, and checks the backend, frontend and Playwright suites. [Architecture details](docs/ARCHITECTURE.md) · [CCP compliance and evidence](docs/ccp/COMPLIANCE.md)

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
| OpenAPI JSON | [localhost:8000/openapi.json](http://localhost:8000/openapi.json) |

Compose applies Alembic migrations before starting FastAPI. Both web ports bind to loopback and PostgreSQL uses a named volume. `docker compose down` stops the stack and retains its data.

## Run without Docker

Use Python 3.12, Node.js 22 with npm, and PostgreSQL 16. From an authorized local PostgreSQL account, create a role and a database.

```sh
createuser --pwprompt autoparts
createdb --owner autoparts autoparts
```

Set `AUTOPARTS_DATABASE_URL` in `backend/.env` to the local connection URL, using the role password you entered. URL-encode reserved characters in the password.

Start the backend in one terminal.

```sh
cd backend
cp -n .env.example .env
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install --upgrade pip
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

`python -m app.seed` requires `AUTOPARTS_ENVIRONMENT=development`. Use `python -m app.seed --catalog-only` to load the synthetic catalog in production without the development accounts. The seed inserts missing fixtures in one transaction using stable keys and preserves existing rows. Products use `DEMO-` SKUs and an `is_demo` flag. The seed attaches original generated illustrations by part type and fills missing illustration URLs on existing demo records while preserving images already assigned. The two accounts below are for the local demo.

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

`npm run test:browser -- rotor-preview.spec.ts` verifies the opt-in desktop 3D rotor, deferred downloads, native scrolling and the workshop photo fallback in Chromium.

## Zero-cost deployment

The non-commercial demo runs two Dockerfile-built images on Vercel Hobby's Container Runtime and uses Neon Free PostgreSQL. Vercel runs the images as HTTP functions that scale on demand. Checkout uses simulated cash on delivery. [Storefront](https://autoparts-storefront-sigma.vercel.app) · [API readiness](https://autoparts-api-sigma.vercel.app/api/v1/health) · [Vercel Container Runtime](https://vercel.com/docs/functions/runtimes/container)

| Vercel project | Image and runtime | Port |
| --- | --- | --- |
| `autoparts-storefront` | [`frontend/Dockerfile`](frontend/Dockerfile), Next.js standalone on Node.js 22 | `3000` |
| `autoparts-api` | [`backend/Dockerfile`](backend/Dockerfile), FastAPI on Python 3.12 | `8000` |

Use the existing `AutoParts` Neon project and its `production` branch. Both Vercel projects use the Cleveland region (`cle1`), where the Neon database is hosted. Neon Free includes 1 GB of storage, 100 compute unit-hours and 5 GB of public transfer per project each month. Its compute scales to zero, and its restore history is six hours. Vercel Hobby usage caps and Neon Free retention apply to the demo. [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Neon plans](https://neon.com/docs/introduction/plans)

| Project | Production variable | Value |
| --- | --- | --- |
| API | `AUTOPARTS_DATABASE_URL` | Sensitive pooled URL for the restricted runtime role, with `sslmode=verify-full` |
| API | `AUTOPARTS_JWT_SECRET` | Sensitive random signing key of at least 32 bytes |
| API | `AUTOPARTS_DATABASE_POOL_ENABLED` | `false`, so Neon handles pooling |
| API | `AUTOPARTS_ENVIRONMENT` | `production` |
| API | `AUTOPARTS_DOCS_ENABLED` | `false` |
| API | `AUTOPARTS_CORS_ORIGINS` | JSON array containing the exact storefront HTTPS origin |
| Storefront | `API_INTERNAL_URL` | API production HTTPS origin, used by the Next.js server |
| Storefront | `API_DOCS_ENABLED` | `false` |
| Storefront | `AUTH_COOKIE_SECURE` | `true` |

1. From a trusted operator environment in `backend/`, set `AUTOPARTS_DATABASE_URL` to the **direct** Neon operator URL with `sslmode=verify-full`. Run `alembic upgrade head`, `alembic current` and `alembic check`. To populate the demo catalog, run `python -m app.seed --catalog-only`. Keep the operator URL in the operator session and grant the API role only the table and sequence privileges it needs. Review grants when new migrations add objects. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)
2. Stage the affected container images from a reviewed Git commit and a clean checkout. Each service's `vercel.json` selects the Container preset for its Dockerfile. [API configuration](backend/vercel.json) · [Storefront configuration](frontend/vercel.json)

   ```sh
   vercel deploy backend --project autoparts-api --scope alionit01s-projects --prod --skip-domain --env PORT=8000
   vercel deploy frontend --project autoparts-storefront --scope alionit01s-projects --prod --skip-domain --env PORT=3000
   ```

   Use the project's authenticated preview access to check the staged API readiness and catalog, then verify storefront catalog data, image loading and private-route redirects. Promote the verified deployment with `vercel promote <deployment-id> --scope alionit01s-projects`. [Vercel staging and promotion](https://vercel.com/docs/cli/deploying-from-cli)
3. Verify public health, catalog and fitment, registration and sign-in, simulated checkout, order ownership, administrator operations, secure cookies and session revocation. Check that public Swagger and OpenAPI return 404 and that the API allows only the configured browser origin.
4. For administrator access, register through the storefront and verify the account owner out of band. A trusted Neon operator can promote the verified user by ID.

   ```sql
   UPDATE users
   SET role = 'admin'
   WHERE id = 123 AND is_demo = false
   RETURNING id, email, role;
   ```

   Replace `123` with the verified user ID and check the returned row. The runtime database role cannot change the `users.role` column.

## Project references

- [Architecture](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN.md)
- [Demonstration guide](docs/DEMO.md)
- [Final screenshots](docs/screenshots/final/README.md)
- [CCP compliance report and submission evidence](docs/ccp/COMPLIANCE.md)
- [Roadmap and verification](ROADMAP.md)
