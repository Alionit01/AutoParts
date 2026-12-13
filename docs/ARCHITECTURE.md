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
| Users, Carts | A user has at most one cart and may have many orders. Email is unique. Store password hashes and restrict roles to customer and admin. |
| Categories, Products | Each product belongs to one category. SKU is unique. Use fixed-precision PKR amounts and enforce non-negative prices and stock. Admins deactivate products and categories. Preserve products referenced by historical orders. |
| Vehicles, Fitments | A vehicle record captures make, model, year and engine or variant. A unique product–vehicle pair represents each many-to-many fitment. Filter through actual mappings for selected criteria. |
| Cart items | Each line links a cart and product. The cart–product pair is unique and quantity is positive. |
| Orders, Order items | An order belongs to one customer and contains one or more lines. Each line records product, positive quantity and the unit price at checkout. An order records its status, PKR total, address and creation time. Restrict status values and transitions. |

Enforce foreign keys and domain constraints in PostgreSQL where applicable. The catalog may use permissively sourced data or repeatable synthetic fixtures for Pakistani-market vehicles. Track reuse permissions and label demo prices, stock, fitments and orders in the application.

## Request flows

- **Readiness.** `GET /api/v1/health` checks PostgreSQL and returns HTTP 200 with `status` and `database` both set to `ok`. If PostgreSQL cannot be reached, it returns HTTP 503 with both fields set to `unavailable`. Next.js calls this API from the server using `API_INTERNAL_URL`.
- **Catalog.** Accept product search, category and price filters and vehicle make, model, year and variant. Return eligible active products using the fitment mappings when a vehicle filter is set.
- **Access.** Verify JWT signature and expiry and enforce roles on protected API routes. Scope customer cart and order operations to the authenticated owner. Restrict product, category, vehicle, fitment, stock and order administration to admins.
- **Checkout.** Read the authenticated customer's cart and current database prices. Validate quantities, product availability and stock, compute totals with fixed precision and snapshot line prices. Create the order and its lines, deduct stock and clear purchased cart lines in one transaction. Protect the cart and stock rows from concurrent updates and handle repeat submissions so they cannot create duplicate orders. On failure, roll back the whole operation.

## Deployment

Build separate frontend and backend Docker images. Docker Compose runs both with PostgreSQL locally. Cloud deployment uses HTTPS, environment-managed secrets and a persistent PostgreSQL service reachable by the application tier. Run migrations as part of release and verify the deployed API and storefront. Render remains a candidate subject to available credits, service limits and database retention. [Render free-tier limits](https://render.com/docs/free)
