import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderRoute } from "@/test/route";
import { server } from "@/test/server";
import { catalogue } from "@/test/lobby-fixtures";
import { installStore } from "./install-state";

const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const IPHONE_FACEBOOK = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.0;FBBV/1]";

/** Chrome's install offer, as the browser fires it; the player's answer in its dialog is `outcome`. */
function offerInstall(outcome: "accepted" | "dismissed" = "accepted") {
  const prompt = vi.fn(() => Promise.resolve());
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome }) });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
}

function onBrowser(userAgent: string) {
  vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(userAgent);
  installStore.reset();
}

function home() {
  server.use(...catalogue(3));
  return renderRoute("/");
}

const card = () => screen.queryByRole("region", { name: "Play ChoCho in one tap" });

describe("add ChoCho to the home screen (owner 2026-12-06)", () => {
  beforeEach(() => installStore.reset());
  afterEach(() => {
    vi.restoreAllMocks();
    act(() => installStore.reset());
  });

  it("is not offered where the browser cannot add the site", async () => {
    home();
    await screen.findByRole("heading", { name: "Hot Games" });
    expect(card()).toBeNull();
  });

  it("Android: the card's button opens the browser's own install dialog, and a yes puts the card away", async () => {
    const { event, prompt } = offerInstall("accepted");
    expect(event.defaultPrevented).toBe(true); // no mini-infobar: the card says it
    const user = userEvent.setup();
    home();

    const region = await screen.findByRole("region", { name: "Play ChoCho in one tap" });
    await user.click(within(region).getByRole("button", { name: "Add to home screen" }));

    expect(prompt).toHaveBeenCalledOnce();
    expect(await screen.findByText("ChoCho is on your home screen.")).toBeInTheDocument();
    await waitFor(() => expect(card()).toBeNull());
  });

  it("Android: Cancel in the browser's dialog counts as Not now", async () => {
    offerInstall("dismissed");
    const user = userEvent.setup();
    home();
    await user.click(within(await screen.findByRole("region", { name: "Play ChoCho in one tap" })).getByRole("button", { name: "Add to home screen" }));
    await waitFor(() => expect(card()).toBeNull());
    expect(Number(localStorage.getItem("chocho:install-snoozed"))).toBeGreaterThan(0);
  });

  it("Not now puts the card away for two weeks — the menu still offers it", async () => {
    offerInstall();
    const user = userEvent.setup();
    home();
    const region = await screen.findByRole("region", { name: "Play ChoCho in one tap" });
    await user.click(within(region).getByRole("button", { name: "Not now" }));
    expect(card()).toBeNull();

    // the next visit (the browser offers again): still snoozed
    act(() => installStore.reset());
    offerInstall();
    expect(card()).toBeNull();

    await user.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("button", { name: "Add ChoCho to home screen" })).toBeInTheDocument();
  });

  it("iPhone Safari: the button shows the three Share-sheet steps", async () => {
    onBrowser(IPHONE_SAFARI);
    const user = userEvent.setup();
    home();

    const region = await screen.findByRole("region", { name: "Play ChoCho in one tap" });
    await user.click(within(region).getByRole("button", { name: "Add to home screen" }));

    const steps = await screen.findByRole("dialog", { name: "Add ChoCho to your Home Screen" });
    const items = within(steps).getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual([
      "1Tap Share in the browser’s toolbar.",
      "2Scroll down and tap Add to Home Screen.",
      "3Tap Add — the ChoCho icon lands on your home screen.",
    ]);
    await user.click(within(steps).getByRole("button", { name: "Got it" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Add ChoCho to your Home Screen" })).toBeNull());
    expect(card()).not.toBeNull(); // only the player's own taps add it there; the card stays until then
  });

  it("not inside Facebook's (or another app's) browser, which has no Add to Home Screen", async () => {
    onBrowser(IPHONE_FACEBOOK);
    home();
    await screen.findByRole("heading", { name: "Hot Games" });
    expect(card()).toBeNull();
  });

  it("never once ChoCho runs from the home screen", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
      matches: query === "(display-mode: standalone)", media: query, onchange: null,
      addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
    }) as unknown as MediaQueryList);
    installStore.reset();
    offerInstall();
    const user = userEvent.setup();
    home();
    await screen.findByRole("heading", { name: "Hot Games" });
    expect(card()).toBeNull();
    await user.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.queryByRole("button", { name: "Add ChoCho to home screen" })).toBeNull();
  });
});
