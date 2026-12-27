import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Shell } from "@/components/layout/shell";
import { LuckyWheel, type WheelIntent } from "@/features/wheel/lucky-wheel";
import { useSeo } from "@/lib/seo";
import { wheelSeo } from "@/features/lobby/page-seo";

/**
 * `?intent=app` (a web-app campaign's landing): the install block first, the wheel under it. Only that value is kept —
 * anything else, or nothing, is the wheel-first page (owner 2026-12-27), so a made-up value never reaches the page.
 */
export const Route = createFileRoute("/lucky-wheel")({
  component: LuckyWheelPage,
  validateSearch: (search: Record<string, unknown>): { intent?: "app" } =>
    String(search.intent ?? "").toLowerCase() === "app" ? { intent: "app" } : {},
});

/**
 * The bottom nav's Lucky Wheel, a page of its own inside the site's Shell (its top bar and bottom nav — no landing
 * header of its own): one free spin a day, for guests too. The Shell leaves room for the fixed bottom nav.
 */
function LuckyWheelPage() {
  const { t } = useTranslation();
  useSeo(wheelSeo(t));
  const intent: WheelIntent = Route.useSearch().intent ?? "wheel";
  return (
    <Shell>
      <LuckyWheel intent={intent} />
    </Shell>
  );
}
