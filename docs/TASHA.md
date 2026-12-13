# Tasha

Tasha is a free private Gemini chat for verified, onboarded adult members. Open **Dashboard → Tasha**, review the processing notice, and explicitly opt in. Each chat has a private title and message history. You can stop a reply, retry it, copy it, rename or delete a conversation, clear history, or withdraw consent.

Gemini receives only the message submitted to Tasha and up to six completed exchanges from that same chat. The server bounds earlier user messages to 1,200 characters and replies to 1,600. It never retrieves group or private chat transcripts, member profiles, account data, connection decisions, or reports for Tasha. Use fictional examples for demonstrations and avoid pasting other people’s personal information. Tasha cannot send messages or act for you.

The authenticated route streams plain text through NDJSON. PostgreSQL admits one in-flight reply per member and meters provider attempts by hour. Retries reuse the original request ID. A completed request can replay its persisted reply, and an interrupted reply cannot overwrite a newer attempt. Only a service-role function can commit assistant messages. Private chat text stays outside analytics, Realtime, and application logs.

Withdrawal stops new requests and discards replies from active claims. It cannot retract content already submitted to the provider. History remains available until removed, and account deletion cascades from Supabase Auth. **Settings → Export my data** includes Tasha messages. See [Security](SECURITY.md).

Set `GEMINI_API_KEY` and `GEMINI_MODEL` on the server. Optional `GEMINI_TASHA_MODEL` overrides the shared model. `TASHA_HOURLY_LIMIT`, `TASHA_MAX_OUTPUT_TOKENS`, and `TASHA_TIMEOUT_MS` default to 20 attempts, 900 tokens, and 45 seconds. User messages are capped at 2,000 characters, and the UI opens with up to 80 recent messages per chat. An unavailable provider produces an explicit error and retry state. Tasha has no simulated answer mode.
