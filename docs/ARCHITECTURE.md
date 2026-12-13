# Architecture

## Application boundaries

Use Next.js App Router with strict TypeScript. Keep page layout and initial reads in server components. Use client components for React Hook Form, interactive shadcn/ui controls, and Supabase Realtime subscriptions. Use Tailwind CSS for shared tokens, Lucide React for icons, and Recharts for the operator dashboard. Validate mutations with Zod and derive the acting user from the authenticated Supabase session.

Use PostgreSQL migrations as the schema source of truth. Use Supabase Auth for sessions, Storage for private profile photos, and Realtime for authorized chat updates. Call Gemini from a server-only host service with the supported Google Gen AI SDK. Deploy the app to Vercel and track app and migrations together in GitHub.

## Data model

The first two versioned migrations under [supabase/migrations](../supabase/migrations) establish 23 application tables, Auth profile provisioning, RLS, explicit grants, and scoped database functions. Phase 2 adds onboarding drafts, member settings, the photo bucket, consent writes, and dashboard queries. Auth credentials live in Supabase Auth.

| Data | Invariants and access |
| --- | --- |
| Profiles and preferences | One profile per authenticated user. Store adult eligibility, preferences, and member-facing data with separate access boundaries. Limit profile reads to the owner and explicitly approved fields for authorized Table peers. |
| Weekly cycles, Tables, memberships | Store a market and cycle start on the queue and Table. Unique seats 1–6, one membership per Table, one free allocation per cycle, and an owner- and cycle-bound pass for extra seats. Phase 3 allocates six seats in a transaction and retains departed seats for history. |
| Group messages, polls, votes, activities | Active members can publish group messages and vote while the Table is open. One vote per member per poll. Accept only options belonging to that poll. Read access follows Table membership and account status. |
| Private picks (connection requests) | Unique directional request for a picker, target, and Table, with a `pending`, `accepted`, `declined` or `expired` status. Day 5 submissions use seat numbers (at most five), withdraw only the caller's unanswered requests, and connect reciprocal requests inside the transaction. Recipients answer through `answer_connection_request`. Raw picks stay outside client grants and Realtime publications. |
| Matches and private messages | Store the pair in canonical order with a unique constraint. The match row identifies the conversation. Check current access for reads, sends, and private subscriptions. Store closed pairs to prevent reopening through retries or a later Table. |
| Mixer events, bookings, Extra Table Passes | The catalog projects available capacity without exposing bookings. Checkout and cancellation lock the event. The booking UUID is the reference. Passes are bound to one owner and cycle and are consumed by the membership transaction. |
| Blocks and reports | A block is unique for a directed pair. Restrict reporting access to the reporter and authorized operators, with narrow projections for each role. Check blocks at allocation, settlement, and direct chat access. |

## Event hosting

- `profiles.account_type` (`individual` or `organisation`) is set from sign-up metadata by the Auth trigger and is not client-updatable. The trigger rejects organisation sign-ups from free email providers. `mutuals_private.eligible` requires `individual`, so organisations are excluded from every member function.
- `host_applications` holds one request per account with status `pending`, `approved` or `rejected`. Owners write it through `submit_host_application`, which locks the profile row, checks account type, email domain or member eligibility, and that each screenshot path is the caller's own object in the private `host-proofs` bucket. Admins use `admin_host_applications` and `review_host_application` (optimistic `updated_at` check, reason required to reject, applicant notified).
- `experiences` gains `host_id`, `address` and a `(host_id, request_key)` unique key for retry-safe creation. Hosts insert directly under RLS: the policy requires `host_id = auth.uid()` and a currently verified host, a trigger sets the public host name from the approved application and keeps demo-workspace events marked as demo. `experience_catalog` returns the host's verified kind and hides events whose host is no longer approved. `my_hosted_events` and `hosted_event_attendees` are host-scoped reads.
- The fee rate is `HOST_FEE_RATE` in `src/lib/hosting/fees.ts`. The database reports gross confirmed ticket sales; the app applies the rate (6% × price × tickets sold) for hosts, the admin dashboard and the simulator default.
- Routes: `/host` (status, events, totals), `/host/apply`, `/host/events/new`, `/host/events/[id]`, and `/admin/hosts`. Organisation accounts are redirected to `/host` from member areas.

## Lifecycle and host

- Store lifecycle timestamps as `timestamptz` and evaluate time gates using the database clock. Use explicit business time zones for scheduling and display. Cron invocations may be repeated or delayed, so use unique cycle keys, transactional claims, and idempotent settlement. Lock the relevant Table while finalizing picks, and recheck reciprocal selections and current eligibility before creating matches.
- Generate the group explanation from approved overlap labels. Ask Gemini for a validated structured response for icebreakers and activities. Send only the minimum approved context. Cache by Table and day, use a deterministic template fallback on any generation failure, and keep grouping and pick settlement independent of AI output.
- Subscribe to authorized message records and reconcile against an authoritative read after reconnect. A subscription never replaces database authorization. Restrict private photos through storage policy and short-lived signed URLs issued after an access check.

## Authentication entry points

- `src/proxy.ts` maintains Supabase SSR cookies on account routes. The page-level server guards use a verified Supabase identity, an owner-scoped onboarding field, and an owner-scoped role query. The browser SDK starts in anonymous mode. Member mutations currently run through Server Actions or the database API with the caller's session.
- Auth Server Actions validate inputs and write HttpOnly cookies. Verification and reset links open a confirmation page and consume the token on form submission. Recovery records the verified session ID in a short-lived HttpOnly cookie and uses the same session to update the password.
- `public.submit_private_picks` derives the picker from the session and sends connection requests during Day 5, connecting at once when the other member already requested the caller. `public.answer_connection_request` derives the recipient from the session; accepting creates the connection and a `connection_accepted` notification for the sender only. The restricted `public.record_mutual_match` function remains available to the service role for older selections after close. `public.confirm_simulated_booking` derives the user from the caller's session and uses the event's server-side price.

## Implementation plan

| Phase | Deliverable | Exit check |
| --- | --- | --- |
| 0. Repository and plan | Permanent project instructions, product, architecture, security, business model, build log, and environment template. | Review scope, links, configuration placeholders, Git state, and documentation diff. |
| 1. Foundation, database, and Auth | Scaffold App Router, shared design system, environment validation, checks, 23 database entities, RLS, and Supabase SSR email/password authentication. | Lint, types, build, signed-out route checks, and database constraint tests pass. |
| 2. Public site and member setup | Build the landing page, four-step profile questionnaire, adult date-of-birth check, consent, private photo storage, profile and settings pages, and dashboard. | An adult can resume and complete onboarding, edit their profile, and join the queue. Unauthorized profile and photo access are denied. |
| 3. Weekly Tables and lifecycle | Implement deterministic overlap allocation, server-controlled five-day lifecycle, membership and history screens, consented explanations, group chat, member reports, and isolated demo controls. | Undersized or disconnected groups remain queued. Retries cannot duplicate seats, and only authorized members can act within a Table. |
| 4. Table Host and group interactions | Add persisted Gemini/fallback plans, private Realtime group chat, five daily activities, and optional group polls. | Provider errors use grounded fallback copy. Authorized active members receive live updates and can vote once. |
| 5. Private picks and conversations | Implement Day 5 selection, match reveal, private chat, and connection safety controls. | Single picks remain private. Compatible reciprocal picks create exactly one conversation. Incompatible, blocked, and unauthorized participants cannot access a conversation. |
| 6. Experiences and simulated commerce | Implement discovery, event reservations, Extra Table Passes, simulated checkout, and Recharts reporting. | Concurrent retries cannot oversell seats or duplicate entitlements. Free access and simulated price labels are clear. |
| 7. Safety, privacy and evaluator demo | Add scoped safety reports, moderation, consent history, export, and isolated evaluator controls. | Members cannot access another account's safety reports or export. A separate evaluator can advance and reset synthetic Tables. |
| Release verification | Exercise Auth, onboarding, matching, communication, commerce and administration using local Postgres and production browser builds. | Repeatable regression commands, real provider smoke check with fictional data, and exact hosted setup. |
| Later. Hosted rollout | Deploy and validate the app and fixtures in the intended environment. | Record deployment, smoke checks and credential configuration. |

Run lint, `tsc --noEmit` or its project script, applicable tests, and a production build at each implementation phase. Prioritize database integration tests for authorization, timing, retries, and concurrency, plus browser smoke checks for the core journey. See the [build log](BUILD_LOG.md) for executed checks.

The [verification guide](VERIFICATION.md) separates the signup database from the demo workspace and documents Playwright, SQL, Realtime and provider checks. The [deployment runbook](DEPLOYMENT.md) covers managed configuration, seeding, smoke tests and rollback.

## Phase 2 member flows

- Onboarding drafts use revision checks for concurrent tabs. A single profile transaction sets completion, replaces interests and languages, updates connection preferences, records both document consents, and removes the draft. Profile edits use the profile update timestamp as a version check.
- The private bucket allows one generated path per Auth user. App uploads validate allowed type, size, and signature. The owner receives a short-lived signed preview URL.
- Weekly queue cutoff is Monday at 19:00 Asia/Kolkata. A database function computes the next opening, gates entry on verified adult onboarding, and upserts the user's city for that cycle. Profile city edits update an existing entry for the upcoming cycle. The dashboard uses the same clock calculation.
- Dashboard reads use the member session. Limited projections expose match display names, blocked member display names, and Table peers' opt-in profile fields using relationship and membership checks.

## Phase 3 Tables

- A bearer-authenticated job reads only the allowlisted candidate projection through the server service client. The database locks profile rows in UUID order before rechecking candidate claims. See [Overlap matching](MATCHING.md) for scoring, complexity and tradeoffs.
- The database applies a five-message-per-ten-second limit to each sender in a Table. Phase 4 adds private Realtime change signals, stored host plans, daily participation, and aggregate poll results. See [Table Host and live interactions](AI_HOST.md).
- The demo project must be explicitly enabled by its operator before seeding reserved Auth identities. Phase 7 separates the synthetic moderator account from the member accounts. The operator advances or resets only named synthetic scenarios, and reset verifies the expected roster before replacing the Table.

## Phase 5 private connections

- Each submission locks its Table, then locks the participating profiles in UUID order before rechecking the Day 5 window and safety rules. Submissions to the same Table run serially, so concurrent reciprocal choices see the last committed submission. A canonical pair constraint also deduplicates matches across Tables. Notifications are added once per participant in the same transaction.
- The direct-message RPC derives the sender from the session and checks access again after taking the profile and match locks. UUID request IDs make message retries idempotent. History uses a timestamp and UUID cursor, and each sender can post five times per ten seconds per conversation.
- Private Realtime topics carry empty change signals. Client updates use the authorized history RPC. Blocks, reports, and unmatching through Connections close the conversation for both people. Existing connections keep their access after the Table closes while both people remain eligible.

## Phase 6 simulated commerce

- Read aggregate inventory through the catalog RPC. Checkout locks the event before checking the reviewed price and available capacity. The unique account/event pair handles retries and prevents multiple seats for one account. Cancellation uses the same lock and releases capacity for other users until the cutoff.
- Buying an Extra Table Pass does not enroll the user. Explicit opt-in marks the cycle's queue entry. The normal matcher tries eligible groups, then reads the queue again after a successful round so opted-in pass holders can be considered for a different group. The membership's unique pass reference consumes the entitlement when allocation commits.
- Admin charts use one role-gated aggregate RPC over application records. The dashboard and monthly simulator share a revenue calculation for hosted ticket commissions, settled dining commissions and ₹99 per purchased Extra Table Pass. The dashboard uses stored dining commissions and counts only passes marked as simulated purchases. No payment provider is integrated.

## AI features

The Table Host uses a database lease, approved provider slots and one-time chat events. A scheduled Table job warms a bounded batch of live plans; an authorized Table view can also prepare a missing plan. Tasha streams through an authenticated Next.js route. Owner-only message projections, service-only assistant writes, a per-member generation lock and a persistent rate ledger isolate each conversation. Meeting notifications are queued as database rows on a new connection. Catalog filtering and optional ranking run later on demand, outside acceptance. The rank cache is separate from commerce and contains a shortlist fingerprint and anonymous slots.

[Host](AI_HOST.md) · [Tasha](TASHA.md) · [Meeting recommendations](AI_RECOMMENDATIONS.md) · [Evaluator AI Lab](AI_TESTING_GUIDE.md)
