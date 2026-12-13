# Mutuals

**Your person is already here.**

I made a rough draft of the [Mutuals product launch video](prod-launch/mutuals-launch.mp4) to show how a Table works, from the first introduction to making plans together.

Mutuals brings six people in the same city together for five days of conversation around things they share. On Day 5, each person decides who they’d like to keep talking to. It’s a way to find friends, meet a date or build a social circle after moving to a new city.

[Try the evaluator demo](#evaluator-demo) · [See the app](#screenshots) · [Run locally](#run-locally)

## Why I built Mutuals

Think about how you met someone you’re close to. Maybe you joined the same football coaching class, sat next to each other at work or kept turning up at a mutual friend’s house. You had a place to meet, a reason to talk and another chance to say hello.

After college, those chances get rarer. A new job can take you to Bengaluru without giving you anyone to spend Sunday with. For some people, the stigma around dating apps and the pressure to judge a profile in seconds make that first step even harder.

Tinder made discovery fast with a swipe. Bumble gave women more control over who starts a conversation. The question behind Mutuals comes a step earlier. **“How do I meet someone naturally in the first place?”**

My hypothesis is that a small group, a shared interest and a few days together can make meeting strangers feel as comfortable as meeting a friend’s friends.

### Who it’s for

The first audience is graduates and young professionals aged 22–30 in Indian metros, starting with Bengaluru. I’m especially interested in people who’ve moved for work, work remotely or in hybrid teams, or find it hard to start a conversation with a stranger. Mutuals is open to adults aged 18 and over.

### How a Table works

1. **Find common ground.** Members share their city, hometown, college, languages and interests. Details like a shared hometown or a Saturday badminton habit give the group a place to start.
2. **Meet five other people.** Members opt into a weekly Table of six. Over five days, they get to know each other through group chat, short activities and polls. One weekly Table is free, subject to seat availability.
3. **Choose who to stay in touch with.** On Day 5, send private requests to up to five Table members. Each accepted or reciprocal request opens its own chat if both members’ connection preferences allow it. The sender gets an acceptance notification. Declines stay private.
4. **Make plans.** Find a café, reserve dinner or book an event together. Verified individuals and organisations can also host their own events.

### How AI helps people talk

- **[AI Table Host](docs/AI_HOST.md)** welcomes the group and guides it from an icebreaker to a shared-interest prompt, storytelling, a poll or activity, and a final reflection. Gemini can select a plan from approved options using shared labels and counts with consent.
- **[Tasha](docs/TASHA.md)** is a private, opt-in AI assistant. Ask for an opener, rethink a reply or plan a first meetup. Tasha uses what you send and limited context from that conversation. It cannot read your Table or private chats or message another member for you.
- **[Meeting planner](docs/AI_RECOMMENDATIONS.md)** gives connected members a shortlist of available restaurants and experiences in their chosen city. Members can ask Gemini to rank the options and decide what to share or book.

### Why I think this can work

**Mutuals gives people time to get to know each other before deciding whether to chat privately.** Someone’s story about their first week in town might spark a conversation that a photo alone never would.

Over time, the local network could become the hardest part to replicate. Active Tables give hosts an audience, and reliable hosts and venues give new connections a reason to meet again. The [business model](docs/BUSINESS_MODEL.md) keeps the first weekly Table free. Mutuals earns a simulated 6% on confirmed hosted ticket sales, 6% on settled restaurant bills before discounts and ₹99 per Extra Table Pass purchased. A request, recommendation or unpaid reservation earns nothing.

### Assumptions to test

| Hypothesis | How I’d test it |
| --- | --- |
| A group makes the first message easier. | Compare the share of members who participate in a Table with the share who start a conversation after connecting. Ask both groups how comfortable they felt. |
| Five days is enough to build familiarity. | Compare participation and self-reported familiarity across three-, five- and seven-day pilots. |
| AI hosting helps more people join in. | Compare the number of distinct contributors per Table with Gemini-selected and fixed activity plans. |
| Members value a second Table at ₹99. | Measure simulated checkout conversion now and validate willingness to pay in a later paid pilot. |
| Restaurants will pay for new customers. | Pilot with local venues and measure completed bills and partner renewals. |
| Connections lead to meetings. | Measure aggregate bookings and reservations after connection, then use voluntary feedback to check whether people met. |

## Evaluator demo

**[mutuals-elitmus.vercel.app](https://mutuals-elitmus.vercel.app/)** · [Evaluator walkthrough](https://mutuals-elitmus.vercel.app/demo) · [Sign in](https://mutuals-elitmus.vercel.app/login)

**Password file for evaluators** — `[INSERT RESTRICTED-ACCESS TEXT FILE LINK HERE]`

Use the pre-created accounts below. The password file has one member password for members and hosts, and a separate administrator password. All accounts are fictional and all checkout is simulated. Use fictional messages only, as other evaluators may use these accounts.

| Sign in as | Email | What to try |
| --- | --- | --- |
| Demo Administrator | `admin@mutuals-demo.example` | Change days, reset a scenario, test Gemini and review revenue |
| Ari · Bengaluru | `seat1@mutuals-demo.example` | Join group chat and send requests |
| Dev · Bengaluru | `seat2@mutuals-demo.example` | Accept Ari’s request and reply privately |
| Ira · Bengaluru | `seat3@mutuals-demo.example` | Test a second connection |
| Anu · Chennai | `seat7@mutuals-demo.example` | Explore a different Table |
| Asha · individual host | `host-individual@mutuals-demo.example` | Create and publish an event |
| Weekend Wanderers Collective | `host-club@mutuals-demo.example` | Explore organisation hosting |

### Walk through five days in minutes

1. **Use separate sessions.** Sign in as the administrator in one browser profile and Ari in another. Keep the administrator on [the demo page](https://mutuals-elitmus.vercel.app/demo). As Ari, open [My Table](https://mutuals-elitmus.vercel.app/dashboard/table) and enter the Bengaluru group chat. Use another profile for Dev or sign out of Ari’s session and switch accounts.
2. **Choose a day.** On the administrator’s Bengaluru card, click any day and refresh Ari’s chat. Moving between days preserves messages, votes and connections. If a previous run is complete, expand **Regenerate or reset → Reset scenario**. This clears the selected Table’s shared progress, including connections. Reopen it from My Table after the reset.
3. **Try the Host.** On Day 1, read the welcome and answer the icebreaker. On Days 2 and 3, compare the shared-interest and storytelling prompts. On Day 4, cast a vote and check the tally from Dev’s session. On Day 5, read the reflection and open **Send connection requests**.
4. **Make two connections.** As Ari, select Dev and Ira together and send. A pending request opens no chat. Sign in as each recipient and accept in [Connections](https://mutuals-elitmus.vercel.app/dashboard/connections). Return as Ari to see two separate conversations.
5. **Plan a meetup.** In either private chat, open **View meeting suggestions**. Choose a city and review the listings. With at least two eligible options, select **Allow optional ranking**, then **Rank with Gemini**. The source label distinguishes local results from fresh or cached Gemini rankings. Try booking an experience or reserving a restaurant.

### More to try

- **[Tasha](https://mutuals-elitmus.vercel.app/dashboard/tasha)** — As a member, review the notice and allow Gemini. Start a new conversation with “Our Table loves filter coffee. How do I break the ice?” Follow up with “Make it shorter and more playful.”
- **[Hosting](https://mutuals-elitmus.vercel.app/host)** — Sign in as Asha or the club. Publish an event with a future date, price and capacity. Switch to a member account and find it in [Experiences](https://mutuals-elitmus.vercel.app/dashboard/experiences). Book a seat and check the confirmation.
- **[Business dashboard](https://mutuals-elitmus.vercel.app/admin)** — As administrator, compare gross sales, host payouts and simulated platform revenue. Change ticket conversion, dining bills and pass sales in the monthly simulator.
- **[AI Lab](https://mutuals-elitmus.vercel.app/admin/ai-lab)** — Run **Test Gemini connection** as administrator. To try a Gemini-selected Host plan, have two members of the same Table enable both overlap-sharing settings in Settings. Then choose **Regenerate or reset → Regenerate welcome and activities** and check the source label. Regeneration replaces activities and votes. See the [AI testing guide](docs/AI_TESTING_GUIDE.md) for fallback and consent tests.

## Screenshots

### Home

The home page introduces the five-day Table and shows how to try the evaluator demo.

![Mutuals home page with the tagline and six people around a Table](docs/screenshots/landing.png)

### Tasha AI

A fictional conversation in the real Tasha interface shows how a member can refine a first message with a follow-up question.

![Tasha helping a member write a playful opener about filter coffee](docs/screenshots/tasha.png)

[Chennai Table overview](docs/screenshots/table.png) · [Simulated business dashboard](docs/screenshots/business.png)

## Architecture and stack

| Layer | Implementation |
| --- | --- |
| Web app | Next.js 16 App Router, React 19 and strict TypeScript. Tailwind CSS 4, shadcn-style primitives, Lucide, React Hook Form, Zod and Recharts. |
| Identity and data | Supabase Auth with server-side sessions, PostgreSQL row-level security, private photo Storage and authorised Realtime Broadcast. |
| Table allocation | Scheduled Vercel job, TypeScript overlap scoring and transactional PostgreSQL functions that recheck eligibility, capacity and pass use. |
| AI | Server-only Google Gen AI SDK. The Host stores validated plans, Tasha streams replies and the meeting planner validates rankings against available inventory. |
| Quality | ESLint, TypeScript, Node’s test runner with tsx, PGlite migration tests and Playwright browser tests. |

```mermaid
flowchart TD
    User[Member, host or administrator] --> App[Next.js on Vercel]
    App --> Auth[Supabase Auth]
    App --> Storage[Private Storage]
    App --> DB[(PostgreSQL with RLS and scoped functions)]
    DB --> RT[Private Realtime notices]
    RT --> User
    Cron[Scheduled allocation] --> Allocator[Eligibility and weighted grouping]
    Allocator --> DB
    App --> AI[Server-side AI services]
    AI --> Gemini[Gemini]
    AI --> DB
```

**Matching today.** The allocator filters by city, eligibility, participation preferences and safety rules. It scores hometown and weekend activities at up to 25 points each, languages at 20, and graduation year and professional domain at 15 each. It checks that every member has meaningful connections within the proposed six. Gemini has no role in assigning seats. [Matching algorithm](docs/MATCHING.md)

**Privacy and consistency.** Database policies and scoped functions restrict access by owner, participant or role. Transactions protect seat assignment, bookings and connection creation. Realtime sends change notices so clients can fetch authorised updates. Private request decisions stay out of AI inputs and Realtime. [Architecture](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md) · [Privacy design](docs/PRIVACY_DESIGN.md)

## Run locally

Use Node.js 22 or newer and npm. Run these PowerShell commands from the repository root. Docker is needed for the local Supabase stack. If you already have a dedicated hosted Supabase project with the migrations applied, skip the three Supabase CLI commands and use its keys.

```powershell
npm ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npx supabase@3.5.0 start
npx supabase@3.5.0 migration up
npx supabase@3.5.0 status
```

Set the following values in the ignored `.env.local` file. Keep privileged keys and demo passwords out of Git and browser code.

| Variables | What to set |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | API URL and publishable or legacy anon key from the same project |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` for development. Match the Supabase Auth site URL and redirect settings. |
| `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` | Server-only service key for privileged operations and a separate secret for scheduled jobs |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TASHA_MODEL` | Server API key and model for live AI. Leave the Tasha override blank to use the shared model. |
| `TASHA_HOURLY_LIMIT`, `TASHA_MAX_OUTPUT_TOKENS`, `TASHA_TIMEOUT_MS` | Defaults of 20 attempts per hour, 900 output tokens and 45,000 ms |
| `MUTUALS_DEMO_MODE` | Keep `false` for normal sign-up. Use `true` only with an isolated demo database. |
| `MUTUALS_SUPPORT_EMAIL` | Optional contact address |

```powershell
npm run dev
```

Open [localhost:3000](http://localhost:3000). Local Supabase provides [Studio](http://127.0.0.1:54323) and [Mailpit](http://127.0.0.1:54324) for verification and recovery emails. Restart Next.js after editing [environment settings](.env.example).

### Seed a disposable demo project

1. Start with an empty, dedicated Supabase project. Apply the migrations, then run [the demo enable SQL](supabase/demo/enable.sql) in its SQL editor **before creating any users**.
2. Set `MUTUALS_DEMO_MODE=true` and the project’s service key. In your private seeding environment set distinct `MUTUALS_DEMO_PASSWORD` and `MUTUALS_DEMO_ADMIN_PASSWORD` values, each at least 12 characters and at most 72 bytes.
3. Run the seeder and restart the app.

```powershell
node --env-file=.env.local scripts/seed-demo.mjs
```

Visit [the local demo](http://localhost:3000/demo). The seed includes Bengaluru and Chennai Tables, two queued members, an administrator, two hosts and sample activity. Re-running preserves existing passwords unless you explicitly pass `--rotate-passwords`. Use the [credentials template](docs/DEMO_CREDENTIALS.example.md) to prepare the restricted evaluator file.

## Tests

Run these from the repository root after installing dependencies and configuring the environment. Set the PowerShell demo flag to match `.env.local` before building. The route checker reads the shell environment directly.

```powershell
$env:MUTUALS_DEMO_MODE = "false"  # Use "true" for the isolated evaluator workspace
npm run lint
npm run typecheck
npm test
npm run build
npm run test:routes
npx playwright install chromium
npm run test:e2e
```

- **Unit and database tests** apply migrations to disposable PGlite and cover matching, all five demo days, consent, private requests, AI behaviour, permissions and simulated purchases. They require no live Gemini calls.
- **Route and browser checks** use the production build. Playwright defaults to public pages and protected redirects on `http://localhost:3050`. To use installed Chrome, set `$env:E2E_CHROME_CHANNEL="chrome"`.
- **Full browser flows** require separate disposable local Supabase projects. Follow the [verification guide](docs/VERIFICATION.md) to export the environment for `E2E_MODE=auth` or `E2E_MODE=demo` and rebuild. The demo suite resets both Tables and creates booking records. Keep it away from the shared evaluator deployment.
- **Live provider checks** use fictional prompts and consume Gemini quota. With server credentials configured, follow the [AI testing guide](docs/AI_TESTING_GUIDE.md) or run the individual scripts below.

```powershell
node --env-file=.env.local --conditions=react-server --import tsx scripts/check-gemini.ts
node --env-file=.env.local --conditions=react-server --import tsx scripts/check-tasha.ts
node --env-file=.env.local --conditions=react-server --import tsx scripts/check-meeting-gemini.ts
```

## Known limitations

- **Tasha has no independent content moderation layer around Gemini calls.** The app gives Gemini safety instructions, handles provider refusals, checks consent and limits request frequency, context, output length and time. It does not independently screen prompts or filter streamed replies for harmful content. Responses can be inaccurate or inappropriate.
- **AI availability varies.** Tasha requires a working provider. The Host and planner can use local alternatives when consent, configuration or provider availability prevents a Gemini call.
- **The demo is shared and synthetic.** Other evaluators may have changed a Table. Events can expire or sell out. Bookings, payments, commissions and revenue are simulated.
- **Eligibility and safety need further validation.** Age is self-reported. Email verification checks inbox access. A public pilot needs stronger age assurance, venue checks and operational support for reports and incidents.
- **Tables depend on local participation.** A seat requires six eligible people in a city. Buying a pass gives an additional allocation opportunity without guaranteeing a seat.

## Future expansion

1. **Hybrid Table matching.** Test a machine-learning model alongside the existing weighted score. Keep eligibility, safety and consent checks mandatory. Compare group participation, wait times and member feedback against the current algorithm.
2. **Referral rewards.** Give members points when a referred friend joins and participates. Test redemption for Extra Table Passes and cap repeat rewards to discourage spam.
3. **Personalised recommendations.** With explicit opt-in, learn from stated preferences, activity participation and voluntary feedback to improve future Tables. Exclude private messages and connection decisions. Give members control over personalisation.
4. **Product and pricing experiments.** Use feedback from city pilots to prioritise new features. Test a subscription for additional Tables or special experiences if repeat demand supports it, while keeping one weekly Table free.

## Development and assets

Codex assisted with code, migrations, tests and documentation. See the [build log](docs/BUILD_LOG.md) and [founder assignment draft](docs/SUBMISSION.md). The six-person illustration is original inline SVG. The interface uses Fraunces and DM Sans through Fontsource, Lucide icons and synthetic member initials.
