# Visual direction | From campaign to confirmed delivery

Design targets, not live screenshots. The original interactive V1 demonstrates the app-first winning path; the targets also show a wheel-first entry and required failure paths. Use the design for hierarchy; use the server for all money, results, dates, restrictions and game names.

## Layout and interaction

- **Mobile:** 390 × 722 design frames, supplied at 2× in PNG. Use full width, 20–24 px side padding (14–16 px at 320). Do not give the page a fixed height. Allow natural scroll and zoom. At 390 × 720 show both relevant actions without scrolling when possible. At 320 × 568 prioritize the promised action and its conditions, then let the other content scroll. Aim for 48–52 px primary buttons and at least 44 × 44 px touch areas, including the prize close control.
- **Wheel first:** one short header (brand and sign-in), headline and eligibility line, wheel, burgundy action, claim condition, compact install, rules and help. On shorter screens move the claim condition above the button if needed. App first uses the install module instead of another marketing header. Use a plain link to sign in. Keep a single route and avoid blocking overlays.
- **Below the hero:** How it works, eligibility and limits, next reset time, actual reward terms, help. Preserve applicable business, legal and account controls. Reserve space for any persistent navigation plus the safe area. Avoid the earlier collision between bottom navigation and the rules. Don't duplicate the landing header under the site header.
- **Desktop:** 1280 × 906 reference at 1.5× PNG. Center the hero within about 1168 px. At roughly 900 px content width use two columns with readable text first and a 360–440 px dial second. Collapse earlier if translating or enlarging text needs space. Never stretch a tiny phone mockup into a desktop site.
- **Typography:** use the existing product sans-serif; frames use Inter with sans-serif fallback. H1 28–32 px bold, desktop 48–54 px; content 14–16 px; support 13–14 px; CTA 16–17 px bold. Wrap Filipino labels; do not compress the dial until it becomes unreadable. Keep visible focus, sufficient contrast and a complete text version of outcomes and terms.
- **Visual assets:** ../prototype/source/assets/ contains the transparent ChoCho mark, web app icon, wheel plate, winning tiger and pointer. Use mark centered, not the app icon. Do not stretch. The WebP icon is a comp asset, not an approved replacement for production manifest icons. SVGs include their own images and editable text. Open with Inter installed; check letter spacing after import. Supplied art is for the ChoCho project.

## Wheel geometry

The V1 wheel is 246 px in its 370 px panel. Target mobile range 232–278 px at ordinary font settings. Fixed pointer at 12 o’clock; centered badge 22% of diameter. Labels sit at 29.65% of diameter away from center. Keep text upright as the segments move. Use one accessible Spin action; if the wheel is also clickable, send both to the same lock and request. Keep the result accessible as text outside the dial. A screen reader should hear one result, not rotating numbers.

Eight-slice reference, clockwise from the top divider: 5 free spins / ₱20 bonus / no prize / 10 free spins / ₱50 bonus / 25 free spins / no prize / ₱500 bonus. These are **examples**, not approved live weights or prizes. For a live no-prize wedge prefer “No prize” over “Try again” if the latter implies an immediate retry. Replace or render the plate dynamically for a different count. Never cover a disabled prize with a live-looking label.

For N equal sectors starting with a boundary at 12, clockwise center angle in degrees is (i + 0.5) × 360 / N, zero based. Final clockwise orientation is (360 - center) mod 360. V1 index 5 gives 112.5°; no-prize index 6 gives 67.5°. With unequal sectors use each actual returned midpoint. Always resolve by segment ID and immutable configuration version, never by matching a label. Unit test every distinct ID and direction. The pointer reports the result; geometry never selects a prize. Clarify probabilities per the approved rules; do not imply equal odds by design where misleading.

Animate only a known outcome, or use a neutral waiting state first. V1 uses about 2.53 seconds plus a 270 ms reveal; these are style references, not deadlines. No forced near-miss. No movement or confetti under reduced motion. Abort visual timers on leave, not server transactions. Trap focus only inside a real modal, handle Escape and put focus back on the resume action. Avoid shifting or covering controls when the keyboard opens.

## Styling

Gold is for install at app entry and for the next claim action after an award. Burgundy is for spinning. Bright red is an optional one-variable test; no public color picker. Use tokens.json as design references, not a replacement theme. Keep decorative lights behind the wheel and the tiger celebration for confirmed reservations or credits. Outcome, timing and restriction messages must also use words.

## Frame index

### 01 · Wheel first | Daily spin ad

[PNG](screens/01-wheel-first.png) · [Editable SVG](blueprints/01-wheel-first.svg)

Make the burgundy spin action the first decision. The compact install link is optional. Show the account requirement before a guest taps. Real eligibility first. Suppress install when already running standalone. Show rules and the local reset below the hero.

### 02 · App first | Web app ad

[PNG](screens/02-app-first.png) · [Editable SVG](blueprints/02-app-first.svg)

Give the gold install action the first row. Keep the same wheel, spin eligibility and browser path on the page. If native install is unavailable, offer instructions only when useful. Never force an install before spin or claim.

### 03 · Prize reserved | Guest win

[PNG](screens/03-prize.png) · [Editable SVG](blueprints/03-prize.svg)

Show the server’s exact result and a Register & claim action. Existing members can sign in. Closing returns to a saved result. The timer is not a credit. Display the real expiry in Manila time when present. A signed-in eligible player skips guest registration.

### 04 · Resume a claim | Close or return

[PNG](screens/04-resume.png) · [Editable SVG](blueprints/04-resume.svg)

Close dismisses the celebration, not the prize. Finish my claim returns to the same reservation, including after a refresh on the same session. Recheck status first. If expired or already credited, use the matching state. Never offer a replacement spin on close.

### 05 · Account and return | Existing authentication

[PNG](screens/05-account.png) · [Editable SVG](blueprints/05-account.svg)

Keep the prize summary above the real sign-up form. Switching to sign-in, verification or recovery retains the return path. Use the project’s real fields, terms and verification. Do not collect information in a copy of the preview form.

### 06 · Reward claimed | Ledger confirmation

[PNG](screens/06-claimed.png) · [Editable SVG](blueprints/06-claimed.svg)

Only after the server records the reward, lead with View my bonuses. Install is secondary and always optional. A signed-in user can reach this screen directly if the credit is confirmed. Do not infer success from sign-in.

### 07 · One game | Free spins

[PNG](screens/07-games.png) · [Editable SVG](blueprints/07-games.svg)

Load the eligible games for this particular award. Show the entire spin count, single-game restriction and selected title before confirmation. The selection shown is an example after a tap. Initially select nothing. Refresh availability if configuration changes.

### 08 · Delivery pending | Provider request accepted

[PNG](screens/08-delivery-pending.png) · [Editable SVG](blueprints/08-delivery-pending.svg)

Once the player confirms a game, lock that choice and show the provider status. Check status reads the existing request. After the approved wait interval, show support and a safe reference. Never send a second grant to check the first.

### 09 · Ready to play | Provider confirmation

[PNG](screens/09-ready.png) · [Editable SVG](blueprints/09-ready.svg)

Only show Open game when the provider confirms the spins. Use its actual launch method. Explain reopening if the game still looks stale. A deep-link failure must keep the award accessible in My Bonuses. No prompt to deposit as a troubleshooting step.

### 10 · No prize | Completed spin

[PNG](screens/10-no-prize.png) · [Editable SVG](blueprints/10-no-prize.svg)

State the outcome plainly, show the server’s next eligible time and let the visitor leave. No registration wall. An eligible no-prize result consumes the daily spin. No fake near-miss animation, automatic replay or install gate.

### 11 · Recover a spin | Unknown result

[PNG](screens/11-check-result.png) · [Editable SVG](blueprints/11-check-result.svg)

If the response is lost, check the same request. Avoid claiming a failure, loss or win until status is known. Do not enable another draw while the original is unresolved. Preserve the request key even if the user refreshes.

### 12 · Installation help | iPhone example

[PNG](screens/12-install-help.png) · [Editable SVG](blueprints/12-install-help.svg)

Explain how to use the browser’s home-screen action. Continue in browser returns to where the visitor started. Adapt the instructions to the actual device. On supported Android use the browser’s real prompt; in standalone hide install.

### 13 · Sign in first | Safe fallback

[PNG](screens/13-sign-in-first.png) · [Editable SVG](blueprints/13-sign-in-first.svg)

Use when guest reservation is unavailable or not approved. State the sign-in requirement before the wheel becomes interactive. Sign in or register, reload eligibility, then wait for an explicit spin. Never animate a guest result you cannot reserve.

### 14 · Bonus money | Separate reward type

[PNG](screens/14-bonus-money.png) · [Editable SVG](blueprints/14-bonus-money.svg)

Display bonus balance separately from cash. Link the actual wagering, expiry and permitted-use terms; no game picker for this type. Use the real amount and currency from the credit. If another bonus blocks this prize, resolve eligibility before drawing.

### 15 · Reservation expired | Terminal state

[PNG](screens/15-expired.png) · [Editable SVG](blueprints/15-expired.svg)

Show that no credit was issued only after the server verifies expiry. Offer next eligibility and support. Do not cancel already credited rewards. A clock on the phone must never decide expiry or create another draw.

### 16 · Desktop layout | Responsive behavior

[PNG](screens/16-desktop.png) · [Editable SVG](blueprints/16-desktop.svg)

On wide screens keep one action group left and the interactive wheel right. Fit the rules and help below without overlap. The app campaign moves the install module above the wheel CTA. Keep controls in reading order when stacking at narrower widths.
