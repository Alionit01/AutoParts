# AutoParts

AutoParts is a vehicle-fitment parts storefront for the Pakistani market. Browse the catalog, search by part or SKU, or select a make, model, year and variant to see compatible parts. The storefront uses a seeded demonstration catalog alongside the customer and administrator accounts from Phase 2.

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

Playwright covers catalog search, pagination, sorting, filters, category and product navigation, exact fitment, loading and recovery states, and the Phase 2 account flows. It runs at 375, 390, 768, 1024 and 1440 CSS px. CI also checks the Alembic downgrade and re-upgrade on a fresh PostgreSQL database. [CI workflow](.github/workflows/phase-one.yml)

## Project references

- [Architecture](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN.md)
- [Roadmap and verification](ROADMAP.md)
