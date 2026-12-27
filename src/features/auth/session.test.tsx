import { http, HttpResponse } from "msw";
import { QueryClient } from "@tanstack/react-query";
import { server, SESSIONS } from "@/test/server";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { cookieSession } from "@/test/server";
import { sessionQueryOptions, useTelegramSignIn } from "./session";

const fetchState = () => new QueryClient({ defaultOptions: { queries: { retry: false } } }).fetchQuery(sessionQueryOptions());

describe("the session probe", () => {
  it("a 401 is a guest, not an error", async () => {
    await expect(fetchState()).resolves.toEqual({ signedIn: false });
  });

  it("signed in only when the caller's OWN session is in the list", async () => {
    server.use(http.get("*/api/id/sessions", () => HttpResponse.json(SESSIONS)));
    await expect(fetchState()).resolves.toMatchObject({ signedIn: true });
  });

  it("a still-valid access token whose session was revoked (empty list, or no current) is a guest", async () => {
    // Sign-out-everywhere revokes the session rows; the access JWT is accepted for reads until it expires and the
    // list comes back without this device. Treating that as signed in would let old cookies revive the shell.
    server.use(http.get("*/api/id/sessions", () => HttpResponse.json(SESSIONS.map((s) => ({ ...s, current: false })))));
    await expect(fetchState()).resolves.toEqual({ signedIn: false });
    server.use(http.get("*/api/id/sessions", () => HttpResponse.json([])));
    await expect(fetchState()).resolves.toEqual({ signedIn: false });
  });

  it("no answer at all (identity down, an edge error) is a degraded guest, never a crash", async () => {
    // P3-27: the root loader awaited this probe and a thrown 502 rendered "Something went wrong" over the whole site —
    // including the anonymous lobby, which does not need identity at all.
    server.use(http.get("*/api/id/sessions", () => HttpResponse.json({ status: 502, errorCode: "UPSTREAM_UNAVAILABLE" }, { status: 502 })));
    await expect(fetchState()).resolves.toEqual({ signedIn: false, degraded: true });
    server.use(http.get("*/api/id/sessions", () => HttpResponse.json({ status: 400, errorCode: "UNKNOWN_HOST" }, { status: 400 })));
    await expect(fetchState()).resolves.toEqual({ signedIn: false, degraded: true });
  });
});

describe("Telegram sign-in", () => {
  afterEach(() => sessionStorage.clear());

  it("carries the attribution the landing URL left, so an account made by Telegram keeps its campaign", async () => {
    sessionStorage.setItem("chocho.attribution", JSON.stringify({ affiliate: "aff-42", source: "promo", subId: "abc123" }));
    let seen: { body: unknown; headers: Record<string, string> } | null = null;
    server.use(http.post("*/api/id/auth/telegram", async ({ request }) => {
      seen = { body: await request.json(), headers: Object.fromEntries(request.headers.entries()) };
      return cookieSession();
    }));
    const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: qc }, children);
    const { result } = renderHook(() => useTelegramSignIn(), { wrapper });

    result.current.mutate({ id: 7, first_name: "A", auth_date: 1, hash: "h" } as never);

    await waitFor(() => expect(seen).not.toBeNull());
    expect(seen!.headers.externaldatakey).toBe("aff-42");
    expect(seen!.headers["x-source"]).toBe("promo");
    expect(seen!.headers["x-attribution-subid"]).toBe("abc123");
    expect(JSON.stringify(seen!.body)).not.toContain("abc123");
  });
});
