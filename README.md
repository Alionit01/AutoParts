# AutoParts

AutoParts is a vehicle-fitment parts storefront for the Pakistani market. Phase 2 adds customer accounts, administrator access, the PostgreSQL domain schema and a synthetic development dataset. Catalog browsing, cart and simulated checkout are upcoming phases.

## Start with Docker Compose

With Docker and the Compose plugin installed, run these commands from the repository root.

```sh
cp -n .env.example .env
docker compose up --build
```

In a separate terminal, load the optional development dataset and demo accounts.

```sh
docker compose exec backend python -m app.seed
```

| Local service | URL |
| --- | --- |
| Storefront | [localhost:3000](http://localhost:3000) |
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

`python -m app.seed` requires `AUTOPARTS_ENVIRONMENT=development`. It inserts missing fixtures in one transaction using stable keys and preserves existing rows. Products use `DEMO-` SKUs and an `is_demo` flag. The two accounts below are for the local demo.

| Role | Email | Development-only password |
| --- | --- | --- |
| Customer | `customer@autoparts-demo.example.com` | `AutoPartsDemoCustomer!26` |
| Administrator | `admin@autoparts-demo.example.com` | `AutoPartsDemoAdmin!26` |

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

Playwright covers the storefront, registration, login, logout, profile updates, customer and administrator access, keyboard navigation and reflow across mobile, tablet and desktop widths. CI also checks the Alembic downgrade and re-upgrade on a fresh PostgreSQL database. [CI workflow](.github/workflows/phase-one.yml)

## Project references

- [Architecture](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN.md)
- [Roadmap and verification](ROADMAP.md)
