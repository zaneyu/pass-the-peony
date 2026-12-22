import { describe, expect, it } from "vitest";
import * as E from "../src/shared/engine";
import { category, judgeAnswer, pickCategory, seeded } from "../src/worker/bank";

let t = 0;
const rnd = seeded("test");
const env = (over: Partial<E.Env> = {}): E.Env => ({ now: t, rand: rnd, category, judge: judgeAnswer, pick: () => "fruit", ...over });
function game(n = 3) {
  t = 1000;
  const s = E.newRoom("TEST", "party");
  for (let i = 0; i < n; i++) E.addPlayer(s, { id: `p${i}`, name: `P${i}`, avatar: "mug" });
  E.start(s, env({ rand: () => 0 }));
  t += E.READY_MS;
  E.tick(s, env({ rand: () => 0.5 }));
  return s;
}
const popNow = (s: E.State) => { t = s.fuseEnds; E.tick(s, env()); };

describe("a round", () => {
  it("passes the flower clockwise on a good answer and holds it on a bad one", () => {
    const s = game();
    expect(s.turn).toBe("p0");
    E.answer(s, "p0", "桌子", env());
    expect([s.turn, s.fx?.k]).toEqual(["p0", "no"]);
    E.answer(s, "p1", "苹果", env());
    expect(s.used).toHaveLength(0);
    E.answer(s, "p0", "apple", env());
    expect([s.turn, s.used[0].text, s.players[0].points]).toEqual(["p1", "苹果", 10]);
    E.answer(s, "p1", "苹果", env());
    expect(s.fx).toMatchObject({ k: "no", why: "used" });
  });
  it("always leaves the next player time to answer", () => {
    const s = game();
    t = s.fuseEnds - 100;
    E.answer(s, "p0", "苹果", env());
    expect(s.fuseEnds - t).toBeGreaterThanOrEqual(8000);
  });
  it("ends even if nobody ever misses", () => {
    const s = game(2);
    let n = 0;
    for (const e of category("fruit").a) {
      t += 4100;
      E.tick(s, env());
      if (s.phase !== "play") break;
      E.answer(s, s.turn!, e[0], env());
      n++;
    }
    expect(s.phase).toBe("pop");
    expect(n).toBeLessThan(20);
  });
  it("takes a petal on the pop, skips the eliminated, and crowns the last one", () => {
    const s = game(2);
    popNow(s);
    expect([s.phase, s.players[0].petals]).toEqual(["pop", 1]);
    t = s.phaseEnds; E.tick(s, env());
    expect([s.phase, s.turn]).toEqual(["ready", "p0"]);
    t = s.phaseEnds; E.tick(s, env());
    popNow(s);
    t = s.phaseEnds; E.tick(s, env());
    expect([s.phase, s.winner]).toEqual(["over", "p1"]);
  });
  it("turns rare answers into an extra petal", () => {
    const s = game(2);
    s.players[0].meter = 290;
    E.answer(s, "p0", "苹果", env());
    expect([s.players[0].petals, s.players[0].meter]).toEqual([3, 0]);
  });
  it("never reveals the fuse to players", () => {
    const s = game();
    expect(JSON.stringify(E.view(s, env()))).not.toContain(String(s.fuseEnds));
    expect(E.view(s, env())).not.toHaveProperty("fuseEnds");
  });
});

describe("appeals", () => {
  it("needs a majority of the other people at the table", () => {
    const s = game(4);
    E.answer(s, "p0", "外星果", env());
    E.appeal(s, "p0");
    expect(E.vote(s, "p0", env())).toBeNull();
    expect(E.vote(s, "p1", env())).toBeNull();
    expect(E.vote(s, "p1", env())).toBeNull();
    expect(s.turn).toBe("p0");
    expect(E.vote(s, "p2", env())).toBe("外星果");
    expect([s.turn, s.players[0].points]).toEqual(["p1", 30]);
  });
  it("can't be used on a repeat", () => {
    const s = game(2);
    E.answer(s, "p0", "苹果", env());
    E.answer(s, "p1", "苹果", env());
    E.appeal(s, "p1");
    expect(s.appeal).toBeNull();
  });
});

describe("leaving", () => {
  it("moves the flower on, and ends the game when one player is left", () => {
    const s = game(3);
    E.removePlayer(s, "p0", env());
    expect([s.turn, s.phase]).toEqual(["p1", "play"]);
    E.removePlayer(s, "p1", env());
    expect([s.phase, s.winner]).toEqual(["over", "p2"]);
  });
});

it("relatives play whole games by themselves, sensibly", () => {
  const wins: Record<string, number> = {}; let rounds = 0, passes = 0;
  for (let g = 0; g < 200; g++) {
    t = 0;
    const s = E.newRoom("BOTS", "party");
    for (const b of ["dayi", "erjiu", "biaojie"] as const) E.addBot(s, b);
    const e = () => env({ pick: (l, seen) => pickCategory(l, seen, rnd) });
    E.start(s, e());
    for (let k = 0; k < 5000 && s.phase !== "over"; k++) { t = E.nextEvent(s)!; const before = s.phase; E.tick(s, e()); if (before === "play" && s.phase === "pop") { rounds++; passes += s.used.length; } }
    expect(s.phase).toBe("over");
    wins[s.winner!] = (wins[s.winner!] ?? 0) + 1;
  }
  console.log("wins", wins, "passes per round", (passes / rounds).toFixed(1), "rounds per game", rounds / 200);
  expect(Object.keys(wins)).toHaveLength(3);
});

it("gives everyone the same daily prompts, without back-to-back families", () => {
  const run = () => { const seen: string[] = []; for (let r = 1; r <= 12; r++) seen.push(pickCategory(r % 3 ? 1 : 2, seen, seeded(`2026-12-21#${r}`))); return seen; };
  expect(run()).toEqual(run());
  const fam = run().map((c) => c.split("-")[0]);
  fam.slice(1).forEach((f, i) => expect(f).not.toBe(fam[i]));
});
