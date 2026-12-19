import { detectCountry } from "@/server/geo";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Detects the visitor's country: hosting headers first, free IP API as a fallback. */
export async function GET(req: Request) {
  const geo = await detectCountry(req.headers);
  return Response.json(geo, { headers: { "Cache-Control": "no-store" } });
}
