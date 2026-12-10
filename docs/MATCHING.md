# Overlap matching

Mutuals groups people around shared social context. Scores help form a group with enough conversation starters for each member. They have no scientific relationship-compatibility meaning. Salary, employer prestige, college ranking, caste, religion, and eLitmus assessment records are outside the candidate projection. Group allocation never uses a gender quota, preferred genders, or dating age ranges.

## Eligibility

The weekly cycle opens Monday at 19:00 IST. The queue accepts active opt-ins for the upcoming cycle and allocation runs during its first 24 hours. The database supplies only people in that cycle with a completed adult profile, verified email, current city matching their queue market, participation preferences, and an account in good standing. Members in a group must share a friendship or dating participation mode. A block or report in either direction separates a pair. Reports currently act as separation requests until moderation supports resolution.

The first seat is free. A second seat or overlapping membership requires an unused Extra Table Pass for that member and cycle. Leaving preserves the consumed entitlement and history. The allocator leaves unmatched entries in their cycle and members opt in again for a new week.

## Pair scoring

Weights and cutoffs live in [overlap.ts](../src/lib/matching/overlap.ts).

| Signal | Maximum | Calculation |
| --- | ---: | --- |
| Hometown | 25 | Exact non-empty match after case, Unicode, and whitespace normalization |
| Weekend activities | 25 | Jaccard similarity over normalized, distinct activities |
| Languages | 20 | Jaccard similarity over normalized, distinct languages |
| Graduation year | 15 | Linear decay from full points in the same year to zero at a six-year difference |
| Professional domain | 15 | Jaccard similarity over normalized domain words, excluding common connector words |

Jaccard similarity is the intersection size divided by the union size. Empty sets score zero. The function returns the total, each component, shared interests and languages, and plain-language reasons. The group algorithm considers a pair meaningful at 18 points or more with at least one contextual signal beyond graduation year. Private scoring inputs and explanations stay in the server operation.

## Greedy formation and transaction

1. Partition by normalized city and sort by opt-in time, then stable member ID. Attempt each eligible anchor once in that order.
2. Grow from the anchor using people compatible with every selected member and the group’s common participation mode. Rank a tentative addition by the weakest member’s meaningful edge count, capped at two, followed by graph reach, number of members meeting the two-edge target, weakest mean pair score, and group mean pair score. Queue order breaks exact ties.
3. Accept only a full six-person group whose meaningful-edge graph is connected and gives every member at least two meaningful connections. Remove its members from the run. An anchor that cannot form a full group remains eligible for a later group.
4. Commit using a service-role-only RPC. It locks profile rows in UUID order, verifies the six candidate fingerprints and all hard filters, and inserts the group, seats, and notifications atomically. A canonical cycle-plus-members key makes a repeated operation idempotent. Unique seat, free membership, and pass constraints prevent duplicate claims. A stale candidate snapshot defers the group for a subsequent run.

For city pools of sizes `n_c` and Table size `k = 6`, greedy formation uses `O(sum_c n_c² k³)` scoring work and `O(max_c n_c²)` pair-cache space, plus the input and output rows. Eligibility comparisons also scan exclusion lists. With six seats fixed, scoring is quadratic per city. The algorithm prioritizes waiting time and checks minimum connectivity, but it can leave people unmatched even when a different partition would seat more of them. Concurrent changes during paged reads can postpone some candidates until a retry. Measure city-level batching and operational timing limits before a large rollout.

## Lifecycle and privacy

The scheduled opening is the start of Day 1. Picking opens 96 hours later, and the Table closes at 120 hours. PostgreSQL time governs every write gate. The job reconciles persisted status, while reads and write gates derive phases from the timestamps between runs. A departing member keeps their history entry and loses roster and chat access. Chats remain readable to eligible seated members after close.

Roster projections expose approved fields. The overlap chart includes only activities or languages shared by at least two members who opted in. Individual private connection settlement rechecks reciprocal picks, age and gender preferences, participation and dating intentions, blocks, reports, and whether both people still hold their seats. Phase 3 exposes lifecycle state and the group chat. The selection UI and private-chat unlock flow are scheduled for Phase 4.
