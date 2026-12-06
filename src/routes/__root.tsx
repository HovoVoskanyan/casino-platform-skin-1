import { createRootRouteWithContext, Outlet, useNavigate } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/toaster";
import { SessionProvider, sessionQueryOptions, useSessionState } from "@/features/auth/session";
import { AuthDialog } from "@/features/auth/auth-dialog";
import { AgeConsentPrompt } from "@/features/account/age-consent-prompt";
import { BalanceConnection } from "@/features/wallet/balance-connection";
import { BonusDrawer } from "@/features/bonus/bonus-drawer";
import { SupportConnection } from "@/features/support/support-connection";
import { SupportPanel } from "@/features/support/support-panel";
import { NotificationsConnection } from "@/features/notifications/notifications-connection";
import { NotificationsDrawer } from "@/features/notifications/notifications-drawer";
import { captureAttribution } from "@/features/auth/attribution";
import { authDialog } from "@/features/auth/auth-dialog-state";
import { queryKeys } from "@/lib/queryKeys";
import { applySiteConfig, siteConfigOptions } from "@/features/site/site-config";
import { NotFoundPage } from "@/features/not-found/not-found-page";
import { InstallSteps } from "@/features/install/install-card";

export interface RouterContext {
  queryClient: QueryClient;
}

const Devtools = import.meta.env.DEV
  ? lazy(async () => {
      const [{ TanStackRouterDevtools }, { ReactQueryDevtools }] = await Promise.all([
        import("@tanstack/react-router-devtools"),
        import("@tanstack/react-query-devtools"),
      ]);
      return { default: () => (<><TanStackRouterDevtools position="bottom-left" /><ReactQueryDevtools buttonPosition="bottom-left" /></>) };
    })
  : () => null;

export const Route = createRootRouteWithContext<RouterContext>()({
  // The session is resolved ONCE before the first render, so the shell never flashes the guest state at a player;
  // the site's languages and currency likewise, so the first paint is in the right language and money. A site config
  // that cannot be read leaves the built-in defaults (English, PHP) rather than holding the page.
  loader: async ({ context }) => {
    const [, config] = await Promise.all([
      context.queryClient.ensureQueryData(sessionQueryOptions()),
      context.queryClient.ensureQueryData(siteConfigOptions()).catch(() => null),
    ]);
    if (config) applySiteConfig(config);
  },
  component: RootLayout,
  // Any address the router has no page for (owner 2026-11-25) — the server has already answered it with a 404.
  notFoundComponent: () => <NotFoundPage />,
});

function RootLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSessionState();
  const state = session.data ?? { signedIn: false as const };

  useEffect(() => {
    captureAttribution();
  }, []);

  // A dead session anywhere in the client: the cookies are already gone; say so once and offer sign-in over the page.
  const onLost = useCallback(() => {
    toast.error(t("auth.sessionExpired"));
    void session.refetch();
    authDialog.open("signin", window.location.pathname + window.location.search);
    void navigate({ to: "/" });
  }, [t, session, navigate]);

  return (
    <SessionProvider state={state} onLost={onLost}>
      <Outlet />
      <AuthDialog />
      {state.signedIn ? <AgeConsentPrompt /> : null}
      {/* one hub connection per signed-in session; unmounting on sign-out closes it and forgets the balance */}
      {state.signedIn ? <BalanceConnection /> : null}
      {state.signedIn ? <BonusDrawer /> : null}
      {/* P3-31: chat's push hub while signed in (replies light the Help dot with the panel closed); the panel for everyone */}
      {state.signedIn ? <SupportConnection /> : null}
      <SupportPanel />
      {/* the iPhone's add-to-home-screen steps, opened from the Home card or the menu */}
      <InstallSteps />
      {/* P3-30: the notifications push hub and drawer, signed-in players only */}
      {state.signedIn ? <NotificationsConnection /> : null}
      {state.signedIn ? <NotificationsDrawer /> : null}
      <Toaster />
      <Suspense fallback={null}>
        <Devtools />
      </Suspense>
    </SessionProvider>
  );
}

export { queryKeys };
