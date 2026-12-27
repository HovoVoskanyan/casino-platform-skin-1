import { attributionHeaders, captureAttribution, parseSubId, readAttribution, SUB_ID_HEADER } from "./attribution";

const KEY = "chocho.attribution";

describe("attribution from the landing URL", () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it("keeps an ad network's click id from a wheel campaign link, next to the partner code and the source", () => {
    expect(captureAttribution("?intent=wheel&subid=abc123&aff=summer-24&utm_source=propeller")).toEqual({
      affiliate: "summer-24", source: "propeller", subId: "abc123",
    });
    expect(readAttribution()).toEqual({ affiliate: "summer-24", source: "propeller", subId: "abc123" });
  });

  it("a click id alone is enough to be kept", () => {
    captureAttribution("?intent=wheel&subid=abc123");
    expect(readAttribution()).toEqual({ affiliate: null, source: null, subId: "abc123" });
  });

  it.each([
    ["${SUBID}"], ["{SUBID}"], ["%7BSUBID%7D"], ["[SUBID]"], ["%SUBID%"], ["SUBID"], ["subid"], ["click_id"], [""], ["   "],
    ["null"], ["undefined"], ["abc 123"], ["abc/123"], ["<script>"], ["идентификатор"], ["a".repeat(129)],
  ])("refuses %j as a click id: a macro nobody expanded, an empty value, or not an id at all", (raw) => {
    captureAttribution(`?intent=wheel&subid=${raw.startsWith("%7B") ? raw : encodeURIComponent(raw)}`);
    expect(readAttribution().subId).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it("accepts the shapes networks send: letters, digits, dot, dash, underscore, up to 128", () => {
    expect(parseSubId("  a1B2-c3_d4.e5  ")).toBe("a1B2-c3_d4.e5");
    expect(parseSubId("a".repeat(128))).toBe("a".repeat(128));
    expect(parseSubId(42)).toBeNull();
  });

  it("an unexpanded macro next to a real partner code keeps the code and drops only the macro", () => {
    captureAttribution("?aff=summer-24&subid=${SUBID}");
    expect(readAttribution()).toEqual({ affiliate: "summer-24", source: null, subId: null });
  });

  it("a page with no attribution in its address leaves what the tab holds alone (the guest spin, the dialog)", () => {
    captureAttribution("?intent=wheel&subid=abc123");
    expect(captureAttribution("")).toEqual({ affiliate: null, source: null, subId: "abc123" });
    expect(captureAttribution("?intent=app")).toEqual({ affiliate: null, source: null, subId: "abc123" });
    expect(captureAttribution("?subid=${SUBID}").subId).toBe("abc123");
  });

  it("a later campaign link replaces the earlier one whole", () => {
    captureAttribution("?aff=summer-24&subid=abc123");
    captureAttribution("?subid=zzz999");
    expect(readAttribution()).toEqual({ affiliate: null, source: null, subId: "zzz999" });
  });

  it("drops a code or source that could not ride a header instead of breaking the sign-up", () => {
    captureAttribution(`?aff=${encodeURIComponent("партнёр")}&source=${encodeURIComponent("line\nbreak")}&subid=abc123`);
    expect(readAttribution()).toEqual({ affiliate: null, source: null, subId: "abc123" });
  });

  it("checks stored values again on the way out, and reads what an older build stored", () => {
    sessionStorage.setItem(KEY, JSON.stringify({ affiliate: "aff-42", source: "promo" }));
    expect(readAttribution()).toEqual({ affiliate: "aff-42", source: "promo", subId: null });
    sessionStorage.setItem(KEY, JSON.stringify({ affiliate: "aff-42", subId: "${SUBID}" }));
    expect(attributionHeaders()).toEqual({ externaldatakey: "aff-42" });
    sessionStorage.setItem(KEY, "not json");
    expect(attributionHeaders()).toEqual({});
    sessionStorage.setItem(KEY, "null");
    expect(attributionHeaders()).toEqual({});
  });

  it("names the three headers the account-making calls carry, and nothing when there is nothing", () => {
    expect(attributionHeaders()).toEqual({});
    captureAttribution("?aff=summer-24&source=propeller&subid=abc123");
    expect(attributionHeaders()).toEqual({ externaldatakey: "summer-24", "X-Source": "propeller", [SUB_ID_HEADER]: "abc123" });
  });
});
