import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderRoute } from "@/test/route";
import { ACCOUNT, cookieSession, problem, server, SESSIONS, signedIn } from "@/test/server";
import { authDialog } from "@/features/auth/auth-dialog-state";
import { queryKeys } from "@/lib/queryKeys";
import { game } from "@/test/lobby-fixtures";
import { installStore } from "@/features/install/install-state";
import { segmentAtPointer } from "./geometry";

/** The wheel as bonus answers it: four slices clockwise from the pointer. */
const seg = (position: number, over: object) => ({
  id: `0192b0a0-0000-7000-8000-00000000010${position}`, position, label: "", color: null, prizeType: "noPrize",
  amountCents: null, freeSpinsCount: null, eligible: true, ...over,
});
const SEGMENTS = [
  seg(0, { label: "₱100 Bonus", prizeType: "bonusMoney", amountCents: 10_000 }),
  seg(1, { label: "Try again" }),
  seg(2, { label: "10 Free Spins", prizeType: "freeSpins", freeSpinsCount: 10 }),
  seg(3, { label: "₱500 Bonus", prizeType: "bonusMoney", amountCents: 50_000 }),
];
const HOUR = 3_600_000;

function wheel(state: string, over: Record<string, unknown> = {}) {
  const serverTime = Date.now();
  return {
    available: state !== "unavailable", state, name: null, currency: "PHP", timeZone: "Asia/Manila",
    serverTime: new Date(serverTime).toISOString(), nextSpinAt: new Date(serverTime + 3 * HOUR + 25 * 60_000 + 10_000).toISOString(),
    segments: SEGMENTS, todaySpin: null, pendingChoices: [], extraSpins: 0, guestSpin: null, guestSpinsEnabled: true, ...over,
  };
}

const spinOf = (position: number, over: Record<string, unknown> = {}) => {
  const s = SEGMENTS[position]!;
  return {
    spinId: "0192b0a0-0000-7000-8000-0000000002aa", segmentId: s.id, segmentPosition: position, label: s.label, prizeType: s.prizeType,
    outcome: "granted", currency: "PHP", amountCents: s.amountCents, freeSpinsCount: s.freeSpinsCount, spinDay: "2026-10-15",
    spunAt: new Date().toISOString(), nextSpinAt: new Date(Date.now() + 5 * HOUR).toISOString(), replayed: false,
    proof: { seed: "seed", roll: 7, totalWeight: 10, eligibleWeights: "1,1,1,1" }, freeSpinGameIds: [], chosenGameId: null, chooseBy: null,
    source: "daily", claimBy: null, guest: false, creditBy: null, ...over,
  };
};

/** The lobby's games a free-spins prize may be played on (one of them cannot be read). */
const GAME_ID = (n: number) => `00000000-0000-7000-8000-00000000090${n}`;
const GAMES: Record<string, { name: string; providerName: string }> = {
  [GAME_ID(1)]: { name: "Sweet Bonanza", providerName: "Pragmatic Play" },
  [GAME_ID(2)]: { name: "Gates of Olympus", providerName: "Pragmatic Play" },
};
const gameReads = () => http.get("*/api/v1/games/:id", ({ params }) => {
  const g = GAMES[String(params.id)];
  if (!g) return problem(400, "NOT_FOUND");
  return HttpResponse.json({ ...game(1), id: String(params.id), ...g, logoUrl: null, description: null, rtp: null, volatility: null });
});
const CHOOSE_BY = "2026-10-18T15:59:00Z";
/** 10 free spins on any of three games (the third cannot be read): waiting for the player's pick. */
const awaiting = (over: Record<string, unknown> = {}) =>
  spinOf(2, { outcome: "awaitingGame", freeSpinGameIds: [GAME_ID(1), GAME_ID(2), GAME_ID(3)], chooseBy: CHOOSE_BY, ...over });

/** The one Spin, under the wheel (owner 2026-12-27) — and the wheel itself, which taps through to the same handler. */
const spinButton = () => screen.getByTestId("wheel-spin");
const wheelTap = () => screen.getByTestId("wheel-tap");
const CLAIM_BY = "2026-12-28T07:04:00Z"; // 3:04 PM in Manila
/** A guest's prize, held for a new account: ₱500 bonus unless told otherwise. */
const heldSpin = (position = 3, over: Record<string, unknown> = {}) => spinOf(position, { outcome: "held", source: "guest", guest: true, claimBy: CLAIM_BY, ...over });

/** The bottom nav's links (the header's nav is "Primary" too, but carries no Wallet). */
const bottomNav = () => screen.getAllByRole("navigation", { name: "Primary" }).find((nav) => within(nav).queryByRole("link", { name: "Wallet" }))!;
const navLabels = () => within(bottomNav()).getAllByRole("link").map((a) => a.textContent);

const rotation = () => Number(/rotate\((-?[\d.e+-]+)deg\)/.exec(screen.getByTestId("wheel-rotor").style.transform)?.[1] ?? NaN);

// The landing animation is the design's 3.6 s; under reduced motion it is a jump, which keeps these tests quick.
beforeEach(() => {
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
    matches: query.includes("prefers-reduced-motion"), media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  }) as unknown as MediaQueryList);
});
afterEach(() => {
  vi.restoreAllMocks();
  authDialog.close();
  sessionStorage.clear();
  act(() => installStore.reset());
});

describe("the Lucky Wheel page", () => {
  it("is the bottom nav's Lucky Wheel, shown as the current page, inside the site's shell", async () => {
    server.use(http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("signInRequired"))));
    renderRoute("/lucky-wheel");
    const link = await waitFor(() => within(bottomNav()).getByRole("link", { name: "Lucky Wheel" }));
    expect(link).toHaveAttribute("href", "/lucky-wheel");
    expect(link).toHaveAttribute("aria-current", "page");
    expect(await screen.findByRole("heading", { level: 1, name: "Daily Lucky Wheel" })).toBeInTheDocument();
    expect(screen.getByText("Your spin resets every day at midnight, Manila time.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Rules & eligibility" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get help" })).toBeInTheDocument();
  });

  it("sign in first (no guest spins): the button says so before any tap, Register is one tap away, and signing in brings the Spin", async () => {
    const user = userEvent.setup();
    let player = false;
    const spin = vi.fn();
    const guestSpin = vi.fn();
    server.use(
      http.get("*/api/id/sessions", () => (player ? HttpResponse.json(SESSIONS) : problem(401, "UNAUTHORIZED"))),
      http.post("*/api/id/auth/signin", () => { player = true; return cookieSession(); }),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel(player ? "ready" : "signInRequired", { guestSpinsEnabled: false }))),
      http.post("*/api/bonus/wheel/spin", () => { spin(); return HttpResponse.json(spinOf(1)); }),
      http.post("*/api/bonus/wheel/guest-spin", () => { guestSpin(); return HttpResponse.json(spinOf(1)); }),
    );
    renderRoute("/lucky-wheel");

    expect(await screen.findByText("Sign in for your daily free spin.")).toBeInTheDocument();
    expect(screen.getByTestId("wheel-rotor").querySelectorAll("[data-slice]")).toHaveLength(4);
    // the hub is the ChoCho mark, not a button; the one spin control is the button under the wheel
    expect(wheelTap().querySelector("img")).toHaveAttribute("src", "/chocho-logo-sm.webp");
    expect(wheelTap().querySelector("button")).toBeNull();
    expect(screen.getByText("No install or deposit needed to spin.")).toBeInTheDocument();
    expect(screen.queryByText(/Not signed in\? You can still spin/)).toBeNull(); // the guest rule only where guests may spin

    await user.click(screen.getByRole("button", { name: "New to ChoCho? Register" }));
    expect(authDialog.get()).toMatchObject({ mode: "register", returnTo: "/lucky-wheel" });
    act(() => authDialog.close());

    await user.click(screen.getByRole("button", { name: "Sign in to spin" }));
    expect(authDialog.get()).toMatchObject({ mode: "signin", returnTo: "/lucky-wheel" });
    expect(spin).not.toHaveBeenCalled();
    expect(guestSpin).not.toHaveBeenCalled();

    const dialog = await screen.findByRole("dialog", { name: "Welcome back to ChoCho" });
    await user.click(within(dialog).getByRole("tab", { name: "Email" }));
    await user.type(within(dialog).getByLabelText("Email address"), "juan@example.test");
    await user.type(within(dialog).getByLabelText("Password"), "right-pass-1");
    await user.click(within(dialog).getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("button", { name: "Spin for free" })).toBeEnabled();
    expect(screen.getByText("One free spin a day. No install or deposit needed to spin.")).toBeInTheDocument();
  });

  it("ready: Spin asks bonus once, lands the pointer on the slice it answered, and shows the bonus money — no game picker", async () => {
    const user = userEvent.setup();
    let spun = false;
    const spins: unknown[] = [];
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(spun ? wheel("spunToday", { todaySpin: spinOf(3, { replayed: true }) }) : wheel("ready"))),
      http.post("*/api/bonus/wheel/spin", () => { spins.push(1); spun = true; return HttpResponse.json(spinOf(3)); }),
    );
    renderRoute("/lucky-wheel");
    const button = await screen.findByRole("button", { name: "Spin for free" });
    expect(segmentAtPointer(rotation(), 4)).toBe(0); // at rest on the first slice
    expect(screen.queryByTestId("wheel-condition")).toBeNull(); // the guest's claim condition is not a player's
    await user.click(button);

    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByRole("heading", { name: "You won ₱500 bonus!" })).toBeInTheDocument();
    expect(result).toHaveTextContent("This is bonus money, not withdrawable cash");
    expect(within(result).getByRole("link", { name: "View my bonuses" })).toHaveAttribute("href", "/account?tab=bonuses");
    expect(result.closest("[aria-live]")).toHaveAttribute("aria-live", "polite"); // announced
    expect(within(result).queryByTestId("wheel-claimed")).toBeNull(); // "Reward claimed!" is a guest prize's word
    expect(screen.queryByTestId("wheel-choice")).toBeNull();
    expect(segmentAtPointer(rotation(), 4)).toBe(3);
    expect(spins).toHaveLength(1);

    // the wheel is read again (spun today): the button says so, the countdown shows, the wheel stays where it landed
    expect(await screen.findByRole("timer")).toBeInTheDocument();
    expect(spinButton()).toBeDisabled();
    expect(spinButton()).toHaveTextContent("Spun today");
    expect(screen.queryByRole("button", { name: "Spin for free" })).toBeNull();
    expect(screen.getByText("Next free spin in")).toBeInTheDocument();
    expect(segmentAtPointer(rotation(), 4)).toBe(3);
  });

  it("a tap on the wheel and a tap on the button are one lock and one request", async () => {
    const user = userEvent.setup();
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => { release = r; });
    const bodies: { requestId: string }[] = [];
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("ready"))),
      http.post("*/api/bonus/wheel/spin", async ({ request }) => {
        bodies.push((await request.json()) as { requestId: string });
        await gate;
        return HttpResponse.json(spinOf(0));
      }),
    );
    renderRoute("/lucky-wheel");
    await screen.findByRole("button", { name: "Spin for free" });
    expect(wheelTap()).toHaveAttribute("data-live", "true");

    await user.click(wheelTap());
    await user.click(spinButton());
    await user.click(wheelTap());
    // while it turns the button keeps focus and its place, but does nothing
    expect(spinButton()).toHaveTextContent("Spinning…");
    expect(spinButton()).toHaveAttribute("aria-disabled", "true");
    release();

    expect(await within(await screen.findByTestId("wheel-result")).findByRole("heading", { name: "You won ₱100 bonus!" })).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]!.requestId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("spun today: a reload shows the wheel stopped on today's slice, the prize and the countdown on the server's clock — no spin", async () => {
    const spin = vi.fn();
    // the phone's clock is an hour fast: the server's time is what counts
    const serverTime = Date.now() - HOUR;
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("spunToday", {
        serverTime: new Date(serverTime).toISOString(),
        nextSpinAt: new Date(serverTime + 2 * HOUR + 5 * 60_000 + 30_000).toISOString(),
        todaySpin: spinOf(2, { replayed: true }),
      }))),
      http.post("*/api/bonus/wheel/spin", () => { spin(); return HttpResponse.json(spinOf(2)); }),
    );
    renderRoute("/lucky-wheel");

    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByRole("heading", { name: "You won 10 free spins!" })).toBeInTheDocument();
    expect(segmentAtPointer(rotation(), 4)).toBe(2);
    expect(screen.getByRole("timer").textContent).toMatch(/^02:05:(30|29|28)$/);
    expect(spinButton()).toBeDisabled();
    expect(wheelTap()).toHaveAttribute("data-live", "false");
    expect(spin).not.toHaveBeenCalled();
  });

  it("a 409 WHEEL_NOT_AVAILABLE re-reads the wheel and shows where it stands (closed today, opens in …)", async () => {
    const user = userEvent.setup();
    let closed = false;
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel(closed ? "closedToday" : "ready"))),
      http.post("*/api/bonus/wheel/spin", () => { closed = true; return problem(409, "WHEEL_NOT_AVAILABLE"); }),
    );
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));

    expect(await screen.findByRole("heading", { name: "The wheel is closed today" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("The wheel changed just as you spun, so no spin was used.");
    expect(screen.getByText("Opens again in")).toBeInTheDocument();
    expect(screen.getByRole("timer").textContent).toMatch(/^03:25:(10|09|08)$/);
    expect(screen.queryByTestId("wheel-result")).toBeNull();
    expect(spinButton()).toBeDisabled();
    expect(spinButton()).toHaveTextContent("Closed today");
  });

  it("marks a slice the player cannot land on now, on the wheel and in words", async () => {
    server.use(signedIn(), http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("ready", {
      segments: SEGMENTS.map((s) => (s.position === 3 ? { ...s, eligible: false } : s)),
    }))));
    renderRoute("/lucky-wheel");
    await screen.findByRole("button", { name: "Spin for free" });

    const rotor = screen.getByTestId("wheel-rotor");
    expect(rotor.querySelector('[data-slice="3"]')).toHaveAttribute("data-eligible", "false");
    expect(rotor.querySelector('[data-slice="0"]')).toHaveAttribute("data-eligible", "true");
    // the picture is hidden from screen readers; the list says every prize in words
    expect(wheelTap()).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("₱500 bonus (not available to you right now)")).toBeInTheDocument();
    expect(screen.getByText(/Greyed-out prizes can’t be won right now — bonus money prizes come back once your current bonus is finished/)).toBeInTheDocument();
  });

  it("a guest sees a greyed slice explained plainly: nothing about a current bonus they do not have", async () => {
    server.use(http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("guestReady", {
      guestSpinsEnabled: true, segments: SEGMENTS.map((s) => (s.position === 3 ? { ...s, eligible: false } : s)),
    }))));
    renderRoute("/lucky-wheel");
    await screen.findByRole("button", { name: "Spin for free" });
    expect(screen.getByText("Greyed-out prizes can’t be won right now.")).toBeInTheDocument();
    expect(screen.queryByText(/current bonus/)).toBeNull();
  });

  it.each([
    ["unavailable", "Lucky Wheel is resting"],
    ["ended", "This wheel has ended"],
    ["restricted", "The Lucky Wheel isn’t available on your account"],
  ])("%s: no wheel to spin, a friendly word and a way back", async (state, title) => {
    server.use(signedIn(), http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel(state, state === "unavailable" ? { segments: [] } : {}))));
    renderRoute("/lucky-wheel");
    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: /spin/i })).toBeNull();
    if (state === "restricted") expect(screen.getByRole("button", { name: "Contact support" })).toBeInTheDocument();
  });

  it("nothing to win: explains that finishing the current bonus unlocks the prizes", async () => {
    server.use(signedIn(), http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("nothingToWin", {
      segments: SEGMENTS.map((s) => ({ ...s, eligible: s.prizeType !== "bonusMoney" })),
    }))));
    renderRoute("/lucky-wheel");
    expect(await screen.findByRole("heading", { name: "Finish your bonus to unlock the prizes" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View my bonuses" })).toHaveAttribute("href", "/account?tab=bonuses");
    expect(spinButton()).toBeDisabled();
    expect(spinButton()).toHaveTextContent("Prizes locked");
  });

  it("a prize that could not be credited sends the player to support", async () => {
    server.use(signedIn(), http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("spunToday", { todaySpin: spinOf(0, { outcome: "failed" }) }))));
    renderRoute("/lucky-wheel");
    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByRole("heading", { name: "You won ₱100 bonus!" })).toBeInTheDocument();
    expect(result).toHaveTextContent("Please contact support");
    await waitFor(() => expect(within(result).getByRole("button", { name: "Contact support" })).toBeEnabled());
  });
});

describe("the button under the wheel is the Spin (owner 2026-12-27)", () => {
  it.each([
    ["ready", "Spin for free", true],
    ["guestReady", "Spin for free", true],
    ["signInRequired", "Sign in to spin", true],
    ["spunToday", "Spun today", false],
    ["closedToday", "Closed today", false],
    ["nothingToWin", "Prizes locked", false],
  ] as const)("%s: reads “%s”", async (state, name, enabled) => {
    const guest = state === "signInRequired" || state === "guestReady";
    server.use(...(guest ? [] : [signedIn()]), http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel(state, {
      todaySpin: state === "spunToday" ? spinOf(1) : null,
    }))));
    renderRoute("/lucky-wheel");
    const button = await screen.findByRole("button", { name });
    expect(button).toBe(spinButton());
    if (enabled) expect(button).toBeEnabled();
    else expect(button).toBeDisabled();
    expect(wheelTap()).toHaveAttribute("data-live", enabled ? "true" : "false");
    // one spin control on the page, and it is not in the hub
    expect(screen.queryAllByRole("button", { name: /^(Spin for free|Sign in to spin)$/ })).toHaveLength(enabled ? 1 : 0);
  });
});

describe("a guest may spin; a prize is held for a new account (owner 2026-12-27)", () => {
  it("says the claim condition BEFORE the spin, then one guest spin lands on the server's slice and the prize sheet opens", async () => {
    const user = userEvent.setup();
    let spun = false;
    const bodies: { requestId: string }[] = [];
    const memberSpin = vi.fn();
    server.use(
      http.get("*/api/bonus/wheel", () => HttpResponse.json(spun ? wheel("signInRequired", { guestSpin: heldSpin(3, { replayed: true }) }) : wheel("guestReady"))),
      http.post("*/api/bonus/wheel/guest-spin", async ({ request }) => {
        bodies.push((await request.json()) as { requestId: string });
        spun = true;
        return HttpResponse.json(heldSpin(3));
      }),
      http.post("*/api/bonus/wheel/spin", () => { memberSpin(); return problem(401, "UNAUTHORIZED"); }),
    );
    renderRoute("/lucky-wheel");

    await screen.findByRole("button", { name: "Spin for free" });
    expect(screen.getByTestId("wheel-condition")).toHaveTextContent("Register a new account within 24 hours to claim it. Prizes from guest spins are for new accounts only.");
    expect(screen.getByText(/Not signed in\? You can still spin\. A prize is held for 24 hours and goes to a new account only/)).toBeInTheDocument();
    expect(screen.queryByTestId("wheel-extra")).toBeNull();

    await user.click(wheelTap()); // the wheel is the same tap
    const sheet = await screen.findByRole("dialog", { name: "₱500 bonus" });
    expect(segmentAtPointer(rotation(), 4)).toBe(3);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]!.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(memberSpin).not.toHaveBeenCalled();
    expect(sheet).toHaveTextContent("Reserved prize");
    expect(sheet).toHaveTextContent("Register a new account to claim it. Prizes from guest spins are for new accounts only.");
    expect(within(sheet).getByTestId("wheel-claim-by")).toHaveTextContent("Claim by Dec 28, 2026, 3:04 PM (Manila time).");
    expect(sheet).toHaveTextContent("A prize won as a guest can’t be moved to an existing account.");

    await user.click(within(sheet).getByRole("button", { name: "Register & claim" }));
    expect(authDialog.get()).toMatchObject({ mode: "register", returnTo: "/lucky-wheel" });
    expect(screen.queryByTestId("wheel-prize-sheet")).toBeNull();
  });

  it("closing the sheet puts the prize away, not out: Finish my claim takes its place and the focus, with no Spin", async () => {
    const user = userEvent.setup();
    let spun = false;
    const spins = vi.fn();
    server.use(
      http.get("*/api/bonus/wheel", () => HttpResponse.json(spun ? wheel("signInRequired", { guestSpin: heldSpin(2, { replayed: true }) }) : wheel("guestReady"))),
      http.post("*/api/bonus/wheel/guest-spin", () => { spins(); spun = true; return HttpResponse.json(heldSpin(2)); }),
    );
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));
    const sheet = await screen.findByRole("dialog", { name: "10 free spins" });
    await user.click(within(sheet).getByRole("button", { name: "Close" }));

    const card = await screen.findByTestId("wheel-finish-claim");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(card).getByRole("heading", { name: "10 free spins reserved" })).toBeInTheDocument();
    expect(card).toHaveTextContent("Saved result");
    expect(card).toHaveTextContent("Finish your claim without spinning again: register a new account in this browser.");
    const finish = within(card).getByRole("button", { name: "Finish my claim" });
    await waitFor(() => expect(finish).toHaveFocus());
    expect(screen.queryByTestId("wheel-spin")).toBeNull();
    expect(wheelTap()).toHaveAttribute("data-live", "false");
    expect(screen.queryByRole("timer")).toBeNull(); // the deadline that matters here is the claim's

    await user.click(finish);
    expect(authDialog.get()).toMatchObject({ mode: "register", returnTo: "/lucky-wheel" });
    expect(spins).toHaveBeenCalledOnce();
  });

  it("the saved prize survives a reload: the wheel read carries it, and a member is told before signing in", async () => {
    const user = userEvent.setup();
    const spins = vi.fn();
    server.use(
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("signInRequired", { guestSpin: heldSpin(0, { replayed: true }) }))),
      http.post("*/api/bonus/wheel/guest-spin", () => { spins(); return problem(409, "WHEEL_GUEST_LIMIT"); }),
    );
    renderRoute("/lucky-wheel");

    const card = await screen.findByTestId("wheel-finish-claim");
    expect(within(card).getByRole("heading", { name: "₱100 bonus reserved" })).toBeInTheDocument();
    expect(within(card).getByTestId("wheel-claim-by")).toHaveTextContent("Claim by Dec 28, 2026, 3:04 PM (Manila time).");
    expect(card).toHaveTextContent("Members get their own daily spin. A prize won as a guest can’t be moved to an existing account.");
    expect(screen.queryByRole("dialog")).toBeNull(); // the celebration is not replayed
    expect(screen.queryByTestId("wheel-spin")).toBeNull();
    expect(Object.keys(localStorage).filter((k) => k.includes("wheel"))).toEqual([]); // the prize lives on the server; the browser remembers none of it

    await user.click(within(card).getByRole("button", { name: "Already a member? Sign in" }));
    expect(authDialog.get()).toMatchObject({ mode: "signin", returnTo: "/lucky-wheel" });
    expect(spins).not.toHaveBeenCalled();
  });

  it("no prize: a plain result and the next spin's time — no registration prompt, no second spin", async () => {
    const user = userEvent.setup();
    let spun = false;
    const next = "2026-12-28T16:00:00Z"; // midnight in Manila
    server.use(
      http.get("*/api/bonus/wheel", () => HttpResponse.json(spun
        ? wheel("signInRequired", { nextSpinAt: next, guestSpin: spinOf(1, { outcome: "noPrize", guest: true, replayed: true }) })
        : wheel("guestReady", { nextSpinAt: next }))),
      http.post("*/api/bonus/wheel/guest-spin", () => { spun = true; return HttpResponse.json(spinOf(1, { outcome: "noPrize", guest: true })); }),
    );
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));

    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByRole("heading", { name: "No prize this time" })).toBeInTheDocument();
    expect(result).toHaveTextContent("Your next free spin: Dec 29, 2026, 12:00 AM (Manila time).");
    expect(segmentAtPointer(rotation(), 4)).toBe(1);
    await waitFor(() => expect(screen.queryByTestId("wheel-spin")).toBeNull());
    expect(screen.getByText("No registration needed.")).toBeInTheDocument();
    expect(await screen.findByRole("timer")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(screen.getByRole("main")).queryByRole("button", { name: /Register/ })).toBeNull(); // the header's own stays
    expect(screen.queryByTestId("wheel-finish-claim")).toBeNull();
    expect(authDialog.get().mode).toBeNull();
  });

  it("the edge's 403 CROSS_SITE_REQUEST is a plain refusal: a notice, the Spin still there, no Check result", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("guestReady", { guestSpinsEnabled: true }))),
      http.post("*/api/bonus/wheel/guest-spin", () => problem(403, "CROSS_SITE_REQUEST")),
    );
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByTestId("wheel-unconfirmed")).toBeNull();
    expect(screen.getByTestId("wheel-spin")).toBeEnabled();
  });

  it("every guest spin carries a uuid requestId (bonus refuses anything else), also where crypto.randomUUID is missing", async () => {
    const { newSpinRequestId } = await import("./api");
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(newSpinRequestId()).toMatch(UUID);
    const original = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true, writable: true });
    try {
      for (let i = 0; i < 20; i += 1) expect(newSpinRequestId()).toMatch(UUID);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true, writable: true });
    }
  });

  it("409 WHEEL_GUEST_LIMIT falls back to Sign in to spin, with the wheel read again", async () => {
    const user = userEvent.setup();
    let limited = false;
    server.use(
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel(limited ? "signInRequired" : "guestReady"))),
      http.post("*/api/bonus/wheel/guest-spin", () => { limited = true; return problem(409, "WHEEL_GUEST_LIMIT"); }),
    );
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("A guest spin isn’t available right now. Sign in to take your own free spin.");
    expect(await screen.findByRole("button", { name: "Sign in to spin" })).toBeEnabled();
    expect(screen.queryByTestId("wheel-result")).toBeNull();
    expect(screen.queryByTestId("wheel-unconfirmed")).toBeNull();
  });

  it("a guest's prize that timed out says so (no credit), with support — never a new draw", async () => {
    const spins = vi.fn();
    server.use(
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("signInRequired", { guestSpin: heldSpin(3, { outcome: "expired" }) }))),
      http.post("*/api/bonus/wheel/guest-spin", () => { spins(); return HttpResponse.json(heldSpin(3)); }),
    );
    renderRoute("/lucky-wheel");
    const card = await screen.findByTestId("wheel-claim-expired");
    expect(within(card).getByRole("heading", { name: "Your reservation has expired" })).toBeInTheDocument();
    expect(card).toHaveTextContent("The claim window has ended. No bonus was added to your account.");
    expect(within(card).getByRole("button", { name: "Contact support" })).toBeInTheDocument();
    expect(screen.getByRole("timer")).toBeInTheDocument(); // the next spin
    expect(screen.queryByTestId("wheel-spin")).toBeNull();
    expect(spins).not.toHaveBeenCalled();
  });
});

describe("after signing in with a held prize, the claim is asked once and its answer shown", () => {
  /**
   * A player who has just signed in, in a browser whose cookie holds a guest prize: the signed-in wheel read carries it,
   * still `held`, as the cue to claim — and no longer once the claim is answered, yes or no.
   */
  function claimWith(answer: () => Response | Promise<Response>, over: { account?: object; wheelAfter?: () => object } = {}) {
    const claims = vi.fn();
    let claimed = false;
    server.use(signedIn(), gameReads(),
      http.get("*/api/id/auth/account", () => HttpResponse.json({ ...ACCOUNT, ...over.account })),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(claimed && over.wheelAfter ? over.wheelAfter() : wheel("ready", { guestSpin: claimed ? null : heldSpin(3) }))),
      http.post("*/api/bonus/wheel/guest-spin/claim", async () => {
        claims();
        const response = await answer();
        claimed = response.status !== 502; // an answer, yes or no, settles the hold
        return response;
      }),
    );
    return claims;
  }

  it("a verified new account is credited: “Reward claimed!”, the bonus money and My bonuses", async () => {
    const claims = claimWith(() => HttpResponse.json(heldSpin(3, { outcome: "granted" })));
    renderRoute("/lucky-wheel");

    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByTestId("wheel-claimed")).toHaveTextContent("Reward claimed!");
    expect(within(result).getByRole("heading", { name: "You won ₱500 bonus!" })).toBeInTheDocument();
    expect(within(result).getByRole("link", { name: "View my bonuses" })).toHaveAttribute("href", "/account?tab=bonuses");
    expect(screen.queryByTestId("wheel-choice")).toBeNull(); // bonus money has no game to pick
    // the player's own daily spin is still theirs
    expect(await screen.findByRole("button", { name: "Spin for free" })).toBeEnabled();
    expect(claims).toHaveBeenCalledOnce();
    expect(Object.keys(localStorage).filter((k) => k.includes("wheel"))).toEqual([]);
  });

  it("a claimed prize whose credit is still in flight (bound, pending, from an earlier wheel day) is shown from the wheel read — and not claimed again", async () => {
    const claims = vi.fn();
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("ready", { guestSpin: heldSpin(3, { outcome: "pending", source: "guest", spinDay: "2026-12-26" }) }))),
      http.post("*/api/bonus/wheel/guest-spin/claim", () => { claims(); return problem(409, "WHEEL_GUEST_ALREADY_CLAIMED"); }),
    );
    renderRoute("/lucky-wheel");
    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByRole("heading", { name: "You won ₱500 bonus!" })).toBeInTheDocument();
    expect(screen.queryByTestId("wheel-claimed")).toBeNull(); // not credited yet
    expect(screen.getByRole("button", { name: "Spin for free" })).toBeEnabled(); // today's own spin is still theirs
    await new Promise((r) => setTimeout(r, 30));
    expect(claims).not.toHaveBeenCalled();
  });

  it("free spins on several games go on to the existing game choice", async () => {
    const waiting = () => awaiting({ guest: true, claimBy: CLAIM_BY });
    claimWith(() => HttpResponse.json(waiting()), { wheelAfter: () => wheel("ready", { pendingChoices: [waiting()] }) });
    renderRoute("/lucky-wheel");

    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByTestId("wheel-claimed")).toBeInTheDocument();
    expect(within(result).getByRole("heading", { name: "You won 10 free spins!" })).toBeInTheDocument();
    const card = await screen.findByTestId("wheel-choice");
    expect(await within(card).findByRole("button", { name: /Sweet Bonanza/ })).toBeEnabled();
    expect(screen.getAllByTestId("wheel-choice")).toHaveLength(1);
  });

  it("an unconfirmed email: “Confirm your email to get your prize”, the deadline, resend — and the card survives a reload", async () => {
    const user = userEvent.setup();
    const bound = () => heldSpin(3, { outcome: "awaitingVerification" });
    const resent: unknown[] = [];
    const claims = claimWith(() => HttpResponse.json(bound()), { account: { emailVerified: false }, wheelAfter: () => wheel("ready", { guestSpin: bound() }) });
    server.use(http.post("*/api/id/auth/resend-verification", async ({ request }) => { resent.push(await request.json()); return new HttpResponse(null, { status: 204 }); }));
    renderRoute("/lucky-wheel");

    const card = await screen.findByTestId("wheel-verify");
    expect(within(card).getByRole("heading", { name: "Confirm your email to get your prize" })).toBeInTheDocument();
    expect(card).toHaveTextContent("₱500 bonus reserved");
    expect(await within(card).findByText("We sent a confirmation link to juan@example.test. Open it and your prize is added to your account.")).toBeInTheDocument();
    expect(within(card).getByTestId("wheel-claim-by")).toHaveTextContent("Claim by Dec 28, 2026, 3:04 PM (Manila time).");
    expect(screen.queryByTestId("wheel-claimed")).toBeNull(); // nothing is called claimed before it is credited

    await user.click(within(card).getByRole("button", { name: "Resend email" }));
    expect(await within(card).findByText("Confirmation email sent. Check your inbox.")).toBeInTheDocument();
    expect(resent).toEqual([{ email: "juan@example.test", verifyUrl: `${window.location.origin}/verify-email` }]);

    await user.click(within(card).getByRole("button", { name: "I’ve confirmed it" }));
    expect(await within(card).findByText("Not confirmed yet. Open the link in the email, then check again.")).toBeInTheDocument();
    expect(claims).toHaveBeenCalledOnce(); // checking reads the wheel; it never claims or spins again
  });

  it("a phone or Telegram sign-up has no email yet: the card sends them to My Account → Security to add one", async () => {
    const bound = () => heldSpin(3, { outcome: "awaitingVerification" });
    claimWith(() => HttpResponse.json(bound()), { account: { email: null, emailVerified: false, phone: "+639171234567" }, wheelAfter: () => wheel("ready", { guestSpin: bound() }) });
    renderRoute("/lucky-wheel");

    const card = await screen.findByTestId("wheel-verify");
    expect(await within(card).findByText(/Your account needs a confirmed email before the prize can be added\. Add one in My Account → Security/)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Add my email" })).toHaveAttribute("href", "/account?tab=security");
    expect(within(card).queryByRole("button", { name: "Resend email" })).toBeNull();
  });

  it("once the email is confirmed the prize leaves the wheel read: “I’ve confirmed it” says it was added", async () => {
    const user = userEvent.setup();
    let verified = false;
    const bound = () => heldSpin(3, { outcome: "awaitingVerification" });
    const claims = vi.fn();
    server.use(signedIn(),
      http.get("*/api/id/auth/account", () => HttpResponse.json({ ...ACCOUNT, emailVerified: verified })),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("ready", { guestSpin: verified ? null : bound() }))),
      http.post("*/api/bonus/wheel/guest-spin/claim", () => { claims(); return problem(409, "WHEEL_GUEST_ALREADY_CLAIMED"); }),
    );
    renderRoute("/lucky-wheel");
    const card = await screen.findByTestId("wheel-verify");
    verified = true;
    await user.click(within(card).getByRole("button", { name: "I’ve confirmed it" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Your prize has been added to your account.");
    expect(within(alert).getByRole("link", { name: "View my bonuses" })).toHaveAttribute("href", "/account?tab=bonuses");
    await waitFor(() => expect(screen.queryByTestId("wheel-verify")).toBeNull());
    expect(claims).not.toHaveBeenCalled(); // a prize already bound is not claimed again
  });

  it("the credit comes from the server, not this browser's token: coming back to the tab reads the wheel again and the prize is there", async () => {
    let verified = false;
    const bound = () => heldSpin(3, { outcome: "awaitingVerification" });
    server.use(signedIn(),
      http.get("*/api/id/auth/account", () => HttpResponse.json({ ...ACCOUNT, emailVerified: false })), // the old token's word
      http.get("*/api/bonus/wheel", () => HttpResponse.json(verified
        ? wheel("spunToday", { todaySpin: heldSpin(3, { outcome: "granted", source: "guest" }) })
        : wheel("ready", { guestSpin: bound() }))),
    );
    renderRoute("/lucky-wheel");
    await screen.findByTestId("wheel-verify");

    verified = true; // confirmed in the other tab
    act(() => { window.dispatchEvent(new Event("focus")); });

    expect(await screen.findByTestId("wheel-claimed")).toHaveTextContent("Reward claimed!");
    expect(screen.queryByTestId("wheel-verify")).toBeNull();
  });

  it("bonus money while another bonus is active: the prize waits — what was won, why, until when (Manila time), My bonuses — and nothing says claimed", async () => {
    const CREDIT_BY = "2027-01-03T07:04:00Z";
    const waitingSpin = () => heldSpin(3, { outcome: "awaitingBonusSlot", creditBy: CREDIT_BY });
    const claims = claimWith(() => HttpResponse.json(waitingSpin()), { wheelAfter: () => wheel("spunToday", { guestSpin: waitingSpin(), todaySpin: waitingSpin() }) });
    renderRoute("/lucky-wheel");

    const card = await screen.findByTestId("wheel-bonus-slot");
    expect(card).toHaveTextContent("₱500 bonus reserved");
    expect(within(card).getByRole("heading", { name: "Your prize is waiting for your current bonus to end" })).toBeInTheDocument();
    expect(card).toHaveTextContent("You already have an active bonus. Your ₱500 bonus will be added to your account automatically when it ends.");
    expect(within(card).getByTestId("wheel-credit-by")).toHaveTextContent("It stays reserved until Jan 3, 2027, 3:04 PM (Manila time).");
    expect(within(card).getByRole("link", { name: "View my bonuses" })).toHaveAttribute("href", "/account?tab=bonuses");
    expect(screen.queryByTestId("wheel-claimed")).toBeNull();
    await waitFor(() => expect(screen.getByTestId("wheel-spin")).toBeDisabled()); // spunToday: it is the day's spin
    expect(screen.queryByTestId("wheel-result")).toBeNull(); // the card is the result; no second, contradicting one
    expect(await screen.findByRole("timer")).toBeInTheDocument();
    expect(claims).toHaveBeenCalledOnce();
  });

  it("a waiting prize is credited without the player: coming back to the tab reads the wheel and shows it added", async () => {
    let credited = false;
    const waitingSpin = () => heldSpin(3, { outcome: "awaitingBonusSlot", creditBy: "2027-01-03T07:04:00Z" });
    const claims = vi.fn();
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(credited
        ? wheel("spunToday", { todaySpin: heldSpin(3, { outcome: "granted" }) })
        : wheel("spunToday", { guestSpin: waitingSpin(), todaySpin: waitingSpin() }))),
      http.post("*/api/bonus/wheel/guest-spin/claim", () => { claims(); return problem(409, "WHEEL_GUEST_ALREADY_CLAIMED"); }),
    );
    renderRoute("/lucky-wheel");
    await screen.findByTestId("wheel-bonus-slot");

    credited = true;
    act(() => { window.dispatchEvent(new Event("focus")); });

    expect(await screen.findByTestId("wheel-claimed")).toHaveTextContent("Reward claimed!");
    expect(screen.queryByTestId("wheel-bonus-slot")).toBeNull();
    expect(claims).not.toHaveBeenCalled();
  });

  it("not a new account (409): explains, and the player's own daily spin is right there", async () => {
    const claims = claimWith(() => problem(409, "WHEEL_GUEST_NOT_NEW_ACCOUNT"));
    renderRoute("/lucky-wheel");

    expect(await screen.findByRole("alert")).toHaveTextContent("Prizes from guest spins are for new accounts only, so this one couldn’t be added to your account. Your own daily spin is right here.");
    expect(await screen.findByRole("button", { name: "Spin for free" })).toBeEnabled();
    expect(screen.queryByTestId("wheel-result")).toBeNull();
    expect(screen.queryByTestId("wheel-finish-claim")).toBeNull();
    await new Promise((r) => setTimeout(r, 30));
    expect(claims).toHaveBeenCalledOnce();
  });

  it("expired (409): the reservation is closed, no bonus was added", async () => {
    claimWith(() => problem(409, "WHEEL_GUEST_EXPIRED"));
    renderRoute("/lucky-wheel");
    const card = await screen.findByTestId("wheel-claim-expired");
    expect(within(card).getByRole("heading", { name: "Your reservation has expired" })).toBeInTheDocument();
    expect(screen.queryByTestId("wheel-claimed")).toBeNull();
    expect(await screen.findByRole("button", { name: "Spin for free" })).toBeEnabled();
  });

  it("already claimed (409): says so and points at My bonuses", async () => {
    claimWith(() => problem(409, "WHEEL_GUEST_ALREADY_CLAIMED"));
    renderRoute("/lucky-wheel");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This prize has already been claimed.");
    expect(within(alert).getByRole("link", { name: "View my bonuses" })).toHaveAttribute("href", "/account?tab=bonuses");
  });

  it("nothing held — the gateway sends the service's 404 as HTTP 400, the code says which: nothing is said", async () => {
    const claims = claimWith(() => problem(400, "WHEEL_GUEST_NOTHING_HELD"));
    renderRoute("/lucky-wheel");
    await waitFor(() => expect(claims).toHaveBeenCalledOnce());
    expect(await screen.findByRole("button", { name: "Spin for free" })).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByTestId("wheel-unconfirmed")).toBeNull();
  });

  it("the answer is read by its errorCode, never its status: an error with no code is no answer, whatever the status", async () => {
    claimWith(() => HttpResponse.json({ status: 409, detail: "?" }, { status: 409, headers: { "content-type": "application/problem+json" } }));
    renderRoute("/lucky-wheel");
    expect(await screen.findByTestId("wheel-unconfirmed")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a claim whose answer was lost shows Check result, which asks the claim again — never a spin", async () => {
    const user = userEvent.setup();
    let calls = 0;
    const spins = vi.fn();
    const claims = claimWith(() => { calls += 1; return calls === 1 ? problem(502, "UPSTREAM_UNAVAILABLE") : HttpResponse.json(heldSpin(3, { outcome: "granted" })); });
    server.use(http.post("*/api/bonus/wheel/spin", () => { spins(); return HttpResponse.json(spinOf(0)); }));
    renderRoute("/lucky-wheel");

    const card = await screen.findByTestId("wheel-unconfirmed");
    expect(within(card).getByRole("heading", { name: "We couldn’t confirm your claim yet" })).toBeInTheDocument();
    expect(screen.queryByTestId("wheel-claimed")).toBeNull();
    await user.click(within(card).getByRole("button", { name: "Check result" }));

    expect(await screen.findByTestId("wheel-claimed")).toBeInTheDocument();
    expect(claims).toHaveBeenCalledTimes(2);
    expect(spins).not.toHaveBeenCalled();
  });

  it("a player with nothing held is never asked", async () => {
    const claims = vi.fn();
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("ready"))),
      http.post("*/api/bonus/wheel/guest-spin/claim", () => { claims(); return problem(400, "WHEEL_GUEST_NOTHING_HELD"); }),
    );
    renderRoute("/lucky-wheel");
    await screen.findByRole("button", { name: "Spin for free" });
    await new Promise((r) => setTimeout(r, 30));
    expect(claims).not.toHaveBeenCalled();
  });

  it("guest → sign in: the prize held in this visit is claimed as soon as the session is there", async () => {
    const user = userEvent.setup();
    let player = false;
    let claimed = false;
    const claims = vi.fn();
    server.use(
      http.get("*/api/id/sessions", () => (player ? HttpResponse.json(SESSIONS) : problem(401, "UNAUTHORIZED"))),
      http.post("*/api/id/auth/signin", () => { player = true; return cookieSession(); }),
      // the signed-in read carries the cookie's unbound prize, still held: that is what asks
      http.get("*/api/bonus/wheel", () => HttpResponse.json(player
        ? (claimed ? wheel("spunToday") : wheel("ready", { guestSpin: heldSpin(3, { replayed: true }) }))
        : wheel("signInRequired", { guestSpin: heldSpin(3, { replayed: true }) }))),
      http.post("*/api/bonus/wheel/guest-spin/claim", () => { claims(); claimed = true; return HttpResponse.json(heldSpin(3, { outcome: "granted" })); }),
    );
    renderRoute("/lucky-wheel");
    await user.click(within(await screen.findByTestId("wheel-finish-claim")).getByRole("button", { name: "Already a member? Sign in" }));

    const dialog = await screen.findByRole("dialog", { name: "Welcome back to ChoCho" });
    await user.click(within(dialog).getByRole("tab", { name: "Email" }));
    await user.type(within(dialog).getByLabelText("Email address"), "juan@example.test");
    await user.type(within(dialog).getByLabelText("Password"), "right-pass-1");
    await user.click(within(dialog).getByRole("button", { name: "Sign in" }));

    expect(await screen.findByTestId("wheel-claimed")).toBeInTheDocument();
    expect(screen.queryByTestId("wheel-finish-claim")).toBeNull();
    expect(claims).toHaveBeenCalledOnce();
  });
});

describe("two ways in: the wheel first, or the web app first (?intent=)", () => {
  /** Chrome's install offer, as the browser fires it. */
  function offerInstall() {
    const prompt = vi.fn(() => Promise.resolve());
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome: "dismissed" as const }) });
    act(() => {
      window.dispatchEvent(event);
    });
    return prompt;
  }
  const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
  const guestWheel = () => server.use(http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("guestReady"))));
  beforeEach(() => installStore.reset());

  it("by default the install is a small link under the Spin, and it opens the browser's own dialog", async () => {
    const user = userEvent.setup();
    const prompt = offerInstall();
    guestWheel();
    renderRoute("/lucky-wheel");
    await screen.findByRole("button", { name: "Spin for free" });

    const link = screen.getByTestId("wheel-install-link");
    expect(link).toHaveAccessibleName("Install ChoCho");
    expect(screen.queryByTestId("wheel-install-block")).toBeNull();
    // under the Spin, in reading order
    expect(spinButton().compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(link);
    expect(prompt).toHaveBeenCalledOnce();
  });

  it("?intent=app puts the gold install block first and the wheel under it — same wheel, same Spin", async () => {
    const user = userEvent.setup();
    const prompt = offerInstall();
    guestWheel();
    renderRoute("/lucky-wheel?intent=app");
    await screen.findByRole("button", { name: "Spin for free" });

    const block = screen.getByRole("region", { name: "ChoCho Web App" });
    expect(block).toHaveTextContent("Open the Lucky Wheel from your home screen.");
    expect(screen.queryByTestId("wheel-install-link")).toBeNull();
    const title = screen.getByRole("heading", { level: 1, name: "Daily Lucky Wheel" });
    expect(block.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId("wheel-condition")).toBeInTheDocument();
    await user.click(within(block).getByRole("button", { name: "Install ChoCho" }));
    expect(prompt).toHaveBeenCalledOnce();
  });

  it("only the allowlisted intent is honoured: anything else is the wheel-first page", async () => {
    offerInstall();
    guestWheel();
    renderRoute("/lucky-wheel?intent=%3Cscript%3E&foo=1");
    await screen.findByRole("button", { name: "Spin for free" });
    expect(screen.queryByTestId("wheel-install-block")).toBeNull();
    expect(screen.getByTestId("wheel-install-link")).toBeInTheDocument();
  });

  it.each(["/lucky-wheel", "/lucky-wheel?intent=app"])("%s: no install anywhere when the browser cannot add the site", async (url) => {
    guestWheel();
    renderRoute(url);
    await screen.findByRole("button", { name: "Spin for free" });
    expect(screen.queryByTestId("wheel-install-link")).toBeNull();
    expect(screen.queryByTestId("wheel-install-block")).toBeNull();
    expect(screen.queryByRole("button", { name: "Install ChoCho" })).toBeNull();
  });

  it("no install once the site runs from the home screen, even on an iPhone", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
      matches: query.includes("standalone") || query.includes("prefers-reduced-motion"), media: query, onchange: null,
      addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
    }) as unknown as MediaQueryList);
    installStore.reset();
    guestWheel();
    renderRoute("/lucky-wheel?intent=app");
    await screen.findByRole("button", { name: "Spin for free" });
    expect(screen.queryByRole("button", { name: "Install ChoCho" })).toBeNull();
  });

  it("iPhone: the link opens the existing three steps", async () => {
    const user = userEvent.setup();
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    installStore.reset();
    guestWheel();
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByTestId("wheel-install-link"));
    expect(await screen.findByRole("dialog", { name: "Add ChoCho to your Home Screen" })).toBeInTheDocument();
  });

  it("the install never sits beside a prize waiting to be claimed", async () => {
    offerInstall();
    server.use(http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("signInRequired", { guestSpin: heldSpin(3) }))));
    renderRoute("/lucky-wheel");
    await screen.findByTestId("wheel-finish-claim");
    expect(screen.queryByTestId("wheel-install-link")).toBeNull();
  });
});

describe("free spins on several games: the player picks one", () => {
  it("a fresh spin that lands on them offers the games (read from the lobby), and a pick is confirmed, sent and played", async () => {
    const user = userEvent.setup();
    let state: "ready" | "awaiting" | "chosen" = "ready";
    const chosen: { spinId: string; body: unknown }[] = [];
    const credited = () => awaiting({ outcome: "granted", chosenGameId: GAME_ID(1), replayed: true });
    server.use(signedIn(), gameReads(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(
        state === "ready" ? wheel("ready")
          : wheel("spunToday", { todaySpin: state === "chosen" ? credited() : awaiting({ replayed: true }), pendingChoices: state === "chosen" ? [] : [awaiting()] }),
      )),
      http.post("*/api/bonus/wheel/spin", () => { state = "awaiting"; return HttpResponse.json(awaiting()); }),
      http.post("*/api/bonus/wheel/spins/:spinId/choose", async ({ params, request }) => {
        chosen.push({ spinId: String(params.spinId), body: await request.json() });
        state = "chosen";
        return HttpResponse.json(credited());
      }),
    );
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));

    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByRole("heading", { name: "You won 10 free spins!" })).toBeInTheDocument();
    const card = await screen.findByTestId("wheel-choice");
    expect(card).toHaveTextContent("Choose your game");
    expect(card).toHaveTextContent(/Choose by Oct 18, 2026/);
    const list = within(card).getByRole("list", { name: "Games you can choose" });
    await waitFor(() => expect(within(list).getAllByRole("button")).toHaveLength(2)); // the unreadable third is left out
    expect(within(list).getByRole("button", { name: /Sweet Bonanza/ })).toHaveTextContent("Pragmatic Play");
    expect(within(list).getByRole("button", { name: /Gates of Olympus/ })).toBeInTheDocument();
    // today's prize is offered once — under the wheel, not again in the waiting list
    expect(screen.getAllByTestId("wheel-choice")).toHaveLength(1);

    await user.click(within(list).getByRole("button", { name: /Sweet Bonanza/ }));
    const dialog = await screen.findByRole("dialog", { name: "Play your free spins on Sweet Bonanza?" });
    expect(dialog).toHaveTextContent("Your 10 free spins will be added to Sweet Bonanza. You can’t change the game afterwards.");
    expect(chosen).toHaveLength(0); // nothing is sent before the player confirms
    await user.click(within(dialog).getByRole("button", { name: "Yes, choose this game" }));

    expect(await screen.findByRole("heading", { name: "10 free spins on Sweet Bonanza" })).toBeInTheDocument();
    expect(chosen).toEqual([{ spinId: awaiting().spinId, body: { gameId: GAME_ID(1) } }]);
    expect(screen.getByRole("link", { name: "Play now: Sweet Bonanza" })).toHaveAttribute("href", `/games/${GAME_ID(1)}/sweet-bonanza`);
    expect(screen.queryByRole("list", { name: "Games you can choose" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a pick after the deadline (409 WHEEL_NOT_AVAILABLE) says the time to choose has passed, and the wheel is read again", async () => {
    const user = userEvent.setup();
    let reads = 0;
    server.use(signedIn(), gameReads(),
      http.get("*/api/bonus/wheel", () => { reads += 1; return HttpResponse.json(wheel("spunToday", { todaySpin: awaiting({ replayed: true }), pendingChoices: [awaiting()] })); }),
      http.post("*/api/bonus/wheel/spins/:spinId/choose", () => problem(409, "WHEEL_NOT_AVAILABLE")),
    );
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: /Gates of Olympus/ }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Yes, choose this game" }));

    expect(await screen.findByRole("heading", { name: "The time to choose has passed" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Games you can choose" })).toBeNull();
    await waitFor(() => expect(reads).toBeGreaterThan(1));
  });

  it("a prize from an earlier day waits on the page — and in the bottom nav — even while the wheel is switched off", async () => {
    server.use(signedIn(), gameReads(), http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("unavailable", {
      available: false, segments: [], pendingChoices: [awaiting({ spinDay: "2026-10-14" })],
    }))));
    renderRoute("/lucky-wheel");
    expect(await screen.findByRole("heading", { name: "Choose a game for your free spins" })).toBeInTheDocument();
    const card = screen.getByTestId("wheel-choice");
    expect(card).toHaveTextContent("Won on Oct 14, 2026");
    expect(within(card).getByRole("heading", { name: "10 free spins" })).toBeInTheDocument();
    expect(await within(card).findByRole("button", { name: /Sweet Bonanza/ })).toBeEnabled();
    expect(screen.getByRole("heading", { name: "Lucky Wheel is resting" })).toBeInTheDocument();
    await waitFor(() => expect(navLabels()).toContain("Lucky Wheel"));
  });

  it("free spins on a single game are credited at once and name their game, with Play now", async () => {
    server.use(signedIn(), gameReads(), http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("spunToday", {
      todaySpin: spinOf(2, { freeSpinGameIds: [GAME_ID(2)], replayed: true }),
    }))));
    renderRoute("/lucky-wheel");
    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByRole("heading", { name: "You won 10 free spins!" })).toBeInTheDocument();
    expect(await within(result).findByText(/^Your free spins are on Gates of Olympus\. They can take up to 10 minutes to show up/)).toBeInTheDocument();
    expect(within(result).getByRole("link", { name: "Play now: Gates of Olympus" })).toHaveAttribute("href", `/games/${GAME_ID(2)}/gates-of-olympus`);
    expect(screen.queryByTestId("wheel-choice")).toBeNull();
  });
});

describe("a pick bonus still answers GAME_LAUNCH_REQUIRED (an older holding)", () => {
  it("the card no longer announces a play-first rule; the refusal keeps the prize choosable", async () => {
    const user = userEvent.setup();
    let picks = 0;
    server.use(signedIn(), gameReads(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("spunToday", { todaySpin: awaiting({ replayed: true }), pendingChoices: [awaiting()] }))),
      http.post("*/api/bonus/wheel/spins/:spinId/choose", () => { picks += 1; return problem(409, "GAME_LAUNCH_REQUIRED"); }),
    );
    renderRoute("/lucky-wheel");
    const card = await screen.findByTestId("wheel-choice");
    expect(within(card).queryByTestId("wheel-launch-rule")).toBeNull(); // owner 2026-10-28: free spins land before any real-money game

    await user.click(await within(card).findByRole("button", { name: /Gates of Olympus/ }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Yes, choose this game" }));

    expect(await within(card).findByText(/Free spins are added after your first real-money game/)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Browse games" })).toHaveAttribute("href", "/games");
    // not a conflict: the prize is still the player's, the list stays up for after they have played
    expect(screen.queryByRole("heading", { name: "This prize is already on a game" })).toBeNull();
    expect(within(card).getByRole("button", { name: /Sweet Bonanza/ })).toBeEnabled();
    expect(picks).toBe(1);
  });

  it("a single-game prize won before it waits to be claimed on its game", async () => {
    server.use(signedIn(), gameReads(), http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("spunToday", {
      todaySpin: awaiting({ freeSpinGameIds: [GAME_ID(2)], replayed: true }), pendingChoices: [awaiting({ freeSpinGameIds: [GAME_ID(2)] })],
    }))));
    renderRoute("/lucky-wheel");
    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByText("They’re added after your first real-money game — play one, then claim them just below.")).toBeInTheDocument();
    const card = await screen.findByTestId("wheel-choice");
    expect(card).toHaveTextContent("Claim your free spins");
    expect(card).toHaveTextContent("Your free spins are on this game. Claim them once you’ve played a game for real money.");
    expect(await within(card).findByRole("button", { name: /Gates of Olympus/ })).toHaveTextContent("Claim");
  });
});

describe("extra spins an operator gave the player", () => {
  it("after the daily spin the Spin is ready again, shows how many are left, and each tap sends its own requestId", async () => {
    const user = userEvent.setup();
    let extra = 2;
    let latest = spinOf(1, { replayed: true }); // today's daily spin, already used
    const bodies: { requestId?: string }[] = [];
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel(extra > 0 ? "ready" : "spunToday", { todaySpin: latest, extraSpins: extra }))),
      http.post("*/api/bonus/wheel/spin", async ({ request }) => {
        bodies.push((await request.json()) as { requestId?: string });
        extra -= 1;
        latest = spinOf(3, { spinId: `0192b0a0-0000-7000-8000-0000000002b${bodies.length}`, source: "granted" });
        return HttpResponse.json(latest);
      }),
    );
    renderRoute("/lucky-wheel");

    expect(await screen.findByTestId("wheel-extra")).toHaveTextContent("+2 extra spins");
    // "one free spin a day" stays true: the extra spins are a badge, and the daily countdown a footnote
    expect(screen.getByTestId("wheel-summary")).toHaveTextContent("One free spin a day.");
    expect(spinButton()).toHaveTextContent("Spin for free");
    expect(spinButton()).toBeEnabled();
    expect(screen.getByText("Next free daily spin in")).toBeInTheDocument();
    expect(within(screen.getByTestId("wheel-result")).getByRole("heading", { name: "No prize this time" })).toBeInTheDocument();
    // a miss with extra spins left is not "come back tomorrow"
    expect(screen.getByTestId("wheel-result")).toHaveTextContent("you still have extra spins");

    await user.click(spinButton());
    const result = await screen.findByTestId("wheel-result");
    await waitFor(() => expect(within(result).getByRole("heading", { name: "You won ₱500 bonus!" })).toBeInTheDocument());
    expect(result).toHaveTextContent("Extra spin");
    await waitFor(() => expect(screen.getByTestId("wheel-extra")).toHaveTextContent("+1 extra spin"));
    expect(spinButton()).toBeEnabled();

    await user.click(spinButton());
    await waitFor(() => expect(screen.queryByTestId("wheel-extra")).toBeNull());
    await waitFor(() => expect(spinButton()).toHaveTextContent("Spun today"));
    expect(bodies).toHaveLength(2);
    expect(bodies[0]!.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(bodies[1]!.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(bodies[0]!.requestId).not.toBe(bodies[1]!.requestId);
  });
});

describe("a spin whose answer was lost (frame 11)", () => {
  it("shows Check result — not a win, a miss or a Spin — and the re-read finds that tap's spin without a second request", async () => {
    const user = userEvent.setup();
    let recorded = false;
    const ids: string[] = [];
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(recorded
        ? wheel("spunToday", { todaySpin: spinOf(3, { replayed: true }) })
        : wheel("ready"))),
      // the spin was drawn, but its answer never reached the phone
      http.post("*/api/bonus/wheel/spin", async ({ request }) => {
        ids.push(((await request.json()) as { requestId: string }).requestId);
        recorded = true;
        return problem(502, "UPSTREAM_UNAVAILABLE");
      }),
    );
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));

    const card = await screen.findByTestId("wheel-unconfirmed");
    expect(within(card).getByRole("heading", { name: "Checking your spin" })).toBeInTheDocument();
    expect(card).toHaveTextContent("We couldn’t confirm your result yet.");
    expect(within(card).getByRole("button", { name: "Contact support" })).toBeInTheDocument();
    expect(screen.queryByTestId("wheel-spin")).toBeNull(); // no other draw while this one is unresolved
    expect(screen.queryByTestId("wheel-result")).toBeNull();

    await user.click(within(card).getByRole("button", { name: "Check result" }));
    const result = await screen.findByTestId("wheel-result");
    expect(within(result).getByRole("heading", { name: "You won ₱500 bonus!" })).toBeInTheDocument();
    expect(segmentAtPointer(rotation(), 4)).toBe(3);
    expect(screen.queryByTestId("wheel-unconfirmed")).toBeNull();
    expect(ids).toHaveLength(1);
  });

  it("when no spin was recorded, the next tap sends the SAME requestId, so it never spends a second spin", async () => {
    const user = userEvent.setup();
    const ids: string[] = [];
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("ready", { todaySpin: spinOf(1, { replayed: true }), extraSpins: 1 }))),
      http.post("*/api/bonus/wheel/spin", async ({ request }) => {
        ids.push(((await request.json()) as { requestId: string }).requestId);
        return ids.length === 1 ? problem(502, "UPSTREAM_UNAVAILABLE") : HttpResponse.json(spinOf(0, { source: "granted", spinId: "0192b0a0-0000-7000-8000-0000000002c1" }));
      }),
    );
    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));
    // the wheel is the same control while unknown: it checks, it does not spin
    await screen.findByTestId("wheel-unconfirmed");
    await user.click(wheelTap());
    expect(await screen.findByRole("alert")).toHaveTextContent("No spin was recorded, so nothing was used. You can spin now.");
    expect(ids).toHaveLength(1);

    await user.click(await screen.findByRole("button", { name: "Spin for free" }));
    await waitFor(() => expect(ids).toHaveLength(2));
    expect(ids[1]).toBe(ids[0]);
  });

  it("the unanswered tap's id survives a reload of the page, for the same wheel day", async () => {
    const user = userEvent.setup();
    const ids: string[] = [];
    const next = new Date(Date.now() + 5 * HOUR).toISOString();
    server.use(signedIn(),
      http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("ready", { nextSpinAt: next }))),
      http.post("*/api/bonus/wheel/spin", async ({ request }) => {
        ids.push(((await request.json()) as { requestId: string }).requestId);
        return ids.length === 1 ? problem(502, "UPSTREAM_UNAVAILABLE") : HttpResponse.json(spinOf(0, { replayed: true }));
      }),
    );
    const first = renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));
    await screen.findByTestId("wheel-unconfirmed");
    first.unmount();

    renderRoute("/lucky-wheel");
    await user.click(await screen.findByRole("button", { name: "Spin for free" }));
    await waitFor(() => expect(ids).toHaveLength(2));
    expect(ids[1]).toBe(ids[0]);
  });
});

describe("the bottom nav's Lucky Wheel (owner 2026-10-15: only while the skin has a wheel)", () => {
  it("is hidden while bonus says there is no wheel (four items), and appears once it is switched on", async () => {
    let on = false;
    server.use(http.get("*/api/bonus/wheel", () => HttpResponse.json(on ? wheel("closedToday") : wheel("unavailable", { available: false, segments: [] }))));
    const { queryClient } = renderRoute("/promotions");
    await waitFor(() => expect(queryClient.getQueryData(queryKeys.session.wheel())).toBeDefined());
    expect(navLabels()).toEqual(["Home", "Games", "Wallet", "Bonuses"]);
    expect(bottomNav()).toHaveClass("grid-cols-4");

    on = true; // switched on in the back office; closed today still means there is a wheel
    await queryClient.invalidateQueries({ queryKey: queryKeys.session.wheel() });
    await waitFor(() => expect(navLabels()).toEqual(["Home", "Games", "Wallet", "Bonuses", "Lucky Wheel"]));
    expect(bottomNav()).toHaveClass("grid-cols-5");
    expect(within(bottomNav()).getByRole("link", { name: "Lucky Wheel" })).toHaveAttribute("href", "/lucky-wheel");
  });

  it("is not flashed while the wheel is still loading, nor shown when it cannot be read", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => { release = r; });
    server.use(http.get("*/api/bonus/wheel", async () => { await gate; return problem(502, "UPSTREAM_UNAVAILABLE"); }));
    const { queryClient } = renderRoute("/vip");
    await waitFor(() => expect(navLabels()).toHaveLength(4));
    expect(navLabels()).not.toContain("Lucky Wheel");
    release();
    await waitFor(() => expect(queryClient.getQueryState(queryKeys.session.wheel())?.status).toBe("error"));
    expect(navLabels()).toEqual(["Home", "Games", "Wallet", "Bonuses"]);
  });

  it("is shown while the wheel is off if the player has extra spins there", async () => {
    server.use(signedIn(), http.get("*/api/bonus/wheel", () => HttpResponse.json(wheel("unavailable", { available: false, segments: [], extraSpins: 3 }))));
    renderRoute("/promotions");
    await waitFor(() => expect(navLabels()).toContain("Lucky Wheel"));
  });

  it("a direct visit while there is no wheel shows the resting page", async () => {
    renderRoute("/lucky-wheel"); // the default answer: unavailable
    expect(await screen.findByRole("heading", { name: "Lucky Wheel is resting" })).toBeInTheDocument();
    expect(navLabels()).not.toContain("Lucky Wheel");
  });
});
