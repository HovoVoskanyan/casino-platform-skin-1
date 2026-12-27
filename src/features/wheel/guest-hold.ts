import { instant } from "./api";

/**
 * A guest's held prize, remembered in this browser (owner 2026-12-27) so that the first sign-in after it — in this
 * tab, after a reload, or back from Google — asks the server ONCE to bind it. The server's cookie is the hold; this
 * only says "there is something to ask about". Nothing here decides a prize, an expiry or a credit.
 */
const HOLD_KEY = "chocho:wheel-hold";
/** How long after its deadline a remembered hold is still asked about (the server says "expired"); later it is dropped unasked. */
const STALE_MS = 60 * 60 * 1000;

interface Hold { spinId: string; claimBy: number | null }

export const guestHold = {
  remember(spin: { spinId: string; claimBy?: unknown }) {
    try {
      localStorage.setItem(HOLD_KEY, JSON.stringify({ spinId: spin.spinId, claimBy: instant(spin.claimBy) } satisfies Hold));
    } catch {
      // storage blocked: the wheel read still carries a held prize where the server sends it
    }
  },
  /** Whether a hold is remembered; `serverNow` (the server's clock) drops one long past its deadline. */
  has(serverNow: number): boolean {
    try {
      const raw = localStorage.getItem(HOLD_KEY);
      if (!raw) return false;
      const hold = JSON.parse(raw) as Hold;
      if (hold.claimBy !== null && serverNow - hold.claimBy > STALE_MS) {
        localStorage.removeItem(HOLD_KEY);
        return false;
      }
      return typeof hold.spinId === "string";
    } catch {
      return false;
    }
  },
  forget() {
    try {
      localStorage.removeItem(HOLD_KEY);
    } catch {
      // nothing to forget
    }
  },
};

/**
 * The id of a spin whose answer never came, kept for this tab (a reload included) and for this wheel day only: the
 * next tap sends the same id, so the server answers the same spin and never spends a second one.
 */
const PENDING_KEY = "chocho:wheel-pending-spin";

export const pendingSpin = {
  read(day: string): string | null {
    try {
      const raw = sessionStorage.getItem(PENDING_KEY);
      if (!raw) return null;
      const kept = JSON.parse(raw) as { id: string; day: string };
      return kept.day === day && typeof kept.id === "string" ? kept.id : null;
    } catch {
      return null;
    }
  },
  keep(id: string, day: string) {
    try {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify({ id, day }));
    } catch {
      // storage blocked: the id lives for this page view only (the caller keeps it too)
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(PENDING_KEY);
    } catch {
      // nothing to clear
    }
  },
};
