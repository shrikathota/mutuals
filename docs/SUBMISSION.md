# eLitmus submission draft

## 1. What is your go-to-market and scaling strategy?

I would start with one Bengaluru cohort of adults from recent graduating batches who moved for work or want a broader local circle. A scheduled weekly Table concentrates demand and gives the group five days to get to know one another. I would test opt-in invitations through alumni and professional communities, then measure queue fill, activity participation, and repeat opt-in. The assignment's eLitmus audience is a possible invitation channel. Anyone joining would create a separate account and give fresh consent.

I would open Chennai, Hyderabad, and Pune individually once each city can sustain a healthy queue and local safety coverage. The present city fixtures are fictional and show how the product could work there. They do not measure traction.

## 2. How do you plan on monetizing the app?

One weekly Table and the core social experience remain free. The MVP simulates a ₹99 Extra Table Pass and ₹199–299 mixer tickets. A pass provides another matching opportunity and is used only when an eligible extra seat is committed. Verified clubs, brands and members host events; Mutuals takes a 6% fee on tickets actually sold, and the dashboard reports that fee as platform revenue. Gross ticket value and platform revenue are distinct.

Venue commissions and sponsorship are future hypotheses. I would validate willingness to pay, venue interest, per-event costs and operating load before integrating a payment provider. The simulator models possible contribution margin and break-even without using the synthetic checkout figures as evidence of revenue.

## 3. What are your hypotheses and assumptions?

| Hypothesis | How I would test it |
| --- | --- |
| A group of six with specific shared interests or backgrounds makes it easier to start a conversation. | Compare activity participation and repeat queue opt-in across eligible cohorts with different overlap patterns. |
| A fixed weekly start can concentrate enough same-city demand to fill useful Tables. | Measure wait, eligible seats, and unfilled demand per cycle before opening another city. |
| Private reciprocal choices make it easier to keep talking by mutual consent. | Measure aggregate mutual connections and subsequent conversation activity while keeping one-sided choices private. |
| Some members will buy an optional extra seat or an offline ticket. | Test willingness to pay in a consented pilot. Track real bookings, venue economics, moderation cost, and repeat attendance before drawing revenue conclusions. |

The MVP assumes email access and self-reported age for initial eligibility. A pilot would need further safety and legal review. The current checkout, venues, operator budgets and booking revenue are simulated or hypothetical.

## 4. Give a brief breakdown of your journey in making the application

- **10 December 2026.** Established the product and data design, built Auth and onboarding, and implemented deterministic grouping and the weekly Table lifecycle. Added the Table Host with a local fallback, group chat and activities, private picks and reciprocal messaging.
- **11 December 2026.** Added simulated ticket and pass checkout, business analytics and the economics simulator. Added moderation, consent history, export and a separate synthetic evaluator workspace with a resettable walkthrough. Prepared the release test suite, setup docs and submission material.

I used Codex to assist implementation, testing and documentation. The repository records the actual checks and phase boundaries. Hosted verification and live Gemini checks are recorded separately from the local tests. [Build log](BUILD_LOG.md) · [Release runbook](DEPLOYMENT.md)
