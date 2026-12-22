import data from "../../content/bank.json";
import { judge, normalize, type Category } from "../shared/match";
import type { Env as EngineEnv } from "../shared/engine";
import type { Level } from "../shared/types";

const cats = data as unknown as Category[];
const byId = new Map(cats.map((c) => [c.id, c]));
let known: Set<string> | null = null;
/** Every hanzi answer in the bank, so a real word is never "corrected" into its homophone. */
const isKnownWord = (k: string) => (known ??= new Set(cats.flatMap((c) => c.a.map((e) => normalize(e[0]))))).has(k);

export const category = (id: string): Category => byId.get(id)!;
export const judgeAnswer: EngineEnv["judge"] = (cat, text, used) => judge(cat, text, used, isKnownWord);

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function seeded(seed: string): () => number {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which difficulties a level draws from: mostly its own, with some from below. */
const MIX: Record<Level, [number, number, number]> = { 1: [1, 0, 0], 2: [0.45, 0.55, 0], 3: [0.15, 0.35, 0.5] };

export function pickCategory(level: Level, seen: string[], rand: () => number): string {
  const m = MIX[level];
  let r = rand(), lv = 1;
  while (lv < 3 && (r -= m[lv - 1]) > 0) lv++;
  const pool = cats.filter((c) => c.lv === lv);
  // Word, radical, idiom and poem prompts come in families; choose a family first so one doesn't flood the game.
  const fam = (id: string) => id.split("-")[0];
  const recent = new Set(seen.slice(-4).map(fam));
  const fresh = pool.filter((c) => !seen.includes(c.id) && !recent.has(fam(c.id)));
  const from = fresh.length ? fresh : pool.filter((c) => c.id !== seen.at(-1));
  const fams = [...new Set(from.map((c) => fam(c.id)))];
  const weights = fams.map((f) => Math.min(3, from.filter((c) => fam(c.id) === f).length));
  let w = rand() * weights.reduce((a, b) => a + b, 0), k = 0;
  while (k < fams.length - 1 && (w -= weights[k]) > 0) k++;
  const own = from.filter((c) => fam(c.id) === fams[k]);
  return own[Math.floor(rand() * own.length)].id;
}
