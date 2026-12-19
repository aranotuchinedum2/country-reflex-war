"use client";

import { useMemo, useState } from "react";
import { allCountries, flagEmoji } from "@/lib/countries";

/** Fallback only: shown when IP-based country detection fails. */
export function CountryPicker({ onPick }: { onPick: (code: string) => void }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => allCountries(), []);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? list.filter((c) => c.name.toLowerCase().includes(s) || c.code.toLowerCase() === s) : list;
  }, [q, list]);

  return (
    <div className="card card-white w-full p-4 text-left">
      <h2 className="text-xl font-black">🛰️ We couldn&apos;t spot your country</h2>
      <p className="mb-3 mt-1 text-base font-semibold text-[var(--ink-soft)]">
        Our flag radar came up empty. Pick the flag you fight for:
      </p>
      <label className="sr-only" htmlFor="country-search">
        Search countries
      </label>
      <input
        id="country-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search your country…"
        autoComplete="off"
        className="mb-3 w-full rounded-full border-4 border-[var(--ink)] bg-white px-4 py-3 text-lg font-bold outline-none focus:border-[var(--purple)]"
      />
      <ul className="scroll-thin max-h-56 overflow-y-auto rounded-2xl border-4 border-[var(--ink)] bg-[var(--cream)]">
        {shown.length === 0 && <li className="p-4 text-center font-bold">No match. Try another spelling!</li>}
        {shown.map((c) => (
          <li key={c.code}>
            <button
              type="button"
              onClick={() => onPick(c.code)}
              className="flex min-h-12 w-full items-center gap-3 border-b-2 border-[var(--ink)]/10 px-3 py-2 text-left text-lg font-bold hover:bg-[var(--sun)] focus-visible:bg-[var(--sun)]"
            >
              <span className="text-2xl" aria-hidden>
                {flagEmoji(c.code)}
              </span>
              {c.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
