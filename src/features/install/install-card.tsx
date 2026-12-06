import { useCallback, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { installStore, useInstall } from "./install-state";

/** The button's tap, wherever it sits: the browser's install dialog (and a toast when the player says yes), or the iPhone steps. */
export function useStartInstall() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const start = useCallback(async () => {
    setBusy(true);
    try {
      if (await installStore.start()) toast.success(t("install.done"));
    } catch {
      // the browser refused to show its dialog (already shown once): nothing to tell the player
    } finally {
      setBusy(false);
    }
  }, [t]);
  return { start, busy };
}

/**
 * Home's "play from your home screen" card (owner 2026-12-06), phone first: the app's own icon as the home screen will
 * show it, one line of why, and a gold-outlined button (the gold PRIMARY stays the header's Register / Deposit — one
 * per view). Two rows on a phone, one from 600px. ✕ is "Not now": two weeks, this browser only; the menu entry stays.
 * Nothing renders where the browser cannot add the site, or the site already runs from the home screen.
 */
export function InstallCard({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { showCard } = useInstall();
  const { start, busy } = useStartInstall();
  if (!showCard) return null;
  return (
    <section
      aria-labelledby="install-title"
      className={cn(
        "relative flex flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden rounded-cc-xl border border-[rgba(255,201,60,.34)] p-[14px] shadow-[0_12px_30px_rgba(6,3,11,.45)]",
        "bg-[linear-gradient(135deg,rgba(124,58,237,.24)_0%,rgba(35,16,63,.94)_45%,rgba(21,7,38,.96)_100%)]",
        "min-[600px]:flex-nowrap min-[600px]:py-4 min-[600px]:pr-14 min-[600px]:pl-5",
        className,
      )}
    >
      <span aria-hidden className="pointer-events-none absolute -top-10 -left-8 h-36 w-36 rounded-full bg-[radial-gradient(circle,rgba(240,163,10,.18)_0%,transparent_70%)]" />
      <img src="/icon-192.png" alt="" width={56} height={56} className="relative h-14 w-14 flex-none rounded-[14px] border border-white/10 shadow-[0_8px_18px_rgba(0,0,0,.55)]" />
      <div className="relative flex min-w-0 flex-[1_1_170px] flex-col gap-1 pr-8 min-[600px]:pr-0">
        <h2 id="install-title" className="m-0 text-[16px] font-extrabold leading-[1.25] text-balance text-cc-ink">{t("install.title")}</h2>
        <p className="m-0 text-[13px] leading-[1.45] font-medium text-pretty text-cc-lavender">{t("install.body")}</p>
      </div>
      <button
        type="button"
        onClick={() => void start()}
        disabled={busy}
        className="relative inline-flex h-11 w-full flex-none items-center justify-center gap-2 rounded-cc border border-[rgba(255,201,60,.5)] bg-[rgba(255,201,60,.12)] px-4 text-[14px] font-extrabold whitespace-nowrap text-[#ffd98a] transition-colors hover:bg-[rgba(255,201,60,.2)] disabled:opacity-60 min-[600px]:w-auto"
      >
        <AddGlyph />
        {t("install.cta")}
      </button>
      <button
        type="button"
        aria-label={t("install.notNow")}
        title={t("install.notNow")}
        onClick={installStore.snooze}
        className="absolute top-[6px] right-[6px] flex h-10 w-10 items-center justify-center rounded-cc text-[15px] text-[#cbb6e6] hover:bg-white/[.06] hover:text-cc-ink min-[600px]:top-1/2 min-[600px]:right-2 min-[600px]:-translate-y-1/2"
      >
        ✕
      </button>
    </section>
  );
}

/**
 * The iPhone / iPad way (no install event there): the three taps in the browser's Share sheet, named as iOS names them.
 * Mounted once at the root — the Home card and the menu both open it.
 */
export function InstallSteps() {
  const { t } = useTranslation();
  const { stepsOpen } = useInstall();
  const steps: { key: string; glyph: ReactNode }[] = [
    { key: "install.steps.1", glyph: <ShareGlyph /> },
    { key: "install.steps.2", glyph: <AddGlyph /> },
    { key: "install.steps.3", glyph: <img src="/icon-192.png" alt="" width={24} height={24} className="h-6 w-6 rounded-[6px]" /> },
  ];
  return (
    <Dialog open={stepsOpen} onOpenChange={(open) => (open ? undefined : installStore.closeSteps())} title={t("install.steps.title")} description={t("install.steps.intro")} width={420}>
      <ol className="m-0 flex list-none flex-col gap-[10px] p-0">
        {steps.map((s, n) => (
          <li key={s.key} className="flex items-center gap-3 rounded-cc-lg border border-[rgba(167,139,250,.18)] bg-white/[.03] px-3 py-[10px]">
            <span aria-hidden className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[rgba(255,201,60,.14)] text-[13px] font-extrabold text-cc-gold">{n + 1}</span>
            <span className="min-w-0 flex-1 text-[14px] leading-[1.45] text-cc-text">
              <Trans i18nKey={s.key} components={{ b: <strong className="font-extrabold text-cc-ink" /> }} />
            </span>
            <span aria-hidden className="flex h-9 w-9 flex-none items-center justify-center rounded-cc border border-cc-line-strong bg-white/[.04] text-[#9ecbff]">{s.glyph}</span>
          </li>
        ))}
      </ol>
      <Button variant="secondary" size="lg" onClick={installStore.closeSteps}>{t("install.steps.done")}</Button>
    </Dialog>
  );
}

/** iOS's Share mark: a tray with an arrow out of it. */
function ShareGlyph() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4M7 11H6a2 2 0 00-2 2v6a2 2 0 002 2h12a2 2 0 002-2v-6a2 2 0 00-2-2h-1" />
    </svg>
  );
}

/** Add to Home Screen's mark: a plus in a rounded square. */
function AddGlyph() {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}
