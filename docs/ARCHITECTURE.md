# Architecture

## Application boundaries

Use Next.js App Router with strict TypeScript. Keep page layout and initial reads in server components. Use client components for React Hook Form, interactive shadcn/ui controls, and Supabase Realtime subscriptions. Use Tailwind CSS for shared tokens, Lucide React for icons, and Recharts for the operator dashboard. Validate mutations with Zod and derive the acting user from the authenticated Supabase session.

Use PostgreSQL migrations as the schema source of truth. Use Supabase Auth for sessions, Storage for private profile photos, and Realtime for authorized chat updates. Call Gemini from a server-only host service with the supported Google Gen AI SDK. Deploy the app to Vercel and track app and migrations together in GitHub.

## Proposed data model

The table names below are planning names. Membership, preference, and entitlement checks must use database state in the transaction handling the write.

| Data | Invariants and access |
| --- | --- |
| Profiles and preferences | One profile per authenticated user. Store adult eligibility, preferences, and member-facing data with separate access boundaries. Limit profile reads to the owner and explicitly approved fields for authorized Table peers. |
| Weekly cycles, Tables, memberships | Unique cycle key per launch market. Unique member per Table. Allocate six seats under a lock or in one transaction. Record a free or paid entitlement at allocation. A user gets one free allocation per cycle, and a pass may be redeemed once in its cycle. |
| Group messages, polls, votes, activities | Active members can publish group messages and vote while the Table is open. One vote per member per poll. Accept only options belonging to that poll. Read access follows Table membership and account status. |
| Private picks | Unique directional pick for a picker, target, and Table. Both users must be distinct eligible Table members. Only the picker can manage their picks, and trusted settlement runs after the window closes. Omit picks from Realtime publications. |
| Matches and private messages | Store the pair in canonical order with a unique constraint. Settlement inserts the match and its single conversation in one transaction. Store and enforce the two authorized participants when reading, writing, or subscribing. |
| Mixer events, bookings, simulated orders | Separate events from bookings and order records. Enforce one booking per attendee and event, lock capacity when booking, and scope idempotency keys to the authenticated user. Simulated checkout and entitlement issuance or booking confirmation complete atomically. |
| Blocks and reports | A block is unique for a directed pair. Restrict reporting access to the reporter and authorized operators, with narrow projections for each role. Check blocks at allocation, settlement, and direct chat access. |

## Lifecycle and host

- Store lifecycle timestamps as `timestamptz` and evaluate time gates using the database clock. Use explicit business time zones for scheduling and display. Cron invocations may be repeated or delayed, so use unique cycle keys, transactional claims, and idempotent settlement. Lock the relevant Table while finalizing picks, and recheck reciprocal selections and current eligibility before creating matches.
- Generate the group explanation from approved overlap labels. Ask Gemini for a validated structured response for icebreakers and activities. Send only the minimum approved context. Cache by Table and day, use a deterministic template fallback on any generation failure, and keep grouping and pick settlement independent of AI output.
- Subscribe to authorized message records and reconcile against an authoritative read after reconnect. A subscription never replaces database authorization. Restrict private photos through storage policy and short-lived signed URLs issued after an access check.

## Implementation plan

| Phase | Deliverable | Exit check |
| --- | --- | --- |
| 0. Repository and plan | Permanent project instructions, product, architecture, security, business model, build log, and environment template. | Review scope, links, configuration placeholders, Git state, and documentation diff. |
| 1. Foundation | Scaffold App Router, shared design system, environment validation, and check scripts. Configure Supabase clients and session handling. | Lint, type check, and build succeed. Responsive navigation and signed-out handling work. |
| 2. Onboarding and data isolation | Implement Auth, phased profile form, adult eligibility, preferences, private photo storage, and initial migrations and synthetic fixtures. | An adult can complete onboarding. Underage and incomplete users cannot enter Tables. Owner, outsider, and demo-isolation tests pass. |
| 3. Weekly Tables and group experience | Implement eligibility queues, explainable allocation, five-day Table navigation, messages, polls, and host prompts with fallback. | A retry cannot duplicate seats or start an undersized Table. Members can interact via authorized Realtime. Host features still work when Gemini is unavailable. |
| 4. Private picks and conversations | Implement Day 5 selection, idempotent match settlement, private chat, and block and report controls. | Single picks remain private. Compatible reciprocal picks create exactly one conversation. Incompatible, blocked, and unauthorized participants cannot access a conversation. |
| 5. Experiences and simulated commerce | Implement discovery, event reservations, Extra Table Passes, simulated checkout, and Recharts reporting. | Concurrent retries cannot oversell seats or duplicate entitlements. Free access and simulated price labels are clear. |
| 6. Demo and deployment | Deploy isolated synthetic fixtures, verify the reviewer walkthrough, and document deployment and operation. | A reviewer can complete the synthetic flow from onboarding to match and mixer booking. Production build, deployed smoke checks, RLS integration checks, and secret scan are recorded. |

Run lint, `tsc --noEmit` or its project script, applicable tests, and a production build at each implementation phase. Prioritize database integration tests for authorization, timing, retries, and concurrency, plus browser smoke checks for the core journey. All implementation phases are pending.
