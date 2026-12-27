# Implementation contract | Adapt to the actual ChoCho stack

These are **logical operations**, not discovered endpoints or schema changes. Map them to the existing services. Do not create parallel accounts, a second random draw engine or a shadow wallet. Use the existing transactional boundaries, database constraints, campaign manager and business rules. No production source was bundled.

## 1. Module seams

| Responsibility | Owns | Never owns |
| --- | --- | --- |
| Landing shell | First action, header, responsive layout, optional install, rules | Eligibility, payout |
| Wheel state coordinator | Resolving, lifecycle, resume, single pending intent, UI focus | Choosing outcomes or changing odds |
| Renderer | Pinned segment order, fixed pointer, readable labels, reduced motion | Randomness, claim validity |
| Eligibility + spin service | Server time, day, eligible config snapshot, result, reservation | Client-provided amount or outcome |
| Return + authentication | First-party continuation, login, registration, checks | Client-side guest-to-user transfer |
| Bonus service | Binding, eligibility reconciliation, durable receipt, wallet history | Provider credit guesses |
| Game activation | Eligible catalog, one title, idempotent grant, reconciliation | Marking a timeout as ready |
| Analytics adapter | Approved, deduped state changes and consent | Delivery of rewards |

## 2. Logical operations

| Operation | Input | Authoritative reply / recovery |
| --- | --- | --- |
| ReadContext | Session, placement and allowed presentation intent | Server time, Manila business day, next reset, eligibility state and reason, active result/credit, version and ordered eligible segments. Restore before showing a CTA. |
| RequestDraw | Authenticated or permitted guest context, config version, opaque intent key | Persisted spin reference, day, segment ID, outcome and reservation or credit status. No result requested from the client. If stale and uncommitted, fetch a fresh context and request a new user decision. |
| ResolveDraw | Same principal and original intent or bound reference | Original result or explicit not-started, pending, unknown, expired. Read path only. A missing response is not permission to reroll. |
| BeginAuth / Resume | Existing internal route and server-bound continuation | After real sign-in, verify principal, reservation, jurisdiction, expiry and history. No arbitrary redirect target. |
| Claim | Bound result + idempotency key + current session | Processing, rejected with safe reason, expired, already credited to this account, or final receipt. A repeat returns the same receipt. |
| ReadAward / ListGames | Owned credit reference | Amount/type, restrictions, expiry, latest provider status, eligible game IDs and availability version. |
| AssignGame | Award, eligible game ID, version, assignment key | Reject changed or unsupported selections before commitment. Otherwise persist a single assignment. Same request returns current status. |
| ReadDelivery | Authenticated assignment reference | Processing, ready, failed with remediation, or under reconciliation. Open game only through the existing launch flow. |

For guests, authorize every action by its bound session, not by the visible reference. Use expiring opaque continuation handles. Do not put credentials, identity details or redeemable tickets in ad URLs, local storage, logs, analytics or app shortcuts. Validate session changes, object ownership and CSRF with the existing controls. Enforce rate and eligibility checks on the server. Do not add device fingerprinting to approximate identity.

## 3. State model

Separate four dimensions; installing is a presentation context, not a stage of claim.

| Dimension | Allowed progression | On re-entry |
| --- | --- | --- |
| Daily entitlement | loading → sign-in required / eligible / restricted / already used → request pending → no prize or prize | Resolve the last server state, then display the next lawful action. |
| Prize | held → auth if required → verifying → credited / declined / expired / processing | Show Finish my claim, pending, or My Bonuses as appropriate. |
| Free-spin delivery | unassigned → chosen locally → assigning → pending → ready / support needed | Preserve committed selection; never resubmit on mount. |
| Installation | browser / prompt ready / help / dismissed / installed signal / standalone | Recheck capabilities and account context; never assume browser storage transfers. |

A no-prize result has no claim. Bonus money has no game assignment. A signed-in automatic credit may bypass held and verifying. An already credited but unassigned award remains reachable after the next day begins.

## 4. Invariants and edge cases

1. **One entitlement.** Compute campaign day on the server using Asia/Manila, not the phone. Enforce the current policy atomically for each canonical subject/day, even if two request keys differ. For signed-in play lock or conditionally insert a unique entitlement per account/day/rule scope. Commit result, source config and claim state together. Enforce unique request keys per principal and operation with a payload match; repeats replay, mismatched payloads conflict.
2. **Guest limitation.** A cookie cannot establish that two anonymous browsers belong to one player. If unique entitlement or pre-play controls cannot be enforced, use sign-in first. Where explicitly allowed, keep one durable server reservation per verified guest context, with a disclosed claim policy. On binding, serialize on the account/day, check guest ownership, prior signed-in spins (including misses), unexpired hold, current restrictions and the approved collision policy. Never allow picking the best of multiple guest attempts. If the policy cannot prevent that, disable guest draws. Do not bind a result to a second account. Never expose another account’s history.
3. **Midnight.** Record the accepted business day with the draw. Do not recompute the day on a retry or move the draw to the next day at claim. Resolve an older open hold separately from a new entitlement. Product must approve whether a hold survives reset and the claim deadline; the earlier limit wins only if the policy says so. Tests must cover the boundary on both sides and a stale local clock. A deadline display is informative; server status decides.
4. **Prize integrity.** Use the effective server configuration, including game availability and active-bonus exclusions. Do not silently redistribute weights, change amounts, invent odds or show zero-probability awards as attainable. If the approved list cannot be represented, block entry and resolve configuration. Match by unique segment ID and version; a mismatched or missing slice goes to status reconciliation, not the nearest label. Never re-run randomness on a presentation error. Separate currency amounts from spin counts.
5. **Credit and provider grant.** Enforce one ledger credit per source result and one committed assignment per eligible award. A safe design uses a transaction for the receipt and outbox, unique reference and an idempotent worker. If a service is external, a queued request is only pending until its acknowledgement. Persist provider request ID, reconcile uncertain responses against the existing grant, dedupe callbacks and ignore status regressions. If idempotency or reconciliation is unavailable, route uncertain grants to operations; never blindly retry. A definite pre-commit rejection may restore the chooser. Never auto-switch games.
6. **Recovery.** On reload, back-forward restore, foreground, pending auth or lost response, resolve the same record before showing actions. Bind resume to the original session and a safe internal destination. Closing a view, installing, timeouts, service-worker updates or offline replay do not cancel, re-create or confirm rewards. Don't queue draws offline. Expired sessions prompt real auth when safe. Avoid exposing prior account details after logout.
7. **Data handling.** Use the minimum fields already approved. Keep test fixtures out of runtime bundles and telemetry. Use safe support references, never raw click/claim tokens. No plaintext session logs, auth screens in recordings, or contact information in bug reports.

## 5. Failure mapping

| Condition | Response | Customer action |
| --- | --- | --- |
| Ineligible, account restricted or unverified | Approved reason and next step without disclosing sensitive flags | Existing verification/help if permitted |
| Daily limit reached | Already used, next reset and any existing award | View my bonuses or finish claim |
| Draw result uncertain | Lock new draw and read status with bounded backoff | Check result |
| Confirmed miss | Final; no signup sheet | Done |
| Configuration mismatch | Restore committed outcome as text, reconcile version | Check status; no redraw |
| Auth interrupted or invalid OTP | Keep unexpired reservation; do not claim | Retry / back to prize |
| Claim expired or conflicts | Confirm final status; separate from a credited award | Check next spin / support |
| Receipt pending or service down | Pending with retryable read action | Check status |
| Catalog empty | Keep credited spins in My Bonuses | Refresh list / support |
| Provider grant pending beyond approved interval | Show pending status, safe reference and help | Get help |
| App/browser context different | Do not copy unbound credentials | Return to original browser or sign in for a bound reward |

See examples/scenarios.json for deterministic UI-test inputs only. The design and fixtures do not set live prize configuration or retention durations.
