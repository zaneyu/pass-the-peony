import type { Category, Verdict } from "./match";
import { BOTS, MAX_PETALS, MAX_PLAYERS, METER, TIER_POINTS, type BotId, type Fx, type Level, type Mode, type Phase, type Player, type RoomView, type UsedAnswer } from "./types";

export interface State {
  code: string;
  mode: Mode;
  date?: string;
  phase: Phase;
  host: string;
  players: Player[];
  level: Level;
  startPetals: number;
  round: number;
  turn: string | null;
  catId: string | null;
  seenCats: string[];
  used: (UsedAnswer & { i: number })[];
  roundAt: number;
  phaseEnds: number;
  fuseEnds: number;
  overtime: number;
  bot: { at: number; i: number } | null;
  rejected: string | null;
  appeal: { by: string; text: string; yes: string[] } | null;
  winner: string | null;
  nextUp: string | null;
  seq: number;
  fx: Fx | null;
  rank?: { plays: number; beat: number };
}
export interface Env {
  now: number;
  rand: () => number;
  category: (id: string) => Category;
  pick: (level: Level, seen: string[], round: number) => string;
  judge: (cat: Category, text: string, used: ReadonlySet<number>) => Verdict;
}

export const READY_MS = 3600;
export const POP_MS = 6500;
const FUSE_MIN = 12_000, FUSE_MAX = 32_000;

export const newRoom = (code: string, mode: Mode, date?: string): State => ({
  code, mode, date, phase: "lobby", host: "", players: [], level: 1, startPetals: 2, round: 0, turn: null, catId: null,
  seenCats: [], used: [], roundAt: 0, phaseEnds: 0, fuseEnds: 0, overtime: 0, bot: null, rejected: null, appeal: null,
  winner: null, nextUp: null, seq: 0, fx: null,
});

const alive = (s: State) => s.players.filter((p) => p.petals > 0);
const get = (s: State, id: string | null) => s.players.find((p) => p.id === id);
const emit = (s: State, fx: Fx | null) => { s.seq++; s.fx = fx; };

function after(s: State, id: string): string {
  const n = s.players.length, at = s.players.findIndex((p) => p.id === id);
  for (let k = 1; k <= n; k++) {
    const p = s.players[(at + k) % n];
    if (p.petals > 0) return p.id;
  }
  return id;
}

export function addPlayer(s: State, p: { id: string; name: string; avatar: string; bot?: BotId }): boolean {
  if (s.phase !== "lobby" || s.players.length >= MAX_PLAYERS) return false;
  s.players.push({ ...p, connected: true, petals: 0, meter: 0, passes: 0, points: 0 });
  if (!s.host && !p.bot) s.host = p.id;
  emit(s, null);
  return true;
}

export function addBot(s: State, id: BotId): boolean {
  if (s.players.some((p) => p.bot === id)) return false;
  return addPlayer(s, { id: `bot-${id}`, name: BOTS[id].zh, avatar: id, bot: id });
}

export function removePlayer(s: State, id: string, env: Env) {
  const p = get(s, id);
  if (!p) return;
  if (s.phase === "lobby" || s.phase === "over") s.players = s.players.filter((x) => x.id !== id);
  else {
    const held = s.turn === id && s.phase === "play";
    const next = after(s, id);
    p.petals = 0;
    p.connected = false;
    if (alive(s).length <= 1) finish(s);
    else if (held) handTo(s, next, env);
  }
  if (s.host === id) s.host = s.players.find((x) => !x.bot && x.connected)?.id ?? "";
  emit(s, s.phase === "over" && s.winner ? { k: "over", winner: s.winner } : null);
}

export function start(s: State, env: Env): boolean {
  if ((s.phase !== "lobby" && s.phase !== "over") || s.players.length < 2) return false;
  for (const p of s.players) Object.assign(p, { petals: s.startPetals, meter: 0, passes: 0, points: 0, best: undefined });
  s.round = 0;
  s.winner = null;
  s.rank = undefined;
  s.nextUp = s.mode === "daily" ? s.host : s.players[Math.floor(env.rand() * s.players.length)].id;
  ready(s, env);
  emit(s, null);
  return true;
}

function ready(s: State, env: Env) {
  s.phase = "ready";
  s.round++;
  s.catId = env.pick(s.level, s.seenCats, s.round);
  s.seenCats = [...s.seenCats, s.catId].slice(-40);
  s.used = [];
  s.overtime = 0;
  s.turn = s.nextUp;
  s.rejected = null;
  s.appeal = null;
  s.bot = null;
  s.phaseEnds = env.now + READY_MS;
}

function handTo(s: State, id: string, env: Env) {
  s.turn = id;
  s.rejected = null;
  s.appeal = null;
  // Whoever receives the flower always gets a fair look, shrinking once the fuse should have burned out.
  const min = Math.max(4000, 8000 - s.overtime * 1000);
  if (s.fuseEnds - env.now < min) {
    s.fuseEnds = env.now + min;
    s.overtime++;
  }
  planBot(s, env);
}

const BOT_STYLE: Record<BotId, { fast: number; slow: number; freeze: number; tiers: number[] }> = {
  dayi: { fast: 2600, slow: 5200, freeze: 0.12, tiers: [6, 4, 2, 0.5, 0.1] },
  erjiu: { fast: 3600, slow: 7600, freeze: 0.13, tiers: [5, 4, 3, 1, 0.8] },
  biaojie: { fast: 1900, slow: 4000, freeze: 0.13, tiers: [1, 3, 5, 3, 1] },
};

function planBot(s: State, env: Env) {
  s.bot = null;
  const p = get(s, s.turn);
  if (!p?.bot) return;
  const st = BOT_STYLE[p.bot], cat = env.category(s.catId!), used = new Set(s.used.map((u) => u.i));
  const open = cat.a.map((_, i) => i).filter((i) => !used.has(i));
  if (!open.length || env.rand() < st.freeze + s.used.length * 0.004) return; // Mind goes blank; the fuse decides.
  let r = env.rand() * st.tiers.reduce((a, b) => a + b, 0), tier = 0;
  while (tier < 4 && (r -= st.tiers[tier]) > 0) tier++;
  const pool = open.filter((i) => cat.a[i][2] === tier);
  const from = pool.length ? pool : open;
  s.bot = { at: env.now + st.fast + env.rand() * (st.slow - st.fast), i: from[Math.floor(env.rand() * from.length)] };
}

function accept(s: State, env: Env, a: UsedAnswer & { i: number }, fixed: boolean) {
  const p = get(s, s.turn)!;
  const gain = TIER_POINTS[a.tier];
  s.used.push(a);
  p.passes++;
  p.points += gain;
  p.meter += gain;
  if (!p.best || a.tier >= p.best.tier) p.best = { text: a.text, tier: a.tier };
  const petal = p.meter >= METER && p.petals < MAX_PETALS;
  if (petal) { p.meter -= METER; p.petals++; }
  p.meter = Math.min(p.meter, METER);
  const to = after(s, p.id);
  handTo(s, to, env);
  emit(s, { k: "pass", by: p.id, to, text: a.text, tier: a.tier, gain, petal, fixed });
}

export const usedFrom = (cat: Category, i: number, by: string): UsedAnswer & { i: number } => {
  const [text, py, tier, al] = cat.a[i];
  return { i, text, py, tier, by, en: al.find((x) => /^[a-z]/i.test(x)) ?? "" };
};

export function answer(s: State, id: string, text: string, env: Env) {
  if (s.phase !== "play" || s.turn !== id || env.now >= s.fuseEnds) return;
  const cat = env.category(s.catId!), clean = text.trim().slice(0, 40);
  const v = env.judge(cat, clean, new Set(s.used.filter((u) => u.i >= 0).map((u) => u.i)));
  if (v.ok) return accept(s, env, usedFrom(cat, v.i, id), v.fixed);
  if (v.why === "empty") return;
  const repeat = v.why === "used" || s.used.some((u) => u.i < 0 && u.text === clean);
  s.rejected = repeat ? null : clean;
  s.appeal = null;
  emit(s, { k: "no", by: id, text: clean, why: repeat ? "used" : "unknown" });
}

const voters = (s: State, by: string) => s.players.filter((p) => !p.bot && p.connected && p.id !== by);

export function appeal(s: State, id: string) {
  if (s.phase !== "play" || s.turn !== id || !s.rejected || s.appeal || !voters(s, id).length) return;
  s.appeal = { by: id, text: s.rejected, yes: [] };
  emit(s, { k: "appeal", by: id, text: s.rejected });
}

/** Returns the text that friends just voted in, if any, so it can be logged for the bank. */
export function vote(s: State, id: string, env: Env): string | null {
  const a = s.appeal;
  if (s.phase !== "play" || !a || a.by === id || a.yes.includes(id) || !voters(s, a.by).some((p) => p.id === id)) return null;
  a.yes.push(id);
  if (a.yes.length * 2 > voters(s, a.by).length) {
    accept(s, env, { i: -1, text: a.text, py: "", en: "", tier: 2, by: a.by }, false);
    return a.text;
  }
  emit(s, null);
  return null;
}

function finish(s: State) {
  s.phase = "over";
  s.winner = alive(s)[0]?.id ?? null;
  s.turn = null;
  s.bot = null;
  s.phaseEnds = 0;
}

function pop(s: State, env: Env) {
  const p = get(s, s.turn)!, cat = env.category(s.catId!);
  p.petals--;
  s.phase = "pop";
  s.phaseEnds = env.now + POP_MS;
  s.nextUp = p.petals > 0 ? p.id : after(s, p.id);
  s.bot = null;
  s.appeal = null;
  s.rejected = null;
  const used = new Set(s.used.map((u) => u.i));
  const open = cat.a.map((_, i) => i).filter((i) => !used.has(i));
  const missed = [0, 1, 2, 4].flatMap((t) => {
    const l = open.filter((i) => cat.a[i][2] === t).slice(0, 40);
    return l.length ? [usedFrom(cat, l[Math.floor(env.rand() * l.length)], "")] : [];
  }).map(({ text, py, en, tier }) => ({ text, py, en, tier }));
  emit(s, { k: "pop", who: p.id, out: p.petals === 0, missed });
}

/** Run whatever is due. Returns true if something changed. */
export function tick(s: State, env: Env): boolean {
  if (s.phase === "ready" && env.now >= s.phaseEnds) {
    s.phase = "play";
    s.roundAt = env.now;
    s.phaseEnds = 0;
    s.fuseEnds = env.now + FUSE_MIN + env.rand() * (FUSE_MAX - FUSE_MIN);
    planBot(s, env);
    emit(s, null);
    return true;
  }
  if (s.phase === "play") {
    if (env.now >= s.fuseEnds) { pop(s, env); return true; }
    if (s.bot && env.now >= s.bot.at) {
      accept(s, env, usedFrom(env.category(s.catId!), s.bot.i, s.turn!), false);
      return true;
    }
  }
  if (s.phase === "pop" && env.now >= s.phaseEnds) {
    const daily = s.mode === "daily" && !(get(s, s.host)!.petals > 0);
    if (alive(s).length <= 1 || daily) {
      finish(s);
      emit(s, { k: "over", winner: s.winner! });
    } else {
      ready(s, env);
      emit(s, null);
    }
    return true;
  }
  return false;
}

export function nextEvent(s: State): number | null {
  if (s.phase === "ready" || s.phase === "pop") return s.phaseEnds;
  if (s.phase === "play") return Math.min(s.fuseEnds, s.bot?.at ?? Infinity);
  return null;
}

export function toLobby(s: State) {
  if (s.phase !== "over") return;
  s.phase = "lobby";
  s.winner = null;
  s.used = [];
  s.catId = null;
  s.players = s.players.filter((p) => p.bot || p.connected);
  emit(s, null);
}

export function view(s: State, env: Pick<Env, "category">): RoomView {
  const cat = s.catId ? env.category(s.catId) : null;
  return {
    code: s.code, mode: s.mode, date: s.date, phase: s.phase, host: s.host, players: s.players, level: s.level,
    startPetals: s.startPetals, round: s.round, turn: s.turn,
    cat: cat && { id: cat.id, zh: cat.zh, en: cat.en, input: cat.input, size: cat.a.length },
    used: s.used.map(({ i: _, ...u }) => u),
    roundAt: s.roundAt, phaseEnds: s.phaseEnds,
    appeal: s.appeal && { ...s.appeal, need: Math.floor(voters(s, s.appeal.by).length / 2) + 1 },
    winner: s.winner, seq: s.seq, fx: s.fx, rank: s.rank,
  };
}
