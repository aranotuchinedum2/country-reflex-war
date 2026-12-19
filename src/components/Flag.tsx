import { countryName, flagEmoji } from "@/lib/countries";

interface FlagProps {
  code?: string | null;
  size?: number;
  mystery?: boolean;
  bot?: boolean;
  className?: string;
}

/** Cute round flag sticker. Emoji flags (with a polyfill for Windows) keep the page tiny. */
export function Flag({ code, size = 72, mystery, bot, className = "" }: FlagProps) {
  const glyph = bot ? "🤖" : mystery || !code ? "❓" : flagEmoji(code);
  const label = bot ? "Practice bot" : mystery || !code ? "Mystery opponent" : countryName(code);
  return (
    <span
      role="img"
      aria-label={label}
      className={`flag-badge ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.58,
        background: bot ? "#d4f5ff" : mystery || !code ? "#e5dcff" : "#fff",
      }}
    >
      <span aria-hidden>{glyph}</span>
    </span>
  );
}
