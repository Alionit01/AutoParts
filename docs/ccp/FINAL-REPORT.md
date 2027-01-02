---
title: AutoParts
author: Web Engineering · Faculty of Engineering Sciences and Technology
subtitle: CCP F26 final project report
date: 18 January 2027 · Final report deadline
---

Iqra University · Department of FEST · Web Engineering · CLO3 · SDGs 4 and 9

| Group member name | Student ID | Program |
| --- | --- | --- |
| [Name] | [Student ID] | [Program] |
| [Name] | [Student ID] | [Program] |
| [Name] | [Student ID] | [Program] |
| [Name] | [Student ID] | [Program] |

Replace the placeholders with the verified roster and remove unused rows. Each member submits an identical report. The team size limit is four.

[GitHub repository](https://github.com/Alionit01/AutoParts) · [Live storefront](https://autoparts-storefront-sigma.vercel.app) · [Live API readiness](https://autoparts-api-sigma.vercel.app/api/v1/health) · [Requirements and evidence](https://github.com/Alionit01/AutoParts/blob/main/docs/ccp/COMPLIANCE.md)

# Project overview

AutoParts helps shoppers find parts for Pakistani-market vehicles. Shoppers can search by name or SKU, filter the catalog by price, stock, category and brand, and select an exact make, model, year and variant. Registered customers can update their profile, manage their cart, place a simulated cash-on-delivery order in PKR, review their orders and cancel a pending order. Administrators manage products, categories, vehicle combinations, fitment mappings, inventory and order fulfillment. The catalog, fitments, prices, stock and orders use synthetic demonstration data.

# Three-tier architecture

![Figure 1. Implemented modules and communication across the three tiers.](evidence/three-tier.png)

The browser exchanges HTML and form requests with Next.js over HTTPS. The presentation server calls versioned FastAPI REST endpoints over HTTPS with JSON and attaches a Bearer JWT to protected requests. The API validates the request, checks the user and resource permissions, and delegates business logic to feature services. SQLAlchemy maps Python objects to PostgreSQL rows over asyncpg. The production database URL verifies the database server certificate and hostname. Alembic uses a separate operator connection for schema changes. The frontend has no database connection or secret. [Architecture and source diagram](https://github.com/Alionit01/AutoParts/blob/main/docs/ARCHITECTURE.md)

# Relational database design

![Figure 2. Implemented entity relationships, cardinalities and keys.](evidence/database-relationships.png)

| Tables | Database constraints and application rules |
| --- | --- |
| `users`, `auth_sessions` | Unique normalized email, role check for customer/admin, Argon2id hash and expiring UUID sessions. Session rows reference and cascade with their user. |
| `categories`, `products` | Unique category name and SKU. Product category is a required foreign key. Stock is non-negative. PKR prices use `NUMERIC(12,2)` with a bounded check. Visibility uses active flags. |
| `vehicles`, `fitments` | Unique make/model/year/variant and a year bounds check. Fitments have `(product_id, vehicle_id)` as their composite primary key and refer to existing products and vehicles. |
| `carts`, `cart_items` | Unique cart owner, cart revision, positive line quantities and unique cart/product pairs. The API applies the allowed quantity range and rechecks stock at checkout. |
| `orders`, `order_items` | Required order owner and line references. Status check, unique checkout key per owner and non-negative bounded `NUMERIC(24,2)` total. Order lines retain the checkout unit price and restrict product deletion. PostgreSQL transactions protect stock and order creation together. |

The full schema includes column types and optional fields such as legacy delivery contacts. Alembic revisions `0001_baseline`, `0002_phase_two` and `0003_checkout` applied to PostgreSQL 16. The downgrade and re-upgrade completed, and `alembic check` reported no drift. [Full ER diagram](https://github.com/Alionit01/AutoParts/blob/main/docs/ccp/evidence/database-er.png) · [ORM models](https://github.com/Alionit01/AutoParts/blob/main/backend/app/models.py) · [Migrations](https://github.com/Alionit01/AutoParts/tree/main/backend/migrations/versions)

# Technology selection

| Technology | Reason for selection |
| --- | --- |
| Next.js App Router and React | Server rendering keeps authenticated REST requests on the server. Client components handle fitment controls and other browser interactions. |
| TypeScript and Tailwind CSS | Typed UI and payload contracts support maintainability. Responsive styles support mobile and desktop workflows. |
| FastAPI and Pydantic | Feature routers, typed request validation and interactive OpenAPI documentation support an explicit API contract. |
| SQLAlchemy, asyncpg and Alembic | Async mapped queries and transaction boundaries support relational operations. Migrations version the schema. |
| PostgreSQL | Foreign keys, checks, unique constraints, fixed-precision money and row locking support fitment and transactional inventory. |
| Argon2id, JWT and database-backed sessions | Password hashing and signed expiring tokens support authentication. Live session, role and ownership checks allow revocation and enforce access on each request. |
| Git, GitHub and GitHub Actions | Version history and repeatable container, API and browser checks provide reviewable evidence. |
| Docker, Docker Compose, Vercel Hobby and Neon Free | The images package the app services, Compose starts a local relational stack and Vercel runs both images over HTTPS with managed PostgreSQL persistence. |

# API documentation, request testing and protection

FastAPI generates OpenAPI 3.1 with 34 paths and 43 operations. The contract lists schemas, error responses and Bearer requirements on restricted routes. On the seeded local stack use `http://localhost:8000/docs` or `http://localhost:8000/openapi.json`. The live API keeps these documentation routes disabled. [Exported contract](https://github.com/Alionit01/AutoParts/blob/main/docs/ccp/evidence/openapi.json) · [Recorded requests and responses](https://github.com/Alionit01/AutoParts/blob/main/docs/ccp/evidence/api-results.json)

![Figure 3. Swagger UI operation groups and protected endpoints.](evidence/swagger-endpoints.jpg)

![Figure 4. Swagger UI Bearer authorization scheme.](evidence/swagger-bearer.jpg)

Swagger UI returned `401` when an anonymous user executed `GET /api/v1/admin/access`. [Interactive Swagger request](https://github.com/Alionit01/AutoParts/blob/main/docs/ccp/evidence/swagger-protected-request.png)

![Figure 5. Catalog request, query validation and database readiness.](evidence/api-samples.png)

![Figure 6. Login and profile access with missing, valid and revoked credentials.](evidence/api-authentication.png)

![Figure 7. Anonymous access is 401, customer access to admin products is 403, and admin access is 200. Another customer's order is hidden with 404.](evidence/api-protected.png)

The audit ran 34 API and integration tests on PostgreSQL 16. Coverage includes uniqueness and check constraints, role and owner access, session expiry and revocation, invalid input, checkout rollback, competing purchases for the last stock unit and one-time inventory restoration. The screenshots show real HTTP responses from a local server with synthetic accounts and redacted credentials. [API test source](https://github.com/Alionit01/AutoParts/tree/main/backend/tests)

# Docker and cloud deployment

`compose.yaml` launches PostgreSQL 16, FastAPI and the Next.js development stage. PostgreSQL persists to a named volume, and the Compose API command applies Alembic before serving HTTP. The storefront waits for API readiness, and the development ports bind to loopback. The release frontend image contains Next.js standalone output, and both production images run without root. Cloud migrations run separately with operator privileges.

The public storefront and API each run their own Dockerfile-built OCI image on Vercel Hobby's Container Runtime. Vercel serves the images as HTTP functions and Neon Free stores data. The audit verified both production aliases against the exact promoted container deploys and confirmed live catalog, readiness, API access controls and the storefront at 390 and 1440 CSS px. [Docker and deployment evidence](https://github.com/Alionit01/AutoParts/blob/main/docs/ccp/evidence/RUNTIME.md) · [Compose configuration](https://github.com/Alionit01/AutoParts/blob/main/compose.yaml) · [GitHub Actions](https://github.com/Alionit01/AutoParts/actions/runs/53290305470) · [Vercel Container Runtime](https://vercel.com/docs/functions/runtimes/container)

![Figure 8. Three Compose services executing on the GitHub-hosted runner.](evidence/docker-compose.png)

![Figure 9. Public storefront served by the container deployment.](evidence/live-container-storefront.jpg)

# Major frontend screens

The screenshots below use the disposable demo dataset. The full-size files and matching mobile captures for the key purchase and administration flows are linked from the evidence index. [Screenshot index](https://github.com/Alionit01/AutoParts/blob/main/docs/ccp/COMPLIANCE.md#frontend-evidence)

| Homepage and vehicle selector | Vehicle fitment results |
| --- | --- |
| ![Desktop storefront](../screenshots/final/desktop-home.jpg) | ![Exact Toyota Corolla fitment](../screenshots/final/desktop-fitment.jpg) |

| SKU search | Category listing |
| --- | --- |
| ![Search results](evidence/search.jpg) | ![Catalog category](evidence/category.jpg) |

| Product and compatibility | Cart |
| --- | --- |
| ![Part detail](evidence/product-detail.jpg) | ![Shopping cart](../screenshots/phase-6/commerce/desktop-cart.jpg) |

| Registration | Sign-in |
| --- | --- |
| ![Registration page](evidence/register.jpg) | ![Sign-in page](evidence/login.jpg) |

| Account | Order history |
| --- | --- |
| ![Customer profile](evidence/customer-account.jpg) | ![Customer order history](evidence/order-history.jpg) |

| Checkout | Confirmation |
| --- | --- |
| ![Simulated cash-on-delivery checkout](../screenshots/final/desktop-checkout.jpg) | ![Order confirmation](../screenshots/final/desktop-confirmation.jpg) |

| Customer order detail | Administration overview |
| --- | --- |
| ![Own order and cancellation control](evidence/customer-order.jpg) | ![Administration dashboard](evidence/admin-overview.jpg) |

| Administrator catalog | Product, stock and fitment editor |
| --- | --- |
| ![Catalog management](evidence/admin-catalog.jpg) | ![Product editor and fitment controls](../screenshots/final/desktop-admin-product.jpg) |

| Administrator categories | Administrator vehicles |
| --- | --- |
| ![Category management](evidence/admin-categories.jpg) | ![Vehicle management](evidence/admin-vehicles.jpg) |

| Administrator order queue | Administrator order details |
| --- | --- |
| ![Order queue](evidence/admin-order-queue.jpg) | ![Order fulfillment controls](../screenshots/final/desktop-admin-order.jpg) |

# CCP attributes

- **WP1** balances exact fitment, role separation and order consistency across three deployable tiers under free hosting limits.
- **WP2** requires a normalized product and vehicle mapping, a transactional checkout design and an explicit REST boundary.
- **WP3** applies full-stack engineering, relational keys and transactions, session security, automated tests and container deployment.
