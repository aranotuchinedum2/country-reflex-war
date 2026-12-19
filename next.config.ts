import type { NextConfig } from "next";

// Optional: when the frontend is hosted elsewhere (e.g. Vercel) and the realtime game server runs
// on a long-lived Node host, set CORS_ORIGIN on the game server to the frontend's origin.
const corsOrigin = process.env.CORS_ORIGIN;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    if (!corsOrigin) return [];
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: corsOrigin },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type" },
        ],
      },
    ];
  },
};

export default nextConfig;
