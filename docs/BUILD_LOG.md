# Build log

## 2026-12-13 · Product and evaluator README

- Rewrote the product introduction, assumptions, evaluator walkthrough, architecture, local setup, tests, limitations and roadmap. Refreshed the home screenshot and captured the Tasha component with a fictional exchange. The private password file link is a placeholder.
- Verified all local README file links and HTTP 200 responses from the hosted home, demo and login pages. Lint, type checking, 58 tests and production build passed. Route checks passed after matching the shell demo flag to the app environment. No authenticated hosted walkthrough or live Gemini call was performed for this documentation update.

## 2026-12-13 · Five-day evaluator walkthrough

- Shared the AI Lab day picker, provider label, plan regeneration and full reset with the evaluator page. Added a two-connection walkthrough, optional meeting ranking, Tasha and event hosting and booking. Updated the home page and tagline.
- Reused existing demo RPCs and consent checks. No migration or new configuration required. Day changes preserve interactions. Full reset rebuilds the selected synthetic Table.
- Passed lint, strict type checking, 58 tests including an isolated database rewind, production build, route checks and Chrome public/mobile smoke tests. The signed-in demo browser suite requires local Supabase and resets seeded data. The configured project was hosted, so that suite and live Gemini ranking were not run.

## 2026-12-13 · AI consent withdrawal

- A fresh hosted demo session could already withdraw consent through Supabase. Replaced the deployment-specific Server Action with a stable, authenticated, same-origin consent endpoint shared by Tasha, Settings, and the meeting planner. The UI confirms only a saved change, refreshes consent state, and lets a member withdraw during a Tasha reply.
- Added regression coverage for explicit withdrawal, rejected cross-origin requests, and persisted withdrawal from both Tasha and Settings. The existing Supabase consent RPC remains the source of truth. This change requires no migration.
- Lint, strict TypeScript, the production build, and all 57 Node tests passed. Verified both withdrawal entry points in Chrome with the local app and a reserved account in the isolated demo database, including a reload and a fresh database read.

## 2026-12-13 · Gemini member experiences

- Added a persisted Table Host welcome grounded in approved overlap labels, more variants across the five days, and group chat links to the activity and Day 5 requests. Scheduled work and authorized views share the same plan lease. Added `/admin/ai-lab` for a reserved demo administrator with live diagnostics, real synthetic day controls, regeneration, fallback, and reset.
- Added opt-in Tasha streaming, private history, retries, rate limits, separate consent and account export. Added post-connection planner invitations, real catalog and slot checks, optional Gemini ranking, agreed city, saved options, and explicit sharing through private chat. Existing checkout and simulated revenue calculations are reused.
- Added migrations `20261213120000_tasha.sql`, `20261213121000_meeting_planner.sql`, and `20261213122000_ai_lab.sql`. Applied the migration chain in PGlite and exercised consent, ownership, retry limits, blocked access, invitations, inventory, poll rules, and commerce in automated tests. Added Playwright cases for signed-out route protection and the authenticated demo flow.
- ESLint, strict TypeScript, the production build, 56 Node test results including PGlite integration, and the public Chrome Playwright test passed. The authenticated demo walkthrough was blocked because the configured isolated Supabase project lacks the new hosted migrations and the local Docker engine was unavailable.
- The originally configured Gemini model returned HTTP 404. Live synthetic checks returned a validated Host plan and streamed Tasha text on `gemini-3.5-flash-lite`, and returned a validated anonymous meeting ranking on `gemini-3.8-flash`. The existing environment file and hosted project were left intact.
- [AI manual testing](AI_TESTING_GUIDE.md) documents setup, five-day testing, provider and quota failure, privacy controls, and the full connection-to-reservation journey.

## 2026-12-13 · Simulated platform revenue

- Combined ticket and settled dining commissions with ₹99 per purchased Extra Table Pass in the admin totals, charts and monthly simulator. Removed cost, sponsorship and profit projections and their environment settings.
- Default dining and pass volumes are zero. Ten ₹249 tickets yield ₹149.40 at 6%. Pass revenue uses the fixed checkout price and the existing purchase count. No migration or setup required.
- Lint, strict type checking, all 50 tests and the production build passed. The signed-in dashboard was not checked in a browser.

## 2026-12-13 · Day 5 connection requests

- Day 5 picks are now connection requests. A member can send requests to zero to five people at their Table (the form stops at five). Each recipient gets a generic notification and sees the request under **Connection requests** in Connections, with Accept and Decline.
- Accepting opens the private conversation and sends the sender a `connection_accepted` notification. Declining is silent: nothing the sender can read changes, and the sender's own pick list never shows a request's status. If two members request each other, they connect at once and both get the existing match notification.
- A request is shown to its recipient only while both members are eligible, still seated, not blocked or reported, never previously connected, and their connection preferences align. Otherwise it stays unseen. During Day 5 a sender can untick an unanswered request to withdraw it, which removes the recipient's notification. Unticking an answered request only hides it from the sender, so a decline can't be detected by re-sending.
- Migration `20261213110000_connection_requests.sql`: adds `status`, `responded_at` and `hidden_by_picker` to `private_picks`, links `connection_request` notifications to their request, and adds `my_connection_requests` and `answer_connection_request`. Older data: picks that already produced a connection are marked accepted; unanswered picks from Tables that have closed are marked expired so nobody receives a stale request.
- Passed ESLint, strict TypeScript, the production build, 33 unit tests and the PGlite SQL suite, including the reworked Day 5 test (silent decline, withdrawal, reciprocal connect) and a new accept-and-notify test. The export-ordering and Table roster subtests still fail intermittently, as before this change. Checks ran on a Linux copy of the repository. The migration was not applied to any hosted Supabase project and no browser walkthrough was run.

## 2026-12-13 · Restaurant and café reservations

- Added a **Restaurants & cafés** tab inside Experiences (`/dashboard/experiences/restaurants`) with city and type filters, a restaurant page with a date picker, half-hour slots, party size and an optional note, and **My reservations** with simulated bill payment and cancellation.
- Pricing: a member who pays the bill through a Mutuals reservation gets 10% off the whole bill, funded by the restaurant, and the restaurant pays Mutuals a 6% commission on the full bill. Rates live in `src/lib/dining/rates.ts` and `mutuals_private.dining_amounts()`; each paid reservation stores its bill, discount, commission and amount paid.
- Reserving is free and retry-safe (per-request key). Slot capacity is enforced under a per-restaurant row lock; one live reservation per member, restaurant and time. Bills can be settled once, any time from booking until two days after the reservation; the server rejects a payment whose reviewed total differs. Unpaid reservations can be cancelled until the reserved time.
- The business dashboard adds partner restaurants, reservations, paid bills, member discounts and dining commission, and total platform revenue is now host fees plus dining commission. A second revenue chart splits platform revenue by stream. The unit economics simulator still projects host fees only.
- Demo data: eight fictional restaurants and cafés across Bengaluru, Chennai, Hyderabad and Pune, plus ten reservations by synthetic seat accounts (eight paid in the past three weeks, two upcoming). They are seeded when the migration runs in an enabled demo workspace and by `seed_demo_experiences()`; a real workspace gets none.
- Migration `20261213100000_restaurant_reservations.sql`. Passed ESLint, strict TypeScript, the production build, a new PGlite test for slot capacity, idempotency, payment and metrics, and new unit tests for the rates. Two existing database subtests (account export ordering and Table roster) fail intermittently with or without this change. The migration was not applied to any hosted Supabase project and no browser walkthrough was run.

## 2026-12-12 · Event hosting and host verification

- Added individual and organisation account types. Organisations sign up with a confirmed work email (free providers rejected in the form and in the Auth trigger), can only use the new `/host` area, and are excluded from member eligibility.
- Added host verification: organisations submit an official social link and 1–3 past-event proofs (https links or private screenshots in the new `host-proofs` bucket); individuals submit a verifiable event address from **Host an event** on the home page. Administrators review requests at `/admin/hosts` with approve, reject-with-reason and revoke, and applicants are notified.
- Added host event creation with a live 6% fee breakdown, retry-safe inserts guarded by RLS for verified hosts, host names and verified badges in the Experiences feed, and a host page with per-event tickets sold, gross, fee, payout and attendee first names. Hosts set prices from ₹49 to ₹5,000.
- Replaced the 20% commission and Extra Table Pass revenue line with the host-fee model in the business dashboard and unit economics simulator. The fee rate is the single constant `HOST_FEE_RATE` (`src/lib/hosting/fees.ts`); `MUTUALS_COMMISSION_PERCENT` is no longer read.
- Seeded fictional events now belong to two verified demo hosts (`host-club@` organisation, `host-individual@` member) created by `scripts/seed-demo.mjs`.
- Until that migration is applied, the app treats every account as an individual, hides the Host an event card, shows "Hosting isn’t set up yet" on host and admin host pages, and blocks organisation sign-up (signed-in pages previously failed with "Could not check onboarding status." because `profiles.account_type` was missing).
- The public header now reflects the session: Sign in and Sign up when signed out, or a continue link (dashboard, profile setup, hosting or admin) and Sign out when signed in. Signed-in visitors to /login or /register see who they are signed in as instead of being silently redirected to onboarding. Removed the header Evaluator demo links; the landing hero and footer keep the demo entry.
- Migration `20261212100300_host_events.sql`. Passed ESLint, strict TypeScript (`next typegen && tsc`), all 44 unit and PGlite SQL tests (including a new hosting authorization test and the previously failing table-count assertion), the production build, and signed-out route checks for the new routes. The migration was not applied to any hosted Supabase project and no browser walkthrough against live Supabase was run.

## 2026-12-11 · Release verification and submission

- Added a pinned Playwright suite with public, Auth and evaluator profiles, a hosted smoke script, and a synthetic Gemini smoke command. Updated evaluator entry points so the isolated deployment directs visitors to the seeded workflow.
- Passed ESLint, strict TypeScript, 37 automated unit and SQL tests, production builds, and signed-out HTTP route checks. Both Playwright profiles passed, including Mailpit email confirmation and recovery, resume and edit, live chat and poll updates, reciprocal picks, safety, checkout, pass opt-in, moderation and dashboard charts.
- Applied all 17 migrations in two isolated Supabase projects. The production allocator created one six-person Table using a controlled open-window fixture in PostgreSQL, denied an unrelated member and produced no duplicate on retry. Supabase integration checks passed for evaluator reset isolation, concurrent reciprocal submissions, and last-seat booking.
- Fixed a Gemini provider deadline that caused HTTP 400 before generation. The configured model name returned HTTP 404. With the 15-second deadline and project-listed `gemini-3.8-flash`, the live adapter validated a plan from synthetic labels and counts. The deterministic fallback also passed independently.
- Captured three local product screenshots with fictional data. Added the release README, architecture diagram, deployment runbook, verification matrix and eLitmus submission draft. Reviewed tracked files and history for common credential patterns, checked relative links and ran the production dependency audit.
- Verified the GitHub repository is public. Vercel CLI reported a signed-out session and the configured hosted Supabase returned HTTP 401 for the read-only readiness check. No hosted deployment or live URL smoke check was performed. The [runbook](DEPLOYMENT.md) records the remaining hosted steps.

## 2026-12-11 · Phase 7 · Safety, privacy, and evaluator demo

- Added categorized member and message reports, scoped Table blocking, a verified-admin moderation queue with private evidence and resolution notes, and match notification visibility that follows current safety access.
- Added community and offline safety guidance, expanded privacy and terms, recorded optional consent changes, and added a caller-bound JSON export. Reviewed role grants, server entry points, Realtime, Storage, and deletion. Documented proposed DPDP readiness and production limitations.
- Seeded two Tables of six, two queued members, one separate demo administrator, initial activities and chat, and fictional experiences and bookings. Added a guided evaluator page with operator-only Day 5 and single-scenario reset. The credential template contains placeholders.
- Passed ESLint, strict TypeScript, the production build, and 37 automated tests. Applied migrations to isolated Supabase projects. The local integration check verified evaluator role separation, six-member rosters, and preservation of the other city and booking records across reset.
- Audited public and authentication routes in Chrome at 320px and member and admin screens with a 390px viewport. Verified the core evaluator flow in 21 seconds including sign-in, double-blind picks, and live chat. Also verified message reporting and resolution, denied admin access, account export, block and unblock, and scoped reset.
- Passed production HTTP route guards and repeated concurrent matching and last-seat booking checks. In a separate non-demo project, an incorrect deletion password preserved the session and photo. A correct confirmation removed the Auth account and photo and disabled export.
- Hosted deployment needs the Phase 7 migrations. Use separate evaluator member and admin secrets only in the isolated demo project. Review [Security](SECURITY.md) and [Privacy design](PRIVACY_DESIGN.md) before a real pilot.

## 2026-12-11 · Phase 6 · Experiences, simulated commerce, and business analytics

- Added a filterable experience marketplace, detail and review pages, owner-scoped booking history, cancellation, and invitations visible to the member's Table. The isolated seeder adds eight fictional events across Bengaluru, Chennai, Hyderabad, and Pune.
- Added simulated ticket confirmation with price validation and an event lock for capacity and duplicate prevention. Added a ₹99 Extra Table Pass with purchase history and separate opt-in. Allocation consumes the pass only when an eligible extra seat is committed. Core participation and one weekly seat remain free.
- Added verified-admin database aggregates, Recharts charts, and a monthly economics simulator. Gross booking value, ticket commission, and pass revenue have separate figures. Sponsorship and operating budgets are hypothetical assumptions.
- Passed all 33 automated tests. Checks cover ticket capacity, duplicate confirmation, cancellation, invitation access, pass ownership and consumption, revenue math, and administrator authorization. A separate local Supabase test confirmed only one booking can claim the last seat under concurrent requests.
- Passed ESLint, strict TypeScript, the production build, and signed-out HTTP route checks. Verified marketplace filters, a Table invitation, ticket confirmation, pass purchase and opt-in, administrator access, and responsive charts with an interactive simulator in mobile Chrome using synthetic accounts.
- Applied all migrations to isolated local PostgreSQL via Supabase CLI and seeded the fictional catalog. The hosted rollout needs the three Phase 6 migrations. No payment credentials are needed.

## 2026-12-10 · Phase 5 · Private picks and messaging

- Added Day 5 private choices, including the option to choose nobody, with consented profile summaries and overlap labels. A transactional save validates membership, deadlines, safety rules, and both sets of preferences. It creates one canonical match and one notification per participant on an eligible reciprocal choice.
- Added a mutual reveal, the Connections dashboard, and paginated private chat. Unmatch, block, and report close conversation access for both participants. A closed pair stays closed across retries and later Tables.
- Removed raw pick access from application roles. Private messages use participant-scoped database reads and writes. Recipient-specific Realtime channels carry empty change notices. Added a privacy toggle for showing a short bio on Day 5 and in mutual connections.
- Passed the 30 automated tests, including out-of-window, self and nonmember submissions, unauthorized pick and message reads, invalid messages, preference mismatches, message retries, and closed access. A separate local Supabase check exercised concurrent reciprocal submissions, deduplication, and post-block denial.
- Passed ESLint, strict TypeScript, the production build, and the production HTTP route checks, including signed-out denial for pick, conversation, and private Realtime access.
- Verified the two-account Day 5 walkthrough on a mobile Chrome viewport with isolated synthetic users. One-sided picks stayed private, reciprocal picks opened a match, messages arrived without reloading, earlier messages paginated, and unmatching closed access in the other browser.
- Hosted operation requires both Phase 5 migrations and private-only Realtime. Verification used local Supabase and synthetic accounts.

## 2026-12-10 · Phase 4 · Table Host and live group interactions

- Added a server-only Google Gen AI integration with explicit provider consent, a canonical overlap allowlist, Zod-validated plans, and deterministic local fallback copy. Host titles, welcome messages, five prompts, provenance, and optional polls persist in Supabase.
- Added private Realtime change signals, authorized paginated chat, sender initials, timestamps, trusted host and system authors, and reconnect handling. Daily activity completion and one-vote aggregate poll results use the database clock.
- Documented provider configuration, payload boundaries, fallback behavior, and private Realtime setup in [Table Host and live interactions](AI_HOST.md).
- Applied the new migrations in a dedicated local Supabase stack. Two mobile Chrome sessions verified host persistence, five prepared prompts, older-message pagination, a live message and a live vote update without a page reload, and access revocation after leaving.
- Passed ESLint, strict TypeScript, all 30 automated tests, the production build, and production HTTP route checks. Unit tests exercised valid and invalid structured provider responses, provider failure and the deterministic fallback. The browser test used fallback mode and made no live Gemini request.
- Day 5 includes a private-reflection activity. The private selection and individual messaging flows remain pending.

## 2026-12-10 · Phase 3 · Overlap matching and Table lifecycle

- Added allowlisted scoring, deterministic city grouping, a minimum-connectivity check, and a bearer-authenticated allocation job. The database transaction rechecks eligibility, membership entitlements, and candidate fingerprints before writing six seats.
- Built the Table screen with member cards, consented activity and language summaries, a five-day timeline, group chat with refresh, reporting, leaving, queue states, and member history.
- Added an opt-in demo database and seeder for six synthetic Auth identities. The database allows only an authorized evaluator at a synthetic Table to move it to Day 5.
- Passed ESLint, strict TypeScript, all 24 automated tests, the production build, and production HTTP route checks. A fresh isolated Supabase stack applied all three Phase 3 migrations. SQL tests verified duplicate prevention, pass redemption, blocks and reports, account restrictions, consented roster fields, and history after leaving.
- Verified the isolated demo in mobile Chrome, including six seats, consented overlaps, a group message, a private report, evaluator-only Day 5 advancement, and revoked chat access after leaving. Verified that the scheduled endpoint rejects missing bearer authorization and that an ordinary synthetic member cannot advance the demo clock.
- Private selection screens, private messaging, interactive polls, Realtime delivery, and Gemini host personalization remain pending. Hosted allocation requires the Phase 3 migrations and server-side scheduling credentials.

## 2026-12-10 · Phase 2 · Landing, onboarding, profile, and dashboard

- Built the public landing page, original six-person SVG, weekly journey and FAQ, and linked privacy, terms, and contact pages.
- Added four-step onboarding with saved drafts, adult date-of-birth validation, private photo uploads, documented consent, and atomic completion. Added editable profiles, interests, and connection preferences.
- Added the member dashboard and navigation with an IST cycle countdown, persistent weekly queue, overlap summary, notifications, experience listings, and match summaries. Added sharing and alert preferences, blocked members, sign-out, and password-confirmed deletion.
- Passed ESLint, strict TypeScript, all 15 automated tests, the production build, and production HTTP route checks. Both Phase 2 migrations applied to local Supabase. SQL tests covered draft ownership and revision conflicts, age and consent, atomic profile writes, roster visibility, and queue consistency after city edits.
- Verified the end-to-end flow in Chrome using a synthetic account and local Mailpit and Supabase Storage. Checked responsive landing and dashboard layouts, rejected a mislabeled photo and an underage date of birth, uploaded a valid photo, resumed a saved draft, completed onboarding, joined the queue, and persisted profile and setting edits. Confirmed that password-confirmed deletion removed the Auth account, profile, and Storage object.
- Automatic Table allocation, group activity, direct messaging, and ticket checkout remain in later phases. Hosted deletion requires a server-side service role key. A support inbox can be configured separately.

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
