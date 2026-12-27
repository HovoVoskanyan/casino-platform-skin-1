import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useAccount, useRefreshAccount } from "@/features/account/api";
import { useResendVerification } from "@/features/auth/session";
import { supportPanel } from "@/features/support/support-store";
import { cn } from "@/lib/utils";
import type { WheelSpin } from "./api";
import { formatInstant, prizeText, zoneCity } from "./copy";
import { GOLD_BLOCK, QUIET_LINK, TEXT_LINK } from "./styles";

/**
 * A guest's prize, from the spin to the credit (owner 2026-12-27). Guests may spin; a prize is HELD for 24 hours and
 * goes to a NEW account only, once that account has a confirmed email. Everything here shows what the server said —
 * the prize, the deadline on the wheel's clock, where the claim stands — and never decides any of it.
 */

const CARD = "flex w-full flex-col items-center gap-3 rounded-cc-xl border px-4 py-5 text-center";
const EYEBROW = "text-[11.5px] font-extrabold tracking-[1.6px] uppercase";

/** "Claim by Dec 28, 2026, 3:04 PM (Manila time)." — the server's deadline on the wheel's clock; nothing without one. */
export function ClaimBy({ spin, timeZone, className }: { spin: WheelSpin; timeZone: string | null | undefined; className?: string }) {
  const { t, i18n } = useTranslation();
  const time = formatInstant(spin.claimBy, i18n.language, timeZone);
  if (!time) return null;
  const zone = zoneCity(timeZone);
  return <p data-testid="wheel-claim-by" className={cn("m-0 text-[13.5px] leading-[1.5] font-bold text-[#ffdc79]", className)}>{zone ? t("wheel.claim.until", { time, zone }) : t("wheel.claim.untilNoZone", { time })}</p>;
}

function Tiger({ size }: { size: number }) {
  return <img src="/wheel-tiger.webp" alt="" width={size} height={size} style={{ width: size, height: size }} className="flex-none rounded-full border-[3px] border-[#ffc941] object-cover shadow-[0_10px_24px_rgba(0,0,0,.5)]" />;
}

/**
 * Frame 03 — the prize a guest has just landed on, as a sheet over the wheel (a real dialog: focus stays in it,
 * Escape closes it). Register is the gold action; an existing member can sign in, and is told first that the prize
 * will not follow them. Closing puts the prize away, not out: the page then shows "Finish my claim".
 */
export function PrizeSheet({ spin, timeZone, open, onClose, onRegister, onSignIn, onClosed }: {
  spin: WheelSpin;
  timeZone: string | null | undefined;
  open: boolean;
  onClose: () => void;
  onRegister: () => void;
  onSignIn: () => void;
  /** After the sheet has closed: where focus goes (the page's Finish my claim). */
  onClosed: () => void;
}) {
  const { t } = useTranslation();
  const prize = prizeText(t, spin, spin.currency);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[200] bg-cc-scrim data-[state=open]:animate-cc-fade" />
        <DialogPrimitive.Content
          data-testid="wheel-prize-sheet"
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            onClosed();
          }}
          className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-[200] mx-auto flex max-h-[calc(100dvh-24px)] max-w-[420px] flex-col items-center gap-3 overflow-y-auto rounded-[24px] border border-[rgba(201,160,255,.5)] bg-[linear-gradient(180deg,#2c1050,#1a0830)] px-5 pt-5 pb-5 text-center shadow-[0_30px_80px_rgba(4,1,9,.75)] outline-none data-[state=open]:animate-cc-rise sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 short:gap-2 short:pt-3 short:pb-3"
        >
          <DialogPrimitive.Close aria-label={t("common.close")} className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/[.1] text-[17px] font-bold text-cc-ink hover:bg-white/[.16]">✕</DialogPrimitive.Close>
          <span className="short:hidden"><Tiger size={88} /></span>
          <span className={cn(EYEBROW, "text-[#ffdc79]")}>{t("wheel.claim.reservedEyebrow")}</span>
          <DialogPrimitive.Title className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.6px] text-balance text-[#ffdc79] short:text-[24px]">{prize}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="m-0 text-[14.5px] leading-[1.5] font-medium text-pretty text-[#e5d5f7]">{t("wheel.claim.sheetBody")}</DialogPrimitive.Description>
          <ClaimBy spin={spin} timeZone={timeZone} />
          <button type="button" className={cn(GOLD_BLOCK, "mt-1")} onClick={onRegister}>{t("wheel.claim.join")}</button>
          <button type="button" className={TEXT_LINK} onClick={onSignIn}>{t("wheel.guest.member")}</button>
          <p className="m-0 text-[12.5px] leading-[1.45] font-medium text-pretty text-cc-lavender">{t("wheel.guest.memberNote")}</p>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * Frame 04 — the saved result, wherever the guest comes back to it (after closing the sheet, after a reload: the
 * wheel read carries the held spin). There is no Spin here: finishing the claim never spins again.
 */
export function FinishClaim({ spin, timeZone, onRegister, onSignIn, finishRef }: {
  spin: WheelSpin;
  timeZone: string | null | undefined;
  onRegister: () => void;
  onSignIn: () => void;
  finishRef?: Ref<HTMLButtonElement>;
}) {
  const { t } = useTranslation();
  const prize = prizeText(t, spin, spin.currency);
  return (
    <div data-testid="wheel-finish-claim" className={cn(CARD, "border-[rgba(255,201,60,.45)] bg-[rgba(255,201,60,.08)] [@media(max-height:620px)]:gap-2 [@media(max-height:620px)]:py-4")}>
      <span className="[@media(max-height:620px)]:hidden"><Tiger size={64} /></span>
      <span className={cn(EYEBROW, "text-[#ffdc79]")}>{t("wheel.claim.savedEyebrow")}</span>
      <h2 className="m-0 text-[24px] leading-[1.15] font-extrabold tracking-[-0.4px] text-balance text-[#ffdc79] [@media(max-height:620px)]:text-[21px]">{t("wheel.claim.reserved", { prize })}</h2>
      <p className="m-0 text-[14px] leading-[1.5] font-medium text-pretty text-[#e5d5f7]">{t("wheel.claim.resumeBody")}</p>
      <ClaimBy spin={spin} timeZone={timeZone} />
      <button ref={finishRef} type="button" className={GOLD_BLOCK} onClick={onRegister}>{t("wheel.claim.resume")}</button>
      <button type="button" className={TEXT_LINK} onClick={onSignIn}>{t("wheel.guest.member")}</button>
      <p className="m-0 text-[12.5px] leading-[1.45] font-medium text-pretty text-cc-lavender">{t("wheel.guest.memberNote")}</p>
    </div>
  );
}

/**
 * The prize is bound to the new account and waits for a confirmed email (owner 2026-12-27; Google accounts never see
 * this). An email sign-up has a link in its inbox — it can be sent again; a phone or Telegram sign-up has no email
 * yet and adds one on My Account → Security. "I've confirmed" re-reads the wheel: the credit is the server's.
 */
/**
 * A claimed bonus-money prize whose account already has an active bonus (owner 2026-12-27): nothing to do — it is
 * added when that bonus ends, until the server's `creditBy`. Says what was won, why it waits, and until when.
 */
export function BonusSlotWait({ spin, timeZone }: { spin: WheelSpin; timeZone: string | null | undefined }) {
  const { t, i18n } = useTranslation();
  const prize = prizeText(t, spin, spin.currency);
  const time = formatInstant(spin.creditBy, i18n.language, timeZone);
  const zone = zoneCity(timeZone);
  return (
    <div data-testid="wheel-bonus-slot" className={cn(CARD, "border-[rgba(255,201,60,.45)] bg-[rgba(255,201,60,.08)]")}>
      <span className={cn(EYEBROW, "text-[#ffdc79]")}>{t("wheel.claim.reserved", { prize })}</span>
      <h2 className="m-0 text-[21px] leading-[1.2] font-extrabold tracking-[-0.3px] text-balance text-cc-ink">{t("wheel.slot.title")}</h2>
      <p className="m-0 text-[14px] leading-[1.5] font-medium text-pretty text-[#e5d5f7]">{t("wheel.slot.body", { prize })}</p>
      {time ? (
        <p data-testid="wheel-credit-by" className="m-0 text-[13.5px] leading-[1.5] font-bold text-[#ffdc79]">
          {zone ? t("wheel.slot.until", { time, zone }) : t("wheel.slot.untilNoZone", { time })}
        </p>
      ) : null}
      <Link to="/account" search={{ tab: "bonuses" }} className={GOLD_BLOCK}>{t("wheel.viewBonuses")}</Link>
    </div>
  );
}

export function VerifyEmail({ spin, timeZone, onCheck, checking, still }: {
  spin: WheelSpin;
  timeZone: string | null | undefined;
  onCheck: () => void;
  checking: boolean;
  /** The last check found the email still unconfirmed. */
  still: boolean;
}) {
  const { t } = useTranslation();
  const account = useAccount();
  const refreshAccount = useRefreshAccount();
  const resend = useResendVerification();
  const [sent, setSent] = useState<"sent" | "failed" | null>(null);
  const prize = prizeText(t, spin, spin.currency);
  const a = account.data;
  // the address a link went to: a change still pending wins (that is where the newest link is)
  const address = a?.pendingEmail ?? a?.email ?? null;
  const noEmail = !!a && !address;

  let body: ReactNode;
  if (noEmail) body = t("wheel.verify.noEmail");
  else if (address) body = t("wheel.verify.sent", { email: address });
  else body = t("wheel.verify.generic");

  return (
    <div data-testid="wheel-verify" className={cn(CARD, "border-[rgba(255,201,60,.45)] bg-[rgba(255,201,60,.08)]")}>
      <span className={cn(EYEBROW, "text-[#ffdc79]")}>{t("wheel.claim.reserved", { prize })}</span>
      <h2 className="m-0 text-[21px] leading-[1.2] font-extrabold tracking-[-0.3px] text-balance text-cc-ink">{t("wheel.verify.title")}</h2>
      <p className="m-0 text-[14px] leading-[1.5] font-medium text-pretty [overflow-wrap:anywhere] text-[#e5d5f7]">{body}</p>
      <ClaimBy spin={spin} timeZone={timeZone} />
      {noEmail || a?.pendingEmail ? (
        <Link to="/account" search={{ tab: "security" }} className={GOLD_BLOCK}>{t(noEmail ? "wheel.verify.addEmail" : "wheel.verify.openSecurity")}</Link>
      ) : null}
      <div className="flex w-full flex-col items-stretch justify-center gap-2 min-[400px]:flex-row">
        <Button variant="secondary" className="min-h-11 flex-1 whitespace-normal" loading={checking} onClick={() => { setSent(null); void refreshAccount(); onCheck(); }}>{t("wheel.verify.check")}</Button>
        {a?.email && !a.emailVerified && !a.pendingEmail ? (
          <Button
            variant="secondary"
            className="min-h-11 flex-1 whitespace-normal"
            loading={resend.isPending}
            onClick={() => resend.mutate({ email: a.email! }, { onSuccess: () => setSent("sent"), onError: () => setSent("failed") })}
          >
            {t("wheel.verify.resend")}
          </Button>
        ) : null}
      </div>
      <p role="status" className="m-0 min-h-0 text-[13px] leading-[1.45] font-semibold text-pretty text-cc-lavender empty:hidden">
        {sent === "sent" ? t("wheel.verify.resent") : sent === "failed" ? t("wheel.verify.resendFailed") : still ? t("wheel.verify.still") : null}
      </p>
    </div>
  );
}

/** Frame 15 — the server says the claim window has ended: no credit, the next spin, and help. Never a new draw. */
export function ClaimExpired({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div data-testid="wheel-claim-expired" className={cn(CARD, "border-cc-line bg-white/[.03]")}>
      <Glyph>!</Glyph>
      <span className={cn(EYEBROW, "text-[#ffdc79]")}>{t("wheel.claim.expired.eyebrow")}</span>
      <h2 className="m-0 text-[21px] leading-[1.2] font-extrabold tracking-[-0.3px] text-balance text-cc-ink">{t("wheel.claim.expired.title")}</h2>
      <p className="m-0 text-[14px] leading-[1.5] font-medium text-pretty text-[#e5d5f7]">{t("wheel.claim.expired.body")}</p>
      {children}
      <button type="button" className={QUIET_LINK} onClick={(e) => supportPanel.open(e.currentTarget)}>{t("wheel.contactSupport")}</button>
    </div>
  );
}

/**
 * Frame 11 — an answer that never came (a spin's, or a claim's). Nothing is called a win, a miss or a failure until
 * the server says; "Check result" reads what exists and never draws again.
 */
export function Unconfirmed({ title, body, onCheck, checking, checkRef }: { title: string; body: string; onCheck: () => void; checking: boolean; checkRef?: Ref<HTMLButtonElement> }) {
  const { t } = useTranslation();
  return (
    <div data-testid="wheel-unconfirmed" className={cn(CARD, "border-[rgba(167,139,250,.35)] bg-white/[.04]")}>
      <Glyph>
        <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
      </Glyph>
      <h2 className="m-0 text-[21px] leading-[1.2] font-extrabold tracking-[-0.3px] text-balance text-cc-ink">{title}</h2>
      <p className="m-0 text-[14px] leading-[1.5] font-medium text-pretty text-[#e5d5f7]">{body}</p>
      <button ref={checkRef} type="button" className={GOLD_BLOCK} onClick={onCheck} disabled={checking} aria-busy={checking || undefined}>{t("wheel.checkResult")}</button>
      <button type="button" className={TEXT_LINK} onClick={(e) => supportPanel.open(e.currentTarget)}>{t("wheel.contactSupport")}</button>
    </div>
  );
}

function Glyph({ children }: { children: ReactNode }) {
  return <span aria-hidden className="flex h-14 w-14 flex-none items-center justify-center rounded-full border-[5px] border-[rgba(54,13,95,.9)] bg-[rgba(127,39,189,.35)] text-[24px] font-extrabold text-[#ffdc79] short:hidden">{children}</span>;
}
