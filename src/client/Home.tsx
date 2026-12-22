import { useEffect, useState, type FormEvent } from "react";
import { TIER_POINTS, type UsedAnswer } from "../shared/types";
import { Avatar, Burst, Peony } from "./art";
import { LEVELS, TIERS, useI18n, type Copy, type Lang } from "./i18n";
import { Table, type Seat } from "./Table";

export function LangPicker() {
  const { lang, setLang } = useI18n();
  return (
    <div className="lang" role="group" aria-label="Language">
      {([["en", "English"], ["zh", "简体"], ["hant", "繁體"]] as [Lang, string][]).map(([k, n]) => <button key={k} aria-pressed={lang === k} onClick={() => setLang(k)}>{n}</button>)}
    </div>
  );
}

const CAST = ["mug", "dayi", "cat", "erjiu", "bao", "biaojie"];
const ROUND: [string, string, number][] = [["饺子", "dumplings", 0], ["红包", "red envelopes", 0], ["春晚", "the TV gala", 1], ["麻将", "mahjong", 1], ["守岁", "staying up till midnight", 3], ["剪窗花", "paper-cut windows", 4], ["催婚", "“so, any boyfriend?”", 2]];

/** The hero plays a round by itself, so the rules don't need explaining. */
function Demo() {
  const { t, z, lang } = useI18n();
  const [n, set] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return set(4);
    const id = setTimeout(() => set((n + 1) % (ROUND.length + 2)), n >= ROUND.length ? 1700 : 1500);
    return () => clearTimeout(id);
  }, [n]);
  const popped = n >= ROUND.length, step = Math.min(n, ROUND.length - 1), at = step % CAST.length;
  const seats: Seat[] = CAST.map((a, i) => ({ id: a, name: "", avatar: a, mood: popped ? (i === at ? "shock" : "happy") : i === at ? "think" : "calm" }));
  const last = n > 0 ? ROUND[Math.min(n, ROUND.length) - 1] : null;
  return (
    <div className="demo" aria-hidden="true">
      <Table seats={seats} holder={popped ? null : CAST[at]} open={step / (ROUND.length - 1)} popped={popped}>
        <p className="ask">{z("过年会有的东西")}<small>Something you'd see at Chinese New Year</small></p>
        {popped ? <p className="word boom">{z("咣！")}</p> : last ? <p key={n} className="word">{z(last[0])}<small>{last[1]}</small><i className={`stamp t${last[2]}`}>{t(TIERS[last[2]])}</i></p> : <p className="word faint">{lang === "en" ? "Go!" : z("开始！")}</p>}
      </Table>
      {popped && <Burst seed={1} />}
    </div>
  );
}

const TASTERS: { id: string; name: Copy; ask: Copy; ways: string[] }[] = [
  { id: "dimsum", name: ["点心", "Dim sum"], ask: ["说一种点心", "Name a dim sum"], ways: ["har gow", "蝦餃", "xiaolongbao", "phoenix claws"] },
  { id: "family", name: ["亲戚", "Relatives"], ask: ["说一个亲戚", "Name a relative"], ways: ["po po", "姥姥", "biaojie", "little uncle"] },
  { id: "surname", name: ["姓氏", "Surnames"], ask: ["说一个姓", "Name a surname"], ways: ["wong", "ong", "欧阳", "zhang"] },
];

/** Real judging, before you've joined anything. */
function Taster() {
  const { t, z } = useI18n();
  const [k, setK] = useState(0), [text, setText] = useState(""), [got, setGot] = useState<{ q: string; a: UsedAnswer | null } | null>({ q: "har gow", a: { text: "虾饺", py: "xiā jiǎo", en: "har gow", tier: 0, by: "" } });
  const c = TASTERS[k];
  const judge = async (q: string) => {
    if (!q.trim()) return;
    const r = await fetch(`/api/try?c=${c.id}&q=${encodeURIComponent(q)}`).catch(() => null);
    if (r?.ok) setGot({ q, a: await r.json() });
  };
  return (
    <section className="taster">
      <div className="enamel ways">
        <h2>{t(["不会打汉字也能玩", "Type it however you say it"])}</h2>
        <p>{t(["简体、繁体、拼音、英文、粤语拼法都算。写错一个字也没事。", "Simplified, traditional, pinyin, English, even the Cantonese spelling on the menu. One typo is forgiven."])}</p>
        <div className="tabs" role="radiogroup" aria-label={t(["题目", "Prompt"])}>{TASTERS.map((x, i) => <button key={x.id} role="radio" aria-checked={i === k} onClick={() => { setK(i); setText(""); setGot(null); }}>{t(x.name)}</button>)}</div>
        <form onSubmit={(e) => { e.preventDefault(); void judge(text); }}>
          <label htmlFor="try">{t(c.ask)}</label>
          <span><input id="try" value={text} maxLength={40} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} /><button className="btn small">{t(["试试", "Try it"])}</button></span>
        </form>
        <ul>{c.ways.map((w) => <li key={w}><button onClick={() => { setText(w); void judge(w); }}>{w}</button></li>)}</ul>
      </div>
      <div className="dish" role="status">
        <Peony className="under" />
        <div className="tray"><div className="well">
          {got?.a ? <p key={got.q} className="word"><span lang="zh">{z(got.a.text)}</span><small>{got.a.py}</small><i className={`stamp t${got.a.tier}`}>{t(TIERS[got.a.tier])} +{TIER_POINTS[got.a.tier]}</i></p>
            : got ? <p key={got.q} className="word bad">{got.q}<small>{t(["不算", "Not on the list"])}</small></p>
            : <p className="word faint">{t(["？", "?"])}</p>}
        </div></div>
      </div>
    </section>
  );
}

const MASCOTS = ["slipper", "thermos", "biaojie"];
const SAMPLES: [string, string][][] = [
  [["奶茶店能加的料", "Boba shop toppings"], ["家里的亲戚称呼", "Names for relatives"], ["过年会有的东西", "Things at Chinese New Year"]],
  [["三点水的字", "Characters with the water radical"], ["带动物的成语", "Idioms with an animal"], ["中国历史名人", "Figures from Chinese history"]],
  [["带“月”字的诗句", "Lines of poetry with 月"], ["金庸小说人物", "Jin Yong characters"], ["三国人物", "Three Kingdoms characters"]],
];

export function Home({ go }: { go: (p: string) => void }) {
  const { t, z } = useI18n();
  const [code, setCode] = useState(""), [err, setErr] = useState<Copy | null>(null), [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/rooms", { method: "POST", body: "{}" });
      if (!r.ok) throw 0;
      go(`/${((await r.json()) as { code: string }).code}`);
    } catch { setErr(["连不上服务器，过一会儿再点一次。", "Couldn't reach the server. Try again in a moment."]); setBusy(false); }
  };
  const join = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 4) return setErr(["桌号是四个字母。", "Table codes are four letters."]);
    const r = await fetch(`/api/rooms/${code}`).then((x) => x.json() as Promise<{ exists: boolean }>).catch(() => null);
    if (!r?.exists) return setErr(["没有这一桌，跟朋友核对一下桌号。", "No table with that code. Check it with your friend."]);
    go(`/${code}`);
  };
  return (
    <main className="home">
      <header className="top"><LangPicker /></header>
      <section className="hero">
        <Demo />
        <div className="sign">
          <h1><span className="logo" lang="zh">{[...z("花落谁家")].map((c, i) => <b key={i} data-c={c} style={{ animationDelay: `${i * 0.07}s` }}>{c}</b>)}<Peony className="hop" /></span><small data-c="Pass the Peony">Pass the Peony</small></h1>
          <div className="enamel">
          <p>{t(["说一个，传下去。鼓一停，花落谁家谁倒霉。", "Name one that fits and pass the flower on. When the drum stops, don't be the one holding it."])}</p>
          <div className="acts">
            <button className="btn big" onClick={create} disabled={busy}>{t(["开一桌", "Start a table"])}</button>
            <button className="btn big blue" onClick={() => go("/daily")}>{t(["今日一局", "Play today's game"])}</button>
          </div>
          <form className="join" onSubmit={join}>
            <label htmlFor="code">{t(["朋友给了桌号？", "Got a code from a friend?"])}</label>
            <span><input id="code" value={code} onChange={(e) => { setCode(e.target.value.replace(/[^a-z]/gi, "").toUpperCase().slice(0, 4)); setErr(null); }} placeholder="ABCD" autoComplete="off" autoCapitalize="characters" spellCheck={false} /><button className="btn small">{t(["入座", "Sit down"])}</button></span>
          </form>
          <p className="err" role="alert">{err && t(err)}</p>
          </div>
        </div>
      </section>

      <Taster />

      <section className="levels">
        {LEVELS.map((l, i) => (
          <div key={i} className={`level l${i + 1}`}>
            <Avatar id={MASCOTS[i]} mood={i ? "calm" : "happy"} />
            <h3>{t(l.name)}</h3>
            <ul>{SAMPLES[i].map(([zh, en]) => <li key={zh}><span lang="zh">{z(zh)}</span><small>{en}</small></li>)}</ul>
          </div>
        ))}
      </section>
      <footer>
        <p>{t(["免费，不用注册。最多八个人，手机电脑都行。", "Free, no sign-up. Up to eight players, on phones or laptops."])} <a href="https://github.com/zaneyu/pass-the-peony">{t(["源代码在 GitHub", "Source on GitHub"])}</a></p>
        <p className="credits">Word data: CC-CEDICT (CC BY-SA 4.0), Wikidata (CC0), chinese-poetry, chinese-xinhua, THUOCL, jieba and OpenCC.</p>
      </footer>
    </main>
  );
}
