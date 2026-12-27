import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import "./styles/globals.css";
import "./i18n";
// before the first render: Chrome may offer the install (beforeinstallprompt) before Home is on screen
import "./features/install/install-state";
import { routeTree } from "./routeTree.gen";
import { toApiError } from "./api/problem";
import { captureAttribution } from "./features/auth/attribution";

// Before the router exists: a route may rewrite its own search (the wheel keeps only `intent`), and what a campaign
// link carried must be read from the address the visitor actually arrived on.
captureAttribution();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // 4xx are answers, not flakiness — never retry them.
      retry: (count, err) => toApiError(err).status >= 500 && count < 2,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: 0 },
  },
});

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
