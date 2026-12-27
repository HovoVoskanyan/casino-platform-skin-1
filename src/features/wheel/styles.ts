/** The wheel page's shared looks (ChoCho design: gold = the one primary action in view, violet outline = quiet). */

/** The design's big gold call to action: gold gradient, dark ink, 52px tall, radius 14px. */
export const GOLD_CTA =
  "inline-flex h-[52px] min-w-[180px] items-center justify-center gap-2 rounded-cc-lg border-0 bg-[image:var(--cc-gold-cta)] px-10 text-[17px] font-extrabold text-[#2c1400] shadow-[0_10px_26px_rgba(235,156,13,.36)] transition-[filter] hover:brightness-105 disabled:opacity-70";

/** A compact gold link-button (Play now): 44px touch height. */
export const GOLD_LINK =
  "inline-flex min-h-11 items-center justify-center rounded-cc-md bg-[image:var(--cc-gold-cta)] px-5 text-[14.5px] font-extrabold text-[#2c1400] shadow-[0_8px_20px_rgba(235,156,13,.28)] hover:brightness-105 hover:text-[#2c1400]";

export const QUIET_LINK =
  "inline-flex min-h-11 items-center justify-center rounded-cc-md border border-[rgba(167,139,250,.3)] bg-white/[.05] px-4 text-[14px] font-bold text-cc-text hover:bg-white/[.1] hover:text-cc-ink";

/**
 * The wheel's Spin (owner 2026-12-27, handoff tokens.json `spin`): burgundy, white ink, 52px, the full width of the
 * action column. Burgundy is for spinning only — gold stays the install / claim action.
 */
export const SPIN_CTA =
  "relative inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border border-[#fc7ba6] bg-[linear-gradient(180deg,#c51c50_0%,#ae103f_52%,#880d34_100%)] px-5 py-2 text-[17px] leading-[1.2] font-extrabold text-white shadow-[0_10px_26px_rgba(136,13,52,.45),inset_0_1px_0_rgba(255,255,255,.22)] transition-[filter,scale] hover:brightness-110 active:scale-[.985] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-white";

/** The same button when there is nothing to spin (spun, closed, locked): the page's purple, named for why. */
export const SPIN_CTA_OFF =
  "inline-flex min-h-[52px] w-full cursor-default items-center justify-center gap-2 rounded-[14px] border border-[rgba(167,139,250,.3)] bg-white/[.05] px-5 py-2 text-[16px] leading-[1.2] font-extrabold text-[#cbb6e6]";

/** A full-width gold action (Register & claim, Finish my claim, Check result, Install on the app entry). */
export const GOLD_BLOCK =
  "inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border border-[#ffe59e] bg-[linear-gradient(180deg,#ffe997_0%,#ffc941_55%,#ffb027_100%)] px-5 py-2 text-[17px] leading-[1.2] font-extrabold text-[#260d2c] shadow-[0_10px_26px_rgba(235,156,13,.32)] transition-[filter] hover:brightness-105 hover:text-[#260d2c] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-white disabled:opacity-70";

/** A gold text link with a 44px touch height ("Already a member? Sign in", "Install ChoCho"). */
export const TEXT_LINK =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-cc-md px-2 text-[15px] font-extrabold text-[#ffdc79] underline-offset-4 hover:text-[#ffe997] hover:underline";
