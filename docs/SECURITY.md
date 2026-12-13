# Security

## Accounts, data, and consent

- Require verified Supabase Auth sessions for member actions. Derive the actor from the session. Enforce completed, adult-eligible onboarding in the database before allocating a seat and before accepting participation writes. Document the MVP's self-reported age gate in the UI and deployment notes.
- Collect only the requested onboarding fields. Never collect government identifiers, contact lists, or real payment details. Keep recruitment databases and exports out of Mutuals. Any later use of recruitment data requires explicit consent for that use.
- Use separate Supabase projects and deployment credentials for synthetic demos and any real pilot. Restrict seed scripts to the demo project and use invented profiles and photos. Keep demo clock controls out of real deployments.
- Before a real pilot, define data retention, deletion, access requests, and moderation ownership. Keep logs free of private messages, private picks, sensitive preferences, tokens, and secrets.

## Authorization and integrity

| Surface | Required control |
| --- | --- |
| User and preference data | Enable RLS on exposed tables. Restrict writes and private reads to the owner. Expose only approved fields to authorized Table peers. Derive operator privileges from trusted role records or claims. |
| Table and group activity | Restrict reads to authorized members. Enforce membership, eligibility, open windows, and reasonable rate limits on member writes. Apply the same authorization to delivery through Realtime. |
| Connection requests and matching | Deny raw table access. Use an actor-bound projection for outgoing requests, a recipient-bound projection for incoming requests, and transactions for Day 5 submissions and answers. Recheck consent (an accepted request), preference compatibility and current eligibility. Expose resulting connections only to the participants. |
| Private chat | Check both participant membership and current access for every read, write, and subscription. Revoke access when either participant blocks the other or becomes ineligible. |
| Photos | Use a private bucket with owner-scoped uploads. Enforce size, supported image types, and generated object paths. Authorize peers before issuing short-lived signed URLs. |
| Commerce and operations | Scope orders and bookings to their owners. Restrict operator views to authorized roles and aggregate reporting where practical. Protect scheduled endpoints with a server-held secret. Restrict sensitive database functions through grants and review any elevated execution context. |

## AI and abuse prevention

- Keep the Gemini API key and any Supabase secret key server-side. Treat member-submitted text and model output as untrusted. Send approved overlap labels to the model and exclude raw biographies, private picks, relationship preferences, and messages. Validate model output and render it safely.
- Provide block and report actions before operating with real users. Rate-limit chat, uploads, and AI generation. Record operational events needed for moderation while minimizing personal content.
- Test direct access and subscribed access as a member, an unrelated authenticated user, and a signed-out user. Include cross-Table identifiers, expired windows, unilateral picks, incompatible reciprocal picks, blocked pairs, and concurrent retries.

## Phase 1 enforcement

- Supabase Auth stores credentials and owns email verification, recovery tokens, and refresh sessions. Next.js uses HttpOnly, SameSite=Lax cookies with Secure enabled on HTTPS origins. Recovery links require confirmation and bind a ten-minute marker to the verified Supabase session.
- Disable Next.js development logging of Server Function arguments and incoming URLs. Passwords and email-link tokens pass through these requests.
- The Auth trigger gives each account an owner-only profile. Client updates are limited to profile fields. The onboarding completion timestamp and admin role are trusted writes. The profile schema requires a self-reported age of at least 18 for completed profiles, and private member activity also checks email confirmation and account eligibility.
- Both members of a blocked pair lose direct-message access. They cannot pick one another or publish new messages or votes in a Table they share after the block takes effect. Table history remains subject to membership policy. Only the block owner can read its record.
- Private picks are excluded from Realtime. The migrations leave Realtime publication and photo Storage to the phases that implement those flows.

## Phase 2 enforcement

- Date of birth stays owner-only. The app and the profile completion transaction check the 18+ requirement. Email verification continues to confirm inbox access. No identity verification badge is shown.
- Photo Storage is private and restricted to the account's generated object name. Storage enforces the MIME allowlist and 2 MB cap. The server also checks the file signature before upload. Signed previews expire after 15 minutes.
- Account deletion asks for the existing password and explicit confirmation before the server removes the fixed Storage object and deletes the Auth account. Foreign keys cascade through member data. A failed Auth deletion leaves the account active and the operation can be retried. Enable the service key only in the deployment's server environment.
- Roster reads return display names and optional pronouns and hometown according to the member's settings. They exclude blocked pairs. Private birth dates, emails and preferences are outside this projection.

## Phase 3 enforcement

- Allocation is restricted to the service role, with a bearer-secret guard on the scheduled endpoint. Browser requests never supply the job clock, candidate features, member IDs, or Table deadlines.
- Table reports are private to the reporter and authorized administrators. Blocks and reports separate pairs during grouping and private-match settlement. Leaving removes ongoing Table access while preserving a member-only history record.
- Shared overlap counts come from currently eligible members who opted in. The Table UI never receives private candidate score reasons. Group chat uses participant checks, database deadlines, moderation separation, and a per-sender write limit.
- Demo eligibility is checked in the database independently of the deployment flag. The synthetic ID allowlist rejects ordinary sign-ups inside a demo database. The evaluator control cannot update a real Table.

## Phase 4 enforcement

- Provider consent is separate from sharing an overlap in the Table. The Gemini payload contains only canonical activity or language labels and aggregate counts among members who enabled both settings. Cached host plans contain no personal text or overlap identities.
- Realtime publishes empty private notices. The server sends a notice to each still-authorized recipient and filters chat notices for blocked and reported pairs. Every feed and poll read then checks the current member session. The Realtime access token is passed in memory and the refresh token stays in an HttpOnly cookie.
- The database sets trusted host and system message kinds. Members can supply text for their own message only. The database retains the sender rate limit, enforces one vote per poll, and uses its clock for activities and polling.

## Phase 5 enforcement

- Raw pick rows remain under RLS with no application role read or write grants, including the service role. The Day 5 projection exposes only the viewing member's own selection flags. Save responses disclose whether the submission succeeded. There are no pick events, counters, AI inputs, or analytics. Since December 13 each pick is a connection request: `my_connection_requests` shows a recipient only open, preference-compatible requests addressed to them, and `answer_connection_request` binds the answer to the recipient. A new request creates one generic notification for the recipient ("Someone from your Table…"), linked to the request so it disappears if the request is withdrawn or answered. Accepting notifies only the sender. Declining writes nothing the sender can read, and the sender's own projection never shows request status, so a decline cannot be inferred. A pair whose earlier connection was closed cannot exchange new requests.
- Profiles and genuine shared interests or languages use purpose-specific projections. The short bio is off by default in Day 5 and connection views. Both users must opt in to show a shared activity or language. Dates of birth, private preferences, contact information, and photo paths stay outside these projections.
- Both participants must remain eligible, unblocked, and free of a separating report to access message history, send, or join a conversation channel. Unmatching, blocking, or reporting from a conversation closes access for both sides. Reporting preserves a private moderation record. An ended pair stays unique.
- Realtime sends empty notices on recipient-specific private channels. The browser reconciles notices against fresh authorized reads. After closure an existing subscription can receive a final empty change notice so the UI can clear messages. Server checks still govern every message read and write. Disable public channel access in the intended Supabase deployment. [Supabase Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)

## Phase 6 enforcement

- Checkout accepts an offer ID, retry ID, and reviewed amount. Supabase derives the buyer from the authenticated session, locks inventory, validates the price, and returns a booking reference. No payment instruments are collected. Booking histories are scoped to their owner. Table invitations honor current membership, posting windows and separation controls and disclose no individual booking details.
- Pass purchase and opt-in lock the owner profile used by the existing allocator. Seat assignment validates the queue snapshot again. A unique pass foreign key prevents reusing a pass for another membership.
- Business analytics require a verified administrator in both the application and the aggregate database function. The browser receives counts and simulated sums without message contents, raw picks, personal details, or checkout credentials.

## Phase 7 safety and privacy review

- Reporting binds the reporter to the current verified session and validates the Table seat, group message, or mutual conversation in the database. Raw report and block inserts are unavailable to members. Only the reported message is copied for review. Reporters can see their own status and reason. The reported person cannot fetch the report, and access to evidence and resolution notes requires the admin RPC.
- Unmatch and block close private access on both sides. Current separation gates allocation, Day 5 picks, reciprocal matching and message delivery. Match notifications now reference their match and are visible only while the pair retains access. Legacy match notices without a pair reference were removed. Unblocking does not reopen an ended match or lift separation caused by a report.
- Admin pages verify role and session. Database moderation reads and writes independently verify the administrator and reject stale report edits. The evaluator password is separate from member passwords. Scenario controls check an isolated marker, the reserved operator identity and exact fixture markers. Reset checks the expected six-person roster and affects only that Table, its associated records and pair-level blocks inside that roster.
- Account export is owner-bound, transmitted as a non-cacheable attachment, and excludes tokens, other users’ conversation text, picks, and moderation inputs. Storage policies also check that the account still exists and remains verified. Account deletion rechecks the password through a separate temporary Auth session.
- Review covered current RLS grants and scoped RPCs for profiles, roles, Tables, chat, picks, moderation, consent, commerce, storage, and analytics. Server entry points reviewed included the auth, member and admin actions, account export, the allocation job and Realtime token routes. Private broadcasts remain empty reconciliation signals. Never publish `private_picks` through Realtime.

## Event hosting enforcement

- Account type comes from sign-up metadata via a security-definer trigger and has no client update grant. Organisation sign-ups with free email domains are rejected in the database as well as in the Server Action; organisations must still confirm their email. Organisation accounts fail `eligible`, so they cannot join Tables, chat, pick or book.
- `host_applications` has RLS with owner-read and admin-read policies and no client write grants. Writes go through `submit_host_application` (owner-bound, validates https links and own-folder screenshot paths that exist in Storage) and `review_host_application` (admin only, stale-version rejection). Social and proof links render with `rel="noopener noreferrer nofollow"` and must be `https://`.
- The `host-proofs` bucket is private (2 MB, JPEG/PNG/WebP). Members can upload only under their own user folder; reads are limited to the owner and administrators via short-lived signed URLs. Uploads are also checked for image magic bytes on the server.
- Event inserts require the `experiences_verified_host_insert` RLS policy (`host_id = auth.uid()`, currently verified host, start time between one hour and one year ahead) and a narrow column grant; `host_name`, `is_demo` and `fixture_key` are server-owned. Hosts can read their own events and attendees' first names and booking status only.
- Individual hosts' verification addresses stay in `host_applications`; only the address a host types on an event is shown to members.

## Before a production pilot

- Use the [privacy and data protection design](PRIVACY_DESIGN.md) for legal and operational review. The synthetic evaluator build is not a legal compliance assessment.
- Establish moderator training, access reviews, report retention and escalation procedures. Review false reports and underage concerns with trained staff. The queue records dispositions and notes. It does not automate suspensions.
- Configure deployment rate limits and abuse monitoring, operator MFA, a retention schedule, backups and restore drills. Account deletion across Supabase Auth and Storage is retriable and can temporarily leave the account active after removing the photo. Previously delivered chat text may remain visible in a browser until it reconciles or reloads. The source APIs always enforce current access. Production should also review direct Storage upload moderation and image screening, including host proof screenshots. Screenshots uploaded for a submission that then fails validation remain as private orphans in `host-proofs`; schedule a cleanup before a real pilot.

## AI processing and access

Tasha and meeting ranking each require independent, affirmative consent. Tasha receives only text deliberately submitted to that feature and bounded context from that same chat. Meeting ranking receives anonymous slots and public, bounded preference choices. The Table Host receives canonical activity or language labels and aggregate counts only. Raw prompts, responses and provider error payloads stay out of telemetry. Tasha chats are private by RLS and absent from Realtime. The owner can delete them or export them from Settings; account deletion cascades through conversations, messages and usage records. Consent withdrawal stops new provider calls and prevents completion of an active Tasha run; a payload already sent cannot be retracted. Previously published group welcomes remain in group history.

The AI Lab requires a dedicated synthetic database, the demo flag and the reserved demo administrator. Lab lifecycle writes verify fixture keys. No lab controls affect real Table dates. Production operation would need review of provider retention terms, independent application abuse monitoring, and a documented support escalation process. [AI testing guide](AI_TESTING_GUIDE.md)
