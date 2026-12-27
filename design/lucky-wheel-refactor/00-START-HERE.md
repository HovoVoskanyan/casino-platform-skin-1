# ChoCho Lucky Wheel | Refactor handoff

27 December 2026 · Product, design, engineering and QA · Proposed V2 based on the saved V1

**Unzip first.** Open **START-HERE.html** in a browser for the visual walkthrough, prompt and file links. Everything needed to review the designs is local. This is a build brief with the prior interactive prototype, not a deployed update or the production ChoCho repository.

## If you have five minutes

1. Compare the wheel-first and app-first layouts on page 2 of [the visual guide](ChoCho-Lucky-Wheel-Visual-Guide.pdf). Pick the correct ordering for each campaign, not separate websites.
2. Open [interactive V1](prototype/ChoCho-Lucky-Wheel-v1.html) in a browser. Try Spin for free → close the result → Finish my claim → Register & claim → View my bonuses → choose a game. Restart, then try Install ChoCho → Simulate installation → Open ChoCho. Compare Burgundy and Bright red at the bottom. No account, real spin, installation, or transfer occurs. Refresh resets the demo.
3. Give your developer the **extracted handoff** and access to the actual ChoCho repository. Keep the archive outside the app's public/deploy folder. Start Claude Code in the project repo, give it access to the extracted folder, and paste the [implementation prompt](ChoCho-Claude-Code-Prompt.md). Do not paste the ZIP into source control or give production secrets.
4. Ask for the **audit, working branch, staging screenshots, tests, unresolved decisions and rollback procedure**. Confirm D01-D10 before activating affected features. Use release/QA.csv for evidence. Do not run paid traffic from a mockup.

## Recommended build order

- First simplify the existing wheel page with clear sign-in-first behavior, accurate prizes, working terms and no overlapping footer.
- Integrate the current web app installer as an independent optional action. A dismissal keeps the wheel usable.
- Enable guest-first only once the server can enforce eligibility and reserve, resume, bind and credit the same result once. An unconfirmed result is never shown as a win. Keep the browser route available.
- Validate recovery, claim, live eligible game selection and provider acknowledgment, then roll out behind controls. Compare performance per intent.

## File map

| Folder | Use it for |
| --- | --- |
| design/screens and design/blueprints | 16 pairs of PNG + editable SVG design targets. See Visual-Spec.md and tokens.json for geometry, typography, colors and screen-by-screen notes. |
| product | Flow-and-Rules.md, Decisions.csv with owners, and 39 draft EN / Filipino interface strings. Review the final copy before publication. |
| engineering | Service boundaries, state recovery, PWA behavior, campaign tracking, source references and 17 sample test inputs. Names are proposed contracts, not production endpoints. |
| release | 45 unexecuted QA cases, 20 analytics event definitions and rollout / rollback plan. |
| prototype | Original standalone V1 plus extracted editable source, five WebP assets, local export utility and icon license. Keep an untouched baseline. |
| reference | Two prior video walkthroughs and three earlier visual concepts. Use for comparison only. |

## Which instructions take priority?

Current approved business rules, user eligibility and actual server contracts come first. Next use this handoff's product and engineering specifications. The PDF and SVGs illustrate target layouts. V1 is an interaction reference, not real behavior. The two videos and earlier registration-first stills predate parts of the design. The earlier prototype README explains **editing the demo** only. Do not use its short prototype prompt in place of the new product prompt.

## Verification boundary

The saved V1 bundle matches its archived editable sources. Offline interaction checks cover the scripted win, resume, registration/sign-in preview, install/browser choice, game selection, restart, both button tones and reduced motion. They do not prove live eligibility, payment, PWA support, mobile rendering or production behavior. The new screens are illustrations. Decisions and release checks remain open for your team.
