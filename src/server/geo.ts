import { normalizeCountry } from "@/lib/countries";

/** Country headers set by common hosts / CDNs, in priority order. */
const COUNTRY_HEADERS = [
  "x-vercel-ip-country",
  "cf-ipcountry",
  "cloudfront-viewer-country",
  "x-appengine-country",
  "x-country-code",
  "x-geo-country",
  "fastly-client-country",
];

export function headerCountry(h: Headers): string | null {
  for (const name of COUNTRY_HEADERS) {
    const v = h.get(name);
    const c = normalizeCountry(v);
    if (c) return c;
  }
  return null;
}

export function clientIp(h: Headers): string {
  const candidates = [
    h.get("cf-connecting-ip"),
    h.get("x-real-ip"),
    h.get("x-forwarded-for")?.split(",")[0],
    h.get("x-vercel-forwarded-for"),
  ];
  for (const c of candidates) {
    const v = c?.trim();
    if (v) return v;
  }
  return "";
}

export function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  const v = ip.replace(/^::ffff:/, "").toLowerCase();
  if (v === "::1" || v === "localhost") return true;
  if (/^(10\.|127\.|192\.168\.|169\.254\.|0\.)/.test(v)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(v)) return true;
  if (/^(fc|fd|fe80)/.test(v)) return true;
  return false;
}

const cache = new Map<string, { country: string | null; at: number }>();
const TTL_OK = 6 * 60 * 60 * 1000;
const TTL_FAIL = 60 * 1000;

async function fetchJson(url: string, ms = 2500): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store", headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Fallback lookups (free, keyless). Tries providers in order until one answers. */
async function lookupViaApi(ip: string): Promise<string | null> {
  const enc = encodeURIComponent(ip);
  const providers: (() => Promise<string | null>)[] = [
    async () => {
      const j = (await fetchJson(`https://api.country.is/${enc}`)) as { country?: string };
      return normalizeCountry(j.country);
    },
    async () => {
      const j = (await fetchJson(`https://ipwho.is/${enc}`)) as { success?: boolean; country_code?: string };
      return j.success === false ? null : normalizeCountry(j.country_code);
    },
    async () => {
      const j = (await fetchJson(`https://get.geojs.io/v1/ip/country/${enc}.json`)) as { country?: string };
      return normalizeCountry(j.country);
    },
  ];
  for (const p of providers) {
    try {
      const c = await p();
      if (c) return c;
    } catch {
      /* try next provider */
    }
  }
  return null;
}

export function cachedCountry(ip: string): string | null {
  const hit = cache.get(ip);
  return hit && Date.now() - hit.at < TTL_OK ? hit.country : null;
}

export interface GeoResult {
  country: string | null;
  source: "header" | "api" | "none";
}

export async function detectCountry(h: Headers): Promise<GeoResult> {
  const fromHeader = headerCountry(h);
  if (fromHeader) return { country: fromHeader, source: "header" };

  const ip = clientIp(h);
  if (isPrivateIp(ip)) return { country: null, source: "none" };

  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < (hit.country ? TTL_OK : TTL_FAIL)) {
    return { country: hit.country, source: hit.country ? "api" : "none" };
  }
  const country = await lookupViaApi(ip);
  cache.set(ip, { country, at: Date.now() });
  if (cache.size > 5000) cache.clear();
  return { country, source: country ? "api" : "none" };
}

/** Synchronous best-effort resolve used when a player joins the queue. */
export function resolveCountrySync(h: Headers, claimed: unknown): string | null {
  const fromHeader = headerCountry(h);
  if (fromHeader) return fromHeader;
  const ip = clientIp(h);
  const cached = ip ? cachedCountry(ip) : null;
  if (cached) return cached;
  // Detection failed entirely: the player used the fallback country picker.
  return normalizeCountry(claimed);
}
