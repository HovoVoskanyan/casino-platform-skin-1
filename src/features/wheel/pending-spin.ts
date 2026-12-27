/**
 * The ONLY thing the wheel keeps in the browser (manager 2026-12-27): the id of a tap whose answer never came. Whether a
 * prize exists, and where its claim stands, is the server's wheel read (`guestSpin`) and nothing else.
 */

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
