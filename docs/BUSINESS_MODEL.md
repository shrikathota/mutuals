# Business model

## MVP offer

| Offer | Price | MVP behavior |
| --- | --- | --- |
| Weekly Table | Free | One free Table per member per cycle, subject to an eligible seat. |
| Extra Table Pass | ₹99 | Simulated purchase for one extra seat in the selected weekly cycle, subject to availability. |
| Offline mixer ticket | ₹199–299 | Simulated booking at the listed event price, with seat availability and a booking confirmation. |
| Venue commissions | Future partnership pricing | Explore a commission on bookings referred to a venue. |
| Sponsored venue partnerships | Future negotiated pricing | Explore clearly labeled venue sponsorships. |

Use a first-party simulated checkout that displays the offer, price, and confirmation. Collect no card, bank, or UPI details. Derive prices from trusted server-side offers, store integer minor currency units, and make retries idempotent. Show simulated orders and gross booking value with explicit simulation labels. Revenue and payment settlement are outside the MVP.

## Signals to measure

| Question | Metric |
| --- | --- |
| Can an opt-in audience reach a Table? | Eligible onboarding completions and weekly allocation rate among eligible entrants. |
| Does the group experience sustain interest? | Share of seated members who participate, participation across days, and return rate in the next eligible cycle. |
| Does a Table lead to individual conversations? | Aggregate share of seated members who receive at least one mutual match, with low-volume segments suppressed. Avoid analytics derived from individually identifiable picks. |
| Where might members pay? | Simulated Extra Table Pass and mixer checkout completion rates, with denominators based on eligible checkout starts. Interpret them as demo funnel activity. |
| Can local operations scale? | Mixer seat fill, event-level operating costs, and moderation workload. For any future partner pilot, model venue fees and contribution margin separately from demo data. |
