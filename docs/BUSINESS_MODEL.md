# Business model

## Segment and value proposition

Start with adults from the 2020–2023 graduating batches who have moved to a new city for work or want to build a local circle. A small, time-bounded Table gives them a reason to talk and a group to meet offline. Weekly Tables, group chat, mutual picks, and private conversations remain free.

Acquire the first cohorts through explicit opt-in invitations, alumni and community newsletters, professional interest groups, and member referrals. Any recruitment-network invitation must respect the original consent and offer a fresh opt-in. Mutuals does not import assessment or candidate records.

## Cold start and city rollout

Begin in Bengaluru with one weekly cohort and a limited number of low-capacity coffee or board game events. Concentrate opt-ins around the weekly opening so Tables reach six eligible people with useful overlaps. Open Chennai, Hyderabad, and Pune separately when each city can sustain enough compatible opt-ins and local moderation coverage. Adapt formats to local interests and languages. Measure queue wait and fill by city before expanding. The marketplace's eight seeded events are fictional examples for those four cities.

## MVP offer

| Offer | Price | MVP behavior |
| --- | --- | --- |
| Weekly Table | Free | One free Table per member per cycle, subject to an eligible seat. |
| Extra Table Pass | ₹99 | Simulated purchase for one extra seat in the selected weekly cycle, subject to availability. Each purchase contributes ₹99 to simulated platform revenue. |
| Hosted event ticket | ₹49–5,000, set by the host | Simulated booking at the host's price, with seat availability and a booking confirmation. Mutuals mixers sit at ₹199–299. |
| Host platform fee | 6% of tickets actually sold | `HOST_FEE_RATE` in `src/lib/hosting/fees.ts`. Applied to confirmed tickets on verified hosts' events, never to unsold capacity. Hosts keep the remaining 94%. |
| Restaurant reservation | Free to reserve | Members reserve a table at a partner restaurant or café and settle the bill through Mutuals with a simulated payment. They get 10% off the whole bill, funded by the restaurant. |
| Dining commission | 6% of the full bill | Paid by the restaurant on bills settled through a Mutuals reservation. Rates in `src/lib/dining/rates.ts` and `mutuals_private.dining_amounts()`. Example: a ₹1,840 bill costs the member ₹1,656, and Mutuals earns ₹110.40. |

### Hosts

Verified clubs, brands and individual members host events. Organisation accounts sign up with a confirmed work email, then submit an official social link and one to three past-event proofs (links or screenshots). Individual members submit the address where they will host. An administrator approves or rejects each request with a reason. Only approved hosts can publish events. Example: 10 tickets at ₹200 is ₹2,000 maximum gross. If all sell, Mutuals keeps ₹120 and the host ₹1,880. If 4 sell, the fee is ₹48.

The mock checkout uses the server's offer price in paise. Each member books their own seat. A Table invitation starts a discussion and reserves no capacity. A cycle-bound pass grants one optional additional allocation, after a separate queue opt-in and the same matching and safety checks as the free seat. Real payment collection and partner settlement are outside this phase.

## Simulated revenue

- **Gross booking value** is the sum of confirmed ticket prices. Cancelled bookings are excluded.
- **Hosted ticket sales** is the sum of confirmed ticket prices on verified hosts' events. **Host fee revenue** equals hosted ticket sales × 6%, and **host payouts** are the remainder. **Dining commission** is 6% of paid restaurant bills; reservations without a paid bill earn nothing. The restaurant funds the 10% member discount.
- The monthly simulator estimates active users as eligible audience × opt-in rate × active user rate. It assumes one hosted ticket per converting active user at the average ticket price.
- **Platform revenue** adds ticket commissions, dining commissions and ₹99 per purchased Extra Table Pass. The first weekly Table is free. Count each pass once at checkout, regardless of queue or allocation status.
- The dashboard reports cumulative simulated activity. The monthly simulator takes independent counts for settled bills and pass sales, both initially zero. Dining commission is calculated per average bill before discounts. Ten ₹249 tickets at 6% yield ₹149.40 for Mutuals and ₹2,340.60 for hosts. The simulator estimates revenue only.

## Validation plan

| Question | Metric |
| --- | --- |
| Can an opt-in audience reach a Table? | Eligible onboarding completions and weekly allocation rate among eligible entrants. |
| Does the group experience sustain interest? | Share of seated members who participate, participation across days, and return rate in the next eligible cycle. |
| Does a Table lead to individual conversations? | Track aggregate created mutual matches and engagement. Do not measure unilateral picks. |
| Where might members pay? | Use confirmed simulated bookings and pass purchases as workflow checks. Validate willingness to pay in a separately consented real pilot. |
| Can local operations scale? | Mixer seat fill, event-level operating costs, and moderation workload. For any future partner pilot, model venue fees and contribution margin separately from demo data. |

The admin dashboard reads actual product records from its own workspace. Weekly active means a distinct account with a queue opt-in, onboarding completion, recorded Table participation, or simulated checkout in the past seven days. Participation rate is the share of seated memberships with at least one member message, poll vote, or activity mark. The funnel counts unique accounts across registration, completed profiles, queue or seat, seated, and participated stages. Collect qualitative feedback on safety, willingness to attend, and value before testing paid conversion. Compare wait time, participation, and event fill across cohorts before opening a new city.

## AI features

Tasha and meeting recommendations are free for the MVP. A displayed recommendation, saved suggestion or click contributes zero financial value. Existing simulated totals use confirmed event ticket commissions at 6%, settled restaurant commissions at 6% of the bill before the restaurant-funded 10% member discount, and completed ₹99 Extra Table Pass purchases. The planner reuses the existing checkout and does not change those calculations.
