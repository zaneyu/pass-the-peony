import { describe, expect, it } from "vitest";
import bank from "../content/bank.json";
import { judge, normalize, oneEdit, type Category } from "../src/shared/match";

const cats = bank as unknown as Category[];
const cat = (id: string) => cats.find((c) => c.id === id)!;
const known = new Set(cats.flatMap((c) => c.a.map((e) => normalize(e[0]))));
const name = (id: string, text: string, used: number[] = []) => {
  const v = judge(cat(id), text, new Set(used), (k) => known.has(k));
  return v.ok ? cat(id).a[v.i][0] : v.why;
};

describe("ways to type an answer", () => {
  it.each([
    ["dimsum", "虾饺", "虾饺"], ["dimsum", "蝦餃", "虾饺"], ["dimsum", "xiajiao", "虾饺"], ["dimsum", "xiā jiǎo", "虾饺"], ["dimsum", "Har Gow", "虾饺"],
    ["dimsum", "siu mai!", "烧卖"], ["family", "Po Po", "外婆"], ["family", "姥姥", "外婆"], ["surname", "wong", "王"], ["surname", "Szeto", "司徒"],
    ["animal", "pandas", "熊猫"], ["animal", "elephent", "大象"], ["animal", "长劲鹿", "长颈鹿"], ["animal", "changjinlu", "长颈鹿"], ["fruit", "strawbery", "草莓"], ["rad-water", "河", "河"],
    ["verse-moon", "舉頭望明月", "举头望明月"], ["idiom-animal", "画龙点睛", "画龙点睛"], ["idiom-animal", "hualongdianjing", "画龙点睛"],
  ])("%s: %s", (id, text, want) => expect(name(id, text)).toBe(want));
});

it.each([["dimsum", ["虾饺", "蝦餃", "xiajiao", "har gow"]], ["family", ["外婆", "姥姥", "waipo", "po po"]], ["surname", ["王", "wang", "wong", "ong"]]])("the home page's %s spellings are all accepted", (id, ways) =>
  ways.forEach((w) => expect(["unknown", "empty"]).not.toContain(name(id, w))));

describe("what gets turned away", () => {
  it.each([["fruit", "狮子"], ["fruit", "桌子"], ["animal", "car"], ["rad-water", "he"], ["rad-water", "火"], ["fruit", "asdfgh"], ["verse-moon", "床前"]])("%s: %s", (id, text) =>
    expect(name(id, text)).toBe("unknown"));
  it("knows a repeat by any spelling", () => {
    const i = cat("fruit").a.findIndex((e) => e[0] === "菠萝");
    for (const t of ["菠萝", "鳳梨", "pineapple", "boluo"]) expect(name("fruit", t, [i])).toBe("used");
  });
  it("ignores empty input", () => expect(name("fruit", " !? ")).toBe("empty"));
});

it("counts a swap or a single slip as one edit", () => {
  expect(oneEdit("tigre", "tiger")).toBe(true);
  expect(oneEdit("tiger", "tigers")).toBe(true);
  expect(oneEdit("tiger", "tiger")).toBe(false);
  expect(oneEdit("lemon", "melon")).toBe(false);
});

it("every answer in the bank is accepted as written", () => {
  const bad: string[] = [];
  for (const c of cats) for (const [i, e] of c.a.entries()) {
    const v = judge(c, e[0], new Set(), () => true);
    if (!v.ok || v.i !== i) bad.push(`${c.id}:${e[0]}`);
  }
  expect(bad).toEqual([]);
});

it("keeps stray English out of the hand-written answers", () => {
  const bad = ["dish", "food", "color", "animal", "mall"].flatMap((id) =>
    cat(id).a.flatMap((e) => [e[0], ...e[3]]).filter((x) => /[\u4e00-\u9fff] +[a-z]/i.test(x) || /\b(crab|egg|chicken|whale|leopard|blue|green|rice) \1\b/.test(x)));
  expect(bad).toEqual([]);
});
