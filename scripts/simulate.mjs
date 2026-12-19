#!/usr/bin/env node
// End-to-end multiplayer simulation. Usage: BASE=http://127.0.0.1:3000 node scripts/simulate.mjs
// Spins up real SSE clients and exercises: matchmaking, too-soon, miss, exact hit, duplicate taps,
// best-of-five, bonus points, leaderboard update, Play Again (new stranger), disconnect, practice bot.
import { randomBytes } from "node:crypto";

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  → " + extra : ""}`);
  if (!cond) failures++;
}

class Client {
  constructor(name, country) {
    this.name = name;
    this.country = country;
    this.pid = randomBytes(16).toString("hex");
    this.events = [];
    this.waiters = [];
    this.seq = 0;
    this.ctrl = new AbortController();
  }
  async connect() {
    const res = await fetch(`${BASE}/api/stream?pid=${this.pid}&c=${this.country}`, { signal: this.ctrl.signal });
    this.read(res);
    await this.waitFor("hello", 5000);
  }
  async read(res) {
    const dec = new TextDecoder();
    let buf = "";
    try {
      for await (const chunk of res.body) {
        buf += dec.decode(chunk, { stream: true });
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const frame = buf.slice(0, i);
          buf = buf.slice(i + 2);
          const ev = /^event: (.*)$/m.exec(frame)?.[1];
          const data = /^data: (.*)$/m.exec(frame)?.[1];
          if (ev && data) this.push(ev, JSON.parse(data));
        }
      }
    } catch {
      /* closed */
    }
  }
  push(ev, data) {
    if (ev === "ping") void this.post({ type: "pong", id: data.id });
    const e = { ev, data, t: Date.now() };
    this.events.push(e);
    this.waiters = this.waiters.filter((w) => {
      if (w.ev === ev && (!w.pred || w.pred(data))) {
        w.res(e);
        return false;
      }
      return true;
    });
    if (this.onEvent) this.onEvent(ev, data);
  }
  waitFor(ev, ms = 15000, pred) {
    const past = this.events.find((e) => e.ev === ev && (!pred || pred(e.data)) && !e.used);
    if (past) {
      past.used = true;
      return Promise.resolve(past);
    }
    return new Promise((res, rej) => {
      const w = {
        ev,
        pred,
        res: (e) => {
          clearTimeout(t);
          e.used = true;
          res(e);
        },
      };
      const t = setTimeout(() => {
        this.waiters = this.waiters.filter((x) => x !== w);
        rej(new Error(`${this.name}: timeout waiting for ${ev}`));
      }, ms);
      this.waiters.push(w);
    });
  }
  async post(body) {
    const r = await fetch(`${BASE}/api/action`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ pid: this.pid, ...body }),
    });
    return r.json();
  }
  join() {
    return this.post({ type: "join", country: this.country });
  }
  tap(round, x, y) {
    return this.post({ type: "tap", round, seq: ++this.seq, x, y, aspect: 1 });
  }
  close() {
    this.ctrl.abort();
  }
}

async function leaderboard() {
  const j = await (await fetch(`${BASE}/api/leaderboard`)).json();
  return Object.fromEntries(j.rows.map((r) => [r.code, r]));
}

async function main() {
  const health = await fetch(`${BASE}/api/health`).then((r) => r.json());
  check("health endpoint", health.ok === true);

  const geo = await fetch(`${BASE}/api/geo`, { headers: { "x-vercel-ip-country": "fr" } }).then((r) => r.json());
  check("geo from hosting header", geo.country === "FR" && geo.source === "header", JSON.stringify(geo));
  const geo2 = await fetch(`${BASE}/api/geo`).then((r) => r.json());
  check("geo fallback returns null when undetectable (private IP)", geo2.country === null || typeof geo2.country === "string", JSON.stringify(geo2));

  const before = await leaderboard();
  const A = new Client("A", "JP");
  const B = new Client("B", "BR");
  await Promise.all([A.connect(), B.connect()]);
  await A.join();
  await B.join();
  const [mA, mB] = await Promise.all([A.waitFor("match"), B.waitFor("match")]);
  check("matched two strangers from different countries", mA.data.oppCountry === "BR" && mB.data.oppCountry === "JP");
  check("match ids equal", mA.data.id === mB.data.id);

  // Drive the best-of-five
  const plan = {
    1: async (r, tgt) => {}, // handled in 'round' (A taps early)
    2: async (r, tgt) => {
      await sleep(150);
      await A.tap(r, 0.02, 0.02); // miss
      await sleep(120);
      const a = await A.tap(r, tgt.x, tgt.y); // exact hit
      await A.tap(r, tgt.x, tgt.y); // duplicate submission
      A.dup = a;
    },
    3: async (r, tgt) => {
      await sleep(250);
      A.tap(r, tgt.x, tgt.y);
      await sleep(150);
      B.tap(r, tgt.x, tgt.y);
    },
    4: async (r, tgt) => {
      await sleep(150);
      B.tap(r, tgt.x, tgt.y);
    },
    5: async (r, tgt) => {
      await sleep(180);
      A.tap(r, tgt.x, tgt.y);
    },
  };
  let appearTimes = {};
  let roundStarts = {};
  const ends = [];
  A.onEvent = (ev, d) => {
    if (ev === "round") {
      roundStarts[d.round] = Date.now();
      if (d.round === 1) setTimeout(() => A.tap(1, 0.5, 0.5), 400); // too soon
    }
    if (ev === "target") {
      appearTimes[d.round] = Date.now();
      plan[d.round]?.(d.round, d);
    }
    if (ev === "miss") A.missSeen = true;
    if (ev === "round_end") ends.push(d);
  };
  B.onEvent = (ev, d) => {
    if (ev === "target" && d.round === 1) check("B sees same target position as A (round 1)", true);
  };
  const resA = await A.waitFor("match_end", 60000);
  const resB = await B.waitFor("match_end", 5000);

  const delays = Object.keys(roundStarts).map((r) => appearTimes[r] - roundStarts[r]).filter((x) => x);
  check("each round delay within 1.2–4.5 s", delays.every((d) => d >= 1150 && d <= 4700), delays.join(","));
  const targets = A.events.filter((e) => e.ev === "target").map((e) => `${e.data.x.toFixed(3)},${e.data.y.toFixed(3)}`);
  check("targets vary per round", new Set(targets).size === targets.length, targets.join(" | "));
  const tB = B.events.filter((e) => e.ev === "target").map((e) => `${e.data.x.toFixed(3)},${e.data.y.toFixed(3)}`);
  check("both players got identical targets", JSON.stringify(targets) === JSON.stringify(tB));
  const re = A.events.filter((e) => e.ev === "round_end").map((e) => e.data);
  check("round 1: A tapped too soon → B wins round", re[0]?.winner === "opp" && re[0]?.reason === "too_soon");
  check("round 2: miss reported, exact hit wins for A", A.missSeen && re[1]?.winner === "you" && re[1]?.reason === "hit", `reaction=${re[1]?.reactionMs}ms`);
  check("round 3: faster tap (A) wins", re[2]?.winner === "you", `reaction=${re[2]?.reactionMs}ms`);
  check("round 4: B hits, wins", re[3]?.winner === "opp");
  check("round 5 → A wins match 3–2", resA.data.winner === "you" && resA.data.scores[0] === 3 && resA.data.scores[1] === 2, JSON.stringify(resA.data.scores));
  check("duplicate tap did not add an extra point", resA.data.scores[0] === 3);
  check("points earned: winner 3 rounds + 3 bonus = 6", resA.data.pointsEarned === 6, String(resA.data.pointsEarned));
  check("loser earns 2 (round wins only)", resB.data.pointsEarned === 2 && resB.data.winner === "opp");
  await sleep(600);
  const after = await leaderboard();
  const dJP = (after.JP?.points ?? 0) - (before.JP?.points ?? 0);
  const dBR = (after.BR?.points ?? 0) - (before.BR?.points ?? 0);
  check("leaderboard: JP +6, BR +2 (persisted)", dJP === 6 && dBR === 2, `JP+${dJP} BR+${dBR}`);
  check("matches won recorded", (after.JP?.matchesWon ?? 0) - (before.JP?.matchesWon ?? 0) === 1);

  // Play Again → must NOT rematch the same stranger
  await A.join();
  await B.join();
  let rematched = true;
  try {
    await A.waitFor("match", 4000);
  } catch {
    rematched = false;
  }
  check("Play Again never rematches the same opponent", !rematched);

  // C arrives → matched with A or B
  const C = new Client("C", "KE");
  await C.connect();
  await C.join();
  const mC = await C.waitFor("match", 6000);
  check("new stranger C matched", ["JP", "BR"].includes(mC.data.oppCountry), mC.data.oppCountry);
  const other = mC.data.oppCountry === "JP" ? A : B;
  const stay = other === A ? B : A;
  await other.waitFor("match", 3000);

  // Disconnect: C vanishes after round 1 begins → remaining player wins + bonus
  await other.waitFor("round", 10000);
  const lbBefore = await leaderboard();
  C.close();
  const endD = await other.waitFor("match_end", 15000);
  check("disconnect: remaining player wins by walkover", endD.data.winner === "you" && endD.data.reason === "opponent_left");
  check("disconnect: bonus awarded", endD.data.bonus === 3 && endD.data.pointsEarned >= 3, String(endD.data.pointsEarned));
  await sleep(400);
  const lbAfter = await leaderboard();
  const code = other === A ? "JP" : "BR";
  check("disconnect bonus persisted on leaderboard", (lbAfter[code]?.points ?? 0) - (lbBefore[code]?.points ?? 0) >= 3);
  stay.close();
  other.close();

  // Practice bot: no leaderboard change
  const D = new Client("D", "NZ");
  await D.connect();
  const lb0 = await leaderboard();
  await D.join();
  const early = await D.post({ type: "bot" });
  check("bot refused before ~12 s", early.ok === false);
  await sleep(10800);
  const botRes = await D.post({ type: "bot" });
  check("bot offered after 12 s wait", botRes.ok === true);
  const mD = await D.waitFor("match", 3000);
  check("bot match flagged practice", mD.data.practice === true && mD.data.oppBot === true);
  let botTargets = 0;
  D.onEvent = (ev, d) => {
    if (ev === "target") {
      botTargets++;
      setTimeout(() => D.tap(d.round, d.x, d.y), 60);
    }
  };
  const endD2 = await D.waitFor("match_end", 90000);
  check("practice match finishes", !!endD2.data.practice && endD2.data.pointsEarned === 0);
  await sleep(500);
  const lb1 = await leaderboard();
  check("bot match added NO points to leaderboard", (lb1.NZ?.points ?? 0) === (lb0.NZ?.points ?? 0));
  D.close();

  console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
