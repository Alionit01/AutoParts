# AutoParts roadmap

Track phase acceptance and evidence here. Apply the phase completion rule in [AGENTS.md](AGENTS.md#development-workflow).

Project repository on GitHub. [Alionit01/AutoParts](https://github.com/Alionit01/AutoParts)

| Phase | Status | Scope and acceptance evidence | Commit |
| --- | --- | --- | --- |
| 0. Development foundation | Commit blocked | Proposal and diagrams reviewed, four documents prepared, skills researched. Local links and palette contrast checks passed. | Pending |
| 1. Local stack | Implemented, verification pending | Frontend, API, Docker Compose, PostgreSQL migration baseline and CI are implemented. Local verification and remaining checks are listed below. | `phase-1-local-stack` in the isolated checkout |
| 2. Identity and access | Planned | Registration, login, session handling and customer/admin authorization. Verify valid sessions, expiry, role boundaries and ownership checks where protected resources exist. | Pending |
| 3. Catalog and fitment | Planned | Seed the demo catalog. Build search, filters, vehicle selection and product details. Verify fitment accuracy against fixtures and responsive empty and error states. | Pending |
| 4. Cart and orders | Planned | Build cart, simulated checkout and order history. Verify server totals, private history, historical prices, concurrent stock updates, retry and rollback behavior. | Pending |
| 5. Administration | Planned | Manage products, categories, vehicles, fitments, stock and orders. Verify admin workflows and customer access restrictions. | Pending |
| 6. Core release | Planned | Run end-to-end, accessibility and responsive checks. Validate Docker builds and a cloud deployment with persistent PostgreSQL. Document setup, deployment and a reproducible demo. | Pending |
| 7. Optional frontend enhancement | Deferred | After the core release passes, evaluate the 3D enhancement. Load it on demand and verify a static fallback, reduced motion, mobile performance and unimpeded navigation. | Pending |

Reserve Three.js, React Three Fiber and scroll-driven 3D animation for phase 7.

## Foundation verification

- [x] Read the proposal and inspect both diagrams and the workspace.
- [x] Draft repository rules, architecture, brand direction and implementation phases.
- [x] Inventory available skills and review upstream candidates. See [AGENTS.md](AGENTS.md#skills).
- [x] Check links and proposal alignment across all four documents. Eight intended palette pairings pass 4.5:1 contrast.
- [ ] Commit the foundation on the project branch. The workspace mounts `.git` read-only.

## Phase 1 verification

- [x] FastAPI in-process tests passed for health payloads, database failure, OpenAPI, Swagger HTML and CORS. Frontend API-client tests passed for healthy, unavailable and malformed responses.
- [x] Applied the Alembic-generated baseline SQL to PostgreSQL 16 in single-user mode and queried the recorded revision.
- [x] Frontend app and unit-test types, ESLint and the production build passed with the offline Next.js 16.2.9 toolchain. Server rendering showed the connected status using a FastAPI health response with transport and the database probe mocked.
- [ ] Install the manifest's Next.js 16.5.1 toolchain, generate the npm lockfile, and run the full pinned lint, formatting, type and build checks. Package registry access is unavailable in the implementation environment.
- [ ] Run the full Compose stack, live API/database and storefront smoke tests, and Chromium tests at 375, 768 and 1440 px. This environment lacks Docker access and blocks listening sockets and browser startup.
- [ ] Commit on the project branch and push to GitHub. This environment mounts `.git` read-only and cannot resolve GitHub.

## Open decisions

- **Foundation.** A writable checkout is required for the commit and any project-local skill installation. The current `.agents` mount is read-only. Approve any untrusted dependency before installation.
- **Phase 2.** Choose JWT transport, session lifetime and renewal, and how administrator accounts are provisioned.
- **Phase 3.** Confirm the initial vehicle and parts coverage and whether a reusable dataset is available. Use labeled synthetic fixtures if needed.
- **Phase 4.** Define order status transitions and the stock policy for cancellations before exposing admin status changes.
- **Phase 6.** Confirm cloud host and database retention before provisioning.
