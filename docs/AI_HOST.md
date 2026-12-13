# Table Host and live interactions

## Configure Gemini

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in the app’s server environment. Pick a Gemini model available to your project that supports structured JSON output. The app uses the official `@google/genai` SDK and validates the response again with Zod. The Supabase service-role key lets the server claim and save a plan. A missing or unusable Gemini configuration uses the local fallback. [Google structured output guide](https://ai.google.dev/gemini-api/docs/structured-output)

## Inputs and consent

Members can opt in separately to sharing overlaps with their Table and to using those overlaps with Gemini. A provider-bound overlap requires at least two eligible, seated members who enabled both settings. The server uses only canonical labels from the activity and language allowlists, plus their aggregate sharing counts. It limits the request to three overlaps. An empty approved set skips Gemini.

Names, user and Table identifiers, locations, ages, contact details, account credentials, profile biographies, preference details, messages, reports and private picks are outside the provider request. User labels enter the provider payload only after a match to a hard-coded catalog value. No raw provider response or request payload goes into application logs.

## Generated and fallback content

Gemini selects a title style, welcome and explanation styles, evidence order, conversation starter, one prompt variant per day, and an optional Day 4 poll. The JSON response is restricted to approved choices. The server renders that plan using vetted copy and actual approved overlaps. It displays up to three, depending on how many are available. This keeps factual claims grounded and makes it possible to honor a later change to a member’s sharing preferences.

The scheduled Table job prepares a bounded batch of open Tables. An authorized view also prepares a missing plan. A database lease prevents simultaneous generation. One transaction saves the plan and its provenance, a unique title, five daily prompts, a welcome message, and the optional poll. Concurrent viewers use grounded local copy while the lease is held. An expired lease can be retried. A saved plan is reused across page visits.

Missing configuration, unavailable or rate-limited Gemini, and unparseable or invalid responses use the same deterministic fallback plan and curated local prompt library. The database records the provenance as `gemini` or `fallback`. Changing credentials or opting in after a plan is saved does not rerun the provider. Visible overlap explanations use current Table-sharing settings on each server render. If the privileged Supabase key is also absent, the app can render local activities and chat while plan caching and host poll creation are unavailable.

## Realtime, polls and chat

- Supabase private Broadcast sends empty change notices to a participant-specific Table topic. The database checks membership, current Table day and account eligibility before issuing a topic and on each fan-out. Message fan-out also respects blocks and reports. The browser reads chat and aggregates from authorized endpoints after a signal. [Supabase Broadcast](https://supabase.com/docs/guides/realtime/broadcast)
- The token endpoint gives the verified participant’s current access token to the Realtime client in memory. The refresh token remains in an HttpOnly cookie. Page data, polls and chat continue to use the server and row-level controls.
- Recent messages use a 25-item cursor window, with earlier pages available on demand. Members use initials avatars. System and host authors come from database-checked message kinds. Messages render as text and ordinary members cannot write trusted author kinds.
- Daily prompts follow the server’s five-day schedule. Completion is per member and day. Poll results include option totals and your own vote. An active member can vote once, and voting marks that day’s activity complete.
- Enable Realtime on the hosted Supabase project and disable public channels if the project has no public Realtime features. The migration adds private authorization policies. [Realtime settings](https://supabase.com/docs/guides/realtime/settings)

## Evaluator AI Lab

The lab can reset synthetic plans, set the real server day from 1 through 5 and exercise the fallback without changing environment secrets. A seeded Day 4 poll stays available when Gemini selects no poll. Day 5 presents an optional private connection request and a group reflection. Existing Tables keep their stored welcome as chat history. Regeneration is limited to synthetic demo Tables. [Testing walkthrough](AI_TESTING_GUIDE.md)
