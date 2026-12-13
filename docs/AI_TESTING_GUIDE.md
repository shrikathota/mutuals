# Evaluator AI testing guide

## Prepare an isolated workspace

1. Follow [local setup](../README.md#run-locally). Apply every migration in order, including `20261213110000_connection_requests.sql`, `20261213120000_tasha.sql`, `20261213121000_meeting_planner.sql`, and `20261213122000_ai_lab.sql`. For a dedicated hosted demo project, run `npx supabase@3.5.0 login`, `npx supabase@3.5.0 link --project-ref YOUR_DEMO_PROJECT_REF`, then `npx supabase@3.5.0 db push`.
2. Use a disposable Supabase project. Run [demo enable SQL](../supabase/demo/enable.sql) before creating accounts. Set `MUTUALS_DEMO_MODE=true`, the public Supabase URL and anon key, the correct app origin, and the server-only `SUPABASE_SERVICE_ROLE_KEY`. In your local or private environment set distinct `MUTUALS_DEMO_PASSWORD` and `MUTUALS_DEMO_ADMIN_PASSWORD`, each at least 12 characters. Run `node --env-file=.env.local scripts/seed-demo.mjs`. Use the [demo credentials template](DEMO_CREDENTIALS.example.md).
3. Set server-only `GEMINI_API_KEY` and `GEMINI_MODEL`. If required set `GEMINI_TASHA_MODEL` separately. Restart the server after editing configuration. Never place these values in browser configuration.
4. Sign in as the demo administrator in one browser session. Open `/admin/ai-lab` and click **Test Gemini connection**. Check the reported live response, latency and last success. The diagnostic sends a harmless greeting and shows only a safe error category if it fails. Optionally run `node --env-file=.env.local --conditions=react-server --import tsx scripts/check-gemini.ts` from the repository.
5. Sign in as two members of the same city Table in distinct browser profiles, alongside the admin session. The lab’s Table chat links are for the member sessions.

Optional live provider checks use only fictional examples. These run separately from the normal automated tests. If the configured model returns HTTP 404, choose a model available to your Gemini project and run the checks again.

```powershell
node --env-file=.env.local --conditions=react-server --import tsx scripts/check-gemini.ts
node --env-file=.env.local --conditions=react-server --import tsx scripts/check-tasha.ts
node --env-file=.env.local --conditions=react-server --import tsx scripts/check-meeting-gemini.ts
```

## Table Host and group chat

Use the day buttons on `/demo` or `/admin/ai-lab` in the administrator session. Refresh the member chat after each change. Jumping between days preserves previous interactions. Expand **Regenerate or reset** to replace the Host plan or start a clean scenario. After a full reset, reopen the new Table from My Table.

1. Prepare a synthetic Table. In at least two member sessions open **Settings**, allow overlap display and optional Gemini processing for the Table Host, and save. The seeded members have approved shared activities and languages.
2. In AI Lab choose **Day 1**, then **Regenerate welcome and activities**. Open the normal member Table chat, verify a visibly identified Host welcome and opening question, refresh twice and confirm there is only one welcome. Post a group reply and mark Day 1 participated.
3. Choose **Day 2** and refresh the member page. Compare the common-ground prompt with Day 1. Respond or mark participation. Repeat on **Day 3** with the storytelling prompt. Open the activity history to see completion.
4. Choose **Day 4**. Both members can vote in the seeded poll. Check that a second vote by the same member is unavailable and that the other session receives the updated aggregate.
5. Choose **Day 5**. Check the reflection and private request prompt. Verify the group chat never shows who requested whom.
6. Click **Test fallback** and refresh both views. The lab labels a deterministic fallback or cached Gemini-selected plan. Fallback still uses approved local copy and keeps the demo poll.

## Tasha

1. In a member session open **Tasha**, review the Google processing notice, opt in and start a conversation.
2. Send “Help me plan a fictional first coffee meetup.” Confirm text arrives progressively. Follow with “Make the opener more playful” and verify the reply uses the current chat context.
3. Try a multiline message with Shift+Enter. Click **Stop generating** during a reply and retry it. Refresh and verify the completed messages remain.
4. Copy a reply, rename the chat, start a second conversation, and verify separate history. In the other member session opening the first chat’s URL should show only that member’s own chat list.
5. Withdraw consent. Confirm sending is disabled. Use **Download account data** in Settings, then delete one chat and clear all remaining history.
6. To test rate and provider failures on a local demo only, restart with `TASHA_HOURLY_LIMIT=1` and use a fresh member; the second provider attempt in the hour should be limited. To test missing configuration, restart with blank Gemini variables. To test provider failure, use a deliberately nonexistent Tasha model, send once, then restore the known-good model and retry the same message. Do not change production credentials.

## Connections and meeting suggestions

For two connections, select Dev and Ira together as Ari on Day 5. Sign in as each recipient separately and accept in Connections. Check that Ari has two separate conversations and open **View meeting suggestions** in each. Gemini ranking requires at least two eligible options.

1. Set Day 5. Member A sends a request to Member B. Before acceptance, confirm there is no meeting notification or private planner for the pair.
2. Member B can decline to test the silent outcome. Reset the synthetic Table to repeat. For an incompatible scenario use the normal profile/preferences editor to give the two synthetic members incompatible connection modes or age ranges before attempting a request, then restore agreement. For reciprocity, have both members select each other through the normal Day 5 screen.
3. For acceptance, have B accept A’s request. Check **Dashboard → Notifications** in both sessions. Each should have one meeting suggestion notification. Check **Maybe later** and **Dismiss**. The planner remains available from the private chat. Refresh and verify no duplicate notice.
4. Start in a seeded city and confirm available restaurants and events link to actual demo listings. Change each member’s proposed city independently to test disagreement, then explicitly save the same city in both sessions. Select a city without fixtures to verify the empty state.
5. Opt into optional ranking and click **Rank with Gemini**. Confirm the selected items remain the same eligible listings. Refresh to see the cached ranking. Withdraw consent and check the local source label. To test provider failure locally, use a nonexistent shared model and request Gemini ranking in a fresh eligible scenario.
6. Save and remove a suggestion. Click **Share in chat**, confirm, and check the normal private feed. Reserve a restaurant or book an experience through its existing simulated workflow. Block or unmatch and verify the planner and matching notification become inaccessible.
7. In the demo operator session choose **Reset scenario** to rebuild only that synthetic Table. This may change its Table ID and clears its demo relationships; it leaves unrelated Tables and Tasha conversations alone. Use Tasha’s **Clear history** separately.
