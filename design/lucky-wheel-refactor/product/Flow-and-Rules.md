# Product brief | One daily wheel, two ways in

**Recommended first release:** simplify the current /lucky-wheel route and integrate the existing install feature. Keep sign-in before the draw until the server can lawfully and reliably retain a guest result. Move to guest-first only after the gates in Decisions.csv pass. Do not add a separate redirect page.

## What changes for customers

| Current reference / issue | Target | Observable success |
| --- | --- | --- |
| The prior signed-out flow put sign-in between Spin and the result. | A supported guest sees a real result first; otherwise the button clearly says “Sign in to spin”. | Visitors know what the first tap does and what is required to claim. |
| A web app campaign can lead to a page without an obvious install action. | App-first shows Install ChoCho at the top and the wheel below. | Dismissing installation leaves a working browser flow. |
| The old desktop hero used little of its width; bottom navigation could cover rules. | Compact mobile stack and a two-column wide layout. | Actions, conditions, support and rules stay reachable at small sizes. |
| Lost result, account setup and provider wait are easy to confuse. | Persist the draw, restore after auth, show credit and provider status separately. | A retry checks the original transaction; support can locate it. |
| Earlier art included inactive outcomes. | Display only presently possible outcomes on the playable wheel. | Every indicated prize corresponds to a permitted result. |

These observations refer to earlier ChoCho materials and a prior signed-out review, not a fresh production inspection. Reconfirm the route, current navigation, live configuration, mobile PWA and approved terms in the repository and staging.

## Release requirements and acceptance

**E1. Entry.** One transparent offer; two orderings. Wheel campaign or unknown intent: Spin first, install shortcut secondary. App campaign: Install first, browser spin directly below. Existing app: hide redundant install. Same brand, terms, odds, route and rewards for both. Link directly when possible. No forced download, redirect on a miss, repeated install prompts or implied install reward. Preserve existing account support, restrictions and approvals.

**E2. Eligibility before play.** The working offer is one free spin per day, resetting at midnight in Asia/Manila; no deposit or install is needed to spin. Confirm these statements against live configuration before publishing. Show that a guest must register or sign in to claim, any verification, material limits and time constraints before the draw. Retain approved age, geography, account and responsible-play checks. When prerequisites cannot be satisfied anonymously, use the sign-in-first route. Do not guess a restricted user's status or present unavailable prizes as attainable. If a current bonus blocks cash-like bonus money, use an approved server variant or disable entry with a reason; do not redistribute that weight on the client.

**E3. One action.** Both the visual wheel and Spin button share a single pending request. Prevent new gestures during it. On success the returned segment stops under the top pointer. On an unknown result show Check result, not Spin again. If the account used today's spin, show the recorded result if appropriate and next reset. An expired or already processed result cannot produce another reward.

**E4. Guest outcome.** A completed no-prize draw shows Done and the next opportunity, with no registration. A prize is only shown as reserved once durably held. Present the amount, type, claim requirement and actual deadline if applicable. Close returns to Finish my claim. Register is primary, existing sign-in easy to find. Cancel, bad OTP, forgot password and return from interruption must restore the same permitted reservation. Never promise cross-device recovery of an unbound guest ticket.

**E5. Identity and credit.** Verify account eligibility and daily entitlement before binding and crediting exactly once. The server resolves existing claims and collisions; the user sees clear outcomes. A signed-in eligible user skips the register screen; respect the existing automatic or manual claim model. If approval is pending show pending; no false green checkmark. Unknown status survives restart. Use a support reference, not an internal token.

**E6. Use the reward.** Credited free spins: open My Bonuses, choose exactly one currently eligible game for the entire award and confirm the title and count before committing. No eligible games: retain the credit, explain, offer refresh and support. Show provider pending separately. Only on provider confirmation open the selected game. Tell users to open in Play for Real where required and reopen if the balance has not updated. Use the previously communicated 10-minute estimate only when confirmed for that provider; otherwise give a status and support link. A support request must never require a deposit. Bonus money: explain use, expiry, applicable wagering and withdrawal restrictions; no game chooser. A reward may exist alongside tomorrow’s spin; track each separately.

**E7. Install/return.** Keep install optional on entry and after a confirmed reward. Do not interrupt registration or a pending result with an install prompt. When installed context is separate, ask the player to sign in to retrieve an already bound award. Warn an anonymous visitor to finish the claim in their original browser rather than promising automatic migration.

## Product owner handoff

- Product and campaign: confirm current offer language, paid destination, eligibility and jurisdiction with responsible owners. The sample wheel, estimated time and example games are not live configuration.
- Engineering: demonstrate the existing install and claim paths; surface any missing API and test the fallback first.
- Design and support: review all 16 frames plus localized copy. Keep help available even if a user cannot pass sign-in. Capture only a safe reference, general device/browser, game title and local time for investigation.
- QA and analytics: attach observed evidence to the release files. No production launch is implied by completion of this brief.
