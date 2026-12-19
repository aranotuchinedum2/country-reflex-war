import { getHub } from "@/server/hub";
import { clientIp, resolveCountrySync } from "@/server/geo";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PID_RE = /^[A-Za-z0-9_-]{16,64}$/;

/** Server-Sent Events stream: one long-lived connection per player. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const pid = url.searchParams.get("pid") ?? "";
  if (!PID_RE.test(pid)) return new Response("bad pid", { status: 400 });

  const country = resolveCountrySync(req.headers, url.searchParams.get("c"));
  const ip = clientIp(req.headers);
  const enc = new TextEncoder();
  let cleanup: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(chunk));
        } catch {
          closed = true;
        }
      };
      const close = () => {
        if (closed && !cleanup) return;
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        heartbeat = null;
        cleanup?.();
        cleanup = null;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      req.signal.addEventListener("abort", close);

      write("retry: 1500\n\n");
      heartbeat = setInterval(() => write(": ka\n\n"), 12000);

      const off = await getHub().connect(pid, ip, country, (event, data) => {
        write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      });
      if (closed) {
        off();
        return;
      }
      cleanup = off;
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      heartbeat = null;
      cleanup?.();
      cleanup = null;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
