import { getHub } from "@/server/hub";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PID_RE = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * All player commands (join, cancel, bot, tap, pong). The body is JSON sent as text/plain so
 * cross-origin deployments (frontend on Vercel, game server elsewhere) need no CORS preflight.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 2000) return Response.json({ ok: false, error: "too_large" }, { status: 413 });
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, error: "bad_json" }, { status: 400 });
  }
  const pid = typeof body.pid === "string" ? body.pid : "";
  if (!PID_RE.test(pid)) return Response.json({ ok: false, error: "bad_pid" }, { status: 400 });

  const res = getHub().handleAction(pid, body, req.headers);
  return Response.json(res, { status: res.ok ? 200 : res.error === "no_stream" ? 409 : 400 });
}
