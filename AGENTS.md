# AutoParts development instructions

AutoParts is a Web Engineering project for finding parts by vehicle fitment in the Pakistani market. The storefront supports PKR pricing and simulated cash-on-delivery orders. Administrators manage the catalog, fitments, stock and orders.

- [Architecture](docs/ARCHITECTURE.md) defines tier boundaries, data integrity and deployment.
- [Design](docs/DESIGN.md) defines the brand and interaction requirements.
- [Roadmap](ROADMAP.md) tracks phase scope, evidence and open decisions.

## Architecture and code

- Keep the Next.js presentation tier, FastAPI application tier and PostgreSQL data tier separate. Use the REST/OpenAPI contract at the frontend boundary. Keep business rules and authorization in FastAPI and schema changes in Alembic migrations.
- Use strict TypeScript and typed Python interfaces. Validate untrusted input at API boundaries and use explicit request and response schemas. Keep route handlers thin and organize code by feature.
- Use the Next.js App Router with Server Components by default. Add client boundaries for interactivity and browser APIs. Keep request-specific data out of shared caches and credentials out of browser bundles. Check framework guidance against the version in use.
- Reuse existing components and services. Add abstractions and dependencies only for a concrete need. Use environment configuration for secrets and commit only safe example values.

## UI and testing

- Follow the design tokens and fitment-first layouts. Build mobile-first with semantic HTML, labeled controls, visible focus and reduced-motion support. Cover loading, empty, error and success states for data-driven views.
- Run the relevant lint, type and test checks for each phase. Test business rules and role and ownership boundaries at the API. Use PostgreSQL for integration tests covering migrations, constraints, checkout rollback and concurrent inventory updates.
- Use Playwright Test for repeatable storefront and admin journeys with seeded demo data. Check supported mobile and desktop layouts, keyboard navigation, focus and accessible names. Include negative cases for invalid input and unavailable stock.

## Development workflow

- Work within the active phase. Keep changes focused and update the owning document when a contract, user flow or setup step changes.
- A phase is complete only after its acceptance checks pass, its changes and verification are documented, and the phase changes are committed to Git. Record the outcome and a commit reference when available in the roadmap. Use focused commit messages and record blockers where they prevent closure.
- Store repository-specific skills under `.agents/skills/<name>/SKILL.md`. Review the upstream instructions, bundled files, license and runtime dependencies before installing. Pin external skills to a reviewed revision and request approval before installing untrusted external dependencies or running installers that fetch them.

## Skills

The current session offers `imagegen` for raster assets, `cloud-desktop` for interactive browser checks where the shared desktop is available, and `skill-installer` for discovery. The workspace has no project-local skills yet.

| Candidate | Review |
| --- | --- |
| Frontend design | Design and typography guidance. The skill directory contains Markdown and an Apache-2.0 license. Apply its critique workflow using the AutoParts design brief. [Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) |
| React / Next.js | MIT-licensed guidance on request waterfalls, bundle size and render boundaries. Use the published rule Markdown. The repository's build scripts generate the guide and evaluation fixtures. [Vercel React Best Practices](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices) |
| Next.js framework reference | Use version-matched framework docs. Vercel retired the standalone `next-best-practices` skill. [Next.js documentation](https://nextjs.org/docs/app/guides/ai-agents), [Vercel migration notice](https://github.com/vercel-labs/next-skills) |
| Browser QA | The curated CLI skill covers interactive smoke checks, snapshots and traces. Its wrapper invokes an unpinned `@playwright/cli` through `npx --yes`. Review and pin the runtime before adopting the wrapper. Playwright Test is the planned regression runner. [OpenAI Playwright skill](https://github.com/openai/skills/tree/main/skills/.curated/playwright), [wrapper source](https://github.com/openai/skills/blob/main/skills/.curated/playwright/scripts/playwright_cli.sh), [Playwright Test docs](https://playwright.dev/docs/intro) |
