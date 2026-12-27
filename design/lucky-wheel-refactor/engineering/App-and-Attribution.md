# App installation, attribution and measurement

## Installation is independent of play

1. Locate the existing PWA manifest, identity, start URL, service-worker scope, icon assets, install service and any standalone routing. Preserve its install identity, compatible updates and existing users' home destination. Confirm that any “open the wheel” wording matches the actual start route. Avoid changing the global app start URL just for an ad.
2. On browsers supporting beforeinstallprompt, listen early in the existing app shell. Retain the event only in memory, prevent the browser's default UI only when deliberately replacing it, and call prompt() at most once from a user tap. Clear the consumed handle. On dismissal, return to the same landing or credited reward and avoid repeat prompting. Track a prompt choice separately from an observed installation or standalone launch.
3. For Safari on iPhone, show the verified device instructions (Share → Add to Home Screen → Open as Web App when shown → Add). In an embedded browser without install capability, explain how to open the system browser and provide Continue in browser. No forced redirect or imitation OS dialog. For a platform with no supported path, hide install or provide useful help. Do not advertise a store download.
4. In standalone, suppress redundant install UI; support a normal route if open-app routing is unverified. Never infer successful installation from an absent prompt. Keep safe insets and back navigation working. Re-read actual server status on return. A visitor can finish a claim in the original browser. An installed context may require login again. Do not move a private guest token through a deep link.
5. Cache only versioned public assets under the app’s existing strategy. Auth, guest reservations, reward history and draw/claim endpoints must not be served from a stale service-worker response. Offline state offers a safe retry after reconnect; no synthetic draw or background replay. Test upgrade and rollback with an in-progress claim and ensure a reload never discards that claim.

## Campaign routing

Keep the current canonical wheel route and approved referral attribution. Example presentation intents, NOT verified production URLs: /lucky-wheel?intent=wheel and /lucky-wheel?intent=app. Resolve only allowlisted values; default to wheel. Show the same offer to reviewers and visitors. Do not change eligibility on the basis of ad intent. Prefer a direct same-brand destination. If a referral handler is necessary, confirm the actual destination, preserve intent and consented attribution and avoid arbitrary redirect targets.

### Optional PropellerAds pilot only

The working referral from prior planning was **https://chocho.club/r/fguca2pn**. Its active status, ownership, campaign association and final landing have NOT been checked here. Do not launch or access as a test from this package. First verify with the campaign owner using their test tools.

- Important spelling: PropellerAds documents the literal click macro `${SUBID}`. A previous draft lacked the dollar sign. Candidate field in the network's **target URL editor**: `?subid=${SUBID}` (or `&subid=${SUBID}` if an existing query is present). Confirm against the actual account template. Do not interpolate it via a shell or JavaScript string. After a valid test click, the website should receive a concrete token, never literal braces. Do not forward empty or unexpanded values to a callback.
- With approved consent/storage, attach the valid click to a first-party session and bind to the correct account upon actual new registration. Establish the attribution model, validity period and overwrite policy before implementation. A sign-in, returning app launch or repeated visit must not create a new registration. If attribution is lost, do not invent a match and do not interfere with rewards.
- Proposed mapping: primary conversion = new registration; secondary = first settled qualifying deposit (FTD). The account may encode the primary as default/no goal parameter rather than explicit goal=1. Confirm whether to omit it. Verify goal=2 and the real callback scheme in the partner dashboard with the manager before enabling. No real network URL or credentials belong in the client. A wheel win or install is not a deposit.
- Send only the confirmed, permitted network events from the existing server integration. Deduplicate by partner, event type and stable business event ID; use a transactional outbox or equivalent, bounded retry and delivery reconciliation. Confirm how the network handles duplicate or ambiguous responses. Keep raw click IDs in restricted storage only. Do not pass bonus amounts, personal details, balance, game history, claim IDs or raw identifiers through frontend analytics.
- Use a sandbox campaign and synthetic server fixtures: verify click capture through the referral, registration once, login zero, pending/failed deposit zero, first settled conversion once, repeated callback zero extra. Confirm dashboard attribution. No new pixel or network integrations unless approved. For other platforms, never reuse this partner's macro or goal definitions.

## What to measure

Keep the first dashboard first-party and aggregate; Events.csv gives canonical definitions. Define a deduped visit and cohort window in advance. Count by campaign intent, device family and build version. Separate anonymous visitors and existing accounts. Report the attribution coverage next to any conversion rate.

| Metric | Numerator / denominator | Guardrail |
| --- | --- | --- |
| Guest registration rate | New confirmed accounts / eligible signed-out landing visits | Separate returning sign-ins; compare same acquisition mix. |
| Spin resolution | Distinct terminal draw results / distinct accepted draw requests | Show unresolved count and latency separately. Include misses. |
| Guest claim completion | Distinct credited guest awards / distinct guest reservations | Segment expired, restricted, conflicted and processing. |
| Provider readiness | Distinct assignments ready / confirmed title assignments | Track p95 and oldest pending; avoid right-censoring recent requests. |
| Supported install acceptance | Accepted native choices / actual native prompts shown | Separate manual help, observed install, later standalone open. |
| Optional paid CPA | Valid campaign cost / unique attributed qualifying FTDs | N/A for zero conversions; reconcile to settlement, never use deposit attempts. |

## Technical references

- [web.dev: Customize the installation flow](https://web.dev/articles/customize-install) - prompt lifecycle and install event.
- [MDN: beforeinstallprompt](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event) - capability detection; avoid promising universal support.
- [Apple: Turn a website into an app in Safari on iPhone](https://support.apple.com/en-gb/guide/iphone/iphea86e5236/27/ios/27) - manual steps; exact labels vary by OS.
- [PropellerAds: S2S tracking](https://help.propellerads.com/en/articles/1954809-how-to-integrate-propellerads-s2s-conversion-tracking) - target token and multilevel conversions; confirm final setup in the actual dashboard.

These references explain platform capabilities, not ChoCho's current deployment. No network requests or spend are needed to review the bundled V1.
