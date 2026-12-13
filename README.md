# Mutuals

**Strangers with something in common.**

Mutuals is a web MVP for the eLitmus founder assignment. Graduating and moving for work can make it harder to meet people through the classes, clubs, and repeated encounters that once brought them together. Mutuals recreates some of that context for adults in the early years of their careers, starting with city cohorts of recent graduates.

The product thesis is that six people with concrete overlaps have a useful reason to talk. A weekly Table gives them five days to get to know each other. On Day 5, each member can send up to five private connection requests. An accepted request opens a one-to-one chat; a declined one is never revealed.

## The evaluator experience

Open `/demo` on the configured demo deployment. The separate Demo Administrator can advance or reset either fictional Table. Demo Users A and B can try connection requests and live messaging in separate browsers. Demo User C has a seat in the Chennai Table and can explore group activities and experiences. Use the [private credentials template](docs/DEMO_CREDENTIALS.example.md) once the deployer has seeded the isolated project.

The public repository contains the application and synthetic fixtures. Hosted availability is recorded in the [release runbook](docs/DEPLOYMENT.md).

## Screenshots

Captured from the local evaluator build with fictional accounts and simulated metrics.

![The Mutuals landing page](docs/screenshots/landing.png)

[Chennai Table overview](docs/screenshots/table.png) · [Simulated admin dashboard](docs/screenshots/business.png)

## Product journey and differentiators

| Step | What the MVP does |
| --- | --- |
| Sign up and set preferences | Email confirmation, password recovery, saved onboarding, private photo, interests, connection intentions and consent controls. |
| Join the weekly queue | City-based eligibility and shared-context ranking form six-seat Tables. One eligible weekly seat is free. |
| Spend five days together | Host introduction, prompts, activities, poll, and live group chat. Shared labels are shown with member consent. |
| Connection requests on Day 5 | Send up to five requests. Recipients accept or decline; accepting notifies the sender and unlocks live private chat, declining stays silent. |
| Meet offline | Browse and share fictional experiences. Simulated tickets and optional ₹99 passes exercise checkout and availability. |
| Stay in control | Report messages or members, block, unmatch, leave a Table, export account data, and request deletion. Administrators can review reports and aggregate activity. |

Small-group interaction and explainable overlap scoring give members ways to participate before they send a private connection request. Paying for an optional pass grants another allocation opportunity under the same matching and safety rules.

## Architecture and stack

Next.js App Router, TypeScript, Tailwind CSS, React and shadcn-style UI run on Vercel. Supabase provides Auth, PostgreSQL, Storage and private Realtime Broadcast. The Table Host uses the server-side Google Gen AI SDK and Zod validation. React Hook Form handles Auth inputs, Recharts displays administrative aggregates, and Playwright exercises the production build.

```mermaid
flowchart LR
    Browser[Member or administrator] --> App[Next.js UI and server routes]
    App --> Auth[Supabase Auth and SSR cookies]
    App --> DB[(PostgreSQL RLS and scoped RPCs)]
    App --> Storage[Private photo Storage]
    DB --> RT[Private Realtime change notices]
    RT --> Browser
    Cron[Vercel scheduled job] --> App
    App --> Host[Table Host with local fallback]
    Host --> Gemini[Optional Gemini request]
    Host --> DB
```

- **Database.** SQL migrations define accounts and consents, Tables and seats, picks and matches, messages, reports, experience inventory, bookings and passes. PostgreSQL transactions and unique constraints protect capacity, seats and reciprocal matches. Owner, participant and administrator authorization are enforced in database policies and scoped functions. [Architecture](docs/ARCHITECTURE.md)
- **Matching.** The allocator filters by city, participation mode, safety and account eligibility before scoring normalized interests, languages, hometown, graduation year and professional domain. Greedy grouping checks each member’s minimum connectivity and prioritizes earlier opt-ins on ties. The database rechecks mutable inputs and entitlements before committing six seats. [Algorithm details](docs/MATCHING.md)
- **Table Host.** Gemini selects from validated content options using approved overlap labels and counts. The app persists the resulting plan. A missing key, insufficient consent or provider failure uses a deterministic local plan. Messages and private picks stay outside the provider request. [Host design](docs/AI_HOST.md)
- **Safety and privacy.** Adult onboarding uses self-reported age. Verified email confirms inbox access. Rotation-ready server credentials, private photo storage, consent controls, scoped message evidence and double-blind picks protect the member experience. Recruitment and employer systems remain separate and profiles require a fresh opt-in. [Security](docs/SECURITY.md) · [Privacy design](docs/PRIVACY_DESIGN.md)
- **Monetization.** Verified clubs, brands and members host events and set their own ticket price. Mutuals takes a 6% platform fee on tickets actually sold (`HOST_FEE_RATE`). Simulated revenue includes ticket commissions, 6% of settled restaurant bills before discounts and ₹99 per purchased Extra Table Pass. The dashboard shows cumulative totals and a separate monthly revenue simulator. [Business model](docs/BUSINESS_MODEL.md)

## Run locally

Use Node.js 22 or later, npm, Docker, and the pinned Supabase CLI. The commands below run from the repository root in PowerShell.

```powershell
npm ci
npx supabase@3.5.0 start
npx supabase@3.5.0 migration up
Copy-Item .env.example .env.local
npx supabase@3.5.0 status
```

Copy the local project URL and publishable or legacy anon key into `.env.local` and run `npm run dev`. The default app origin is `http://localhost:3000`. Local confirmation and recovery messages arrive in [Mailpit](http://127.0.0.1:54324). The migrations create the private photo bucket and Realtime policies.

### Environment variables

| Variables | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL` | Project URL, publishable or legacy anon key, and exact app origin. Use HTTPS when hosted. |
| `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` | Server-only provisioning and protected operations, including scheduled allocation, photo deletion and host persistence. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional server-only provider. Leave blank to use the fallback. |
| `MUTUALS_DEMO_MODE` | Enables the evaluator UI. The database also requires an isolated demo marker. |
| `MUTUALS_DEMO_PASSWORD`, `MUTUALS_DEMO_ADMIN_PASSWORD` | Distinct credentials for the one-time seeder or explicit rotation. Keep them in the private seeder environment. |
| `MUTUALS_SUPPORT_EMAIL` | Optional operator inbox for support and privacy requests. |

See the tracked [environment template](.env.example) for defaults.

### Seed a disposable demo project

Apply every migration, run [the demo enable SQL](supabase/demo/enable.sql) in an empty dedicated database, and set `MUTUALS_DEMO_MODE=true` and the local seeder credentials in an ignored environment file. Run:

```powershell
node --env-file=.env.local scripts/seed-demo.mjs
```

The seeder creates two Tables of six, two queued accounts, a separate administrator, sample chats and activities, fictional experiences, and simulated bookings. It preserves existing progress. Use `--rotate-passwords` only when intentionally replacing demo credentials. Use a fresh demo project if the sample event calendar expires.

## Tests

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:routes
npx playwright install chromium
npm run test:e2e
```

The default Playwright run covers public pages and authorization redirects. The `auth` run uses disposable local Supabase and Mailpit. The `demo` run uses a separate seeded project for chat, matching, checkout and moderation. The [verification guide](docs/VERIFICATION.md) lists exact environment settings, integration commands, and what each check exercises.

## Deploy to Vercel

Import this repository as a Next.js project. Create a dedicated hosted Supabase project, push the tracked migrations, and enable the demo marker before seeding. Configure the production app origin, Auth redirects and templates, private Storage and Realtime, and the production environment variables. Redeploy after the variables are saved. Verify the actual Production URL and run the [hosted smoke checklist](docs/DEPLOYMENT.md). The repository includes the Vercel build configuration and the daily allocation schedule.

## Known limitations and roadmap

The evaluator data is fictional and checkout is simulated. Matching depends on enough eligible members in each city. Email verification and self-reported age are the MVP gates. The moderator queue records decisions and notes for human review. A real pilot needs consent and legal review, operational moderation and incident handling, and measured city-level cohort density. Future work includes better wait and retention measurement, stronger proportionate age assurance, venue validation, and a separately authorized payments pilot.

## Development and asset disclosures

Codex assisted production of code, SQL, tests, and documentation during the implementation phases. Executed checks and phase dates are recorded in the [build log](docs/BUILD_LOG.md). The interview submission is a draft grounded in those milestones. [Submission answers](docs/SUBMISSION.md)

The six-person landing illustration is original inline SVG. The app uses DM Sans and Fraunces through Fontsource, Lucide icons, Radix Slot and shadcn-style UI primitives, and Recharts. Synthetic member avatars use initials. No stock portraits or partner assets are included.

## Optional Gemini features

The AI Table Host selects approved copy and activities for five days and posts one persisted welcome to group chat. **Tasha** is an opt-in live private assistant. **Meeting suggestions** use available restaurant and experience listings and offer an independent opt-in to Gemini ranking. Both features are free, and availability and prices come from Mutuals inventory.

See the [evaluation walkthrough](docs/AI_TESTING_GUIDE.md), [Tasha](docs/TASHA.md), and [meeting recommendations](docs/AI_RECOMMENDATIONS.md). For live Tasha you can override the shared model with `GEMINI_TASHA_MODEL`. The environment template documents the chat limits.
