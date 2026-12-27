// Lucky Wheel screenshots (owner 2026-12-27 rebuild): every guest and claim state of /lucky-wheel at 320, 375, 390,
// 430 and 1280 wide, plus a phone on its side — WITHOUT the stack. The script starts its own Vite server and answers
// /api itself (fixtures below, the same shapes as src/test/server.ts), so it runs anywhere the repo builds.
// Usage: node e2e/lucky-wheel-shots.mjs        → e2e/shots/lucky-wheel/<state>-<width>.png
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdirSync } from "node:fs";

const SHOTS = "e2e/shots/lucky-wheel";
const SIZES = [[320, 568], [375, 667], [390, 722], [430, 932], [1280, 800], [1440, 900]];
const HOUR = 3_600_000;

const seg = (position, over) => ({ id: `0192b0a0-0000-7000-8000-00000000010${position}`, position, label: "", color: null, prizeType: "noPrize", amountCents: null, freeSpinsCount: null, eligible: true, ...over });
const SEGMENTS = [
  seg(0, { label: "5 Free Spins", prizeType: "freeSpins", freeSpinsCount: 5 }),
  seg(1, { label: "₱20 Bonus", prizeType: "bonusMoney", amountCents: 2_000 }),
  seg(2, { label: "No prize" }),
  seg(3, { label: "10 Free Spins", prizeType: "freeSpins", freeSpinsCount: 10 }),
  seg(4, { label: "₱50 Bonus", prizeType: "bonusMoney", amountCents: 5_000 }),
  seg(5, { label: "25 Free Spins", prizeType: "freeSpins", freeSpinsCount: 25 }),
  seg(6, { label: "No prize" }),
  seg(7, { label: "₱500 Bonus", prizeType: "bonusMoney", amountCents: 50_000 }),
];
const wheel = (state, over = {}) => ({
  available: true, state, name: null, currency: "PHP", timeZone: "Asia/Manila", serverTime: new Date().toISOString(),
  nextSpinAt: new Date(Date.now() + 9 * HOUR + 12 * 60_000).toISOString(), segments: SEGMENTS, todaySpin: null, pendingChoices: [],
  extraSpins: 0, guestSpin: null, guestSpinsEnabled: true, ...over,
});
const spinOf = (position, over = {}) => {
  const s = SEGMENTS[position];
  return {
    spinId: "0192b0a0-0000-7000-8000-0000000002aa", segmentId: s.id, segmentPosition: position, label: s.label, prizeType: s.prizeType, outcome: "granted",
    currency: "PHP", amountCents: s.amountCents, freeSpinsCount: s.freeSpinsCount, spinDay: "2026-12-27", spunAt: new Date().toISOString(),
    nextSpinAt: new Date(Date.now() + 9 * HOUR).toISOString(), replayed: false, proof: { seed: "seed", roll: 7, totalWeight: 10, eligibleWeights: "1,1,1,1,1,1,1,1" },
    freeSpinGameIds: [], chosenGameId: null, chooseBy: null, source: "daily", claimBy: null, guest: false, creditBy: null, ...over,
  };
};
const held = (over = {}) => spinOf(5, { outcome: "held", source: "guest", guest: true, claimBy: new Date(Date.now() + 24 * HOUR).toISOString(), ...over });

const GAME = (n) => `00000000-0000-7000-8000-00000000090${n}`;
const GAMES = { [GAME(1)]: "Sweet Bonanza", [GAME(2)]: "Gates of Olympus", [GAME(3)]: "Sugar Rush" };

const SESSIONS = [{ id: "01a07d30-b75c-76a4-8715-75a2ab47e4b9", ipAddress: "203.0.113.5", userAgent: "Mozilla/5.0 (iPhone)", createdAt: "2026-12-27T10:00:00Z", lastSeenAt: "2026-12-27T10:05:00Z", current: true }];
const ACCOUNT = { playerId: "01a07d30-b75c-76a4-8715-75a2ab47e4c0", username: "juan", email: "juan@example.test", emailVerified: true, pendingEmail: null, phone: null, phoneVerified: false, pendingPhone: null, hasPassword: true, totpEnabled: false, linkedProviders: [], ageConfirmed: true, createdAt: "2026-12-27T09:00:00Z" };

/** One state: who is looking, what the wheel says, what to do before the picture. */
const STATES = [
  { name: "guest-ready", wheel: () => wheel("guestReady"), install: true },
  { name: "app-intent", url: "/lucky-wheel?intent=app", wheel: () => wheel("guestReady"), install: true },
  { name: "held-prize", wheel: () => wheel("guestReady"), guestSpin: () => held(), act: async (page) => {
    await page.getByTestId("wheel-spin").click();
    await page.getByTestId("wheel-prize-sheet").waitFor();
  } },
  { name: "finish-my-claim", wheel: () => wheel("signInRequired", { guestSpin: held({ replayed: true }) }) },
  { name: "awaiting-verification", signedIn: true, account: { ...ACCOUNT, emailVerified: false }, wheel: () => wheel("ready", { guestSpin: held({ outcome: "awaitingVerification" }) }), waitFor: "wheel-verify" },
  { name: "awaiting-bonus-slot", signedIn: true, wheel: () => { const s = spinOf(7, { outcome: "awaitingBonusSlot", source: "guest", guest: true, claimBy: new Date(Date.now() + 24 * HOUR).toISOString(), creditBy: new Date(Date.now() + 7 * 24 * HOUR).toISOString() }); return wheel("spunToday", { guestSpin: s, todaySpin: s }); }, waitFor: "wheel-bonus-slot" },
  // tall cards beside the wheel: the prize with its game, and the game still to choose
  { name: "granted-with-game", signedIn: true, wheel: () => wheel("spunToday", { todaySpin: spinOf(5, { freeSpinGameIds: [GAME(1)], chosenGameId: GAME(1) }) }) },
  { name: "game-choice", signedIn: true, wheel: () => wheel("spunToday", { todaySpin: spinOf(3, { outcome: "awaitingGame", freeSpinGameIds: [GAME(1), GAME(2), GAME(3)], chooseBy: new Date(Date.now() + 48 * HOUR).toISOString() }) }), waitFor: "wheel-choice" },
  { name: "greyed-guest", wheel: () => ({ ...wheel("guestReady"), segments: SEGMENTS.map((s) => (s.prizeType === "bonusMoney" ? { ...s, eligible: false } : s)) }) },
  { name: "no-prize", wheel: () => wheel("signInRequired", { guestSpin: spinOf(2, { outcome: "noPrize", source: "guest", guest: true }) }) },
  { name: "sign-in-first", wheel: () => wheel("signInRequired", { guestSpinsEnabled: false }) },
  { name: "signed-in-ready", signedIn: true, wheel: () => wheel("ready") },
];

const json = (route, body, status = 200) => route.fulfill({ status, contentType: status >= 400 ? "application/problem+json" : "application/json", body: JSON.stringify(body) });
const problem = (route, status, errorCode) => json(route, { status, detail: errorCode, errorCode }, status);

function mock(page, state) {
  // only the gateway's /api — not the dev server's own /src/api modules
  return page.route((url) => url.pathname.startsWith("/api/"), (route) => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    if (pathname === "/api/id/sessions") return state.signedIn ? json(route, SESSIONS) : problem(route, 401, "UNAUTHORIZED");
    if (pathname === "/api/id/auth/refresh") return problem(route, 401, "REFRESH_TOKEN_INVALID");
    if (pathname === "/api/id/auth/account") return json(route, state.account ?? ACCOUNT);
    if (pathname === "/api/v1/site") return json(route, { defaultLanguage: "en-ph", languages: ["en-ph"], defaultCurrency: "PHP", currencies: ["PHP"] });
    if (pathname === "/api/v1/me/profile") return json(route, { displayName: null, city: null, playerNumber: 4820117 });
    if (pathname.startsWith("/api/v1/games/") && GAMES[pathname.split("/").pop()]) {
      const id = pathname.split("/").pop();
      return json(route, { id, name: GAMES[id], providerCode: "pragmatic", providerName: "Pragmatic Play", thumbnailUrl: null, logoUrl: null, hasDemo: true, badges: [], categories: ["slots"], description: null, rtp: null, volatility: null });
    }
    if (pathname === "/api/bonus/wheel") return json(route, state.wheel());
    if (pathname === "/api/bonus/wheel/guest-spin" && method === "POST") return json(route, state.guestSpin());
    if (pathname === "/api/v1/notifications/unread-count") return json(route, { unreadCount: 0 });
    if (pathname === "/api/v1/notifications") return json(route, { items: [], nextCursor: null, unreadCount: 0 });
    if (pathname === "/api/v1/support/conversation") return json(route, { conversation: null, messages: [], hasMore: false });
    if (pathname.includes("/hubs/")) return route.abort();
    if (method === "GET") return json(route, []);
    return problem(route, 404, "NOT_FOUND");
  });
}

/** The browser's install offer, as Chrome on Android fires it (nothing is installed: the prompt is a stub). */
const offerInstall = () => {
  const event = new Event("beforeinstallprompt");
  event.prompt = async () => {};
  event.userChoice = Promise.resolve({ outcome: "dismissed" });
  window.dispatchEvent(event);
};

/** The dev server's own floating tools (router, query) are not part of the page. */
const hideDevtools = () => {
  document.querySelectorAll(".tsqd-parent-container, .TanStackRouterDevtools").forEach((el) => el.remove());
  [...document.querySelectorAll("button")].filter((b) => /TanStack Router/.test(b.textContent ?? "")).forEach((b) => b.remove());
};

mkdirSync(SHOTS, { recursive: true });
const vite = await createServer({ server: { port: 0, host: "127.0.0.1" }, logLevel: "error" });
await vite.listen();
const address = vite.httpServer.address();
const BASE = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({ channel: "chrome" });
let failed = 0;

async function shoot(state, width, height, suffix = String(width)) {
  // reduced motion: the landing is a jump, so the held-prize picture needs no 3.6 s wait
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: "reduce", isMobile: width < 900, hasTouch: width < 900 });
  const page = await context.newPage();
  page.on("pageerror", (e) => { failed++; console.log(`  ERROR ${state.name}-${suffix}: ${e.message}`); });
  await mock(page, state);
  await page.goto(BASE + (state.url ?? "/lucky-wheel"));
  await page.getByTestId("wheel-rotor").waitFor({ state: "attached" }); // attached, not visible: a saved prize takes the wheel's place
  if (state.install) await page.evaluate(offerInstall);
  if (state.waitFor) await page.getByTestId(state.waitFor).waitFor();
  if (state.act) await state.act(page);
  await page.waitForTimeout(400);
  await page.evaluate(hideDevtools);
  if (width >= 900) {
    // beside the actions: the headline starts at the top of the panel and the whole wheel shows above the bottom bar
    const where = await page.evaluate(() => {
      const box = (el) => el?.getBoundingClientRect();
      const panel = box(document.querySelector('section[aria-labelledby="lucky-wheel-title"]'));
      const title = box(document.getElementById("lucky-wheel-title"));
      const wheel = box(document.querySelector('[data-testid="wheel-tap"]'));
      const nav = [...document.querySelectorAll('nav[aria-label="Primary"]')].find((n) => getComputedStyle(n).position === "fixed" && n.getBoundingClientRect().height > 0);
      return { titleDown: title && panel ? Math.round(title.top - panel.top) : null, wheelBottom: wheel && wheel.height ? Math.round(wheel.bottom) : null, limit: Math.round(nav ? nav.getBoundingClientRect().top : window.innerHeight) };
    });
    if (where.titleDown !== null && where.titleDown > 120) { failed++; console.log(`  FAIL ${state.name}-${suffix}: the headline starts ${where.titleDown}px down the panel`); }
    if (!state.act && where.wheelBottom !== null && where.wheelBottom > where.limit) { failed++; console.log(`  FAIL ${state.name}-${suffix}: the wheel ends at ${where.wheelBottom}px, under ${where.limit}px`); }
  }
  await page.screenshot({ path: `${SHOTS}/${state.name}-${suffix}.png` });
  // the whole page too on the smallest phone: what sits where once scrolled, and that the end clears the bottom nav
  if (width === 320 && !state.act) await page.screenshot({ path: `${SHOTS}/${state.name}-${suffix}-full.png`, fullPage: true });
  if (width === 320) {
    const clear = await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const nav = [...document.querySelectorAll('nav[aria-label="Primary"]')].find((n) => getComputedStyle(n).position === "fixed");
      const last = document.querySelector("main")?.lastElementChild;
      return !nav || !last || last.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top;
    });
    if (!clear) { failed++; console.log(`  FAIL ${state.name}: the page's end sits under the bottom nav at 320×568`); }
  }
  await context.close();
  console.log(`  shot ${state.name}-${suffix}`);
}

try {
  for (const state of STATES) {
    for (const [width, height] of SIZES) await shoot(state, width, height);
  }
  // a phone on its side: the wheel beside its actions
  await shoot(STATES[0], 667, 375, "667x375-landscape");
  await shoot(STATES[0], 568, 320, "568x320-landscape");
} finally {
  await browser.close();
  await vite.close();
}
console.log(failed ? `${failed} problem(s)` : `done → ${SHOTS}`);
process.exit(failed ? 1 : 0);
