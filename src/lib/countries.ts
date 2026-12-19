// ISO 3166-1 alpha-2 codes. Names come from Intl.DisplayNames, flags from regional-indicator emoji.
const CODES =
  "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW PR";

export const COUNTRY_CODES: string[] = CODES.split(" ");
const CODE_SET = new Set(COUNTRY_CODES);

export function isCountryCode(code: unknown): code is string {
  return typeof code === "string" && CODE_SET.has(code.toUpperCase());
}

export function normalizeCountry(code: unknown): string | null {
  if (typeof code !== "string") return null;
  const c = code.trim().toUpperCase();
  return CODE_SET.has(c) ? c : null;
}

export function flagEmoji(code: string | null | undefined): string {
  if (!code || code.length !== 2) return "🏳️";
  const base = 0x1f1e6;
  const a = code.toUpperCase().charCodeAt(0) - 65;
  const b = code.toUpperCase().charCodeAt(1) - 65;
  return String.fromCodePoint(base + a, base + b);
}

let displayNames: Intl.DisplayNames | null = null;
const nameCache = new Map<string, string>();

export function countryName(code: string | null | undefined): string {
  if (!code) return "Unknown";
  const c = code.toUpperCase();
  const hit = nameCache.get(c);
  if (hit) return hit;
  let name = c;
  try {
    displayNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    name = displayNames.of(c) ?? c;
  } catch {
    name = c;
  }
  nameCache.set(c, name);
  return name;
}

export function allCountries(): { code: string; name: string }[] {
  return COUNTRY_CODES.map((code) => ({ code, name: countryName(code) })).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}
