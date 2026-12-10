# Build log

## 2026-12-10 · Phase 1 · Project foundation, database, and authentication

- Initialized Next.js App Router, strict TypeScript, Tailwind CSS, ESLint, shadcn/ui primitives, Lucide React, Zod, React Hook Form, and Supabase SSR and JavaScript clients. Added the Mutuals landing page, auth forms, and responsive member shell.
- Added the 23-table schema, explicit grants and RLS, Auth profile provisioning, and scoped functions for match recording and simulated bookings. Picks are owner-only. Mutual matches and direct messages require eligible, unblocked participants.
- Implemented email/password registration, confirmation, login, logout, session refresh, recovery, and guards for onboarding, the dashboard, and administration. Added local SMTP templates, an environment example, and hosted setup instructions.
- Passed ESLint, strict TypeScript, all 10 test results reported by Node, the production build, and the production HTTP route smoke test. SQL tests used PGlite with synthetic users. Supabase CLI 3.5.0 also applied both migrations to the local PostgreSQL 17 stack.
- Verified registration, email confirmation, session persistence, login, logout, password recovery, and dashboard and admin authorization in Chrome with local Supabase and Mailpit. The browser test used synthetic accounts and a local operator-granted admin role.
- Disabled Next.js development traces for request URLs and Server Function arguments to keep email-link tokens and credentials out of those logs. Disabled Next.js agent-file generation to preserve the repository's `AGENTS.md`.
- Onboarding currently verifies the account and checks the completion timestamp. The questionnaire, consent screen, profile photos, and completion workflow are scheduled for Phase 2. Realtime subscriptions, matching and checkout screens, and Gemini are scheduled for later phases.
- The lockfile uses TypeScript 6 and ESLint 9 within the current Next.js lint plugin peer ranges.

## 2026-12-10 · Phase 0 · Repository and plan

- Inspected an empty Git repository on unborn `main` with a configured `origin`.
- Established contributor instructions, product and business requirements, the proposed architecture and security boundaries, and an implementation plan with exit checks.
- Added a blank environment template for the planned Supabase, Gemini, and scheduler integrations.
- Verified the eight-file inventory, local Markdown links, six blank environment placeholders, and a scan for common credential patterns. Application lint, TypeScript, tests, and production build do not apply because there is no app scaffold.
- No credentials or manual service configuration are required for Phase 0. Application code, migrations, fixtures, and deployment are pending.
