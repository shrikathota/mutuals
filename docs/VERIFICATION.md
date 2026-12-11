# Release verification

## Local commands

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run test:routes
npx playwright install chromium
npm run test:e2e
```

`npm test` includes TypeScript unit tests and SQL integration tests. The SQL suite applies every migration to a disposable PGlite database and exercises application roles, allocation and seat integrity, picks, matches, visibility, checkout, passes, moderation, consent, and demo isolation. HTTP route checks start the production build on loopback. Playwright runs one worker and starts a production server. Select `E2E_CHROME_CHANNEL=chrome` if using installed Google Chrome. Traces and videos are disabled because browser flows handle synthetic credentials and email tokens.

## Full browser profiles

Use **separate disposable local Supabase projects** for `auth` and `demo`. The browser suite only accepts a localhost app and local Supabase endpoints. Build again after switching project. Export values into the command environment before both building and running Playwright.

| Variable | Auth project | Demo project |
| --- | --- | --- |
| `E2E_MODE` | `auth` | `demo` |
| `E2E_BASE_URL`, `NEXT_PUBLIC_APP_URL` | The same explicit localhost origin | The same explicit localhost origin |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Local signup project CLI values | Local demo project CLI values |
| `E2E_MAILPIT_URL` | Its local inbox origin | Unset |
| `MUTUALS_DEMO_MODE` | `false` | `true` |
| `MUTUALS_DEMO_PASSWORD`, `MUTUALS_DEMO_ADMIN_PASSWORD` | Unset | Seeded local credentials |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Blank | Blank for deterministic fallback |

For each project, ensure `supabase/config.toml` in its local work directory sets Auth `site_url` and the additional redirect to the test app origin. Keep Mailpit, Storage and Realtime running. Use the proper scoped project when copying the local settings. Seed the demo project as in the README. After setting the variables run `npm run build`, `npm run test:routes` and `npm run test:e2e`.

The demo suite resets both named Tables, puts the isolated Chennai fixture on Day 4, and creates synthetic commerce records. Use a fresh seed workspace to repeat the full run. For an intentional screenshot capture, set `E2E_SCREENSHOTS_DIR` to a local directory, then review generated images and publish only synthetic, non-sensitive views.

## Integration and release boundaries

On the disposable demo project the following scripts can verify scoped reset, concurrent reciprocal picks, and concurrent claims for an experience's last seat. They change synthetic state.

```powershell
node --env-file=.env.demo.local scripts/check-evaluator-demo.mjs
node --env-file=.env.demo.local scripts/check-private-connections.mjs
node --env-file=.env.demo.local scripts/check-experience-checkout.mjs
```

The test harness uses controlled fixture time or tests allocation transactions directly. Vercel scheduler delivery belongs to the hosted smoke check. The local browser suite checks the deterministic Table Host, while automated host tests validate the Gemini response contract and provider failure handling. A real provider request needs separately configured credentials and consent. [Hosted checklist](DEPLOYMENT.md)

To test a configured provider without sending any member data, optionally run a single generation request containing two fictional labels and counts.

```powershell
node --env-file=.env.local --conditions=react-server --import tsx scripts/check-gemini.ts
```

## Release evidence · 11 December 2026

| Surface | Verified scope |
| --- | --- |
| Authentication and onboarding | Playwright used local Mailpit and Storage for registration, email confirmation, profile completion, draft resume, editing interests, session persistence, logout and password reset. |
| Allocation and confidentiality | Scoring and allocation rules passed unit and SQL tests. With an open-window fixture on actual local PostgreSQL, the production allocator committed six seats, denied an outsider and allocated nothing on retry. |
| Group interaction and connections | Playwright checked a persisted fallback introduction, live group chat, Day 4 participation and poll updates, Day 5 transition, one-sided and reciprocal choices, live private chat, unmatch and block. |
| Commerce and administration | Playwright checked participant-scoped access, moderation, booking confirmation, pass opt-in and the business dashboard. The SQL suite covered pass consumption. |
| Provider | The existing model setting returned HTTP 404. A project-listed Flash model initially rejected the app's deadline. After increasing it to 15 seconds, `gemini-3.8-flash` returned a valid plan using only fictional overlap input. |
| Hosted | Production Vercel, hosted Supabase migrations and hosted scheduler delivery await authenticated deployment. The configured hosted Supabase returned HTTP 401 to a read-only readiness request. |
