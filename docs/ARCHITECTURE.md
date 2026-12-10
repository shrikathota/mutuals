# Architecture

## Application boundaries

Use Next.js App Router with strict TypeScript. Keep page layout and initial reads in server components. Use client components for React Hook Form, interactive shadcn/ui controls, and Supabase Realtime subscriptions. Use Tailwind CSS for shared tokens, Lucide React for icons, and Recharts for the operator dashboard. Validate mutations with Zod and derive the acting user from the authenticated Supabase session.

Use PostgreSQL migrations as the schema source of truth. Use Supabase Auth for sessions, Storage for private profile photos, and Realtime for authorized chat updates. Call Gemini from a server-only host service with the supported Google Gen AI SDK. Deploy the app to Vercel and track app and migrations together in GitHub.

## Data model

Phase 1 establishes the database in two versioned migrations under [supabase/migrations](../supabase/migrations). The first defines the 23 application tables and their relationships. The second adds Auth profile provisioning, RLS, explicit grants, and scoped database functions. Auth credentials live in Supabase Auth. Membership, preference, and entitlement checks use database state.

| Data | Invariants and access |
| --- | --- |
| Profiles and preferences | One profile per authenticated user. Store adult eligibility, preferences, and member-facing data with separate access boundaries. Limit profile reads to the owner and explicitly approved fields for authorized Table peers. |
| Weekly cycles, Tables, memberships | Store a market and cycle start on the queue and Table. Unique seat numbers 1–6 and one membership per user per Table. One free allocation per user per cycle. A composite foreign key ties a pass to its owner and cycle, and uniqueness prevents reuse. The allocation job that fills all six seats is scheduled for Phase 3. |
| Group messages, polls, votes, activities | Active members can publish group messages and vote while the Table is open. One vote per member per poll. Accept only options belonging to that poll. Read access follows Table membership and account status. |
| Private picks | Unique directional pick for a picker, target, and Table. Both users must be distinct eligible Table members. Only the picker can manage their picks, and trusted settlement runs after the window closes. Omit picks from Realtime publications. |
| Matches and private messages | Store the pair in canonical order with a unique constraint. Settlement inserts the match and its single conversation in one transaction. Store and enforce the two authorized participants when reading, writing, or subscribing. |
| Mixer events, bookings, Extra Table Passes | Store event prices and booking snapshots in paise. The booking function locks the event, checks eligibility and capacity, and prevents duplicate bookings. The Phase 5 checkout UI and order ledger are pending. |
| Blocks and reports | A block is unique for a directed pair. Restrict reporting access to the reporter and authorized operators, with narrow projections for each role. Check blocks at allocation, settlement, and direct chat access. |

## Lifecycle and host

- Store lifecycle timestamps as `timestamptz` and evaluate time gates using the database clock. Use explicit business time zones for scheduling and display. Cron invocations may be repeated or delayed, so use unique cycle keys, transactional claims, and idempotent settlement. Lock the relevant Table while finalizing picks, and recheck reciprocal selections and current eligibility before creating matches.
- Generate the group explanation from approved overlap labels. Ask Gemini for a validated structured response for icebreakers and activities. Send only the minimum approved context. Cache by Table and day, use a deterministic template fallback on any generation failure, and keep grouping and pick settlement independent of AI output.
- Subscribe to authorized message records and reconcile against an authoritative read after reconnect. A subscription never replaces database authorization. Restrict private photos through storage policy and short-lived signed URLs issued after an access check.

## Authentication entry points

- `src/proxy.ts` maintains Supabase SSR cookies on account routes. The page-level server guards use a verified Supabase identity, an owner-scoped onboarding field, and an owner-scoped role query. The browser SDK starts in anonymous mode. Member mutations currently run through Server Actions or the database API with the caller's session.
- Auth Server Actions validate inputs and write HttpOnly cookies. Verification and reset links open a confirmation page and consume the token on form submission. Recovery records the verified session ID in a short-lived HttpOnly cookie and uses the same session to update the password.
- `public.record_mutual_match` is available to the trusted service role and can create a match only after close for a compatible, reciprocal pair. The match row serves as the conversation key. `public.confirm_simulated_booking` derives the user from the caller's session and uses the event's server-side price. Phase 1 exposes neither operation through an end-user feature.

## Implementation plan

| Phase | Deliverable | Exit check |
| --- | --- | --- |
| 0. Repository and plan | Permanent project instructions, product, architecture, security, business model, build log, and environment template. | Review scope, links, configuration placeholders, Git state, and documentation diff. |
| 1. Foundation, database, and Auth | Scaffold App Router, shared design system, environment validation, checks, 23 database entities, RLS, and Supabase SSR email/password authentication. | Lint, types, build, signed-out route checks, and database constraint tests pass. |
| 2. Onboarding and data isolation | Implement the profile questionnaire, adult attestation, consent capture, profile completion, private photo storage, and isolated synthetic fixtures. | An adult can complete onboarding. Underage and incomplete users cannot enter Tables. Owner, outsider, and demo-isolation tests pass. |
| 3. Weekly Tables and group experience | Implement eligibility queues, explainable allocation, five-day Table navigation, messages, polls, and host prompts with fallback. | A retry cannot duplicate seats or start an undersized Table. Members can interact via authorized Realtime. Host features still work when Gemini is unavailable. |
| 4. Private picks and conversations | Implement Day 5 selection, idempotent match settlement, private chat, and block and report controls. | Single picks remain private. Compatible reciprocal picks create exactly one conversation. Incompatible, blocked, and unauthorized participants cannot access a conversation. |
| 5. Experiences and simulated commerce | Implement discovery, event reservations, Extra Table Passes, simulated checkout, and Recharts reporting. | Concurrent retries cannot oversell seats or duplicate entitlements. Free access and simulated price labels are clear. |
| 6. Demo and deployment | Deploy isolated synthetic fixtures, verify the reviewer walkthrough, and document deployment and operation. | A reviewer can complete the synthetic flow from onboarding to match and mixer booking. Production build, deployed smoke checks, RLS integration checks, and secret scan are recorded. |

Run lint, `tsc --noEmit` or its project script, applicable tests, and a production build at each implementation phase. Prioritize database integration tests for authorization, timing, retries, and concurrency, plus browser smoke checks for the core journey. See the [build log](BUILD_LOG.md) for executed checks.
