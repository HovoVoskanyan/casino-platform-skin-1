import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/api/problem";
import { Button, Spinner } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { SpinsHowTo } from "@/features/bonus/spins-how-to";
import { SectionTitle } from "@/components/ui/section-title";
import { cn } from "@/lib/utils";
import { authDialog } from "@/features/auth/auth-dialog-state";
import { useSession } from "@/features/auth/session";
import { supportPanel } from "@/features/support/support-store";
import { useGame } from "@/features/lobby/api";
import { instant, newSpinRequestId, spinGameId, useClaimGuestSpin, useGuestSpinWheel, useRefreshWheel, useSpinWheel, useWheel, wheelQuery, type Wheel, type WheelSpin } from "./api";
import { formatCountdown, useCountdown } from "./countdown";
import { formatInstant, indexOfSpin, prizeText, resultCopy, zoneCity, type ResultCopy } from "./copy";
import { ChoiceCard, PendingChoices, PlayNow } from "./game-choice";
import { BonusSlotWait, ClaimExpired, FinishClaim, PrizeSheet, Unconfirmed, VerifyEmail } from "./guest-claim";
import { pendingSpin } from "./pending-spin";
import { InstallBlock, InstallLink } from "./install-entry";
import { GOLD_CTA, QUIET_LINK, SPIN_CTA, SPIN_CTA_OFF, TEXT_LINK } from "./styles";
import { useWheelMotion } from "./use-wheel-motion";
import { WheelGraphic } from "./wheel-graphic";

const RETURN_TO = "/lucky-wheel";

/** Which campaign the visitor came for (`?intent=`): the wheel first (the default), or the web app first. */
export type WheelIntent = "wheel" | "app";

/**
 * The Lucky Wheel page (bottom nav → /lucky-wheel), rebuilt to the 2026-12 handoff under the owner's decisions of
 * 2026-12-27. One free spin a day, inside the site's Shell: the headline and what it costs (nothing), the drawn wheel
 * with the ChoCho mark in its hub, ONE burgundy Spin under it (a tap on the wheel is the same tap), what a guest must
 * know before spinning, a small install link, the rules. From 900px (and on a phone on its side) the actions sit
 * left and the wheel right. `?intent=app` puts the gold install block first and changes nothing else.
 *
 * Bonus decides everything — what is on the wheel, who may spin, where it lands, what a guest's held prize becomes —
 * and the page shows it. A guest may spin; a prize is held 24 hours for a NEW account with a confirmed email. Free
 * spins on several games still wait for the player to pick one (owner 2026-10-16), shown even while the wheel is off.
 */
export function LuckyWheel({ intent = "wheel" }: { intent?: WheelIntent }) {
  const { t } = useTranslation();
  const wheel = useWheel();
  const data = wheel.data;
  const title = data?.name?.trim() || t("wheel.title");

  let body: ReactNode;
  if (wheel.isPending) body = <Hero title={title} summary={t("wheel.subtitle")} wheel={<WheelSkeleton />}><span role="status" aria-busy="true" className="sr-only">{t("wheel.loading")}</span></Hero>;
  else if (!data) {
    body = (
      <Hero title={title}>
        <Notice tone="error" className="w-full">{t("wheel.loadFailed")}</Notice>
        <Button variant="secondary" className="min-h-11" onClick={() => void wheel.refetch()} loading={wheel.isFetching}>{t("wheel.retry")}</Button>
      </Hero>
    );
  } else if (isResting(data)) body = <Hero title={title}><Resting data={data} /></Hero>;
  else body = <WheelPlay data={data} title={title} intent={intent} />;

  return (
    <>
      {intent === "app" ? <InstallBlock /> : null}
      <section
        aria-labelledby="lucky-wheel-title"
        className="relative flex flex-col items-center gap-[18px] overflow-hidden rounded-[22px] border border-[rgba(201,160,255,.28)] bg-[radial-gradient(120%_70%_at_50%_0%,#3a1263_0%,#210b39_55%,#180725_100%)] px-4 pt-5 pb-6 shadow-[0_24px_60px_rgba(6,3,11,.6)] [@media(max-height:620px)]:pt-3 min-[600px]:px-7 min-[600px]:pt-7 min-[900px]:px-10 min-[900px]:py-10 short:gap-3 short:pt-4 short:pb-4"
      >
        {/* earlier days' prizes still waiting for a game; while the wheel is up it lists them itself, minus the one under it */}
        {data && isResting(data) ? <div className="relative w-full max-w-[720px] empty:hidden"><PendingChoices data={data} /></div> : null}
        {body}
      </section>
      <Rules timeZone={data?.timeZone} guests={!!data?.guestSpinsEnabled} />
    </>
  );
}

/**
 * The hero's layout: headline, wheel, actions — stacked and centred on a phone; from 900px wide, and on a phone on
 * its side (`duo`), the headline and actions are the left column and the wheel the right, both starting at the top:
 * a tall card on the left (a prize with its game, a claim) grows downwards and never pushes the headline or the wheel
 * down the panel. The DOM order is the reading order either way. `lead` sits between the headline and the wheel: a claim must not start under the fold.
 */
function Hero({ title, summary, wheel, wheelHidden = false, lead, children }: {
  title: string;
  summary?: string;
  wheel?: ReactNode;
  /** The wheel stays mounted (it keeps its place) but is not shown: a guest's saved prize takes its room (frame 04). */
  wheelHidden?: boolean;
  /** What must be seen before the wheel: where a guest's prize stands. Announced when it appears. */
  lead?: ReactNode;
  children: ReactNode;
}) {
  const two = !!wheel && !wheelHidden;
  return (
    <div className={cn("relative grid w-full grid-cols-1 justify-items-center gap-y-4 text-center [@media(max-height:620px)]:gap-y-[10px] short:gap-y-2", two ? "duo:grid-cols-[minmax(0,1fr)_auto] duo:grid-rows-[auto_auto_1fr] duo:items-start duo:justify-items-start duo:gap-x-10 duo:text-left short:gap-x-6" : null)}>
      <div className={cn("flex max-w-[480px] flex-col gap-[6px]", two ? "duo:col-start-1 duo:row-start-1" : null)}>
        <h1 id="lucky-wheel-title" className="m-0 text-[28px] leading-[1.12] font-extrabold tracking-[-0.6px] text-balance text-[#ffdc79] [@media(max-height:620px)]:text-[24px] min-[900px]:text-[44px] min-[900px]:tracking-[-1.2px] min-[900px]:text-cc-ink short:text-[22px]">{title}</h1>
        {summary ? <p data-testid="wheel-summary" className="m-0 text-[14.5px] leading-[1.5] font-medium text-pretty text-[#e5d5f7] [@media(max-height:620px)]:text-[13px] [@media(max-height:620px)]:leading-[1.35] min-[900px]:text-[16px] short:text-[13px]">{summary}</p> : null}
      </div>
      <div role="status" aria-live="polite" className={cn("flex w-full max-w-[420px] min-w-0 flex-col items-center gap-3 empty:hidden", two ? "duo:col-start-1 duo:row-start-2 duo:items-start" : null)}>{lead}</div>
      {wheel ? <div className={cn("relative flex flex-none flex-col items-center", wheelHidden ? "hidden" : "duo:col-start-2 duo:row-span-3 duo:row-start-1 duo:self-start")}>{wheel}</div> : null}
      <div className={cn("flex w-full max-w-[420px] min-w-0 flex-col items-center gap-3 empty:hidden short:gap-2", two ? "duo:col-start-1 duo:row-start-3 duo:items-start duo:self-start" : null)}>{children}</div>
    </div>
  );
}

/** The wheel's size: 232–278px on a phone, 400px beside the actions, and no taller than a phone on its side allows. */
const WHEEL_SIZE = "[@media(max-height:620px)]:w-[min(278px,62vw)] min-[900px]:w-[400px] short:w-[min(210px,58vh)]!";

/** States with no wheel to play: switched off, ended, this player barred — or a wheel with no slices. */
function isResting(data: Wheel): boolean {
  if (data.state === "unavailable" || data.state === "ended" || data.state === "restricted") return true;
  return data.segments.length === 0 && !data.todaySpin;
}

function WheelSkeleton() {
  return (
    <span aria-hidden className={cn("relative flex aspect-square w-[min(278px,72vw)] animate-pulse items-center justify-center rounded-full border-[12px] border-[rgba(255,201,60,.35)] bg-cc-surface-raised", WHEEL_SIZE)}>
      {/* the hub, empty while loading — and no Spin under it that might not be there */}
      <span className="aspect-square w-[24%] rounded-full border-[3px] border-[rgba(255,201,60,.45)] bg-[#2c1050]" />
    </span>
  );
}

function Resting({ data }: { data: Wheel }) {
  const { t } = useTranslation();
  const key = data.state === "ended" ? "ended" : data.state === "restricted" ? "restricted" : "resting";
  return (
    <div className="flex flex-col items-center gap-4 py-2 text-center">
      <img src="/nav-wheel.webp" alt="" className="h-[84px] w-[84px] object-contain opacity-80 drop-shadow-[0_8px_16px_rgba(0,0,0,.6)] grayscale-[35%]" />
      <div role="status" className="flex max-w-[420px] flex-col gap-2">
        <h2 className="m-0 text-[19px] font-extrabold text-[#ffd98a]">{t(`wheel.${key}.title`)}</h2>
        <p className="m-0 text-[14px] leading-[1.55] font-medium text-pretty text-cc-lavender">{t(`wheel.${key}.body`)}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {key === "restricted" ? (
          <button type="button" className={QUIET_LINK} onClick={(e) => supportPanel.open(e.currentTarget)}>{t("wheel.contactSupport")}</button>
        ) : null}
        <Link to="/" className={cn(GOLD_CTA, "min-w-0 px-7 text-[15.5px] hover:text-[#2c1400]")}>{t("wheel.backHome")}</Link>
      </div>
    </div>
  );
}

type Phase = "idle" | "waiting" | "landing";

/** What the button under the wheel says and does: the one Spin, or why there is none (these lived on the hub until 2026-12-27). */
type ButtonKind = "spin" | "signIn" | "spinning" | "spun" | "closed" | "locked";

/** A one-line notice under the button. */
type Flash = "notAvailable" | "generic" | "guestLimit" | "noSpin" | "notNew" | "alreadyClaimed" | "claimFailed" | "credited" | null;

/**
 * How a failed call is read — by `errorCode` only, never by status (the gateway rewrites a service's 404 to 400 and
 * keeps the code). No code, a network failure or the edge's "upstream unavailable" is NO ANSWER: the request may have
 * happened. A dead session is neither a refusal nor a lost answer. Every other code is the server's named refusal.
 */
const NO_ANSWER = new Set(["NETWORK", "UNKNOWN", "UPSTREAM_UNAVAILABLE"]);
const SESSION_GONE = new Set(["UNAUTHORIZED", "SESSION_NOT_LIVE", "REFRESH_TOKEN_INVALID"]);

/** A guest's prize on its way to an account: held, waiting for a confirmed email, or timed out. */
const inClaim = (s: WheelSpin | null | undefined): boolean => !!s && (s.outcome === "held" || s.outcome === "awaitingVerification" || s.outcome === "expired");

function buttonKind(data: Wheel, spinning: boolean): ButtonKind {
  if (spinning) return "spinning";
  switch (data.state) {
    case "ready":
    case "guestReady": return "spin";
    case "signInRequired": return "signIn";
    case "spunToday": return "spun";
    case "nothingToWin": return "locked";
    default: return "closed"; // closedToday (unavailable / ended / restricted never show the wheel)
  }
}

/**
 * The one Spin, under the wheel (owner 2026-12-27): burgundy while there is something to tap for, the page's purple
 * and disabled when not — named for why ("Spun today", "Closed today"…). While the wheel turns it stays focused but
 * inert (aria-disabled) so a keyboard user keeps their place.
 */
function SpinButton({ kind, onSpin, buttonRef }: { kind: ButtonKind; onSpin: () => void; buttonRef: React.Ref<HTMLButtonElement> }) {
  const { t } = useTranslation();
  const live = kind === "spin" || kind === "signIn";
  const label = kind === "spin" ? t("wheel.spin") : kind === "signIn" ? t("wheel.signInToSpin") : kind === "spinning" ? t("wheel.spinning") : t(`wheel.button.${kind}`);
  return (
    <button
      ref={buttonRef}
      type="button"
      data-testid="wheel-spin"
      data-kind={kind}
      onClick={live ? onSpin : undefined}
      disabled={!live && kind !== "spinning"}
      aria-disabled={kind === "spinning" || undefined}
      aria-busy={kind === "spinning" || undefined}
      className={live || kind === "spinning" ? SPIN_CTA : SPIN_CTA_OFF}
    >
      {kind === "spinning" ? <Spinner className="h-5 w-5 border-[3px]" /> : null}
      {label}
    </button>
  );
}

/**
 * The wheel, its one Spin and whatever today holds: the prize, the countdown, why there is nothing to spin — and, for
 * a guest's prize, where its claim stands. The button and a tap on the wheel are the same handler behind one lock, so
 * two taps are one request; every request carries the tap's id, and a tap whose answer never came shows "Check
 * result", which reads what exists and never draws again.
 */
function WheelPlay({ data, title, intent }: { data: Wheel; title: string; intent: WheelIntent }) {
  const { t, i18n } = useTranslation();
  const { signedIn } = useSession();
  const qc = useQueryClient();
  const spinner = useSpinWheel();
  const guestSpinner = useGuestSpinWheel();
  const claimer = useClaimGuestSpin();
  const refresh = useRefreshWheel();
  const motion = useWheelMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<WheelSpin | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  // the prize whose game the player has tried to pick: its card stays up (with the outcome) after the wheel is re-read
  const [actedOn, setActedOn] = useState<string | null>(null);
  // a spin was sent and no answer came: nothing is known until the wheel is read again
  const [unknown, setUnknown] = useState(false);
  const [checking, setChecking] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [claimIssue, setClaimIssue] = useState<"expired" | "unknown" | null>(null);
  const [stillUnverified, setStillUnverified] = useState(false);
  const busy = useRef(false);
  const landed = useRef<string | null>(null);
  const placedFor = useRef<number | null>(null);
  // a tap whose answer never came keeps its id, so tapping again replays that spin instead of spending another
  const unanswered = useRef<string | null>(null);
  // the latest spin the wheel showed when the unanswered tap went out: a newer one is that tap's spin
  const baseline = useRef<string | null>(null);
  const claimAsked = useRef(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef<HTMLButtonElement>(null);
  const finishRef = useRef<HTMLButtonElement>(null);
  const checkRef = useRef<HTMLButtonElement>(null);

  const segments = data.segments;
  const n = segments.length;
  const today = data.todaySpin ?? null;
  const gs = data.guestSpin;
  const canSpin = data.state === "ready" || data.state === "guestReady";
  const day = String(data.nextSpinAt ?? "");

  // A guest's prize in a claim state: the wheel's word on it, else this visit's spin until the wheel has it too.
  const claimed = (inClaim(gs) ? gs : inClaim(result) ? result : null) ?? null;
  const claimSpin = claimed;
  // A claimed bonus-money prize waiting for the account's active bonus to end: on the guest spin, and on today's.
  const waiting = !signedIn ? null : gs?.outcome === "awaitingBonusSlot" ? gs : today?.outcome === "awaitingBonusSlot" ? today : null;
  const held = claimSpin?.outcome === "held";
  // A guest's miss today: shown until they may spin again.
  const guestMiss = !signedIn && gs?.outcome === "noPrize" && !canSpin ? gs : null;
  // A player's claimed guest prize on its way to being credited (bound, email verified, credit in flight): from any
  // wheel day, so it may not be today's spin.
  const bound = signedIn && gs && !inClaim(gs) && gs.outcome !== "noPrize" && gs.outcome !== "awaitingBonusSlot" ? gs : null;
  // this visit's spin, until the wheel re-read has it too (then bonus's latest word on it: e.g. credited on a game)
  const fresh = result && !inClaim(result) ? result : null;
  const settled = (today?.outcome === "awaitingBonusSlot" ? null : today) ?? guestMiss ?? bound;
  const shown = fresh && settled?.spinId !== fresh.spinId ? fresh : settled;
  const extra = data.extraSpins;

  // Where the wheel rests when nothing is spinning: on the latest slice (a reload after a spin), else on slice 0.
  // Never under a spin in flight, and never back onto a slice it has just animated to (the refetch after a spin).
  const anchor = today ?? guestMiss ?? bound ?? waiting ?? (inClaim(gs) ? gs : null);
  useLayoutEffect(() => {
    if (busy.current || n === 0) return;
    if (anchor ? landed.current === anchor.spinId && placedFor.current === n : placedFor.current === n) return;
    motion.rest(anchor ? Math.max(0, indexOfSpin(segments, anchor)) : 0, n);
    placedFor.current = n;
    landed.current = anchor?.spinId ?? null;
  }, [anchor, segments, n, motion]);

  const spinning = phase !== "idle";
  // a guest who has spun today (a miss, a prize, a prize timed out): their part is done until the next wheel day
  const guestUsed = !signedIn && (!!guestMiss || !!fresh?.guest || (claimSpin?.outcome === "expired" && data.state !== "guestReady"));
  // the countdown to the next free daily spin: the main thing once today is used up; secondary while extra spins remain
  const dailyUsed = data.state === "closedToday" || data.state === "spunToday" || (!!shown && !shown.guest) || guestUsed;
  const countdownTarget = dailyUsed ? instant(data.nextSpinAt) ?? instant(shown?.nextSpinAt) : null;
  const remaining = useCountdown(countdownTarget, data.clockOffsetMs, () => {
    // a new wheel day: yesterday's prize goes, the wheel is read again
    setResult(null);
    void refresh();
  });

  /**
   * Bind the browser's held prize to the account that has just signed in — asked ONCE per sign-in. The server
   * decides: credited, waiting for a confirmed email, not a new account, expired, already claimed, nothing held.
   * No answer (network, 5xx) leaves it unknown, with "Check result" to ask again; a claim never spins.
   */
  const claimAsync = claimer.mutateAsync;
  const runClaim = useCallback(async () => {
    const key = wheelQuery().queryKey;
    try {
      const s = await claimAsync();
      // a prize still on its way stays the wheel's to tell (its card reads the wheel); a credited one is this visit's result
      const onItsWay = s.outcome === "awaitingVerification" || s.outcome === "awaitingBonusSlot";
      qc.setQueryData(key, (w) => (w ? { ...w, guestSpin: onItsWay ? s : null } : w));
      setClaimIssue(null);
      setResult(onItsWay ? null : s);
    } catch (e) {
      const err = toApiError(e);
      const code = err.errorCode;
      if (SESSION_GONE.has(code)) {
        claimAsked.current = false; // the session went: the next sign-in asks again
      } else if (NO_ANSWER.has(code)) {
        setClaimIssue("unknown");
      } else {
        // the server's named refusal: final for this account
        qc.setQueryData(key, (w) => (w ? { ...w, guestSpin: null } : w));
        setResult(null);
        setClaimIssue(code === "WHEEL_GUEST_EXPIRED" ? "expired" : null);
        if (code === "WHEEL_GUEST_NOT_NEW_ACCOUNT") setFlash("notNew");
        else if (code === "WHEEL_GUEST_ALREADY_CLAIMED") setFlash("alreadyClaimed");
        else if (code !== "WHEEL_GUEST_EXPIRED" && code !== "WHEEL_GUEST_NOTHING_HELD" && code !== "NOT_FOUND" && code !== "PLAYER_RESTRICTED") setFlash("claimFailed");
      }
    } finally {
      setSheet(false);
      void qc.invalidateQueries({ queryKey: key });
    }
  }, [claimAsync, qc]);

  // The wheel read is the only word on a prize: a signed-in read that shows one still `held` (this browser's cookie
  // holds it, no account has it) is the cue to ask — once per sign-in. The server stops sending it to an account it
  // has refused, so nothing here remembers a refusal.
  const heldOnWheel = gs?.outcome === "held";
  useEffect(() => {
    if (!signedIn) {
      claimAsked.current = false;
      // signed out: what the last account was told does not apply to the next one
      const id = window.setTimeout(() => setClaimIssue((issue) => (issue === "unknown" ? null : issue)), 0);
      return () => window.clearTimeout(id);
    }
    if (claimAsked.current || !heldOnWheel) return;
    // after this render, and once only (the flag is taken when the request goes out, so a re-run cannot double it)
    const id = window.setTimeout(() => {
      if (claimAsked.current) return;
      claimAsked.current = true;
      void runClaim();
    }, 0);
    return () => window.clearTimeout(id);
  }, [signedIn, heldOnWheel, runClaim]);

  // Waiting for a confirmed email, or for the account's active bonus to end: the credit comes from the server's own event, not from this browser's token (one
  // minted before the confirmation still says "unverified"). So the wheel is read again whenever the player comes back
  // to this tab — the confirmation link opens in another — and slowly while they stay on it.
  const awaiting = signedIn && (gs?.outcome === "awaitingVerification" || !!waiting);
  const rereadEvery = waiting ? 60_000 : 20_000;
  useEffect(() => {
    if (!awaiting) return;
    const reread = () => { if (document.visibilityState === "visible") void refresh(); };
    window.addEventListener("focus", reread);
    document.addEventListener("visibilitychange", reread);
    const id = window.setInterval(reread, rereadEvery);
    return () => {
      window.removeEventListener("focus", reread);
      document.removeEventListener("visibilitychange", reread);
      window.clearInterval(id);
    };
  }, [awaiting, rereadEvery, refresh]);

  const kind = buttonKind(data, spinning);
  // No Spin while a prize waits to be claimed, while a spin's answer is unknown, or once a guest has had today's spin.
  const hideSpin = unknown || held || guestUsed;
  const tappable = unknown || (!hideSpin && (kind === "spin" || kind === "signIn"));

  /** Read the wheel again after a lost answer: a spin newer than the one shown before is that tap's spin. */
  async function check() {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    try {
      const now = await qc.fetchQuery({ ...wheelQuery(), staleTime: 0 });
      const latest = (now.todaySpin ?? now.guestSpin)?.spinId ?? null;
      if (latest && latest !== baseline.current) {
        unanswered.current = null;
        pendingSpin.clear();
      } else if (now.state === "ready" || now.state === "guestReady") {
        setFlash("noSpin"); // nothing was drawn: the next tap sends the same id again
      }
      setUnknown(false);
      resultRef.current?.focus();
    } catch {
      // still no answer: it stays unknown, and Check result stays
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }

  async function spin() {
    if (busy.current) return;
    if (unknown) {
      void check();
      return;
    }
    if (hideSpin) return;
    if (data.state === "signInRequired") {
      authDialog.open("signin", RETURN_TO);
      return;
    }
    if (!canSpin) return;
    const asGuest = data.state === "guestReady";
    if (asGuest && signedIn) {
      void refresh(); // signed in a moment ago: the wheel is about to say what this player may do
      return;
    }
    busy.current = true;
    setFlash(null);
    setPhase("waiting");
    motion.startWaiting();
    const requestId = unanswered.current ?? pendingSpin.read(day) ?? newSpinRequestId();
    unanswered.current = requestId;
    pendingSpin.keep(requestId, day);
    baseline.current = (today ?? gs)?.spinId ?? null;
    let lost = false;
    try {
      const s = await (asGuest ? guestSpinner : spinner).mutateAsync({ requestId });
      unanswered.current = null;
      pendingSpin.clear();
      const index = indexOfSpin(segments, s);
      if (s.replayed || index < 0) {
        // this tap's spin already existed (a retry after a lost answer, another tab): no show, just where it landed
        motion.rest(Math.max(0, index), n);
      } else {
        setPhase("landing");
        await motion.land(index, n);
      }
      landed.current = s.spinId;
      placedFor.current = n;
      setResult(s);
      if (asGuest && s.outcome === "held") {
        setSheet(true); // the sheet takes focus
      } else {
        const focused = document.activeElement;
        if (!focused || focused === document.body || focused === spinRef.current) resultRef.current?.focus();
      }
    } catch (e) {
      motion.coast();
      const err = toApiError(e);
      if (!NO_ANSWER.has(err.errorCode)) {
        // the server's named refusal is final for this tap
        unanswered.current = null;
        pendingSpin.clear();
        if (err.errorCode === "WHEEL_NOT_AVAILABLE") setFlash("notAvailable");
        else if (err.errorCode === "WHEEL_GUEST_LIMIT") setFlash("guestLimit");
        else if (err.errorCode !== "PLAYER_RESTRICTED") setFlash("generic");
      } else {
        // no answer (network, no code, upstream down): the spin may exist — say nothing about it until the wheel is read again
        lost = true;
        setUnknown(true);
      }
    } finally {
      busy.current = false;
      setPhase("idle");
      if (lost) window.setTimeout(() => checkRef.current?.focus(), 0);
      else void refresh();
    }
  }

  /** "I've confirmed": the wheel is read again — the prize gone from it means it was credited. */
  async function checkVerified() {
    setChecking(true);
    setStillUnverified(false);
    try {
      const now = await qc.fetchQuery({ ...wheelQuery(), staleTime: 0 });
      if (!now.guestSpin) setFlash("credited");
      else if (now.guestSpin.outcome === "awaitingVerification") setStillUnverified(true);
    } catch {
      // no answer: the card stays as it is
    } finally {
      setChecking(false);
    }
  }

  const register = () => {
    setSheet(false);
    authDialog.open("register", RETURN_TO);
  };
  const signIn = () => {
    setSheet(false);
    authDialog.open("signin", RETURN_TO);
  };

  const ineligible = segments.some((s) => !s.eligible);
  const choosing = signedIn && !!shown && shown.prizeType === "freeSpins" && (shown.outcome === "awaitingGame" || actedOn === shown.spinId);
  const zone = zoneCity(data.timeZone);
  const nextAt = formatInstant(data.nextSpinAt ?? shown?.nextSpinAt, i18n.language, data.timeZone);

  // The guest's prize and where its claim stands.
  let claim: ReactNode = null;
  if (spinning || unknown) claim = null;
  else if (claimIssue === "expired" || claimSpin?.outcome === "expired") claim = <ClaimExpired />;
  else if (claimSpin?.outcome === "awaitingVerification" && signedIn) claim = <VerifyEmail spin={claimSpin} timeZone={data.timeZone} onCheck={() => void checkVerified()} checking={checking} still={stillUnverified} />;
  else if (waiting) claim = <BonusSlotWait spin={waiting} timeZone={data.timeZone} />;
  else if (claimIssue === "unknown" && signedIn) {
    claim = <Unconfirmed title={t("wheel.claim.unknown.title")} body={t("wheel.claim.unknown.body")} checking={claimer.isPending} onCheck={() => { setClaimIssue(null); void runClaim(); }} />;
  } else if (held && claimSpin) {
    claim = signedIn
      ? <Line>{t("wheel.claim.pending")}</Line>
      : sheet ? null // the sheet over the wheel is saying it; the saved result takes over when it closes
      : <FinishClaim spin={claimSpin} timeZone={data.timeZone} onRegister={register} onSignIn={signIn} finishRef={finishRef} />;
  } else if (claimer.isPending) claim = <Line>{t("wheel.claim.pending")}</Line>;

  let message: ReactNode = null;
  if (spinning) message = <Line>{t("wheel.message.spinning")}</Line>;
  else if (unknown) message = <Unconfirmed title={t("wheel.unknown.title")} body={t("wheel.unknown.body")} checking={checking} onCheck={() => void check()} checkRef={checkRef} />;
  else if (shown) {
    const guestBody = shown.guest && shown.outcome === "noPrize" && nextAt ? (zone ? t("wheel.result.nextAt", { time: nextAt, zone }) : t("wheel.result.nextAtNoZone", { time: nextAt })) : undefined;
    message = <Result copy={resultCopy(t, shown)} spin={shown} brief={actedOn === shown.spinId} more={data.state === "ready" && extra > 0} body={guestBody} />;
  } else if (data.state === "closedToday") message = <StateCopy title={t("wheel.closed.title")} body={t("wheel.closed.body")} />;
  else if (data.state === "nothingToWin") message = <StateCopy title={t("wheel.nothingToWin.title")} body={t("wheel.nothingToWin.body")} />;
  else if (data.state === "spunToday") message = <Line>{t("wheel.result.comeBack")}</Line>;

  // with extra spins left the Spin is ready again and the daily countdown is only a footnote
  const countdown = remaining !== null && !spinning && !unknown && !held && dailyUsed ? (canSpin ? "secondary" : "main") : null;
  const signInFirst = !signedIn && data.state === "signInRequired" && !gs && !fresh;
  const quiet = spinning || unknown || held || !!waiting || claimSpin?.outcome === "awaitingVerification" || claimer.isPending;

  return (
    <>
    {/* the prize shown under the wheel (today's, or a guest prize just claimed) is offered there; the list holds the rest */}
    <div className="relative w-full max-w-[720px] empty:hidden"><PendingChoices data={data} exclude={shown?.spinId ?? today?.spinId} /></div>
    <Hero
      title={title}
      summary={signInFirst ? t("wheel.signInFirst.summary") : t("wheel.subtitle")}
      lead={claim}
      wheelHidden={held && !signedIn && !sheet && !spinning}
      wheel={n > 0 ? (
        <>
          <WheelGraphic segments={segments} currency={data.currency} rotorRef={motion.rotor} onTap={tappable ? () => void spin() : undefined} className={WHEEL_SIZE} />
          {extra > 0 && signedIn && data.state !== "signInRequired" && data.state !== "guestReady" ? (
            <p data-testid="wheel-extra" className="relative z-[3] -mt-[14px] mb-0 inline-flex items-center rounded-full border border-[rgba(44,20,0,.35)] bg-[image:var(--cc-gold-cta)] px-3 py-[5px] text-[12.5px] leading-none font-extrabold text-[#2c1400] shadow-[0_6px_16px_rgba(0,0,0,.45)]">
              {t("wheel.extraSpins", { count: extra })}
            </p>
          ) : null}
        </>
      ) : null}
    >
      <div ref={resultRef} tabIndex={-1} role="status" aria-live="polite" className="flex w-full scroll-mt-[96px] scroll-mb-[100px] flex-col items-center gap-3 outline-none empty:hidden duo:items-start">
        {message}
      </div>

      {hideSpin ? null : <SpinButton kind={kind} onSpin={() => void spin()} buttonRef={spinRef} />}

      {flash ? (
        <Notice tone="info" role="alert" className="w-full text-left">
          {t(`wheel.flash.${flash}`)}
          {flash === "alreadyClaimed" || flash === "credited" ? <>{" "}<Link to="/account" search={{ tab: "bonuses" }} className="font-extrabold underline">{t("wheel.viewBonuses")}</Link></> : null}
        </Notice>
      ) : null}

      {/* what a guest must know BEFORE the spin (owner 2026-12-27): the prize is for a new account, within 24 hours */}
      {!signedIn && data.state === "guestReady" && !hideSpin && !spinning ? (
        <div className="flex w-full flex-col items-center gap-0 duo:items-start">
          <p data-testid="wheel-condition" className="m-0 text-[13.5px] leading-[1.5] font-medium text-pretty text-[#e5d5f7]">{t("wheel.guest.condition")}</p>
          <button type="button" className={TEXT_LINK} onClick={signIn}>{t("wheel.guest.member")}</button>
        </div>
      ) : null}
      {signInFirst && !spinning ? (
        <div className="flex w-full flex-col items-center gap-0 duo:items-start">
          <button type="button" className={TEXT_LINK} onClick={register}>{t("wheel.signInFirst.register")}</button>
          <p className="m-0 text-[13.5px] leading-[1.5] font-medium text-pretty text-[#e5d5f7]">{t("wheel.signInFirst.note")}</p>
        </div>
      ) : null}
      {guestUsed && !held && !unknown ? (
        <div className="flex w-full flex-col items-center gap-0 duo:items-start">
          {shown?.outcome === "noPrize" ? <p className="m-0 text-[13.5px] leading-[1.5] font-medium text-pretty text-[#e5d5f7]">{t("wheel.guest.noRegistration")}</p> : null}
          <button type="button" className={TEXT_LINK} onClick={signIn}>{t("wheel.guest.member")}</button>
        </div>
      ) : null}

      {choosing && shown && !spinning ? <ChoiceCard key={shown.spinId} spin={shown} timeZone={data.timeZone} onAct={setActedOn} /> : null}

      {countdown === "main" ? (
        <div className="flex flex-col items-center gap-1 rounded-cc-lg border border-[rgba(255,201,60,.28)] bg-[rgba(255,201,60,.06)] px-5 py-3 short:py-2">
          <span className="text-[12px] font-bold tracking-[.6px] text-cc-lavender uppercase">{t(data.state === "closedToday" && !shown ? "wheel.opensIn" : "wheel.nextSpin")}</span>
          <span role="timer" className="tabular text-[28px] leading-[1.1] font-extrabold tracking-[.5px] text-cc-gold short:text-[24px]">{formatCountdown(remaining!)}</span>
        </div>
      ) : countdown === "secondary" ? (
        <p className="m-0 text-[12.5px] leading-[1.5] font-semibold text-cc-lavender">
          {t("wheel.nextDailySpin")} <span role="timer" className="tabular font-extrabold text-cc-gold">{formatCountdown(remaining!)}</span>
        </p>
      ) : null}

      {!spinning && !shown && data.state === "nothingToWin" ? (
        <Link to="/account" search={{ tab: "bonuses" }} className={QUIET_LINK}>{t("wheel.viewBonuses")}</Link>
      ) : null}

      {ineligible && data.state !== "nothingToWin" && !shown && !quiet ? (
        <p className="m-0 text-[12.5px] leading-[1.5] font-medium text-pretty text-cc-muted">{t(signedIn ? "wheel.ineligibleNote" : "wheel.ineligibleNoteGuest")}</p>
      ) : null}

      {/* installing is optional and never in the way of a result or a claim; the app entry has its block on top */}
      {intent === "app" || quiet ? null : <InstallLink />}

      <PrizeList data={data} />

      {claimSpin && held && !signedIn ? (
        <PrizeSheet
          spin={claimSpin}
          timeZone={data.timeZone}
          open={sheet}
          onClose={() => setSheet(false)}
          onRegister={register}
          onSignIn={signIn}
          onClosed={() => { if (authDialog.get().mode === null) finishRef.current?.focus(); }}
        />
      ) : null}
    </Hero>
    </>
  );
}

function Line({ children }: { children: ReactNode }) {
  return <p className="m-0 min-h-[22px] text-[14px] leading-[1.55] font-semibold text-pretty text-[#cbb6e6]">{children}</p>;
}

function StateCopy({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="m-0 text-[18px] font-extrabold text-[#ffd98a]">{title}</h2>
      <p className="m-0 text-[14px] leading-[1.55] font-medium text-pretty text-cc-lavender">{body}</p>
    </div>
  );
}

const TONES: Record<ResultCopy["tone"], string> = {
  win: "border-[rgba(255,201,60,.45)] bg-[rgba(255,201,60,.09)]",
  pending: "border-[rgba(255,201,60,.35)] bg-[rgba(255,201,60,.06)]",
  none: "border-cc-line bg-white/[.03]",
  failed: "border-[rgba(248,113,113,.36)] bg-[rgba(248,113,113,.08)]",
};

/**
 * The spin's result, announced (it sits in the page's live region). Free spins credited on a game name it, with Play
 * now. `brief` = only the headline: the choice card under it is telling the rest (the player has just picked a game).
 * `more` = extra spins remain, so a miss is not "come back tomorrow". `body` replaces the second line (a guest's miss
 * names the next spin's time instead). Bonus money (frame 14) is the amount, that it is not cash, and My bonuses —
 * where its wagering and expiry are; no game picker.
 */
function Result({ copy, spin, brief = false, more = false, body }: { copy: ResultCopy; spin: WheelSpin; brief?: boolean; more?: boolean; body?: string }) {
  const { t } = useTranslation();
  const gameId = !brief && copy.tone === "win" && spin.prizeType === "freeSpins" && spin.outcome === "granted" ? spinGameId(spin) : null;
  const game = useGame(gameId ?? "", !!gameId);
  const name = gameId ? game.data?.name ?? null : null;
  return (
    <div data-testid="wheel-result" className={cn("flex w-full animate-cc-rise flex-col items-center gap-2 rounded-cc-xl border px-4 py-4 short:gap-1 short:py-3", TONES[copy.tone])}>
      {spin.source === "granted" ? <span className="text-[11px] font-extrabold tracking-[1.1px] text-cc-lavender uppercase">{t("wheel.result.extraSpin")}</span> : null}
      {/* a guest's prize the server has now put on the account — said only once it is recorded (never for "pending") */}
      {spin.guest && (spin.outcome === "granted" || spin.outcome === "awaitingGame") ? <span data-testid="wheel-claimed" className="text-[11.5px] font-extrabold tracking-[1.4px] text-[#7ee2b8] uppercase">{t("wheel.claim.ok")}</span> : null}
      <h2 className={cn("m-0 text-[21px] leading-[1.25] font-extrabold tracking-[-0.3px] text-pretty", copy.tone === "none" ? "text-cc-ink" : "text-cc-gold")}>{copy.headline}</h2>
      {brief ? null : <p className="m-0 text-[13.5px] leading-[1.55] font-medium text-pretty text-cc-text">{name ? t("wheel.result.spinsOn", { game: name }) : copy.tone === "none" && more ? t("wheel.result.noPrizeMore") : body ?? copy.body}</p>}
      {brief ? null : name && gameId ? (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          <PlayNow gameId={gameId} name={name} />
          <Link to="/account" search={{ tab: "bonuses" }} className={QUIET_LINK}>{t("wheel.viewBonuses")}</Link>
        </div>
      ) : null}
      {brief ? null : name && gameId ? <SpinsHowTo className="mt-1 w-full" /> : null}
      {brief || (name && gameId) ? null : copy.link === "bonuses" ? (
        <Link to="/account" search={{ tab: "bonuses" }} className={cn(QUIET_LINK, "mt-1")}>{t("wheel.viewBonuses")}</Link>
      ) : copy.link === "support" ? (
        <button type="button" className={cn(QUIET_LINK, "mt-1")} onClick={(e) => supportPanel.open(e.currentTarget)}>{t("wheel.contactSupport")}</button>
      ) : null}
    </div>
  );
}

/** The wheel in words, for screen readers: every prize, and which cannot be won right now. */
function PrizeList({ data }: { data: Wheel }) {
  const { t } = useTranslation();
  if (data.segments.length === 0) return null;
  return (
    <div className="sr-only">
      <h2>{t("wheel.prizesHeading")}</h2>
      <ul>
        {data.segments.map((s) => {
          const prize = prizeText(t, s, data.currency);
          return <li key={s.id}>{s.eligible ? prize : t("wheel.prizeUnavailable", { prize })}</li>;
        })}
      </ul>
    </div>
  );
}

function Rules({ timeZone, guests }: { timeZone: string | null | undefined; guests: boolean }) {
  const { t } = useTranslation();
  const city = zoneCity(timeZone);
  const rules = [
    t("wheel.rules.daily"),
    city ? t("wheel.rules.reset", { zone: city }) : t("wheel.rules.resetNoZone"),
    ...(guests ? [t("wheel.rules.guest")] : []),
    t("wheel.rules.prizes"),
    t("wheel.rules.spinsDelay"),
    t("wheel.rules.fair"),
  ];
  return (
    <section aria-labelledby="wheel-rules" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span id="wheel-rules"><SectionTitle>{t("wheel.rules.title")}</SectionTitle></span>
        <button type="button" className={cn(TEXT_LINK, "text-[14px] text-[#e5d5f7]")} onClick={(e) => supportPanel.open(e.currentTarget)}>{t("wheel.getHelp")}</button>
      </div>
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
        {rules.map((rule, i) => (
          <li key={i} className="flex items-start gap-3 rounded-cc-xl border border-cc-line bg-white/[.02] px-4 py-[14px]">
            <span aria-hidden className="mt-[1px] flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[rgba(255,201,60,.14)] text-[12px] font-extrabold text-cc-gold">{i + 1}</span>
            <span className="text-[13.5px] leading-[1.5] font-medium text-pretty text-cc-text">{rule}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
