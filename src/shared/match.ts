import chars from "../../content/chars.json";

/** One bank entry: [hanzi, pinyin with tones, tier 0-4, aliases]. Listed most common first. */
export type Entry = [string, string, number, string[]];
export interface Category {
  id: string;
  lv: 1 | 2 | 3;
  zh: string;
  en: string;
  /** "any": hanzi, pinyin or English. "noPinyin": hanzi or English. "hanzi": hanzi only. */
  input: "any" | "noPinyin" | "hanzi";
  a: Entry[];
}

const T2S = new Map<string, string>();
[...chars.t].forEach((c, i) => T2S.set(c, [...chars.s][i]));
const PY = new Map<string, string>();
for (const [py, cs] of Object.entries(chars.py)) for (const c of cs) PY.set(c, py);

export const toSimplified = (s: string) => [...s].map((c) => T2S.get(c) ?? c).join("");
const HAN = /[\u4e00-\u9fff]/;

/** Lowercase, unaccent, simplify, and drop spaces and punctuation. */
export function normalize(s: string): string {
  const flat = s.normalize("NFKC").toLowerCase().replace(/ü/g, "v").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return toSimplified(flat.replace(/[^\p{L}\p{N}]/gu, ""));
}

/** Toneless pinyin of a hanzi string, using each character's main reading. */
export const charPinyin = (s: string) => [...s].map((c) => PY.get(c) ?? c).join("");

/** Folds the sounds southern accents merge: zh/z, ch/c, sh/s and final ng/n. */
const fold = (py: string) => py.replace(/([zcs])h/g, "$1").replace(/ng/g, "n");

interface Index {
  exact: Map<string, number>;
  alias: Map<string, number>;
  pinyin: Map<string, number[]>;
  folded: Map<string, Set<number>>;
  latin: string[];
}
const indexes = new WeakMap<Category, Index>();

function indexOf(cat: Category): Index {
  let ix = indexes.get(cat);
  if (ix) return ix;
  ix = { exact: new Map(), alias: new Map(), pinyin: new Map(), folded: new Map(), latin: [] };
  const put = (m: Map<string, number>, k: string, i: number) => void (k && !m.has(k) && m.set(k, i));
  const putPy = (k: string, i: number) => {
    const l = ix!.pinyin.get(k);
    if (!l) ix!.pinyin.set(k, [i]);
    else if (!l.includes(i)) l.push(i);
  };
  cat.a.forEach(([zh], i) => put(ix.exact, normalize(zh), i));
  cat.a.forEach(([zh, py, , aliases], i) => {
    for (const a of [zh, ...aliases]) {
      const k = normalize(a);
      if (a !== zh) put(HAN.test(k) ? ix.exact : ix.alias, k, i);
      if (HAN.test(k) && !/[a-z]/.test(k)) putPy(charPinyin(k), i);
    }
    putPy(normalize(py), i);
  });
  for (const [k, l] of ix.pinyin) for (const i of l) ix.folded.set(fold(k), (ix.folded.get(fold(k)) ?? new Set()).add(i));
  if (cat.input !== "hanzi") ix.latin = [...ix.alias.keys(), ...(cat.input === "any" ? ix.pinyin.keys() : [])];
  indexes.set(cat, ix);
  return ix;
}

/** True when a and b differ by one insertion, deletion, substitution or swap. */
export function oneEdit(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const A = a.slice(i), B = b.slice(i);
  return A.slice(1) === B || B.slice(1) === A || A.slice(1) === B.slice(1) ||
    (A[0] === B[1] && A[1] === B[0] && A.slice(2) === B.slice(2));
}

export type Verdict = { ok: true; i: number; fixed: boolean } | { ok: false; why: "used" | "unknown" | "empty"; i?: number };

/** Judge an answer. `isKnownWord` stops a real word from being "corrected" into its homophone. */
export function judge(cat: Category, raw: string, used: ReadonlySet<number>, isKnownWord: (k: string) => boolean = () => false): Verdict {
  const k = normalize(raw);
  if (!k) return { ok: false, why: "empty" };
  const ix = indexOf(cat);
  const settle = (list: number[], fixed: boolean): Verdict | null => {
    if (!list.length) return null;
    const free = list.find((i) => !used.has(i));
    return free === undefined ? { ok: false, why: "used", i: list[0] } : { ok: true, i: free, fixed };
  };
  const hit = ix.exact.get(k) ?? (cat.input === "hanzi" ? undefined : ix.alias.get(k));
  if (hit !== undefined) return settle([hit], false)!;

  const han = HAN.test(k);
  if (!han && cat.input === "any") {
    const v = settle(ix.pinyin.get(k) ?? [], false);
    if (v) return v;
  }
  if (han && [...k].length >= 2 && !/[a-z]/.test(k) && !isKnownWord(k)) {
    const v = settle(ix.pinyin.get(charPinyin(k)) ?? [], true);
    if (v) return v;
  }
  // Accent slips only count when they point at a single answer.
  if (han ? [...k].length >= 2 && !isKnownWord(k) : cat.input === "any" && k.length >= 5) {
    const l = ix.folded.get(fold(han ? charPinyin(k) : k));
    if (l?.size === 1) return settle([...l], true)!;
  }
  if (!han && k.length >= 5) {
    // Simple plurals, then one typo. The first letter must be right and the target unambiguous.
    for (const s of [k.replace(/e?s$/, ""), k.replace(/s$/, ""), k + "s"]) {
      const j = s !== k ? ix.alias.get(s) : undefined;
      if (j !== undefined) return settle([j], false)!;
    }
    const near = new Set<number>();
    for (const t of ix.latin) if (t.length >= 5 && t[0] === k[0] && oneEdit(k, t)) near.add(ix.alias.get(t) ?? ix.pinyin.get(t)![0]);
    if (near.size === 1) return settle([...near], true)!;
  }
  return { ok: false, why: "unknown" };
}
