# AutoParts

AutoParts is a vehicle-fitment parts storefront for the Pakistani market. Phase 1 establishes the Next.js presentation, FastAPI application and PostgreSQL data tiers with a temporary storefront.

## Start with Docker Compose

With Docker and the Compose plugin installed, run these commands from the repository root.

```sh
cp -n .env.example .env
docker compose up --build
```

| Local service | URL |
| --- | --- |
| Storefront | [localhost:3000](http://localhost:3000) |
| API and database readiness | [localhost:8000/api/v1/health](http://localhost:8000/api/v1/health) |
| Swagger UI | [localhost:8000/docs](http://localhost:8000/docs) |
| OpenAPI | [localhost:8000/openapi.json](http://localhost:8000/openapi.json) |

Compose runs `alembic upgrade head` before starting the API and keeps PostgreSQL data in a named volume. The API and storefront ports bind to the local machine. The storefront's API status section uses the internal Compose URL from the Next.js server. Swagger uses the public URL. Run `docker compose down` to stop the stack and retain its data.

## Run without Docker

Use Python 3.12, Node.js 22 with npm, and PostgreSQL 16. Create a local database and role, then set the connection URL in `backend/.env` to match. URL-encode any reserved characters in the password. Swagger loads its UI assets from a CDN, and the storefront falls back to system fonts when its web fonts are unavailable.

Start the backend in one terminal.

```sh
cd backend
cp -n .env.example .env
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
alembic upgrade head
python -m uvicorn app.main:create_app --factory --reload --port 8000
```

Start the frontend in a separate terminal.

```sh
cd frontend
cp -n .env.example .env.local
npm install
npm run dev
```

`AUTOPARTS_CORS_ORIGINS` is a JSON list of browser origins. Set `AUTOPARTS_DOCS_ENABLED=false` in the backend environment to disable the Swagger and OpenAPI routes. Keep the internal API URL and database connection settings server-side.

## Verification

Run backend checks from `backend/` with the virtual environment active.

```sh
ruff check .
ruff format --check .
python -m pytest
alembic check
```

Set `AUTOPARTS_TEST_DATABASE_URL` to a test PostgreSQL database to include the live readiness test. Run the frontend checks from `frontend/` with the stack already running.

```sh
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
npx --no-install playwright install chromium
PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:browser
```

Playwright tests the landing page, keyboard navigation, horizontal reflow, live API status and Swagger at 375, 768 and 1440 CSS px. CI starts a temporary PostgreSQL service and exercises the same workflows. [CI workflow](.github/workflows/phase-one.yml)

## Project references

- [Architecture](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN.md)
- [Roadmap and Phase 1 verification](ROADMAP.md)
