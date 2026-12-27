# Release and operating plan

**Status: handoff, not deployed.** The QA sheet is a plan, not evidence. Open decisions are tracked in product/Decisions.csv. Roll out each feature independently. Do not ship any demo logic.

## Staged work

| Phase | Owner | Deliver and show | Gate before expanding |
| --- | --- | --- | --- |
| 0. Inventory | Tech lead + product | Source paths, current mobile/desktop captures, existing wheel contract, restrictions, manifest, old metrics | Business rules and permissions confirmed; no destructive migrations |
| 1. Layout | Frontend + design | Mobile / desktop layout with existing sign-in-first behavior, working rules, accessible states, confirmed CTA copy | Layout and authentication test cases pass; default-off flag deployable |
| 2. Install | Web platform | Real optional prompt, manual fallback, standalone restore, opt-out | Devices tested; no existing scope regression or changed entitlement |
| 3. Guest | Backend + compliance | Reservation, identity binding, durable history, idempotency and midnight policy | Approval plus race, fraud, restriction, lost response and expiry cases pass; otherwise stay on sign-in first |
| 4. Fulfillment | Bonus operations + QA | Both prize types, no-prize, eligible games, confirmed grant and support path | Reconcile sample draws, award receipts and provider acknowledgements |
| 5. Release | Product + QA + engineering | Evidence, dashboards, support script, tested rollback and approved campaign mapping | All applicable P0 and P1 cases pass or feature stays disabled; no known integrity issue |

**Suggested gates** (use existing names where possible): layout, optional installation, guest draw, outbound attribution. Default off. Enable in staging with isolated synthetic fixtures. Test the signed-in flow before guest mode. Move to an internal cohort, then a small approved traffic cohort, then broader rollout only after explicit owner review. Keep the same cohort in each comparison. Do not launch paid traffic or change live settings from this package.

## Abort and rollback

- Any duplicate credit, blocked-account bypass, impossible displayed award, wrong pointer outcome, account leak or lost committed reservation: stop new exposure immediately. Pause affected campaign traffic through authorized operations. Keep support and reconciliation available.
- Compare failures, auth completion, provider pending age, page speed, support rate and postback validity to the documented baseline. Set team-owned numeric alert thresholds before release. Investigate anomalous drift before expansion.
- Disable the affected entry feature first. Roll back new draws to sign-in-first or close entry if the underlying engine is affected. Retain read / resume / claim / grant reconciliation for previously accepted results. Keep compatible API versions until all outstanding awards resolve. No blind resends, reversed settlements, deletion or clearing sessions to “reset”.
- Restore the previous asset version and verify no service-worker cache serves conflicting code. Verify one signed-in journey, one pending guest resume and one provider status check. Reconcile aggregate draw, reservation, wallet and delivery counts with owners. Record cause, impacted window and outcome before re-enabling.

## Measurement plan

Baseline by comparable source, device, eligibility and auth state before the change. Wheel campaigns: primary measure is new confirmed registrations per eligible signed-out visit; monitor claim completion and unresolved results. App campaigns: observed standalone launches and supported native acceptance are separate measures. Track unknowns explicitly. Do not compare these different audiences as if layout alone caused a change.

If testing a bright-red spin button, change only that color against the burgundy control with stable allocation. Keep terms, price, odds, outcome and audience fixed. Agree sample size, decision window and safety cutoffs first. No production color switch. Never use a forced winner to improve metrics.

### Historical paid pilot notes / verify before use

Working plan from prior discussions: Philippines, Android, PropellerAds Onclick / SmartCPM. USD 300 cap over five days at USD 60 per day; proposed max bid USD 1.80 and frequency 3 per 24 hours. Avoid routine tuning in the first three days unless faults or safety concerns arise. Prior CPA objective of at most USD 5 per first qualifying deposit equates to 60 at full spend; it is not a prediction. Reconfirm all settings, permissions, destination, tracking and spend authority separately. Not part of coding or release authorization.
