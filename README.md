# 🎯 Country Reflex War

Real-time, real-multiplayer reflex duels. Two strangers (ideally from different countries) are matched, play a
**best-of-five** (first to 3), and every point goes to their **country** on a **live global leaderboard**.
No signup, no name, no country selection: the country is detected from the IP address.

Stack: **Next.js 16 (App Router) · React 19 · Tailwind 4 · PostgreSQL · Drizzle ORM · Server-Sent Events** for the
realtime channel (+ plain HTTP POST for player actions).

This is the merged final build: Claude's SSE/server-authoritative engine
(target withheld until it appears, latency compensation, never the same
stranger twice) with Muse's clearer home hierarchy, VS screen, "Wait for it…"
eyes, Share/Home result actions and highlighted leaderboard row. The practice
opponent is always labelled **Practice Bot** (never a fake country) and bot
matches never write leaderboard points. No leaderboard data is seeded or faked.

---

## Quick start

```bash
npm install
npm run dev                     # no DATABASE_URL needed locally
```

**Local/dev without a database:** if `DATABASE_URL` is unset, the full game runs
(matchmaking, server-authoritative rounds, live leaderboard) with an **in-memory
leaderboard that resets when the server restarts**. The scoreboard shows a
"Dev board" note in this mode, and `GET /api/health` returns
`{"ok":true,"database":"memory","persistent":false}`.

**With Postgres (production):** set `DATABASE_URL` and the same code persists
scores. Tables are created automatically on boot (`CREATE TABLE IF NOT EXISTS`),
so `npx drizzle-kit push` is optional.

```bash
cp .env.example .env            # set DATABASE_URL=postgres://...
npm run build && npm start
```

Open two browser tabs (each tab is a separate player; `sessionStorage` keeps one identity per tab).
On `localhost` the IP cannot be geolocated, so the **fallback country picker** appears. Pick different countries
in the two tabs to see a cross-country duel.

Run the automated multiplayer simulation against a running server:

```bash
BASE=http://127.0.0.1:3000 node scripts/simulate.mjs
```

> ⚠️ Against a Postgres-backed server the simulation writes real rows (JP / BR / KE / NZ).
> Clear them afterwards with `psql "$DATABASE_URL" -c "truncate country_scores, match_history"`.
> Against a local no-`DATABASE_URL` server it only fills the in-memory board; restart to clear.

---

## Game rules (as implemented)

| Rule | Implementation |
| --- | --- |
| Match | Best of five, first to **3** rounds. |
| Round delay | Server picks a fresh random delay **1.2 – 4.5 s** (crypto RNG) every round. |
| Target | Server picks a fresh random position inside the safe area; both players get the *same* normalised position. It is only transmitted at the moment it appears. |
| Too soon | Tap before the bullseye appeared → **"Too soon!"**, you lose the round. |
| Miss | Tap outside the bullseye after it appeared → splat marker, tap again. |
| Hit | First valid **exact** hit wins the round; the server-computed reaction time (ms) is shown. |
| Points | **+1** country point per round won, **+3** bonus for winning the match. |
| Disconnect | If a player vanishes (after a 5 s reconnect grace) once round 1 has started, the remaining player wins the match and gets the bonus. If they vanish during the VS countdown the match is voided (no points). |
| Play Again | Returns to matchmaking and **never** pairs you with an opponent you already faced. |
| Bot | After 12 s without a human, a clearly labelled **practice bot** is offered. Bot matches **never** write to the leaderboard. |

### Matchmaking

* Queue is ordered by wait time. A player is paired with someone from a **different country** whenever possible.
* After 5 s of waiting, a same-country opponent is allowed (so small populations can still play).
* A player's `faced` set guarantees the same stranger is never matched twice in a session.
* `BLOCK_SAME_IP=true` additionally refuses two players behind the same IP.

### Server-authoritative timing / anti-cheat

* The server alone decides: the delay, the target position, the appearance timestamp, the winner, the reaction time.
* The target position is **not sent until it appears**, so inspecting traffic reveals nothing early.
* **Latency compensation**: the server pings every connected client over the stream and measures the round-trip
  itself (`pong` → RTT; the minimum of recent samples, capped at 300 ms). Reaction = `tapArrival − appearAt − RTT`.
* If a tap arrives and the *compensated* reaction is under 60 ms (physically impossible) or before the target existed →
  **too soon**.
* When the first valid hit arrives, the server waits `max(0, opponentRTT − hitterRTT)` ms for a faster-but-laggier
  rival's tap, then picks the lowest compensated reaction. High ping does not lose you the round.
* Hit testing is done on the server with the tapper's play-area aspect ratio (circle radius = 15 % of the shorter side),
  so phones and desktops compete on equal terms.
* **Duplicates are ignored**: per-round `done` flag + monotonically increasing `seq` per player + a 30 ms flood guard.
* The country is **never trusted from the client** when a hosting header or IP lookup is available. Only when
  detection completely fails does the server accept the player's picked fallback country.
* Scores are written with atomic SQL upserts (`points = points + n`) so persistence is correct even with several instances.

### Country detection (IP)

`GET /api/geo` (server-side) tries, in order:

1. Hosting headers: `x-vercel-ip-country`, `cf-ipcountry` (Cloudflare), `cloudfront-viewer-country`,
   `x-appengine-country`, `x-country-code`, `x-geo-country`, `fastly-client-country`.
2. Fallback IP APIs (free, no key, 2.5 s timeout each, results cached): `api.country.is` → `ipwho.is` → `get.geojs.io`.
3. If all fail (or the IP is private/localhost) the UI shows the **country picker, fallback only**. The choice is
   remembered in `localStorage`.

---

## Architecture

```
src/
  app/
    page.tsx, layout.tsx, globals.css     UI shell + cartoon design system
    api/stream      GET  SSE stream, one per player (hello, pulse, match, round, target, round_end, match_end…)
    api/action      POST join | cancel | bot | tap | pong   (JSON sent as text/plain → no CORS preflight)
    api/geo         GET  IP → country
    api/leaderboard GET  top 100 (also used by the sim script)
    api/health      GET  DB healthcheck
  server/hub.ts     the realtime engine (matchmaking, rounds, timing, disconnects, persistence, live board)
  server/geo.ts     header + IP-API country detection
  db/schema.ts      Drizzle schema
  lib/protocol.ts   constants + hit test shared by client & server
  hooks/useGame.ts  client state machine (EventSource + reducer)
  components/       Home, Searching, VS, Game, Result, Leaderboard, Background (CSS/SVG only), …
scripts/simulate.mjs  end-to-end multiplayer test
```

### Database schema

```sql
create table country_scores (
  country_code   varchar(2) primary key,
  points         integer not null default 0,
  matches_won    integer not null default 0,
  matches_played integer not null default 0,
  rounds_won     integer not null default 0,
  fastest_ms     integer,
  updated_at     timestamptz not null default now()
);

create table match_history (          -- anonymous, no player identifiers
  id             text primary key,
  country_a      varchar(2) not null,
  country_b      varchar(2) not null,
  score_a        integer not null,
  score_b        integer not null,
  winner_country varchar(2) not null,
  end_reason     text not null,      -- 'score' | 'opponent_left'
  created_at     timestamptz not null default now()
);
```

No seed data: an empty leaderboard shows a playful empty state.

### Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | server | **Required in production.** Postgres connection string. Optional locally: unset = in-memory leaderboard (resets on restart). |
| `BLOCK_SAME_IP` | server | `true` = never match two players sharing an IP. Default `false`. |
| `NEXT_PUBLIC_GAME_SERVER_URL` | frontend build | Only for split deployments: base URL of the realtime server. Empty = same origin. |
| `CORS_ORIGIN` | game server | Only for split deployments: origin of the frontend allowed to call the API. |

---

## Deployment

### Why not "just Vercel"?

The match engine keeps live matches and the matchmaking queue **in memory** and pushes events over long-lived
connections. Vercel/Cloudflare Pages serverless functions are short-lived and each request may hit a different instance,
so they cannot host the realtime engine. Run the app on any **long-lived Node.js host** (one instance), and optionally
put the static frontend on Vercel.

### Exact free launch path: Render free web service + Neon free Postgres

This is the intended $0 launch. The realtime engine needs one long-lived Node
process (in-memory queue/matches + SSE), which Render's free web service
provides; Neon free Postgres persists the leaderboard across restarts.

1. **Neon (database):** create a free Neon project, create/use the default
   database, and copy the **pooled** connection string (it contains
   `-pooler` in the host). That string is your `DATABASE_URL`. No schema step
   is needed: the server creates `country_scores` and `match_history` on boot.
2. **Render (app):** New → Web Service → connect this repo.
   * Runtime: Node. Instance type: **Free**.
   * Build command: `npm ci && npm run build`
   * Start command: `npm start`
   * Health check path: `/api/health`
   * Instances: **1** (matchmaking state is in memory; do not scale out).
3. **Environment variables on Render:**
   * `DATABASE_URL` = the Neon pooled connection string from step 1.
   * `BLOCK_SAME_IP` = `false` (set `true` only if same-IP farming appears;
     note it also blocks two friends on one Wi-Fi from matching each other).
   * Leave `NEXT_PUBLIC_GAME_SERVER_URL` and `CORS_ORIGIN` unset for this
     single-service deployment.
4. Deploy, open the Render URL, and verify:
   * `GET /api/health` → `{"ok":true,"database":"postgres","persistent":true}`
   * Home shows your detected country (fallback picker only if detection fails).
   * Two devices/tabs can match; after a round the Live Country Scoreboard moves.
5. Optional later: custom domain on Render, and/or put Cloudflare in front so
   `cf-ipcountry` headers make country detection instant (the IP-API fallback
   already works without it).

> ⚠️ **Cold-start caveat (Render free):** free web services spin down after
> ~15 minutes without traffic. The first visitor then waits roughly
> 30–60 seconds while the service wakes; the page shows its connecting state
> and the SSE stream connects once the process is up. Matches/queue are
> in-memory, so a spin-down or redeploy drops anyone mid-match (scores already
> written to Neon survive). If cold starts hurt sharing, the fix is a paid
> always-on instance or another long-lived Node host — the code does not change.

### Option A (general): everything on one Node host (Render / Railway / Fly.io / VPS)

1. Create a Postgres database (Neon free tier recommended; or the host's add-on / Supabase) and copy its connection string.
2. Create a **Web Service** from this repo:
   * Build command: `npm ci && npm run build`
   * Start command: `npm start`
   * Env: `DATABASE_URL=...`
   * Instances: **1** (matchmaking state is in memory; scale vertically).
3. Tables are created automatically at boot. (Or run `npx drizzle-kit push` once with `DATABASE_URL` set.)
4. Health check path: `/api/health`.
5. Put the service behind Cloudflare (proxied) if you want `cf-ipcountry` headers; otherwise the IP-API fallback is used
   automatically.
6. Make sure the proxy does not buffer SSE (the route already sends `X-Accel-Buffering: no`).

### Option B: frontend on Vercel, realtime server on a Node host

1. Deploy as in **Option A** to get `https://game.example.com`. Set `CORS_ORIGIN=https://your-app.vercel.app`.
2. Import the repo into **Vercel**; set `NEXT_PUBLIC_GAME_SERVER_URL=https://game.example.com` (and the same
   `DATABASE_URL` if you keep the API routes there as well). Deploy.
3. The browser talks to the game server directly (SSE + POST); Vercel only serves the UI.

### Option C: Cloudflare Pages

Same split as Option B: host the frontend on Pages (e.g. via `@cloudflare/next-on-pages`) and keep the realtime server on a Node host
(or port `src/server/hub.ts` to a Durable Object, since its logic is self-contained). Cloudflare automatically provides the
`cf-ipcountry` header for the IP detection.

---

## Manual test checklist (what `scripts/simulate.mjs` automates)

* **Matchmaking**: two tabs, different countries → matched, VS screen, countdown.
* **Too soon**: tap during "Wait for it…" → shaking *Too soon!*, opponent gets the round.
* **Miss**: tap beside the bullseye → splat + wobble, you can tap again.
* **Exact hit**: tap the bullseye → burst, confetti, `+1` flies into your score, reaction time in ms.
* **Best of five**: first to 3 → result screen with +3 bonus, final score, rank, share.
* **Play Again**: button says *Play Again*, searches again, never the same opponent.
* **Leaderboard**: updates after every round and match, your country highlighted, also on home.
* **Disconnect**: close one tab mid-match → the other wins by walkover with the bonus.
* **Bot**: wait 12 s alone → practice bot offer; those matches never touch the leaderboard.
* **IP fallback**: on localhost / undetectable IPs the country picker appears.
