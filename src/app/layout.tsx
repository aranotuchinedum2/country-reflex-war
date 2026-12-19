import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://country-reflex-war.onrender.com"),
  title: "Country Reflex War: real-time reflex duels for your flag",
  description:
    "Two strangers from different countries. Best of five reflex rounds. Tap the bullseye first and score points for your country on the live global leaderboard.",
  twitter: {
    card: "summary_large_image",
    title: "Country Reflex War",
    description: "Tap the bullseye faster than a stranger from another country. Win points for your flag!",
  },
  openGraph: {
    title: "Country Reflex War",
    description: "Tap the bullseye faster than a stranger from another country. Win points for your flag!",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#3fb8ff",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
