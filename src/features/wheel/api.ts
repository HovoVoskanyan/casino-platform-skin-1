import { useCallback } from "react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import type { ApiError } from "@/api/problem";
import type { components } from "@/api/schema";
import { queryKeys } from "@/lib/queryKeys";

export type WheelResponse = components["schemas"]["WheelResponse"];
export type WheelSegment = components["schemas"]["WheelSegmentResponse"];
export type WheelSpin = components["schemas"]["WheelSpinResponse"];
export type WheelState = components["schemas"]["WheelPlayerState"];
export type WheelPrizeType = components["schemas"]["WheelPrizeType"];

/** A fresh id for one tap of Spin (bonus answers the same spin for the same id, so a retried tap never spends twice). */
export function newSpinRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  // a v4 uuid by shape too (version and variant nibbles): bonus refuses a guest spin whose id is not a uuid
  const variant = "89ab"[parseInt(hex[16]!, 16) & 3];
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/**
 * The wheel as the page uses it: bonus's answer with the slices in wheel order, plus how far the phone's clock is
 * from bonus's (`clockOffsetMs` = serverTime − the phone's now, when the answer arrived) so every countdown runs on
 * the server's clock, never on a phone set five minutes fast.
 */
export interface Wheel extends Omit<WheelResponse, "segments" | "pendingChoices"> {
  segments: WheelSegment[];
  /** Free-spins prizes (from any day) still waiting for the player to pick their game — never undefined. */
  pendingChoices: WheelSpin[];
  /** Extra spins an operator gave this player, usable after the day's free spin — never undefined. */
  extraSpins: number;
  /**
   * A guest's spin for this browser (today's, or a prize still held for a new account); for a signed-in player, a
   * guest prize bound to them and not yet credited — never undefined.
   */
  guestSpin: WheelSpin | null;
  /** Guests may spin on this skin (owner 2026-12-27) — never undefined. */
  guestSpinsEnabled: boolean;
  clockOffsetMs: number;
}

/** An ISO instant as epoch ms; null when there is none (the schema types the date-times as unknown). */
export function instant(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const ms = Date.parse(String(value));
  return Number.isNaN(ms) ? null : ms;
}

export function toWheel(data: WheelResponse, receivedAt: number): Wheel {
  const server = instant(data.serverTime);
  return {
    ...data,
    segments: [...(data.segments ?? [])].sort((a, z) => a.position - z.position),
    pendingChoices: data.pendingChoices ?? [],
    extraSpins: Math.max(0, data.extraSpins ?? 0),
    guestSpin: data.guestSpin ?? null,
    guestSpinsEnabled: data.guestSpinsEnabled ?? false,
    clockOffsetMs: server === null ? 0 : server - receivedAt,
  };
}

/** GET /api/bonus/wheel — a guest reads it too (state signInRequired); signing in or out refreshes it (session prefix). */
export const wheelQuery = () =>
  queryOptions({
    queryKey: queryKeys.session.wheel(),
    queryFn: async () => toWheel((await api.GET("/api/bonus/wheel")).data!, Date.now()),
    // read by the bottom nav on every page too (whether to show Lucky Wheel): one shared answer, a minute fresh
    staleTime: 60_000,
  });

export function useWheel() {
  return useQuery(wheelQuery());
}

/**
 * Whether the skin shows the Lucky Wheel (the bottom nav's item, the Promotions panel): only while it has one (owner
 * 2026-10-15) — not while bonus answers "unavailable" (none set up, or switched off), nor while the answer is loading or
 * failed, so it is never flashed — and anyway while the player has something there (owner 2026-10-16): free spins
 * waiting for a game, or extra spins.
 */
export const wheelShown = (w: Wheel | undefined) => !!w && (w.state !== "unavailable" || w.pendingChoices.length > 0 || w.extraSpins > 0);

/**
 * POST /api/bonus/wheel/spin — the day's free spin, or (once that is used) one of the player's extra spins. Every
 * call carries the tap's `requestId`: the same id answers the same spin (`replayed`), so retrying a tap whose answer
 * was lost never spends a second extra spin. The wheel itself is re-read by the page once the animation has landed,
 * not here: refreshing mid-spin would flip the page under the wheel.
 */
export function useSpinWheel() {
  const qc = useQueryClient();
  return useMutation<WheelSpin, ApiError, { requestId: string }>({
    mutationFn: async ({ requestId }) => (await api.POST("/api/bonus/wheel/spin", { body: { requestId } })).data!,
    // A prize is a bonus or free spins: everything bonus answers for this player may have changed.
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.session.bonusAll() }),
  });
}

/**
 * POST /api/bonus/wheel/guest-spin — a guest's spin (owner 2026-12-27), anonymous: a server cookie names the browser.
 * A prize comes back `held` with its `claimBy` (24 h) and is credited only to a NEW account; `noPrize` is final. The
 * same `requestId` answers the same spin, as for a player.
 */
export function useGuestSpinWheel() {
  return useMutation<WheelSpin, ApiError, { requestId: string }>({
    mutationFn: async ({ requestId }) => (await api.POST("/api/bonus/wheel/guest-spin", { body: { requestId } })).data!,
  });
}

/**
 * POST /api/bonus/wheel/guest-spin/claim — binds this browser's held prize to the signed-in account (the server's
 * cookie identifies the hold; no body). `awaitingVerification` until the account has a verified email, else credited.
 */
export function useClaimGuestSpin() {
  const qc = useQueryClient();
  return useMutation<WheelSpin, ApiError, void>({
    mutationFn: async () => (await api.POST("/api/bonus/wheel/guest-spin/claim")).data!,
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.session.bonusAll() }),
  });
}

/**
 * POST /api/bonus/wheel/spins/{spinId}/choose — the ONE game a multi-game free-spins prize ("awaitingGame") is
 * credited on. Idempotent for the same game (a retry gets the same answer); a different game after a choice is a 409.
 * Whatever the answer, the wheel is re-read (the prize leaves `pendingChoices`, or its window has closed); a credit
 * also refreshes everything bonus answers for the player, so My Account shows the new free spins.
 */
export function useChooseWheelGame() {
  const qc = useQueryClient();
  return useMutation<WheelSpin, ApiError, { spinId: string; gameId: string }>({
    mutationFn: async ({ spinId, gameId }) =>
      (await api.POST("/api/bonus/wheel/spins/{spinId}/choose", { params: { path: { spinId } }, body: { gameId } })).data!,
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.session.bonusAll() }),
    onSettled: () => void qc.invalidateQueries({ queryKey: queryKeys.session.wheel() }),
  });
}

/** The game a free-spins prize is (or will be) played on: the chosen one, else the only one it allows. */
export function spinGameId(spin: Pick<WheelSpin, "chosenGameId" | "freeSpinGameIds">): string | null {
  if (spin.chosenGameId) return spin.chosenGameId;
  const ids = spin.freeSpinGameIds ?? [];
  return ids.length === 1 ? ids[0]! : null;
}

/** Re-read the wheel (after a spin has landed, a refusal, or a countdown reaching zero). */
export function useRefreshWheel() {
  const qc = useQueryClient();
  return useCallback(() => qc.invalidateQueries({ queryKey: queryKeys.session.wheel() }), [qc]);
}
