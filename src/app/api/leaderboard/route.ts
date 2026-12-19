import { getHub } from "@/server/hub";
import { hasDatabase } from "@/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const hub = getHub();
  await hub.ready;
  return Response.json(
    { rows: hub.ranked().slice(0, 100), persistent: hasDatabase, ...hub.counts() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
