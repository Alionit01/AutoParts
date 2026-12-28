# AutoParts roadmap

Track phase acceptance and evidence here. Apply the phase completion rule in [AGENTS.md](AGENTS.md#development-workflow).

Project repository on GitHub. [Alionit01/AutoParts](https://github.com/Alionit01/AutoParts)

| Phase | Status | Scope and acceptance evidence | Commit or ref |
| --- | --- | --- | --- |
| 0. Development foundation | Complete | Proposal, ER diagram, architecture, brand and phase plan reviewed. Local links and palette contrast checks passed. | `610971f` |
| 1. Local stack | Verified on the native stack | PostgreSQL 16 baseline, FastAPI health and Swagger, pinned Next.js build and Chromium storefront checks passed. | `610971f` |
| 2. Identity and data | Verified on the native stack | Domain schema, synthetic Pakistani-market fixtures, customer and administrator sessions, responsive account pages and role checks. See verification below. | `phase-2-identity-and-data` |
| 3. Catalog and fitment | Verified on the native stack | Search, filters, exact vehicle selection, product details, local brand fonts and responsive recovery states. See verification below. | `phase-3-catalog-and-fitment` |
| 4. Cart and orders | Planned | Build cart, simulated checkout and order history. Verify server totals, private history, historical prices, concurrent stock updates, retry and rollback behavior. | Pending |
| 5. Administration | Planned | Manage products, categories, vehicles, fitments, stock and orders. Verify admin workflows and customer access restrictions. | Pending |
| 6. Core release | Planned | Run end-to-end, accessibility and responsive checks. Validate Docker images and cloud deployment with persistent PostgreSQL. | Pending |
| 7. Optional frontend enhancement | Deferred | Evaluate 3D after the core release passes. Check static fallback, reduced motion, mobile performance and navigation. | Pending |

Reserve Three.js, React Three Fiber and scroll-driven 3D animation for phase 7.

## Phase 1 verification

- [x] Verified the workspace matched `610971f` before beginning Phase 2.
- [x] Applied `0001_baseline` to PostgreSQL 16. Passed five backend checks including live readiness and rendered the connected status in the production storefront.
- [x] Installed the pinned Next.js 16.5.1 toolchain and generated the npm lockfile. Corrected formatting drift and passed lint, formatting, types, three unit tests and the production build.
- [x] Passed Chromium storefront checks at 375, 768 and 1440 CSS px.

## Phase 2 verification

- [x] Applied `0002_phase_two`, downgraded to the baseline and upgraded again on disposable PostgreSQL 16. `alembic check` found no schema drift.
- [x] Seeded twice and verified stable IDs and counts. The fixture has 120 products, 7 categories, 5 makes, 12 nameplates, 72 vehicle records, 648 fitments and 2 development accounts.
- [x] Passed Ruff lint and formatting and 14 backend tests. Tests cover concurrent duplicate registration, invalid credentials, session expiry and revocation, role boundaries, protected profile updates, production demo-account blocking and database constraints.
- [x] Passed ESLint, Prettier, TypeScript, 3 frontend unit tests and the Next.js production build.
- [x] Passed 15 Chromium tests across 375, 768 and 1440 CSS px, with additional form reflow checks at 320 px. Inspected rendered authentication pages at 320, 768 and 1440 px.
- [x] Validated the Compose configuration using Docker Compose v5.6.0.

## Phase 3 verification

- [x] Applied the catalog baseline migrations to disposable PostgreSQL 16, checked for schema drift and seeded the development catalog. Ruff lint and formatting and all 18 backend tests passed.
- [x] Passed ESLint, Prettier, TypeScript, the frontend unit suite and the Next.js production build with locally bundled Barlow Condensed and Source Sans 3 fonts.
- [x] Passed 50 seeded Chromium tests at 375, 390, 768, 1024 and 1440 CSS px. Reviewed the [desktop storefront](docs/screenshots/phase-3/desktop-home.jpg), [catalog](docs/screenshots/phase-3/desktop-catalog.jpg), [product detail](docs/screenshots/phase-3/desktop-product.jpg), [mobile storefront](docs/screenshots/phase-3/mobile-home.jpg) and [mobile filters](docs/screenshots/phase-3/mobile-filters.jpg).

## Remaining verification and decisions

- **Local stack.** Docker Engine is unavailable in this workspace. A container build and live Compose smoke test remain pending.
- **Phase 4.** Define allowed order status transitions and the stock policy for cancellations.
- **Phase 6.** Confirm the hosting service, database retention and production access controls before provisioning.
