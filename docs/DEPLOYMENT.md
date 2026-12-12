# Vercel release runbook

The repository is public on GitHub. The release was verified locally on 11 December 2026. Vercel CLI reported a signed-out session. The configured hosted Supabase rejected the read-only readiness check with HTTP 401, so its migration and fixture status could not be verified. Sign in to Vercel and select a Supabase project you can administer. Record the actual Production URL after deployment and verify it from a signed-out browser.

## 1. Prepare a dedicated Supabase project

1. Create a separate Supabase project for evaluation. Save the database password in your password manager. An evaluator project accepts only the seeded fictional accounts.
2. Apply and verify the tracked migrations from the repository root.

   ```powershell
   npx supabase@3.5.0 login
   npx supabase@3.5.0 link --project-ref YOUR_PROJECT_REF
   npx supabase@3.5.0 db push --remote
   npx supabase@3.5.0 migration list --remote
   ```

3. In that project's SQL editor, run [enable.sql](../supabase/demo/enable.sql). A real-user project must stay separate and must never run this SQL or the evaluator seeder.
4. Verify that Storage shows the private `profile-photos` and `host-proofs` buckets, each with the 2 MB limit and the JPEG, PNG and WebP allowlist created by the migrations. Keep Realtime enabled. Turn **Allow public access** off in Realtime settings. Keep `private_picks` and chat tables out of the Postgres Changes publication. The app uses private Broadcast policies created by the migrations. [Supabase Realtime settings](https://supabase.com/docs/guides/realtime/settings)

## 2. Import the GitHub repository into Vercel

1. Sign in to Vercel and import `shrikathota/mutuals`. Use the repository root, Next.js preset, and Node.js 22.x. Keep the install and build commands at the detected defaults, or set them to `npm ci` and `npm run build`. Use `main` as the Production Branch. [Vercel deployment guide](https://vercel.com/docs/deployments)
2. Set Production environment variables. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from Supabase Connect and API Keys. Set `NEXT_PUBLIC_APP_URL` to the canonical Vercel Production HTTPS origin, without a path. If the first import creates the origin before you can set it, set it after import and redeploy.
3. Set `SUPABASE_SERVICE_ROLE_KEY` to the server-only role key and generate a distinct `CRON_SECRET`. Set `MUTUALS_DEMO_MODE=true` only for this isolated deployment. The passwords used by the seeder belong in the deployer's ignored local seeder environment. The deployed application needs only the standard runtime variables. [Vercel environment variables](https://vercel.com/docs/environment-variables)
4. Optional provider setup uses server-only `GEMINI_API_KEY` and `GEMINI_MODEL`. Choose a model that supports structured JSON for the project. A live check passed with `gemini-3.8-flash` using the configured key and only fictional overlaps. Leave both unset to use the tested local Table Host. [Table Host configuration](AI_HOST.md)
5. Save the Production variables and redeploy the commit. Confirm that Production Deployment Protection allows a signed-out evaluator to open the public landing page. Keep any previews with a different origin or dataset separately configured and protected.

## 3. Set Auth URLs and seed

- In **Authentication → URL Configuration**, set both Site URL and an allowed redirect to the exact canonical origin. The app passes this origin as `redirectTo`. Copy [confirmation.html](../supabase/templates/confirmation.html) into **Confirm signup** and [recovery.html](../supabase/templates/recovery.html) into **Reset password**. Keep email confirmation enabled and set the password minimum to 12. A normal signup deployment needs custom SMTP and a deliverable test inbox. Seeded evaluator accounts are already confirmed. [Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls) · [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- Create an ignored local `.env.demo.local` based on [the environment template](../.env.example). Point it at the hosted demo project and include the two distinct synthetic passwords. Run `node --env-file=.env.demo.local scripts/seed-demo.mjs`. It also creates the two demo hosts and attaches the fictional events to them; rerunning it on an existing demo project is safe. Distribute the evaluator URL and passwords privately using [the template](DEMO_CREDENTIALS.example.md).
- Confirm the daily `13:30 UTC` cron for `/api/jobs/tables`. Its authenticated request reconciles lifecycle. The normal project uses a 24-hour allocation window starting Monday at 19:00 IST. The demo project uses operator-controlled synthetic Tables. [Vercel Cron Jobs](https://vercel.com/docs/cron-jobs)

## 4. Verify the actual live release

1. Confirm the Vercel deployment shows the intended Git commit and its Production alias. Open that HTTPS URL in a clean browser.
2. From the repository root run `node scripts/check-live.mjs https://YOUR_ACTUAL_PRODUCTION_HOST`. This read-only check verifies public pages and signed-out access guards.
3. Open `/demo` as the Demo Administrator, reset Bengaluru if needed, and advance it to Day 5. In separate contexts, sign in as Ari and Dev. Verify an unmatched choice stays private, reciprocate, then exchange a live private message. Open the Chennai Table as Anu and confirm the daily activity and group chat load.
4. Confirm an experience booking through simulation, verify the displayed reference, and check the simulated dashboard totals as the administrator. Verify an ordinary member is denied the moderation route.
5. If an optional live Gemini model is configured, use a fresh Table with separate provider consent from at least two members and check the stored host provenance. For a non-demo signup deployment, verify email confirmation and recovery with a real test inbox in that environment.
6. Record the observed URL, Git commit, fixture mode, and any failed or skipped checks. For rollback use the previous Vercel Production deployment and confirm migration compatibility before restoring an older application.
