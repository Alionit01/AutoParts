# AutoParts CCP F26 compliance audit

Audited 2 January 2027 against the supplied Iqra University Web Engineering brief, `input/CCP WEB F26.docx`. This report follows sections 1–5 and the submission instructions. The technical findings are based on source inspection, PostgreSQL integration tests, actual HTTP requests, browser evidence, Docker execution on GitHub Actions and Vercel deployment records.

**Technical result:** the application requirements are met by the verified Docker release and linked evidence. The proposal and final report still need verified group names, student IDs and programs. Individual uploads and the original proposal submission date could not be verified from repository evidence.

## Submission package

| File | Purpose |
| --- | --- |
| [Final report (Word)](AutoParts_Final_Project_Report.docx) | Editable Deliverable B with embedded diagrams and screenshots. Complete the group table before submission. |
| [Final report source](FINAL-REPORT.md) | Repository-readable version of Deliverable B. |
| [Proposal (Word)](../../proposal/AutoParts_Project_Proposal_Revised.docx) | Deliverable A with its original design figures and the corrected GitHub URL. Complete the group table if needed for the course record. |
| [Runtime evidence](evidence/RUNTIME.md) | Compose output, cloud image build records, deployment IDs and public checks. |
| [API evidence](#api-evidence) and [frontend evidence](#frontend-evidence) | Full-size submission images, machine-readable OpenAPI and sanitized HTTP results. |
| [GitHub repository](https://github.com/Alionit01/AutoParts) | Deliverable C, source, setup and version history. |

## 1–2. Problem statement and three-tier architecture

| Rubric requirement | Status | Evidence |
| --- | --- | --- |
| Complete full-stack application and three-tier separation | Pass | Next.js for presentation, modular FastAPI for application logic and PostgreSQL for data. The browser uses Next.js over HTTPS. Server-side Next.js uses the FastAPI REST/JSON contract. Only FastAPI and operator tooling open database connections. [Architecture](../ARCHITECTURE.md) · [Diagram](evidence/three-tier.png) |
| Functional responsive presentation | Pass | Fitment, catalog, auth, commerce and admin UI run on mobile and desktop. Playwright projects cover 375, 390, 768, 1024 and 1440 CSS px. [App routes](../../frontend/src/app) · [Playwright config](../../frontend/playwright.config.ts) · [Frontend evidence](#frontend-evidence) |
| Frontend integration with backend APIs | Pass | The server API client uses `API_INTERNAL_URL`, JSON responses and token forwarding. Public pages and protected account and administrator actions use the same REST boundary. [Server API client](../../frontend/src/lib/api-server.ts) · [Catalog API](../../frontend/src/features/catalog/api.ts) · [Commerce server](../../frontend/src/features/commerce/server.ts) |
| Authentication interfaces and user interaction | Pass | Registration, login, profile edit, logout, protected-route redirect and administrative denial are implemented and exercised in Playwright. [Auth UI and actions](../../frontend/src/features/auth) · [Browser coverage](../../frontend/tests/browser/auth.spec.ts) |
| RESTful API and modular application | Pass | Versioned endpoints grouped by catalog, identity, commerce, administrator functions and health. Routers, request/response types and query/business services are separate. [Application factory](../../backend/app/main.py) · [Backend modules](../../backend/app) |
| Business rules and input validation | Pass | Pydantic validates query parameters, checkout delivery fields and strict quantities. Services enforce stock, price, fitment and status transitions. Checkout locks relevant rows and commits stock, order and cart changes atomically. [Catalog schemas](../../backend/app/catalog/schemas.py) · [Checkout schemas](../../backend/app/commerce/schemas.py) · [Order service](../../backend/app/commerce/orders.py) |
| ORM for database operations | Pass | SQLAlchemy 2 typed declarative models and relationships use async sessions with asyncpg. Catalog queries map joined entities; checkout and admin services use ORM reads and writes, transactions and row locks. The health probe checks the same engine. [Database provider](../../backend/app/database.py) · [Mapped entities](../../backend/app/models.py) · [Catalog queries](../../backend/app/catalog/service.py) · [Database integration tests](../../backend/tests/test_data.py) |
| Authentication and authorization | Pass | Argon2id hashes, signed JWTs, expiring server-side session rows and HttpOnly storefront cookies. The current user and role are resolved on protected calls. Logout revokes the database session. [Auth service](../../backend/app/auth/service.py) · [Auth dependencies](../../backend/app/auth/router.py) · [Storefront session](../../frontend/src/features/auth/server.ts) · [Auth tests](../../backend/tests/test_auth.py) |
| Protect restricted APIs and endpoints | Pass | Router dependencies require a live administrator session for all admin operations. Customer queries enforce the current user's cart or order owner. Captured 401, 403 and 404 denials and 200 successes. [Admin router](../../backend/app/admin/router.py) · [Commerce router](../../backend/app/commerce/router.py) · [Protected API evidence](evidence/api-protected.png) · [Protection tests](../../backend/tests/test_admin.py) |
| Swagger/OpenAPI documentation | Pass | Swagger UI and OpenAPI 3.1 run on the local stack. The exported schema has 34 paths, 43 operations, typed schemas and HTTP Bearer security on restricted routes. Public production `/docs` and `/openapi.json` return 404. [Configuration](../../backend/app/main.py) · [Swagger](evidence/swagger-endpoints.jpg) · [OpenAPI export](evidence/openapi.json) |
| Relational database design and appropriate entities | Pass | Ten application tables with relationships for sessions, catalog, exact fitment, cart and orders. Fitments form the product–vehicle join. [ER diagram](evidence/database-er.png) · [Database schema explanation](../ARCHITECTURE.md#domain-model-and-invariants) |
| Relational constraints and data integrity | Pass | Verified database-enforced PKs, FKs, delete rules, paired uniqueness, normalized email, role/status allowlists, year bounds, positive quantities, bounded money values and non-negative stock. Verified competing checkout, idempotency, rollback and stock restoration in tests. [ORM constraints](../../backend/app/models.py) · [Migrations](../../backend/migrations/versions) · [Database tests](../../backend/tests/test_data.py) · [Transaction tests](../../backend/tests/test_commerce.py) |

## 3–4. Git, containerization, deployment and evaluation components

The expected components in section 4 are all covered by the architecture rows above and the Git and deployment rows below.

| Rubric requirement | Status | Evidence |
| --- | --- | --- |
| Complete development history and regular, meaningful commits | Pass | Distinct commits track development from December 2026 through the January release, including phase contributions, integration fixes and merges. The version history shows project progression. Individual contributions require independent course evidence. [History](https://github.com/Alionit01/AutoParts/commits/main/) · [Roadmap](../../ROADMAP.md) |
| GitHub repository and complete README | Pass | Public repository contains both application tiers, schema changes, Docker configuration, verification and setup. README content is checked item by item below. [Repository](https://github.com/Alionit01/AutoParts) · [README](../../README.md) |
| Application containerized with Docker | Pass | Separate Dockerfiles build the API and unprivileged Next.js standalone release image. Compose selects the frontend development stage and starts a persistent PostgreSQL 16 service. [API Dockerfile](../../backend/Dockerfile) · [Web Dockerfile](../../frontend/Dockerfile) · [Compose](../../compose.yaml) |
| Actual container execution | Pass | GitHub Actions built both release images, ran the three-service Compose stack, confirmed a migrated and seeded database, called Swagger and the catalog, and started the release API for production checks. [Workflow](../../.github/workflows/phase-one.yml) · [Compose screenshot](evidence/docker-compose.png) · [Runtime record](evidence/RUNTIME.md) |
| Free-tier cloud supporting deployed containers | Pass after remediation | The original FastAPI and Next.js framework deployments were ordinary Vercel source deployments and did not satisfy the strict reading. The promoted builds use the Dockerfiles and Vercel Container Runtime on Hobby. Neon Free provides persistent PostgreSQL. Verified the image build records and both production alias IDs. [Container configuration](../../backend/vercel.json) · [Runtime record](evidence/RUNTIME.md) · [Provider documentation](https://vercel.com/docs/functions/runtimes/container) |
| Accessible functional live deployment and URL | Pass | Public HTTPS API returns database readiness and catalog data. Chromium verified search, image loading and private-route redirects at 390 and 1440 CSS px. Exact-origin CORS, anonymous admin denial and disabled public docs were verified. [Storefront](https://autoparts-storefront-sigma.vercel.app) · [API readiness](https://autoparts-api-sigma.vercel.app/api/v1/health) · [Recorded checks](evidence/live-checks.json) |

## 5A. Proposal report requirements

| Rubric requirement | Status | Evidence |
| --- | --- | --- |
| Project title and brief description | Pass | Proposal §1. [Editable proposal](../../proposal/AutoParts_Project_Proposal_Revised.docx) |
| Problem statement and objectives | Pass | Proposal §2 documents the fitment problem and engineering objectives. |
| Proposed scope and functionality | Pass | Proposal §3 covers customer and administrator features, transactional inventory and synthetic data. |
| Selected frontend, backend, ORM, database, authentication, container and deployment technologies | Pass | Proposal §4 identifies Next.js, FastAPI, SQLAlchemy/Alembic, PostgreSQL, JWT and role/ownership checks, Docker/Compose and Render as a contingent proposal. |
| Brief justification for each selected technology | Pass | Proposal §5 covers all those selections, including contingent free hosting. |
| Proposed three-tier architecture diagram | Pass | Proposal §6 contains the proposed tier and communication diagram. |
| Initial relational database design or ER diagram | Pass | Proposal §7 contains the initial ER diagram and integrity constraints. |
| Proposed GitHub repository link | Pass after remediation | Replaced the placeholder with the actual AutoParts URL in proposal §8. |

## 5B. Final report requirements

| Rubric requirement | Status | Evidence |
| --- | --- | --- |
| Overview and implemented functionality | Pass | [Report overview](FINAL-REPORT.md#project-overview) |
| Final three-tier diagram, all modules, communication, protocols, data formats and ORM connectivity | Pass | [Architecture source](../ARCHITECTURE.md#tier-boundaries) · [Diagram](evidence/three-tier.png) |
| Final database schema or ER diagram | Pass | [Full ER diagram](evidence/database-er.png) · [Key and cardinality view](evidence/database-relationships.png) |
| Technology stack and brief justification | Pass | [Technology selection](FINAL-REPORT.md#technology-selection) |
| Screenshots of all major frontend pages | Pass | [Indexed screenshots](#frontend-evidence) · [Final report appendix](FINAL-REPORT.md#major-frontend-screens) |
| API documentation and screenshots of available endpoints | Pass | [Swagger UI](evidence/swagger-endpoints.jpg) · [OpenAPI contract](evidence/openapi.json) |
| API testing screenshots showing requests and responses | Pass | [API request and response screenshot](evidence/api-samples.png) · [Sanitized HTTP records](evidence/api-results.json) |
| Screenshots of authentication and protected endpoints | Pass | [Authentication](evidence/api-authentication.png) · [Role and ownership](evidence/api-protected.png) · [Swagger Bearer scheme](evidence/swagger-bearer.jpg) |
| Docker configuration and execution evidence | Pass | [Local Docker execution](evidence/docker-compose.png) · [Workflow and cloud evidence](evidence/RUNTIME.md) |
| GitHub repository link | Pass | Included in both reports. [Repository](https://github.com/Alionit01/AutoParts) |
| Cloud details and live deployment URL | Pass | [Final report deployment section](FINAL-REPORT.md#docker-and-cloud-deployment) · [Production storefront](https://autoparts-storefront-sigma.vercel.app) |

## 5C. Source and README requirements

| Rubric requirement | Status | Evidence |
| --- | --- | --- |
| Complete frontend and backend source | Pass | [Frontend](../../frontend/src) · [Backend](../../backend/app) |
| Database configuration and ORM integration | Pass | [Configuration](../../backend/app/config.py) · [Sessions and engine](../../backend/app/database.py) · [Models](../../backend/app/models.py) |
| Migrations and scripts | Pass | [Alembic configuration](../../backend/alembic.ini) · [Revisions](../../backend/migrations/versions) · [Demo seed](../../backend/app/seed.py) |
| Authentication and authorization implementation | Pass | [Auth implementation](../../backend/app/auth) · [Admin role dependency](../../backend/app/admin/router.py) · [Owner-scoped orders](../../backend/app/commerce/orders.py) |
| Swagger/OpenAPI configuration | Pass | [FastAPI app and documentation routes](../../backend/app/main.py) · [Documentation configuration](../../backend/app/config.py) |
| Dockerfile and Compose | Pass | [Backend Dockerfile](../../backend/Dockerfile) · [Frontend Dockerfile](../../frontend/Dockerfile) · [Compose](../../compose.yaml) |
| README project overview and functions | Pass | [Overview](../../README.md#autoparts) · [Cart, checkout and orders](../../README.md#cart-checkout-and-orders) · [Administration](../../README.md#administration) |
| README technology stack | Pass | [Technology stack](../../README.md#architecture-and-technology-stack) |
| README prerequisites and installation | Pass | [Docker installation workflow](../../README.md#start-with-docker-compose) · [Python, Node and PostgreSQL setup](../../README.md#run-without-docker) |
| README environment configuration | Pass | Copy instructions, required production variables and safe examples. [Compose example](../../.env.example) · [API example](../../backend/.env.example) · [Web example](../../frontend/.env.example) · [Production settings](../../README.md#zero-cost-deployment) |
| README database setup | Pass | Native role and database creation, Alembic, Compose startup migration and idempotent demo fixture. [Native database setup](../../README.md#run-without-docker) · [Demo dataset](../../README.md#demo-dataset) |
| README local run instructions | Pass | [Compose](../../README.md#start-with-docker-compose) · [Native](../../README.md#run-without-docker) |
| README deployment URL | Pass | [README live link and provider runbook](../../README.md#zero-cost-deployment) |

## Submission instructions and CCP attributes

| Rubric requirement | Status | Evidence or remaining action |
| --- | --- | --- |
| Group project, maximum of four, contributions from all members | Unverified | The report templates allow up to four. Confirm the actual roster and each member's contribution. Git author names alone do not establish enrollment or group membership. |
| Names, student IDs and programs for every member in both reports | Pending | The supplied proposal uses placeholders. Enter the verified roster in the two Word files and remove unused rows before sharing the submission copies. |
| Each member uploads the proposal by 14 December 2026 and the final report by 18 January 2027 | Unverified | The proposal file bears the proposal deadline. Course portal upload records are needed to confirm individual submissions and timing. The audit prepared the files for the final deadline. |
| Members use identical reports and the same GitHub URL | Ready for distribution | Both templates use the actual repository URL. Share the same completed private copies with all group members. Individual uploads remain outside this package. |
| CLO3, SDGs 4 and 9, WP1–WP3 | Documented | [Final report attribute mapping](FINAL-REPORT.md#ccp-attributes) describes multi-tier integration, relational and security design, and the knowledge required to build and deploy the application. |

## API evidence

| File | Observed evidence |
| --- | --- |
| [Swagger UI](evidence/swagger-endpoints.jpg) · [Bearer modal](evidence/swagger-bearer.jpg) | Route groups, secured operations and the HTTP Bearer scheme. |
| [Swagger interactive request](evidence/swagger-protected-request.png) | Executed anonymous `GET /api/v1/admin/access` with the Swagger UI and verified the `401` response. |
| [OpenAPI JSON](evidence/openapi.json) | Generated contract with 34 paths and 43 operations. |
| [Public requests](evidence/api-samples.png) | Catalog `200`, invalid page size `422`, PostgreSQL readiness `200`. |
| [Authentication](evidence/api-authentication.png) | Login `200`, anonymous profile `401`, signed-in profile `200`, revoked session `401`. |
| [Protected routes](evidence/api-protected.png) | Admin products anonymous `401`, signed-in customer `403`, administrator `200`; owner order `200`, different customer `404`. |
| [Sanitized HTTP record](evidence/api-results.json) · [Engine and migrations](evidence/RUNTIME.md#postgresql-and-automated-checks) | Expected statuses, sampled bodies and selected headers. Includes logout `204`. Credentials are redacted. |

## Frontend evidence

| Major page or workflow | Screenshot evidence |
| --- | --- |
| Home and exact vehicle fitment | [Home desktop and mobile](../screenshots/final/README.md) · [Filtered fitment results](../screenshots/final/desktop-fitment.jpg) |
| Catalog search, category and product detail | [SKU search](evidence/search.jpg) · [Category](evidence/category.jpg) · [Product detail](evidence/product-detail.jpg) |
| Registration, login and customer account | [Register](evidence/register.jpg) · [Sign in](evidence/login.jpg) · [Account](evidence/customer-account.jpg) |
| Cart, checkout and order confirmation | [Cart](../screenshots/phase-6/commerce/desktop-cart.jpg) · [Checkout](../screenshots/final/desktop-checkout.jpg) · [Confirmation](../screenshots/final/desktop-confirmation.jpg) · [Mobile checkout](../screenshots/final/mobile-checkout.jpg) |
| Customer order history and details | [Order history](evidence/order-history.jpg) · [Order details](evidence/customer-order.jpg) |
| Administration overview and catalog workflows | [Overview](evidence/admin-overview.jpg) · [Products](evidence/admin-catalog.jpg) · [Product editor](../screenshots/final/desktop-admin-product.jpg) · [Categories](evidence/admin-categories.jpg) · [Vehicles](evidence/admin-vehicles.jpg) |
| Administrator order queue and fulfillment | [Order queue](evidence/admin-order-queue.jpg) · [Order detail](../screenshots/final/desktop-admin-order.jpg) |
| Public container release | [Live storefront](evidence/live-container-storefront.jpg) · [Live browser and HTTP checks](evidence/live-checks.json) |
