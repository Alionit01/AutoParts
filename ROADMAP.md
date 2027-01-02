# AutoParts roadmap

Track phase acceptance and evidence here. Apply the phase completion rule in [AGENTS.md](AGENTS.md#development-workflow).

Submission branch on GitHub. [AutoParts main](https://github.com/Alionit01/AutoParts/tree/main)

| Phase | Status | Scope and acceptance evidence | Commit or ref |
| --- | --- | --- | --- |
| 0. Development foundation | Complete | Proposal, ER diagram, architecture, brand and phase plan reviewed. Local links and palette contrast checks passed. | `610971f` |
| 1. Local stack | Verified on the native stack | PostgreSQL 16 baseline, FastAPI health and Swagger, pinned Next.js build and Chromium storefront checks passed. | `610971f` |
| 2. Identity and data | Verified on the native stack | Domain schema, synthetic Pakistani-market fixtures, customer and administrator sessions, responsive account pages and role checks. See verification below. | `phase-2-identity-and-data` |
| 3. Catalog and fitment | Verified on the native stack | Search, filters, exact vehicle selection, product details, local brand fonts and responsive recovery states. Pushed to `origin/phase-3-catalog-and-fitment`. | `5146bc3` |
| 4. Cart and orders | Verified on the native stack | Authenticated cart, server-priced simulated checkout, private order history, customer cancellation and administrator status API. Merged into `origin/main`. | `77f117d` |
| 5. Administration | Verified locally and in CI | Product and category management, vehicle fitments, stock updates and order fulfillment. Verified administrator permissions and customer denial. | `phase-5-administration` |
| 6. Core release | Verified | Vercel Hobby storefront and API are live on Neon Free. Public customer, administrator and security checks passed. | [PR #4](https://github.com/Alionit01/AutoParts/pull/4) |
| 7. Optional frontend enhancement | Complete | Opt-in 3D rotor on the homepage. Verified the static fallback, reduced motion, deferred loading, native scrolling and catalog navigation. | [PR #6](https://github.com/Alionit01/AutoParts/pull/6) |
| CCP submission audit | Technical verification passed | Complete rubric cross-reference, final diagrams, API evidence, Compose execution and public Docker-image deployment. The group roster and individual submissions remain pending. | `a63c17c`, `2a4fd1b` |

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

## Phase 4 verification

- [x] Applied `0003_checkout` on disposable PostgreSQL 16, downgraded to Phase 2 and upgraded again. Alembic found no schema drift. A separate Phase 2 fixture retained its cart quantity, order address, total and historical unit price when upgraded.
- [x] Passed Ruff lint and formatting and 28 backend tests. The purchase tests exercised quantity bounds, inactive products and categories, insufficient stock, stale quotes, delivery validation, duplicate checkout, a race for the last unit, forced rollback, ownership, status transitions and concurrent cancellation.
- [x] Passed ESLint, Prettier, TypeScript, three frontend unit tests, the production build and 60 seeded Chromium tests. Verified purchases, order history, cancellation and recovery at 375, 390, 768, 1024 and 1440 CSS px, with a checkout reflow check at 320 px.
- [x] Inspected the cart, checkout and confirmation captures below. The checkout captures show an updated quote with the entered delivery details preserved.

| Width | Cart | Checkout | Confirmation |
| --- | --- | --- | --- |
| 390 px | [Cart](docs/screenshots/phase-4/mobile-cart.jpg) | [Checkout](docs/screenshots/phase-4/mobile-checkout.jpg) | [Confirmation](docs/screenshots/phase-4/mobile-confirmation.jpg) |
| 768 px | [Cart](docs/screenshots/phase-4/tablet-cart.jpg) | [Checkout](docs/screenshots/phase-4/tablet-checkout.jpg) | [Confirmation](docs/screenshots/phase-4/tablet-confirmation.jpg) |
| 1440 px | [Cart](docs/screenshots/phase-4/desktop-cart.jpg) | [Checkout](docs/screenshots/phase-4/desktop-checkout.jpg) | [Confirmation](docs/screenshots/phase-4/desktop-confirmation.jpg) |

## Phase 5 verification

- [x] Applied the existing migrations to fresh disposable PostgreSQL 16 databases. Alembic found no schema drift. Ruff lint and formatting and all 32 backend tests passed.
- [x] Verified API role enforcement for every administration route, duplicate and invalid catalog inputs, deactivation and reactivation, exact fitment assignment, guarded vehicle deletion, competing stock edits and cancellation stock restoration.
- [x] Passed ESLint, Prettier, TypeScript, three frontend unit tests and the production build.
- [x] Passed all ten administration journeys across 375, 390, 768, 1024 and 1440 CSS px, including the 320 px product-editor reflow check. The full Chromium run passed 69 of 70 checks. The 1024 px catalog sort URL assertion timed out during the parallel run and passed twice in isolation on the same build.
- [x] GitHub Actions passed on Ubuntu 24.04 with Playwright 1.57.0, including Compose configuration validation, migrations, 32 backend tests, frontend checks and build, and all 70 Chromium tests. [CI run for `11e64ff`](https://github.com/Alionit01/AutoParts/actions/runs/52292022268)
- [x] Reviewed the product editor and order fulfillment screens at [390 px](docs/screenshots/phase-5/mobile-product.jpg) and [1440 px](docs/screenshots/phase-5/desktop-product.jpg). [Mobile order](docs/screenshots/phase-5/mobile-order.jpg), [desktop order](docs/screenshots/phase-5/desktop-order.jpg)

## Phase 6 deployment constraints

- Vercel Hobby currently permits personal and non-commercial use. The deployment must remain a demo with simulated cash-on-delivery orders.
- The storefront and API use separate Vercel Hobby projects. Neon Free applies a 1 GB storage cap, 100 compute unit-hours and 5 GB of transfer per project per month, with a six-hour restore window.
- Production uses verified TLS for PostgreSQL, a restricted runtime database role and sensitive Vercel variables for the pooled connection and JWT key. The database operator uses a direct connection for Alembic and administrator promotion.
- The API uses the exact storefront HTTPS origin for CORS and disables public API docs. The storefront uses secure session cookies. Checkout remains simulated.

## Phase 6 verification

- [x] Built separate production frontend and backend Docker images on Ubuntu 24.04 CI.
- [x] Ran backend production configuration checks, including migrations, health, disabled API docs, demo-account denial and customer administrator denial.
- [x] Passed 34 backend tests, frontend lint/format/type/unit checks, the production build and all 70 Chromium checks at 375, 390, 768, 1024 and 1440 CSS px. [Final Phase 6 CI run](https://github.com/Alionit01/AutoParts/actions/runs/52786101344)
- [x] Captured the clean checkout screen, updated-quote recovery, order confirmation and administration screens from the production frontend image.
- [x] Verified the authenticated Vercel MCP session, the Hobby team, the Neon CLI connection and the existing Free organization. The Neon CLI required network access outside the default shell sandbox.
- [x] Applied `0003_checkout` on Neon and ran `alembic check` with no drift. Seeded 120 synthetic products, 72 vehicles and 648 fitments with zero demo accounts.
- [x] Verified public HTTPS on both Vercel Hobby deployments on 2027-01-01. The storefront is built from `aadcc8e` and the API from `ad40e83`, which changes only the API's upload exclusions. [Storefront](https://autoparts-storefront-sigma.vercel.app), [API readiness](https://autoparts-api-sigma.vercel.app/api/v1/health)
- [x] Live Chromium checks passed at 390 px for keyboard navigation, exact fitment, unavailable stock, registration, invalid delivery input, simulated checkout in PKR and order history. At 1440 px, a temporary administrator signed in, confirmed and cancelled the test order, and verified that inventory was restored. Removed the temporary test accounts and order.
- [x] Verified Secure, HttpOnly, SameSite=Lax session cookies, revoked-token denial after logout, anonymous and customer admin denial, cross-customer order isolation, disabled docs and demo account login, exact-origin CORS and uncached API health. Confirmed the production-only database URL and signing key are sensitive variables on the API project.
- [x] Passed a fresh migration cycle with no schema drift and all 34 API tests on PostgreSQL 16. The release code also passed the production frontend and container builds and browser checks in GitHub Actions. [Release CI](https://github.com/Alionit01/AutoParts/actions/runs/53119346504)

| Width | Cart | Checkout | Confirmation |
| --- | --- | --- | --- |
| 390 px | [Cart](docs/screenshots/phase-6/commerce/mobile-cart.jpg) | [Checkout](docs/screenshots/phase-6/commerce/mobile-checkout.jpg) | [Confirmation](docs/screenshots/phase-6/commerce/mobile-confirmation.jpg) |
| 768 px | [Cart](docs/screenshots/phase-6/commerce/tablet-cart.jpg) | [Checkout](docs/screenshots/phase-6/commerce/tablet-checkout.jpg) | [Confirmation](docs/screenshots/phase-6/commerce/tablet-confirmation.jpg) |
| 1440 px | [Cart](docs/screenshots/phase-6/commerce/desktop-cart.jpg) | [Checkout](docs/screenshots/phase-6/commerce/desktop-checkout.jpg) | [Confirmation](docs/screenshots/phase-6/commerce/desktop-confirmation.jpg) |

Administration screenshots: [mobile product editor](docs/screenshots/phase-6/admin/mobile-product.jpg), [desktop product editor](docs/screenshots/phase-6/admin/desktop-product.jpg), [mobile order](docs/screenshots/phase-6/admin/mobile-order.jpg) and [desktop order](docs/screenshots/phase-6/admin/desktop-order.jpg).

Updated-quote recovery: [mobile](docs/screenshots/phase-6/commerce/mobile-checkout-updated-quote.jpg), [tablet](docs/screenshots/phase-6/commerce/tablet-checkout-updated-quote.jpg) and [desktop](docs/screenshots/phase-6/commerce/desktop-checkout-updated-quote.jpg).

## Phase 7 verification

- [x] Started `phase-7-storefront-3d` from the Phase 6 merge on `main`, `854d9c9`.
- [x] Added a desktop-only opt-in rotor preview. The server-rendered workshop photograph is the initial view. Native scroll turns the model, and the user can restore the photograph from the same control.
- [x] Passed 34 backend tests on disposable PostgreSQL 16, Alembic upgrade and downgrade with no schema drift, frontend lint, formatting, types and unit checks, and 75 Chromium checks at 375, 390, 768, 1024 and 1440 CSS px. The checks cover the storefront, checkout, administration and the rotor enhancement. The production dependency audit reported zero advisories. [Phase 7 CI](https://github.com/Alionit01/AutoParts/actions/runs/53122379326)
- [x] Confirmed Chromium loaded no WebGL renderer on the mobile homepage or before opt-in on desktop. Verified keyboard activation, stable hero dimensions, native scroll, idle rendering, reduced-motion changes, data saving, disabled JavaScript, failed WebGL initialization and context loss. The local production browser suite used webpack because the workspace blocked a Turbopack worker port. Vercel and CI passed with Turbopack.
- [x] Ran read-only checks at 390 and 1440 CSS px against the protected Vercel candidate while the public domain served Phase 6. Promoted that exact candidate on 2027-01-01 and passed the same checks on the public domain. The existing API deployment served PostgreSQL readiness and the expected CORS, admin and OpenAPI responses. Phase 7 used the existing Vercel Hobby projects and Neon Free database. [Storefront](https://autoparts-storefront-sigma.vercel.app), [Vercel deployment](https://vercel.com/alionit01s-projects/autoparts-storefront/26nbTtfpvQscbb818bYXePwkcyTy)

## Submission verification

- Phase 7 merged into `main` at `3216ca9`. The roadmap covers all planned development through Phase 7. [Merge CI](https://github.com/Alionit01/AutoParts/actions/runs/53199388053)
- The native stack uses disposable PostgreSQL for migrations, seeded browser journeys and screenshots. GitHub Actions validates Compose and builds the release containers.
- Passed 34 backend tests, the Alembic upgrade and downgrade cycle with no schema drift, frontend lint, formatting, strict type and unit checks, and 75 Chromium checks across five viewports. The suite covers customer account, catalog, fitment, checkout and order journeys, and administrator catalog, stock and fulfillment operations.
- The static review found no confirmed dead exports, placeholder screens or unused direct dependencies. The catalog's generic image and form hints serve active fallback and input states.
- The axe-core check reported no WCAG 2.2 A or AA violations or horizontal overflow in 31 audited states. The review covered the storefront and administrator pages at 390 and 1440 CSS px, the mobile filter dialog and checkout reflow at 320 CSS px. Keyboard navigation, focus return, labels and status messages were exercised in Playwright. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- The production npm audit and Python environment audit reported zero known advisories after upgrading the local pip installer. A local production-mode storefront verified Secure, HttpOnly and SameSite=Lax cookies, cookie removal on sign-out and server-side token revocation. Live read-only checks verified HTTPS redirects, exact-origin CORS, uncached API health, disabled Swagger and OpenAPI, and anonymous administrator denial.
- Live mobile and desktop browsing verified exact fitment and confirmed the WebGL renderer loads only after desktop opt-in. The mobile workshop photo used the responsive image path. The existing Vercel Hobby deployments and Neon Free database serve the same application builds.
- The final submission includes the architecture, technology stack and setup instructions, a five-minute demo, and paired desktop and mobile screenshots. [README](README.md) · [Demo](docs/DEMO.md) · [Screenshots](docs/screenshots/final/README.md)
- The CCP audit verified the Docker-based release of both application services on Vercel Hobby with the existing Neon Free database. GitHub Actions ran all three Compose services and both release images, passed 34 backend and 75 browser checks, and verified migrations and frontend checks. [Compliance report](docs/ccp/COMPLIANCE.md) · [Runtime evidence](docs/ccp/evidence/RUNTIME.md) · [CI](https://github.com/Alionit01/AutoParts/actions/runs/53290305470)
