import { useSyncExternalStore } from "react";

/**
 * Add ChoCho to the home screen (owner 2026-12-06) — the browser's side of it, shared by the Home card and the menu
 * entry. Two ways in, decided once per page load:
 *
 * - `prompt` — Chrome, Edge, Samsung Internet (Android, and desktop): the browser fires `beforeinstallprompt` once the
 *   manifest (`public/manifest.webmanifest`) says the site is installable. The event is kept (and the browser's own
 *   mini-infobar held back) so OUR button opens the browser's install dialog. It can be used once: after the player
 *   answers, the way in is gone until the browser offers it again on a later visit.
 * - `ios` — iPhone and iPad have no install event: the player adds the site from the browser's Share sheet, so the
 *   button opens the three steps instead. Not in an app's own web view (Facebook, Messenger, Instagram, TikTok, the
 *   Google app), which has no Add to Home Screen.
 *
 * Nothing is offered once the site runs from the home screen (standalone), or right after the player installs it.
 * "Not now" on the card hides the CARD for two weeks (this browser only); the menu entry stays for whoever changes
 * their mind.
 */
export type InstallMode = "prompt" | "ios";

/** Chromium's install event — not in the DOM typings. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallState {
  /** How this browser installs; null = it cannot (or the site is already installed). */
  mode: InstallMode | null;
  /** The card was put away with "Not now" less than two weeks ago. */
  snoozed: boolean;
  /** The iPhone steps are open. */
  stepsOpen: boolean;
}

const SNOOZE_KEY = "chocho:install-snoozed";
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;
/** In-app web views: no Share sheet with Add to Home Screen. */
const IN_APP = /FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|musical_ly|BytedanceWebview|GSA\//;

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
let state: InstallState = { mode: null, snoozed: false, stepsOpen: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function standalone(): boolean {
  const media = typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches;
  return media || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** iPhone, iPod, or an iPad (which says "Macintosh" since iPadOS 13, but has a touch screen), in a real browser. */
function iosBrowser(): boolean {
  const ua = navigator.userAgent;
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  // Safari — and Chrome, Edge and Firefox on iOS, which carry "Safari/" too; a web view does not
  return apple && !IN_APP.test(ua) && /Safari\//.test(ua);
}

function snoozed(): boolean {
  try {
    const at = Number(localStorage.getItem(SNOOZE_KEY));
    return Number.isFinite(at) && at > 0 && Date.now() - at < SNOOZE_MS;
  } catch {
    return false; // storage blocked (private mode): the card simply comes back next time
  }
}

function modeNow(): InstallMode | null {
  if (installed || standalone()) return null;
  if (deferred) return "prompt";
  return iosBrowser() ? "ios" : null;
}

function update(patch: Partial<InstallState>) {
  state = { ...state, ...patch };
  emit();
}

function refresh() {
  update({ mode: modeNow(), snoozed: snoozed() });
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // no mini-infobar: the card and the menu say it, in the site's own words
    deferred = event as BeforeInstallPromptEvent;
    refresh();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    update({ mode: null, stepsOpen: false });
  });
  refresh();
}

export const installStore = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /**
   * The button: the browser's install dialog, or the iPhone steps. Answers whether the player installed (false for the
   * steps — only the player's own taps in the Share sheet do it there).
   */
  async start(): Promise<boolean> {
    if (state.mode === "ios") {
      update({ stepsOpen: true });
      return false;
    }
    const event = deferred;
    if (!event) return false;
    deferred = null; // one use per event
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") installed = true;
    else snooze(); // "Cancel" in the browser's dialog is a "Not now"
    refresh();
    return outcome === "accepted";
  },
  closeSteps: () => update({ stepsOpen: false }),
  /** "Not now" on the card: put it away for two weeks in this browser. */
  snooze,
  /** Re-read the browser (tests: after changing the user agent, the display mode or storage). */
  reset() {
    deferred = null;
    installed = false;
    state = { mode: null, snoozed: false, stepsOpen: false };
    refresh();
  },
};

function snooze() {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now()));
  } catch {
    // storage blocked: hidden for this page view only
  }
  update({ snoozed: true });
}

export function useInstall() {
  const s = useSyncExternalStore(installStore.subscribe, installStore.get, installStore.get);
  return {
    ...s,
    /** The menu entry: whenever this browser can add the site. */
    canInstall: s.mode !== null,
    /** The Home card: the same, unless the player said "Not now" lately. */
    showCard: s.mode !== null && !s.snoozed,
  };
}
