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
| Private picks and matching | Use owner-scoped policies. Publish no pick rows, signals, or counts through Realtime, host prompts, or analytics. Recheck reciprocity, compatibility, blocks, and eligibility in trusted settlement. Return only the resulting match to its participants. |
| Private chat | Check both participant membership and current access for every read, write, and subscription. Revoke access when either participant blocks the other or becomes ineligible. |
| Photos | Use a private bucket with owner-scoped uploads. Enforce size, supported image types, and generated object paths. Authorize peers before issuing short-lived signed URLs. |
| Commerce and operations | Scope orders and bookings to their owners. Restrict operator views to authorized roles and aggregate reporting where practical. Protect scheduled endpoints with a server-held secret. Restrict sensitive database functions through grants and review any elevated execution context. |

## AI and abuse prevention

- Keep the Gemini API key and any Supabase secret key server-side. Treat member-submitted text and model output as untrusted. Send approved overlap labels to the model and exclude raw biographies, private picks, relationship preferences, and messages. Validate model output and render it safely.
- Provide block and report actions before operating with real users. Rate-limit chat, uploads, and AI generation. Record operational events needed for moderation while minimizing personal content.
- Test direct access and subscribed access as a member, an unrelated authenticated user, and a signed-out user. Include cross-Table identifiers, expired windows, unilateral picks, incompatible reciprocal picks, blocked pairs, and concurrent retries.
