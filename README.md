# Mutuals

**Strangers with something in common.**

Mutuals is the eLitmus Software Developer startup founder assignment. It brings six young professionals together in a weekly Table based on shared interests and experiences. Over five days, members get to know each other through group conversation and activities. On Day 5, a private chat can open when two members select each other and meet each other's connection preferences.

## Project status

Phase 7 adds scoped safety reporting, a moderation queue, consent history and account export, and a guided evaluator demo with two isolated synthetic Tables.

| Document | Purpose |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Permanent contributor and Codex instructions |
| [Product](docs/PRODUCT.md) | User journeys, product rules, and demo walkthrough |
| [Architecture](docs/ARCHITECTURE.md) | Stack, data model, transaction boundaries, and implementation plan |
| [Overlap matching](docs/MATCHING.md) | Eligibility, scoring, greedy formation, and lifecycle |
| [Table Host and live interactions](docs/AI_HOST.md) | Gemini configuration, consent, fallback, and private Realtime |
| [Security](docs/SECURITY.md) | Authorization, sensitive data, isolation, and abuse controls |
| [Privacy design](docs/PRIVACY_DESIGN.md) | Data minimization, separation from recruiting, and proposed Indian data protection readiness |
| [Business model](docs/BUSINESS_MODEL.md) | Pricing, simulated checkout, and measurement |
| [Build log](docs/BUILD_LOG.md) | Completed work, verification, and known limitations |
| [Environment template](.env.example) | Public configuration and server-only placeholders |

## Run locally

Use Node.js 22 or later, npm, and a running Docker-compatible container engine for local Supabase. The commands below use Supabase CLI 3.5.0. Run them from the repository root in PowerShell.

```powershell
npm ci
npx supabase@3.5.0 start
npx supabase@3.5.0 migration up
Copy-Item .env.example .env.local
npx supabase@3.5.0 status
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` from the local CLI output. Use the local publishable or legacy `anon` API key. Leave `NEXT_PUBLIC_APP_URL` at `http://localhost:3000`. Run `npm run dev` and open [Mutuals](http://localhost:3000). View verification and recovery mail in the local [Mailpit inbox](http://127.0.0.1:54324). The landing page and offline checks also work without Supabase settings.

## Configure a hosted Supabase project

1. In the [Supabase dashboard](https://supabase.com/dashboard), select **New project**, pick an organization and region, and save the generated database password in your password manager. Use a dedicated demo project. Provision a different project for any real pilot.
2. Copy the project reference from the dashboard URL. Run the following from the repository root as a project owner or developer with migration access. Enter the database password if prompted.

   ```powershell
   npx supabase@3.5.0 login
   npx supabase@3.5.0 link --project-ref YOUR_PROJECT_REF
   npx supabase@3.5.0 db push --remote
   npx supabase@3.5.0 migration list --remote
   ```

3. Open **Project Settings → API Keys**. Set `NEXT_PUBLIC_SUPABASE_URL` to the project URL shown in **Connect** and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the project's publishable key or legacy `anon` key. Set `NEXT_PUBLIC_APP_URL` to the application origin, for example `https://your-mutuals-domain.example`. Configure these variables for each Vercel environment and rebuild it. Preview URLs and any synthetic data should use the isolated demo project.
4. Under **Authentication → Sign In / Providers**, enable the email provider and **Confirm email**, and set the minimum password length to 12. Under **Authentication → URL Configuration**, set **Site URL** to the application origin and add that exact origin to **Redirect URLs**. If this project also serves local development, add `http://localhost:3000`.
5. Under **Authentication → Email Templates**, copy [confirmation.html](supabase/templates/confirmation.html) into **Confirm signup** and [recovery.html](supabase/templates/recovery.html) into **Reset password**. The templates use the allowed redirect origin and send the recipient to the app's confirmation screen. For external recipients, configure a custom SMTP provider and use email settings that preserve the template link.

The Phase 2 migration provisions the private `profile-photos` bucket and its access policies. Keep Storage and Realtime enabled in the local stack. Set the server-only `SUPABASE_SERVICE_ROLE_KEY` from the project's **API Keys** page (or from local CLI status for a local test) to enable password-confirmed account deletion, scheduled allocation and persisted host plans. Set `MUTUALS_SUPPORT_EMAIL` to your real support inbox if one is available. Set `GEMINI_API_KEY` and `GEMINI_MODEL` for the optional provider. [Supabase CLI guide](https://supabase.com/docs/guides/local-development/cli/getting-started) · [Supabase password-auth guide](https://supabase.com/docs/guides/auth/passwords)

## Verification

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:routes
```

Unit tests exercise input validation and account redirects. SQL tests apply the versioned migrations to an isolated PostgreSQL instance via PGlite and check RLS and constraints with synthetic records. The route check starts the built app on an available loopback port and tests signed-out routes.

With a configured Supabase project, register a synthetic account, open its verification email, and confirm the link. Check that `/dashboard` redirects the new account to `/onboarding` and that `/admin` sends an ordinary member to the restricted page. Refresh to check session persistence, then sign out. Request a reset link while signed out, continue from the email, change the password, and sign in with the new password. To verify the admin route locally, use the SQL editor as a database operator and grant an existing verified synthetic account the role with `insert into public.user_roles (user_id, role) values ('YOUR_AUTH_USER_UUID', 'admin');`.

For a Phase 2 smoke test, upload a test JPEG, PNG or WebP under 2 MB, save a partial profile, and reload to resume. Verify that a date of birth under 18 is rejected, then complete all four steps and record both consents. Join the weekly queue, edit an interest and a connection preference, and reload to verify both. Test account deletion with a disposable local account and the local deletion key configured.

## Visual assets

The six-person Table illustration is original inline SVG. The UI uses the existing open-source DM Sans and Fraunces fonts from Fontsource and Lucide icons. It uses no stock photos or third-party portrait illustrations.

## Scheduled Tables

Apply the Phase 3 migrations to the intended Supabase project. Set `SUPABASE_SERVICE_ROLE_KEY` and a generated `CRON_SECRET` in the deployment's server environment. The Vercel configuration calls `/api/jobs/tables` daily at 13:30 UTC. It reconciles phases on each run and allocates during the 24 hours starting Monday at 19:00 IST. An operator can retry the same route inside the window with the `Authorization: Bearer …` header. Keep the secret out of URLs and logs. [Vercel Cron Jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs)

## Evaluator demo

1. Create a **separate, empty** Supabase project. Apply the tracked migrations. Run [enable.sql](supabase/demo/enable.sql) as a database operator in that project only.
2. Point an isolated environment file or deployment at the demo project. Set `MUTUALS_DEMO_MODE=true`, its server-only service role key, and distinct synthetic values for `MUTUALS_DEMO_PASSWORD` and `MUTUALS_DEMO_ADMIN_PASSWORD`. Each password needs at least 12 characters and at most 72 bytes. Configure the app Auth URL as above.
3. Run `node --env-file=.env.local scripts/seed-demo.mjs`. Use [the private credentials template](docs/DEMO_CREDENTIALS.example.md) to share the login details out of band. The seed creates twelve seated members, two queued members, a separate evaluator administrator, fictional conversations, activities and bookings. It preserves progress on rerun. Add `--rotate-passwords` when you explicitly want to replace the demo credentials.
4. Open `/demo` and sign in as the Demo Administrator to advance the Bengaluru Table to Day 5. In separate browser profiles follow the on-page steps as Demo Users A and B. Demo User C opens the Chennai Table and can try the marketplace. The administrator can reset one Table from `/demo` without resetting the other Table, accounts, or bookings.
5. To verify concurrent reciprocal submissions on fresh seats 3 and 4, run `node --env-file=.env.local scripts/check-private-connections.mjs` against the disposable seeded project. The check creates a synthetic match and closes it with a block. Reset the Bengaluru scenario to rerun it.
6. Run `node --env-file=.env.local scripts/check-evaluator-demo.mjs` to verify role separation and scenario reset against a disposable dataset. It resets the Bengaluru Table and checks that Chennai and seeded bookings remain intact.

Apply `20261210100900_private_picks.sql` and `20261210101000_private_conversations.sql` before deploying Phase 5. In the Supabase Realtime settings, turn off **Allow public access**. No additional credentials are required for the Phase 5 member flows. [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)

## Experiences and business dashboard

Apply the three Phase 6 migrations with the same hosted or local migration steps above. Rerun the demo seeder in the isolated synthetic workspace to add eight fictional experiences in Bengaluru, Chennai, Hyderabad, and Pune. Existing fixture bookings are preserved on rerun. Use a fresh demo project to restart the sample event calendar after it expires.

Open **Experiences** to filter the catalog, share an event with an open Table, and confirm a simulated ticket. Open **My Table → Extra Table Pass** to purchase a simulated pass for the upcoming cycle and opt in separately. The weekly seat remains free. Demo allocation is controlled by the synthetic fixture, while scheduled allocation in a normal workspace consumes passes only after matching.

The separate Demo Administrator can open `/admin` and `/admin/moderation`. The optional business assumptions in [.env.example](.env.example) initialize the economics simulator and commission rate. Financial figures are simulated.

On a disposable seeded project, run `node --env-file=.env.local scripts/check-experience-checkout.mjs` to test two authenticated checkouts competing for one seat. The check sets the fictional tech mixer's capacity to one and creates a synthetic booking.
