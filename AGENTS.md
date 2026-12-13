# Mutuals project instructions

## Product

- Mutuals is the eLitmus founder-assignment MVP. The tagline is “Strangers with something in common.”
- Build around curated weekly Tables of six and five days of group interaction. Do not add swipe discovery, public likes, or unsolicited private messages.
- On Day 5, a member may send connection requests to up to five people at their Table. Open a private conversation only when the recipient accepts (or both members request each other) and a server-side check of both members' connection preferences passes. Notify the sender on acceptance; never reveal a decline. Keep requests confidential, including in logs, analytics, AI inputs, and Realtime.
- Require adults aged 18 or older. Use synthetic profiles for demonstrations, and keep demo data isolated from real participation. Never collect Aadhaar numbers, contact lists, or real payment information. Never reuse recruitment records without explicit consent.
- Keep one weekly Table free. Simulate ₹99 Extra Table Passes and ₹199–299 mixer tickets. Label checkout and financial reporting as simulated.

## Engineering

- Use Next.js App Router, strict TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Zod, React Hook Form, and Recharts. Use Supabase Auth, PostgreSQL, Realtime, and Storage. Call Gemini with the supported Google Gen AI SDK from the server. Target Vercel and GitHub.
- Keep route components thin. Reuse UI and feature modules, validate server inputs with Zod, and enforce authorization in the database as well as application entry points. Put concurrency-sensitive writes in database transactions backed by constraints. Make retries safe.
- Keep RLS enabled on exposed application tables. Use participant- or owner-bound policies, private profile photo storage, and authorized Realtime subscriptions. Use privileged credentials only in server-only modules where needed. Never prefix sensitive environment variables with `NEXT_PUBLIC_`.
- Prefer accessible native controls and reusable primitives. Use cream, forest green, terracotta, honey, and charcoal, with serif headings, sans-serif body text, and a warm editorial layout. Include keyboard focus, mobile layouts, and loading, empty, error, and retry states where relevant.
- Follow [Product](docs/PRODUCT.md), [Architecture](docs/ARCHITECTURE.md), [Security](docs/SECURITY.md), and [Business model](docs/BUSINESS_MODEL.md). Record implementation decisions in the relevant document when behavior changes.

## Working in phases

1. Inspect Git status and existing files. Read this file and the relevant documentation. Preserve unrelated changes and working behavior.
2. Implement only the requested phase through its normal entry points. Handle older data, retries, partial failures, and concurrent writes where applicable.
3. Run lint, strict type checking, relevant tests, and a production build where feasible. Fix regressions and record checks that could not run.
4. Update the docs, `README.md`, `.env.example`, and `docs/BUILD_LOG.md` as applicable. Record actual work, check results, assumptions, and unresolved limitations.
5. Review the full diff for secrets and unrelated changes. Stage only phase files and make a conventional commit using the actual commit time. Never force-push, delete existing branches, or overwrite unrelated work.
6. Push to the configured remote if authorized and verify the remote ref. If direct push is unavailable, open a draft PR when supported and authorized, or report the specific blocker.
7. Report features, files, checks, limitations, manual setup, commit hash, and push or PR status.
