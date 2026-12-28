# AutoParts architecture

This plan follows the proposal's three-tier architecture and initial ER diagram. Core scope covers customer accounts, vehicle compatibility search, cart, simulated cash-on-delivery checkout, order history and administrative catalog, inventory and order management. [Project proposal](../proposal/AutoParts_Project_Proposal_Revised.docx)

## Tier boundaries

```mermaid
flowchart LR
    UI[Next.js storefront, account and admin] -->|HTTPS REST / JSON| API[FastAPI routes and services]
    API -->|SQLAlchemy| DB[(PostgreSQL)]
    M[Alembic migrations] --> DB
```

| Tier | Responsibility |
| --- | --- |
| Presentation | Next.js, TypeScript and Tailwind CSS render customer and admin screens and consume the FastAPI contract. Only the application tier and migration tooling connect to PostgreSQL. |
| Application | Python and FastAPI validate requests, authenticate JWTs and enforce role and resource ownership. Routes call services for business rules and use SQLAlchemy for persistence. OpenAPI and Swagger UI document inputs, responses and errors. |
| Data | PostgreSQL stores normalized catalog data, vehicle mappings and transactions. Alembic versions schema changes. |

## Domain model and invariants

| Entities | Relationships and constraints |
| --- | --- |
| Users, Carts | A user has at most one cart and may have many orders. The API normalizes email, and PostgreSQL enforces unique lowercase addresses and the customer/admin role constraint. Users have a display name and an Argon2id password hash. |
| Auth sessions | A user may have multiple sessions. Each row stores a UUID and an expiry. Deleting an account removes its sessions. |
| Categories, Products | Each product belongs to one category. SKU is unique. Use fixed-precision PKR amounts and enforce non-negative prices and stock. Admins deactivate products and categories. Preserve products referenced by historical orders. |
| Vehicles, Fitments | A vehicle record captures make, model, year and engine or variant. A unique product–vehicle pair represents each many-to-many fitment. Filter through actual mappings for selected criteria. |
| Cart items | Each line links a cart and product. The cart–product pair is unique and quantity is positive. |
| Orders, Order items | An order belongs to one customer and contains one or more lines. Each line records product, positive quantity and the unit price at checkout. An order records its status, PKR total, address and creation time. PostgreSQL restricts status values. Phase 4 checkout will create the order and its first line together and enforce status transitions in the service. |

SQLAlchemy models live in `backend/app/models.py`. Alembic revision `0002_phase_two` adds the eight proposal tables and `auth_sessions`. Monetary columns use `NUMERIC(12,2)` with Python `Decimal`. PostgreSQL enforces foreign keys, positive line quantities, unique fitment and cart pairs, and non-negative finite prices and stock. Historical order lines restrict product deletion and retain their original unit price. Product and category availability use an active flag.

The deterministic development seed stores original listings with a demo flag and maps them to illustrative Pakistani vehicle fixtures. The storefront uses the flag to identify simulated prices, stock and fitments. [Dataset details](../README.md#demo-dataset)

## Request flows

- **Readiness.** `GET /api/v1/health` checks PostgreSQL and returns HTTP 200 with `status` and `database` both set to `ok`. If PostgreSQL cannot be reached, it returns HTTP 503 with both fields set to `unavailable`. Next.js calls this API from the server using `API_INTERNAL_URL`.
- **Catalog.** Next.js reads public catalog endpoints on the server. Browser controls carry search, filters and the selected vehicle ID in the URL. FastAPI validates those inputs and queries active products and categories in PostgreSQL.
- **Access.** Registration creates a customer and starts a session. `/auth/me` derives the user from the authenticated session, and profile updates accept only the caller’s display name. The API checks the current database role for `/admin/access`. Future cart and order routes will scope queries to the authenticated owner, and future management routes will require the administrator role.
- **Checkout.** Read the authenticated customer's cart and current database prices. Validate quantities, product availability and stock, compute totals with fixed precision and snapshot line prices. Create the order and its lines, deduct stock and clear purchased cart lines in one transaction. Protect the cart and stock rows from concurrent updates and handle repeat submissions so they cannot create duplicate orders. On failure, roll back the whole operation.

## Catalog contract

The public catalog API uses the Phase 2 schema. Product search matches case-insensitive terms across name, SKU, brand and description. Category, brand, PKR price range, stock availability and exact vehicle filters can be combined. Listing results return counts and page metadata, with 12 results per page by default and a maximum of 48. Featured sorting interleaves categories and prioritizes stock within each category. Name and price sorts use the product ID to break ties.

Vehicle selection follows make, model, year and variant. The storefront currently loads the small structured vehicle reference list and resets downstream choices when a parent choice changes. Once all four choices are made, the selected vehicle record ID identifies the exact fitment rows. Listing queries filter through the product and vehicle keys in `fitments`. A detail request with a selected vehicle reports whether the pair exists, even if the product has zero stock. FastAPI returns 422 for invalid query values and 404 for missing or inactive resources.

Seeded products carry local WebP illustration paths. The presentation tier serves these original generic part illustrations from `frontend/public/catalog/` and supplies an illustration fallback. The seed adds missing image paths to previously seeded products. Prices, stock and compatibility in the demo dataset are simulated. [Setup and catalog endpoints](../README.md#catalog-and-fitment)

## Session handling

FastAPI hashes passwords with Argon2id and returns an HS256 JWT on successful registration or login. The JWT carries the subject, session UUID, issuer, audience and expiry. A protected API call checks the token and an unexpired database session belonging to its subject, then reads the current user and role. Logout deletes the session row. Issuing a session also clears expired sessions for that account. The default time limit is 30 minutes, configurable from 5 to 60 with `AUTOPARTS_JWT_LIFETIME_MINUTES`. When it expires, the customer signs in again. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [PyJWT API reference](https://pyjwt.readthedocs.io/en/stable/api.html)

Next.js Server Actions submit credentials to FastAPI and set an HTTP-only, SameSite=Lax cookie. Secure cookies are the default. Protected Server Components call FastAPI with the bearer token and use request-scoped session data. The browser receives UI state and the HTTP-only cookie. Next.js forwards the token to FastAPI from the server. [Next.js authentication guide](https://nextjs.org/docs/app/guides/authentication)

Only development mode can run the seed or authenticate its demo users. In development the API generates a temporary signing key if one is omitted, so restarting it ends those sessions. Production requires a configured signing key. Public registration always assigns the customer role. An authorized database operator provisions production administrators after verifying the account.

## Deployment

Build separate frontend and backend Docker images. Docker Compose runs both with PostgreSQL locally. Cloud deployment uses HTTPS, environment-managed secrets and a persistent PostgreSQL service reachable by the application tier. Run migrations as part of release and verify the deployed API and storefront. Render remains a candidate subject to available credits, service limits and database retention. [Render free-tier limits](https://render.com/docs/free)
