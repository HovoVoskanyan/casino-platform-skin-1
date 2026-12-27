import { useTranslation } from "react-i18next";
import { useStartInstall } from "@/features/install/install-card";
import { useInstall } from "@/features/install/install-state";
import { cn } from "@/lib/utils";
import { GOLD_BLOCK, TEXT_LINK } from "./styles";

/**
 * The Lucky Wheel's two ways to install (owner 2026-12-27), both on the site's own install feature: the browser's
 * dialog where it has one, the iPhone steps where it has not — and nothing at all where the browser cannot add the
 * site or it already runs from the home screen. Installing is never needed to spin or to claim. Unlike Home's card,
 * neither is put away by "Not now": someone who came for the app gets the button.
 */

/** `?intent=app`: the gold install block, first on the page — the wheel follows, unchanged. */
export function InstallBlock({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { canInstall } = useInstall();
  const { start, busy } = useStartInstall();
  if (!canInstall) return null;
  return (
    <section aria-labelledby="wheel-install-title" data-testid="wheel-install-block" className={cn("flex flex-col gap-3 rounded-[22px] border border-[rgba(255,201,60,.34)] bg-[linear-gradient(160deg,#2c1050,#1a0830)] p-4 shadow-[0_12px_30px_rgba(6,3,11,.45)] min-[600px]:flex-row min-[600px]:items-center min-[600px]:gap-5 min-[600px]:p-5", className)}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <img src="/icon-192.png" alt="" width={56} height={56} className="h-14 w-14 flex-none rounded-[14px] border border-white/10 shadow-[0_8px_18px_rgba(0,0,0,.55)]" />
        <div className="flex min-w-0 flex-col gap-[2px]">
          <h2 id="wheel-install-title" className="m-0 text-[19px] leading-[1.2] font-extrabold text-cc-ink">{t("wheel.install.appTitle")}</h2>
          <p className="m-0 text-[13.5px] leading-[1.45] font-medium text-pretty text-cc-lavender">{t("wheel.install.appBody")}</p>
        </div>
      </div>
      <button type="button" onClick={() => void start()} disabled={busy} className={cn(GOLD_BLOCK, "min-[600px]:w-auto min-[600px]:min-w-[220px]")}>{t("wheel.install.cta")}</button>
    </section>
  );
}

/** The default entry: a small link under the Spin button. */
export function InstallLink({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { canInstall } = useInstall();
  const { start, busy } = useStartInstall();
  if (!canInstall) return null;
  return (
    <button type="button" data-testid="wheel-install-link" onClick={() => void start()} disabled={busy} className={cn(TEXT_LINK, "disabled:opacity-60", className)}>
      <img src="/icon-192.png" alt="" width={28} height={28} className="h-7 w-7 flex-none rounded-[7px] border border-white/10" />
      {t("wheel.install.cta")}
    </button>
  );
}
