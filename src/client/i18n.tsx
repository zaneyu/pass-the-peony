import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Lang = "zh" | "hant" | "en";
/** A line of interface copy: [Chinese, English]. */
export type Copy = readonly [string, string];

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Interface copy in the chosen language. */
  t: (c: Copy, vars?: Record<string, string | number>) => string;
  /** Chinese text in the chosen script. */
  z: (s: string) => string;
}
const Ctx = createContext<I18n>(null!);
export const useI18n = () => useContext(Ctx);

const firstLang = (): Lang => {
  const saved = localStorage.getItem("lang");
  if (saved === "zh" || saved === "hant" || saved === "en") return saved;
  const l = navigator.language.toLowerCase();
  return /^zh-(tw|hk|mo|hant)/.test(l) ? "hant" : l.startsWith("zh") ? "zh" : "en";
};

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>(firstLang);
  const [conv, setConv] = useState<((s: string) => string) | null>(null);
  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : lang === "zh" ? "zh-Hans" : "zh-Hant";
    if (lang === "hant" && !conv)
      void Promise.all([import("opencc-js/cn2t"), import("@fontsource/wdxl-lubrifont-tc")]).then(([m]) => setConv(() => m.Converter({ from: "cn", to: "tw" })));
  }, [lang, conv]);
  const setLang = useCallback((l: Lang) => { localStorage.setItem("lang", l); set(l); }, []);
  const value = useMemo<I18n>(() => {
    const z = (s: string) => (lang === "hant" && conv ? conv(s) : s);
    return { lang, setLang, z, t: (c, vars) => {
      let s = lang === "en" ? c[1] : z(c[0]);
      for (const [k, v] of Object.entries(vars ?? {})) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    } };
  }, [lang, conv, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const TIERS: Copy[] = [["烂大街", "Everyone says that"], ["还行", "Not bad"], ["有点东西", "Ooh, okay"], ["行家", "Show-off"], ["传家宝", "Heirloom"]];
export const LEVELS: { name: Copy; about: Copy }[] = [
  { name: ["幼儿园", "Kindergarten"], about: ["吃的、动物、亲戚称呼", "Food, animals, what to call your relatives"] },
  { name: ["周末中文学校", "Saturday school"], about: ["历史、偏旁、常见成语", "History, radicals, everyday idioms"] },
  { name: ["语文课代表", "Teacher's pet"], about: ["飞花令、金庸、三国", "Poetry duels, wuxia, Three Kingdoms"] },
];
