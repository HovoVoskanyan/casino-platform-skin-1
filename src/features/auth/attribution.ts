/**
 * Attribution captured from the landing URL and handed to identity when an account is made (P3-16):
 *  - `affiliate` — a partner link code (`externaldatakey` / `aff` / `affiliate`), sent as the `externaldatakey` header;
 *  - `source`    — a free-form origin tag (`source` / `utm_source`), sent as `X-Source`;
 *  - `subId`     — an ad network's own click id (`subid`, e.g. PropellerAds' `${SUBID}`), sent as `X-Attribution-SubId`.
 *
 * Kept for the tab's session in sessionStorage, so a visitor who lands on a campaign link, spins the wheel as a guest,
 * then registers — by email, phone, Telegram, or Google (a same-tab round trip, which sessionStorage survives) — is
 * still attributed. The values go to identity's sign-up calls and nowhere else: never into a URL, a log or an
 * analytics call.
 */
const KEY = "chocho.attribution";

export const SUB_ID_HEADER = "X-Attribution-SubId";

export interface Attribution {
  affiliate: string | null;
  source: string | null;
  subId: string | null;
}

const NONE: Attribution = { affiliate: null, source: null, subId: null };

/** Visible ASCII only: anything else cannot ride an HTTP header (fetch would throw and take the sign-up with it). */
const HEADER_SAFE = /^[\x21-\x7E]{1,255}$/;

/**
 * A click id as networks issue them: letters, digits and `_ . -`, at most 128 (the width partners keeps). The charset
 * is also what refuses a macro the network did not expand — `${SUBID}`, `{SUBID}`, `[SUBID]`, `%SUBID%` — and the
 * bare macro names are refused by word.
 */
const SUB_ID = /^[A-Za-z0-9_.-]{1,128}$/;
const MACRO_NAMES = new Set(["subid", "sub_id", "clickid", "click_id", "null", "undefined"]);

function headerSafe(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return HEADER_SAFE.test(trimmed) ? trimmed : null;
}

export function parseSubId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return SUB_ID.test(trimmed) && !MACRO_NAMES.has(trimmed.toLowerCase()) ? trimmed : null;
}

/**
 * Reads the landing URL. A URL that carries any attribution replaces what the tab held (the latest campaign link is
 * the one that brought this visit); a URL that carries none leaves it alone.
 */
export function captureAttribution(search: string = window.location.search): Attribution {
  const q = new URLSearchParams(search);
  const value: Attribution = {
    affiliate: headerSafe(q.get("externaldatakey") ?? q.get("aff") ?? q.get("affiliate")),
    source: headerSafe(q.get("source") ?? q.get("utm_source")),
    subId: parseSubId(q.get("subid")),
  };
  if (value.affiliate || value.source || value.subId) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(value));
    } catch {
      /* storage unavailable */
    }
    return value;
  }
  return readAttribution();
}

/** What the tab holds, checked again on the way out: storage is the visitor's to edit. */
export function readAttribution(): Attribution {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Partial<Record<keyof Attribution, unknown>> | null;
      return { affiliate: headerSafe(stored?.affiliate), source: headerSafe(stored?.source), subId: parseSubId(stored?.subId) };
    }
  } catch {
    /* ignore */
  }
  return NONE;
}

/**
 * The headers every account-making call carries: email and phone sign-up, the first leg of Google (identity signs
 * them into the OAuth state, so they come back with the callback) and Telegram.
 */
export function attributionHeaders(): Record<string, string> {
  const { affiliate, source, subId } = readAttribution();
  const headers: Record<string, string> = {};
  if (affiliate) headers.externaldatakey = affiliate;
  if (source) headers["X-Source"] = source;
  if (subId) headers[SUB_ID_HEADER] = subId;
  return headers;
}
