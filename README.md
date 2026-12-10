# Mutuals

**Strangers with something in common.**

Mutuals is the eLitmus Software Developer startup founder assignment. It brings six young professionals together in a weekly Table based on shared interests and experiences. Over five days, members get to know each other through group conversation and activities. On Day 5, a private chat can open when two members select each other and meet each other's connection preferences.

## Project status

Phase 0 establishes the product, architecture, security model, business model, and phased implementation plan. The repository has no runnable application or database migrations yet.

| Document | Purpose |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Permanent contributor and Codex instructions |
| [Product](docs/PRODUCT.md) | User journeys, product rules, and demo walkthrough |
| [Architecture](docs/ARCHITECTURE.md) | Stack, data model, transaction boundaries, and implementation plan |
| [Security](docs/SECURITY.md) | Authorization, sensitive data, isolation, and abuse controls |
| [Business model](docs/BUSINESS_MODEL.md) | Pricing, simulated checkout, and measurement |
| [Build log](docs/BUILD_LOG.md) | Completed work, verification, and known limitations |
| [Environment template](.env.example) | Proposed integration variables with empty values |

## Configuration

Phase 0 requires no credentials. When the relevant phases are implemented, create a dedicated Supabase demo project and a separate Supabase project for any real pilot. Apply tracked migrations and configure Auth redirect URLs for localhost and the approved Vercel deployments. Put the appropriate project URL and publishable key in the matching deployment environment. Configure the private photo bucket and Realtime publication through the project's migrations and deployment steps.

Set a server-side Gemini API key and a supported model ID when the host integration is added. If trusted background jobs need a Supabase secret key, set it only in their server environment. Set the scheduler secret when the weekly lifecycle endpoint is added. Copy the environment template to a Git-ignored local environment file only after the application scaffold and its ignore rules exist. Keep Preview and demo deployments pointed at isolated synthetic environments.
