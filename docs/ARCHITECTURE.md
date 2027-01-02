# AutoParts architecture

The implemented system follows the proposal's three-tier architecture. It supports customer accounts, vehicle compatibility search, cart, simulated cash-on-delivery checkout, order history and administrative catalog, inventory and order management. [Project proposal](../proposal/AutoParts_Project_Proposal_Revised.docx)

## Tier boundaries

```mermaid
flowchart TB
    Browser[Customer or administrator browser]
    subgraph Web["Tier 1 · Presentation · Next.js"]
        UI["Storefront, fitment, account, cart, orders and admin routes"]
        Server["Server Components, Server Actions and API client"]
        UI <-->|"Render and submit forms"| Server
    end
    subgraph App["Tier 2 · Application · FastAPI"]
        API["REST routers, Pydantic validation and OpenAPI"]
        Services["Catalog, auth and sessions, checkout and admin services"]
        ORM["SQLAlchemy async ORM sessions and transactions"]
        API <-->|"Validated schemas, role and ownership checks"| Services
        Services <-->|"Mapped objects, queries and row locks"| ORM
    end
    subgraph Data["Tier 3 · Data · PostgreSQL"]
        DB[("Accounts, sessions, catalog, fitments, cart, orders and stock")]
    end
    Migration["Alembic · authorized migration operator"]
    Browser <-->|"HTTPS · HTML, form actions and session cookie"| UI
    Server <-->|"HTTPS REST · JSON and Bearer JWT for private requests"| API
    ORM <-->|"PostgreSQL wire protocol · asyncpg · verified TLS in cloud"| DB
    Migration -->|"Versioned DDL"| DB
```

| Tier | Responsibility |
| --- | --- |
| Presentation | Next.js, TypeScript and Tailwind CSS render customer and admin screens and consume the FastAPI contract. Only the application tier and migration tooling connect to PostgreSQL. |
| Application | Python and FastAPI validate requests, authenticate JWTs and enforce role and resource ownership. Routes call services for business rules and use SQLAlchemy for persistence. OpenAPI and Swagger UI document inputs, responses and errors. |
| Data | PostgreSQL stores normalized catalog data, vehicle mappings and transactions. Alembic versions schema changes. |

## Domain model and invariants

```mermaid
erDiagram
    users ||--o{ auth_sessions : holds
    users ||--o| carts : owns
    users ||--o{ orders : places
    categories ||--o{ products : groups
    products ||--o{ fitments : fits
    vehicles ||--o{ fitments : matches
    carts ||--o{ cart_items : contains
    products ||--o{ cart_items : selected_as
    orders ||--o{ order_items : records
    products ||--o{ order_items : purchased_as

    users {
        integer id PK
        varchar email UK
        varchar display_name
        varchar password_hash
        varchar role
        boolean is_demo
    }
    auth_sessions {
        uuid id PK
        integer user_id FK
        timestamptz expires_at
    }
    categories {
        integer id PK
        varchar name UK
        boolean is_active
    }
    products {
        integer id PK
        integer category_id FK
        varchar sku UK
        varchar name
        varchar brand
        numeric price "12,2"
        integer stock
        text description
        varchar image_url "nullable"
        boolean is_active
        boolean is_demo
    }
    vehicles {
        integer id PK
        varchar make
        varchar model
        smallint year
        varchar variant
    }
    fitments {
        integer product_id PK, FK
        integer vehicle_id PK, FK
    }
    carts {
        integer id PK
        integer user_id FK, UK
        bigint revision
    }
    cart_items {
        integer id PK
        integer cart_id FK
        integer product_id FK
        integer quantity
    }
    orders {
        integer id PK
        integer user_id FK
        varchar status
        numeric total "24,2"
        text address
        varchar recipient_name "nullable for legacy rows"
        varchar phone "nullable for legacy rows"
        varchar city "nullable for legacy rows"
        uuid checkout_key "nullable for legacy rows"
        varchar checkout_fingerprint "nullable for legacy rows"
        timestamptz created_at
    }
    order_items {
        integer id PK
        integer order_id FK
        integer product_id FK
        integer quantity
        numeric unit_price "12,2"
    }
```

| Entities | Relationships and constraints |
| --- | --- |
| Users, Carts | A user has at most one cart and may have many orders. The API normalizes email, and PostgreSQL enforces unique lowercase addresses and the customer/admin role constraint. Users have a display name and an Argon2id password hash. |
| Auth sessions | A user may have multiple sessions. Each row stores a UUID and an expiry. Deleting an account removes its sessions. |
| Categories, Products | Each product belongs to one category. SKU is unique. Use fixed-precision PKR amounts and enforce non-negative prices and stock. Admins deactivate products and categories. Preserve products referenced by historical orders. |
| Vehicles, Fitments | A vehicle record captures make, model, year and engine or variant. A unique product–vehicle pair represents each many-to-many fitment. Filter through actual mappings for selected criteria. |
| Cart items | Each line links a cart and product. The cart–product pair is unique and quantity is positive. FastAPI applies the 1–99 range and stock limits to cart writes. Each change increments the cart revision. |
| Orders, Order items | An order belongs to one customer and checkout creates one or more lines. Each line records product, quantity and the checkout unit price. Orders keep the PKR total, status, creation time and delivery details. Checkout keys are unique per customer. |

The schema has ten application tables plus Alembic's `alembic_version` bookkeeping table. Database constraints enforce unique vehicle identities `(make, model, year, variant)`, cart lines `(cart_id, product_id)`, checkout keys `(user_id, checkout_key)` and the composite fitment primary key. Foreign-key actions cascade from an owner to sessions and carts, and from carts and orders to their lines. Category and historical order references restrict deletion. The API additionally checks order ownership, status transitions and that checkout has at least one line. [ORM models](../backend/app/models.py) · [Alembic revisions](../backend/migrations/versions)

The deterministic development seed stores original listings with a demo flag and maps them to illustrative Pakistani vehicle fixtures. The storefront uses the flag to identify simulated prices, stock and fitments. [Dataset details](../README.md#demo-dataset)

## Request flows

- **Readiness.** `GET /api/v1/health` checks PostgreSQL and returns HTTP 200 with `status` and `database` both set to `ok`. If PostgreSQL cannot be reached, it returns HTTP 503 with both fields set to `unavailable`. Next.js calls this API from the server using `API_INTERNAL_URL`.
- **Catalog.** Next.js reads public catalog endpoints on the server. Browser controls carry search, filters and the selected vehicle ID in the URL. FastAPI validates those inputs and queries active products and categories in PostgreSQL.
- **Access.** Registration creates a customer and starts a session. `/auth/me` derives the user from the authenticated session, and profile updates accept only the caller’s display name. Cart and customer order queries use the authenticated owner. The API checks the current database role for administrator status changes.
- **Purchase.** The Next.js server forwards the session token and uses uncached API reads for the cart count, checkout summary and order views. Server Actions submit mutations and refresh the affected views. FastAPI calculates prices and applies stock, ownership and status rules. [Purchase API](../README.md#cart-checkout-and-orders)
- **Administration.** The Next.js administration layout gates the workspace and renders search, edit and fulfillment views from uncached API responses. FastAPI checks the live administrator role on every administration endpoint, including reads for inactive catalog records and order delivery details. [Administration API](../README.md#administration)

## Catalog contract

The public catalog API uses the Phase 2 schema. Product search matches case-insensitive terms across name, SKU, brand and description. Category, brand, PKR price range, stock availability and exact vehicle filters can be combined. Listing results return counts and page metadata, with 12 results per page by default and a maximum of 48. Featured sorting interleaves categories and prioritizes stock within each category. Name and price sorts use the product ID to break ties.

Vehicle selection follows make, model, year and variant. The storefront currently loads the small structured vehicle reference list and resets downstream choices when a parent choice changes. Once all four choices are made, the selected vehicle record ID identifies the exact fitment rows. Listing queries filter through the product and vehicle keys in `fitments`. A detail request with a selected vehicle reports whether the pair exists, even if the product has zero stock. FastAPI returns 422 for invalid query values and 404 for missing or inactive resources.

Seeded products carry local WebP illustration paths. The presentation tier serves these original generic part illustrations from `frontend/public/catalog/` and supplies an illustration fallback. The seed adds missing image paths to previously seeded products. Prices, stock and compatibility in the demo dataset are simulated. [Setup and catalog endpoints](../README.md#catalog-and-fitment)

## Session handling

FastAPI hashes passwords with Argon2id and returns an HS256 JWT on successful registration or login. The JWT carries the subject, session UUID, issuer, audience and expiry. A protected API call checks the token and an unexpired database session belonging to its subject, then reads the current user and role. Logout deletes the session row. Issuing a session also clears expired sessions for that account. The default time limit is 30 minutes, configurable from 5 to 60 with `AUTOPARTS_JWT_LIFETIME_MINUTES`. When it expires, the customer signs in again. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [PyJWT API reference](https://pyjwt.readthedocs.io/en/stable/api.html)

Next.js Server Actions submit credentials to FastAPI and set an HTTP-only, SameSite=Lax cookie. Secure cookies are the default. Protected Server Components call FastAPI with the bearer token and use request-scoped session data. The browser receives UI state and the HTTP-only cookie. Next.js forwards the token to FastAPI from the server. [Next.js authentication guide](https://nextjs.org/docs/app/guides/authentication)

Only development mode can run the seed or authenticate its demo users. In development the API generates a temporary signing key if one is omitted, so restarting it ends those sessions. Production requires a configured signing key. Public registration always assigns the customer role. An authorized database operator provisions production administrators after verifying the account.

## Checkout and inventory transactions

- Cart writes first lock the caller’s cart row. The unique owner key handles concurrent first writes. Product rows are locked in ascending ID order. Checkout takes shared locks on the products’ categories in ascending ID order so their active flags stay consistent with the purchase.
- A cart read builds the opaque quote version from the owner, cart revision, product IDs, quantities and unit prices in one database snapshot. Checkout compares that version with the cart under lock and rechecks availability and stock. A 409 response includes the current cart when the shopper needs to review changes.
- With the cart locked, checkout checks whether the customer’s UUID has already placed an order. A stored fingerprint compares the normalized delivery fields and the submitted quote. A replay returns the same order, including its current status. New checkout creates the Pending order and price snapshots, deducts stock, increments the cart revision and clears the cart in one commit. A database failure rolls back all of those writes.
- Cancellation locks the owner-scoped order for customers, or the requested order for administrators. Pending orders can be cancelled by either. Only administrators can cancel Confirmed orders or advance Pending → Confirmed → Shipped → Delivered. Cancellation locks all affected products in ascending ID order and restores their stock in the transaction that sets Cancelled. Replays return Cancelled without a second stock change. Delivered and Cancelled are terminal.

## Administration and catalog integrity

- Product and category visibility use their active flags. Deactivating a category hides its products on public catalog routes and makes their cart lines unavailable. Order history keeps the product references and checkout price snapshots.
- Product stock changes lock the same row used by checkout and cancellation. The API compares the last observed quantity with the locked value to prevent overwriting intervening purchases, cancellations and other stock edits. The upper bound leaves capacity for units that could return from Pending or Confirmed orders.
- PostgreSQL uniqueness constraints enforce product SKUs, category names and exact vehicle identities. Fitment writes use the unique product and vehicle pair. Vehicle deletion locks the vehicle and rejects it while fitments still reference it.
- The administrator order queue supports page, order number and status filters. The detail response provides the actions allowed for the current status, and the status mutation revalidates the action under the order lock before updating the order or restoring stock.

## Deployment

Docker Compose runs the Next.js development service, the unprivileged FastAPI service and PostgreSQL locally. The Compose API command applies Alembic migrations before starting FastAPI. The release images run as non-root users. The frontend release image uses Next.js standalone output, and the API starts Uvicorn on `PORT`. A trusted operator runs cloud migrations separately, so the API runtime can keep its restricted database role.

The zero-cost demo uses separate Vercel Hobby projects for Next.js and FastAPI, with Neon Free for PostgreSQL. Each project's Container preset builds an OCI image from its release Dockerfile. Vercel serves each image as an HTTP function. A trusted operator applies Alembic migrations over the direct Neon connection before releasing the API. FastAPI uses the pooled Neon URL with server certificate and hostname verification, and Neon handles pooling for Vercel instances. The API's runtime database role has table and sequence privileges and cannot modify user roles or migration history. [Vercel Container Runtime](https://vercel.com/docs/functions/runtimes/container) · [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)

Next.js calls FastAPI over HTTPS from server-side code. The API owns the private database URL, JWT signing key, exact storefront CORS origin, and production authorization rules. Production disables API documentation and uses Secure, HttpOnly session cookies on the storefront. A trusted Neon operator promotes a verified registered account to administrator. Checkout simulates cash on delivery.

The Next.js homepage renders the workshop photo on the server. An opt-in client component imports Three.js and React Three Fiber only after the visitor requests the rotor preview. It renders on demand as the visible frame scrolls, caps canvas pixel density, and releases the canvas when the visitor returns to the photograph. The rotor geometry is generated locally in the browser.

Vercel Hobby supports personal, non-commercial use. Neon Free scales compute to zero, applies monthly usage caps and retains six hours of restore history. Neon IP allowlisting is a Scale feature. [Deployment runbook](../README.md#zero-cost-deployment), [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Neon plans](https://neon.com/docs/introduction/plans)
