import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { renderSVG } from "uqr";
import { AVATARS, BOTS, MAX_PLAYERS, METER, REACTIONS, type BotId, type Player, type RoomView } from "../shared/types";
import { Avatar, Burst, Icon, Peony, Rain, type Mood } from "./art";
import { shareCard } from "./card";
import { LangPicker } from "./Home";
import { LEVELS, TIERS, useI18n, type Copy } from "./i18n";
import { heckle, verdict } from "./lines";
import * as sound from "./sound";
import { Table, type Seat } from "./Table";
import { useRoom, type Live } from "./useRoom";

type Go = (p: string) => void;
interface Me { name: string; avatar: string }
const loadMe = (): Me | null => { try { return JSON.parse(localStorage.getItem("me")!); } catch { return null; } };

const useNames = () => {
  const { lang, z } = useI18n();
  return useCallback((p?: Player) => (!p ? "" : p.bot ? (lang === "en" ? BOTS[p.bot].en : z(BOTS[p.bot].zh)) : p.name), [lang, z]);
};

function Mute() {
  const { t } = useI18n();
  const [m, set] = useState(sound.isMuted());
  return <button className="chip" aria-pressed={m} onClick={() => { sound.setMuted(!m); set(!m); }}><Icon n={m ? "mute" : "sound"} /><span>{m ? t(["开声音", "Sound on"]) : t(["静音", "Mute"])}</span></button>;
}

function WhoAreYou({ onDone, code }: { onDone: (m: Me) => void; code?: string }) {
  const { t } = useI18n();
  const [name, setName] = useState(""), [avatar, setAvatar] = useState<string>(() => AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const me = { name: name.trim(), avatar };
    localStorage.setItem("me", JSON.stringify(me));
    sound.wake();
    onDone(me);
  };
  return (
    <main className="page">
      <header className="top"><LangPicker /></header>
      <form className="enamel who-form" onSubmit={submit}>
        <div className="big-face"><Avatar id={avatar} mood="happy" /></div>
        <h1>{t(["你坐哪个？", "Who are you tonight?"])}</h1>
        {code && <p>{t(["{c} 桌在等你。", "Table {c} is waiting."], { c: code })}</p>}
        <div className="faces" role="radiogroup" aria-label={t(["选一个", "Pick one"])}>
          {AVATARS.map((a) => <button type="button" key={a} role="radio" aria-checked={a === avatar} aria-label={a} onClick={() => setAvatar(a)}><Avatar id={a} /></button>)}
        </div>
        <label htmlFor="name">{t(["大家叫你什么？", "What should people call you?"])}</label>
        <input id="name" value={name} maxLength={12} onChange={(e) => setName(e.target.value)} autoComplete="nickname" autoFocus />
        <button className="btn big" disabled={!name.trim()}>{t(["入座", "Sit down"])}</button>
      </form>
    </main>
  );
}

function Notice({ title, body, act, onAct }: { title: Copy; body: Copy; act: Copy; onAct: () => void }) {
  const { t } = useI18n();
  return <main className="page"><div className="enamel notice"><Avatar id="erjiu" mood="think" size={120} /><h1>{t(title)}</h1><p>{t(body)}</p><button className="btn big" onClick={onAct}>{t(act)}</button></div></main>;
}

export function RoomGate({ code, go, daily }: { code: string; go: Go; daily?: string }) {
  const [me, setMe] = useState(loadMe);
  const live = useRoom(code, me);
  const { t } = useI18n();
  if (!me) return <WhoAreYou onDone={setMe} code={daily ? undefined : code} />;
  if (live.error === "missing") return daily
    ? <Notice title={["这局收摊了", "That game has packed up"]} body={["离开太久，这一局已经结束。", "You were away too long, so this one ended."]} act={["重新开始", "Start again"]} onAct={() => { localStorage.removeItem(`daily:${daily}`); go("/daily"); }} />
    : <Notice title={["没有这一桌", "No table here"]} body={["可能散了，也可能桌号打错了。", "It may have closed, or the code has a typo."]} act={["回首页", "Back to the start"]} onAct={() => go("/")} />;
  if (live.error === "started") return <Notice title={["已经开局了", "They've already started"]} body={["等这一局打完，再点一次就能入座。", "Once this game ends you can take a seat."]} act={["再试一次", "Try again"]} onAct={() => location.reload()} />;
  if (live.error === "full") return <Notice title={["坐满了", "The table's full"]} body={["一桌最多八个人。", "Eight is the most that fit."]} act={["自己开一桌", "Start your own"]} onAct={() => go("/")} />;
  if (!live.room) return <main className="page"><div className="loading"><Peony /><p>{t(["正在入座…", "Finding your seat…"])}</p></div></main>;
  const p = { live, room: live.room, go };
  if (live.room.phase === "lobby") return daily ? <DailyLobby {...p} /> : <Lobby {...p} />;
  if (live.room.phase === "over") return <Result {...p} />;
  return <Play {...p} />;
}

/* ---------- lobby ---------- */

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export interface DailyDone { score: number; passes: number; best?: { text: string; tier: number }; won: boolean; rank?: { plays: number; beat: number } }

export function DailyGate({ go }: { go: Go }) {
  const date = useMemo(today, []);
  const [code, setCode] = useState(() => localStorage.getItem(`daily:${date}`)), [failed, setFailed] = useState(false);
  const asked = useRef(false);
  useEffect(() => {
    if (code || asked.current) return;
    asked.current = true;
    fetch("/api/rooms", { method: "POST", body: JSON.stringify({ mode: "daily", date }) })
      .then((r) => (r.ok ? (r.json() as Promise<{ code: string }>) : Promise.reject()))
      .then((r) => { localStorage.setItem(`daily:${date}`, r.code); setCode(r.code); })
      .catch(() => setFailed(true));
  }, [code, date]);
  const done = localStorage.getItem(`done:${date}`);
  if (done) return <DailyResult d={JSON.parse(done)} date={date} go={go} />;
  if (failed) return <Notice title={["连不上", "Can't connect"]} body={["检查一下网络，再试一次。", "Check your connection, then try again."]} act={["再试一次", "Try again"]} onAct={() => location.reload()} />;
  return code ? <RoomGate code={code} go={go} daily={date} /> : null;
}

function DailyLobby({ live, go }: { live: Live; room: RoomView; go: Go }) {
  const { t } = useI18n();
  return (
    <main className="page">
      <header className="top"><button className="chip" onClick={() => go("/")}><Icon n="leave" /><span>{t(["离席", "Leave"])}</span></button><Mute /></header>
      <div className="enamel notice">
        <div className="trio"><Avatar id="erjiu" mood="happy" /><Avatar id="dayi" mood="calm" /><Avatar id="biaojie" mood="think" /></div>
        <h1>{t(["今日一局", "Today's game"])}</h1>
        <p>{t(["今天全世界的题目都一样。你对大姨、二舅和表姐，两片花瓣，掉光为止。越冷门的答案分越高。", "Everyone gets the same prompts today. It's you against Big Auntie, Second Uncle and your Perfect Cousin. You have two petals. Rarer answers score more."])}</p>
        <button className="btn big" onClick={() => { sound.wake(); live.send({ t: "start" }); }}>{t(["开始", "Start"])}</button>
      </div>
    </main>
  );
}

const ABOUT: Record<BotId, Copy> = {
  dayi: ["常识满分，爱点评", "Knows the basics. Has opinions."],
  erjiu: ["想得慢，偶尔惊人", "Slow, then astonishing."],
  biaojie: ["快，而且冷门", "Fast, and annoyingly obscure."],
};

function Lobby({ live, room, go }: { live: Live; room: RoomView; go: Go }) {
  const { t, z, lang } = useI18n();
  const names = useNames();
  const host = room.host === live.you, link = `${location.origin}/${room.code}`;
  const [copied, setCopied] = useState(false);
  const qr = useMemo(() => renderSVG(link, { border: 0, blackColor: "#10213f", whiteColor: "transparent" }), [link]);
  const share = async () => {
    const text = t(["来玩花落谁家，桌号 {c}", "Come play Pass the Peony. Table {c}"], { c: room.code });
    if (navigator.share && matchMedia("(pointer: coarse)").matches) return void navigator.share({ text, url: link }).catch(() => {});
    await navigator.clipboard.writeText(`${text}\n${link}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  const enough = room.players.length >= 2;
  return (
    <main className="page lobby">
      <header className="top"><button className="chip" onClick={() => go("/")}><Icon n="leave" /><span>{t(["离席", "Leave"])}</span></button><LangPicker /><Mute /></header>
      <div className="cols">
        <section className="enamel invite">
          <h2>{t(["桌号", "Table"])}</h2>
          <p className="code" aria-label={room.code}>{room.code}</p>
          <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
          <button className="btn blue" onClick={share}><Icon n="invite" />{copied ? t(["复制好了", "Copied"]) : t(["叫朋友来", "Invite friends"])}</button>
        </section>
        <section className="enamel setup">
          <h2>{t(["在座 {n}/{m}", "At the table: {n} of {m}"], { n: room.players.length, m: MAX_PLAYERS })}</h2>
          <ul className="guests">{room.players.map((p) => <li key={p.id} className={p.connected ? "" : "away"}><Avatar id={p.avatar} mood="happy" /><span>{names(p)}</span></li>)}</ul>
          <h2>{t(["叫上亲戚", "Seat a relative"])}</h2>
          <div className="kin">
            {(Object.keys(BOTS) as BotId[]).map((b) => {
              const on = room.players.some((p) => p.bot === b);
              return <button key={b} aria-pressed={on} disabled={!host} onClick={() => live.send({ t: "bot", add: !on, id: b })}><Avatar id={b} mood={on ? "happy" : "calm"} /><b>{lang === "en" ? BOTS[b].en : z(BOTS[b].zh)}</b><small>{t(ABOUT[b])}</small></button>;
            })}
          </div>
          <h2>{t(["难度", "How hard"])}</h2>
          <div className="opts lv" role="radiogroup">
            {LEVELS.map((l, i) => <button key={i} role="radio" aria-checked={room.level === i + 1} disabled={!host} onClick={() => live.send({ t: "set", level: (i + 1) as 1 | 2 | 3 })}><b>{t(l.name)}</b><small>{t(l.about)}</small></button>)}
          </div>
          <div className="row">
            <h2>{t(["每人几片花瓣", "Petals each"])}</h2>
            <div className="opts nums" role="radiogroup">{[1, 2, 3].map((n) => <button key={n} role="radio" aria-checked={room.startPetals === n} disabled={!host} onClick={() => live.send({ t: "set", startPetals: n })}>{n}</button>)}</div>
          </div>
          {host
            ? <button className="btn big" disabled={!enough} onClick={() => { sound.wake(); live.send({ t: "start" }); }}>{enough ? t(["开鼓", "Start the drum"]) : t(["至少两个人才能开", "Needs one more player"])}</button>
            : <p className="wait">{t(["等 {n} 开局", "Waiting for {n} to start"], { n: names(room.players.find((p) => p.id === room.host)) })}</p>}
        </section>
      </div>
    </main>
  );
}

/* ---------- play ---------- */

/** Pinyin and English under a word, without repeating "yóu tiáo youtiao". */
const gloss = (w: { py: string; en: string }) => {
  const bare = (x: string) => x.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase();
  return [w.py, bare(w.en) === bare(w.py) ? "" : w.en].filter(Boolean).join("  ");
};

/** Keep the whole game above the on-screen keyboard. */
function useKeyboardFit() {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const f = () => { ref.current?.style.setProperty("--vh", `${v.height}px`); ref.current?.style.setProperty("--top", `${v.offsetTop}px`); ref.current?.classList.toggle("tight", v.height < 560); };
    f();
    v.addEventListener("resize", f);
    v.addEventListener("scroll", f);
    return () => { v.removeEventListener("resize", f); v.removeEventListener("scroll", f); };
  }, []);
  return ref;
}

/** What each reaction in REACTIONS means. */
const SAYS = ["haha", "nice", "wow", "help!", "go go", "drama"];

function Play({ live, room, go }: { live: Live; room: RoomView; go: Go }) {
  const { t, z, lang } = useI18n();
  const names = useNames(), fit = useKeyboardFit();
  const { you, send } = live, fx = room.fx, myTurn = room.turn === you;
  const me = room.players.find((p) => p.id === you), alive = !!me && me.petals > 0, playing = room.phase === "play";
  const by = (id: string | null) => room.players.find((p) => p.id === id);
  const [text, setText] = useState(""), [said, setSaid] = useState<ReturnType<typeof heckle>>(null);
  const input = useRef<HTMLInputElement>(null), sent = useRef(0), seen = useRef(room.seq);
  const humans = room.players.filter((p) => !p.bot && p.connected && p.id !== you).length;

  // The drum follows time elapsed only, so it never gives the fuse away.
  const { roundAt } = room, { skew } = live;
  const beat = useMemo(() => (!playing ? undefined : (el: HTMLElement) => {
    let id = 0, n = 0;
    const hit = () => {
      const heat = Math.min(1, Math.max(0, (Date.now() + skew - roundAt) / 30_000)), gap = 880 - 600 * heat;
      el.animate([{ transform: "scale(1)" }, { transform: `scale(${1.1 + heat * 0.18}) rotate(${n % 2 ? 7 : -7}deg)` }, { transform: "scale(1)" }], { duration: gap * 0.7, easing: "ease-out" });
      el.closest(".table")?.querySelector(".ripple")?.animate([{ transform: "scale(.25)", opacity: 0.55 }, { transform: "scale(1)", opacity: 0 }], { duration: gap * 1.5, easing: "ease-out" });
      fit.current?.style.setProperty("--heat", heat.toFixed(3));
      sound.drum(n++ % 4 === 0);
      id = window.setTimeout(hit, gap);
    };
    hit();
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [playing, roundAt]);

  useEffect(() => {
    if (room.seq === seen.current) return;
    seen.current = room.seq;
    const line = heckle(room);
    if (line) setSaid(line);
    if (!fx) return;
    if (fx.k === "pass") { sound.clack(fx.tier); if (fx.by === you) setText(""); if (fx.to === you) { sound.yourTurn(); navigator.vibrate?.(40); } }
    if (fx.k === "no" && fx.by === you) { sound.nope(); input.current?.select(); }
    if (fx.k === "pop") { sound.gong(); navigator.vibrate?.([80, 60, 200]); setText(""); }
  }, [room, fx, you]);
  useEffect(() => { if (room.phase === "ready") fit.current?.style.setProperty("--heat", "0"); }, [room.phase, fit]);
  useEffect(() => { if (!said) return; const id = setTimeout(() => setSaid(null), 4200); return () => clearTimeout(id); }, [said]);
  useEffect(() => { if (alive) input.current?.focus({ preventScroll: true }); }, [alive, playing]);
  useEffect(() => { if (myTurn && playing) send({ t: "typing", text: input.current?.value ?? "" }); }, [myTurn, playing, send]);

  const type = (v: string) => {
    setText(v);
    if (myTurn && playing && Date.now() - sent.current > 140) { sent.current = Date.now(); send({ t: "typing", text: v }); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); sound.wake(); if (myTurn && playing && text.trim()) send({ t: "answer", text }); };

  const mine = room.players.findIndex((p) => p.id === you), order = mine > 0 ? [...room.players.slice(mine), ...room.players.slice(0, mine)] : room.players;
  const mood = (p: Player): Mood => {
    if (fx?.k === "pop" && fx.who === p.id && room.phase === "pop") return "shock";
    if (p.petals <= 0) return "out";
    if (room.phase === "pop") return "happy";
    if (playing && p.id === room.turn) return "think";
    return fx?.k === "pass" && fx.by === p.id && fx.tier >= 2 ? "happy" : "calm";
  };
  const seats: Seat[] = order.map((p) => ({
    id: p.id, name: p.id === you ? t(["你", "You"]) : names(p), avatar: p.avatar, mood: mood(p), petals: p.petals, of: room.startPetals, meter: p.meter / METER,
    away: !p.connected, out: p.petals <= 0 && !(fx?.k === "pop" && fx.who === p.id), me: p.id === you, react: live.reacts.filter((r) => r.by === p.id).at(-1),
  }));

  const last = room.used.at(-1), holder = by(room.turn);
  const typed = myTurn ? text : live.typing?.by === room.turn ? live.typing!.text : "";
  const rejected = fx?.k === "no" && fx.by === room.turn ? fx : null;
  const canAppeal = playing && rejected?.by === you && rejected.why === "unknown" && !room.appeal && humans > 0;
  const speaker = said && by(said.who);

  return (
    <main className={`game${room.phase === "pop" ? " boomed" : ""}`} ref={fit}>
      <header className="ask-bar">
        <button className="chip" onClick={() => go("/")}><Icon n="leave" /><span>{t(["离席", "Leave"])}</span></button>
        <div className="prompt enamel" key={room.round}>
          {room.cat && <><h1 lang="zh">{z(room.cat.zh)}</h1><p>{room.cat.en}{room.cat.input === "hanzi" && t(["", " (Chinese characters only)"])}</p></>}
        </div>
        <Mute />
      </header>

      <div className="stage">
        <Table seats={seats} holder={room.phase === "pop" ? null : room.turn} beat={beat} popped={room.phase === "pop"}>
          {room.phase === "ready" && <Countdown key={room.round} until={room.phaseEnds - live.skew} who={myTurn ? t(["你先来", "You start"]) : t(["{n} 先来", "{n} starts"], { n: names(holder) })} />}
          {playing && <>
            {last && last.tier >= 3 && <i key={`r${room.used.length}`} className={`rays t${last.tier}`} />}
            {last && !typed && !rejected && <p key={room.used.length} className="word"><span lang="zh">{z(last.text)}</span>{(last.py || last.en) && <small>{gloss(last)}</small>}<i className={`stamp t${last.tier}`}>{t(TIERS[last.tier])}</i></p>}
            {(typed || rejected) && <p key={rejected ? room.seq : "typing"} className={`word live${rejected && (!typed || typed === rejected.text) ? " bad" : ""}`}>{typed || rejected?.text}
              {rejected && (!typed || typed === rejected.text) && <small>{rejected.why === "used" ? t(["说过了", "Already said"]) : t(["不算", "Not on the list"])}</small>}</p>}
            <p className={`turn${myTurn ? " mine" : ""}`}>{myTurn ? t(["轮到你！", "Your turn!"]) : t(["{n} 在想…", "{n} is thinking…"], { n: names(holder) })}</p>
          </>}
        </Table>
        {room.phase === "pop" && fx?.k === "pop" && <><i className="wave" /><i className="wave two" /><Burst seed={room.seq} /><div className="popcard enamel" role="status">
          <h2>{t(["咣！花落{n}", "Gong! {n} had the flower"], { n: fx.who === you ? t(["你家", "You"]) : names(by(fx.who)) + (lang === "en" ? "" : z("家")) })}</h2>
          <p>{fx.out ? t(["花瓣掉光，下桌吃水果。", "No petals left. Off to eat fruit."]) : t(["掉一片花瓣。", "One petal gone."])}</p>
          <h3>{t(["其实还可以说", "You could have said"])}</h3>
          <ul>{fx.missed.map((m) => <li key={m.text}><b lang="zh">{z(m.text)}</b><small>{gloss(m)}</small><i className={`stamp t${m.tier}`}>{t(TIERS[m.tier])}</i></li>)}</ul>
        </div></>}
        {said && speaker && <div className="heckle" key={room.seq} role="status"><Avatar id={speaker.avatar} mood="happy" /><p>{t(said.line)}</p></div>}
      </div>

      <footer className="dock">
        {room.appeal && (room.appeal.by === you
          ? <p className="appeal">{t(["申诉中：{y}/{n} 票", "Asking the table: {y} of {n} votes"], { y: room.appeal.yes.length, n: room.appeal.need })}</p>
          : <p className="appeal">{t(["“{w}”算不算？", "Should “{w}” count?"], { w: room.appeal.text })}<button className="btn small" disabled={room.appeal.yes.includes(you)} onClick={() => send({ t: "vote" })}>{t(["算！", "Count it"])}</button></p>)}
        {!!room.used.length && !room.appeal && <ol className="used" aria-label={t(["说过的", "Already said"])}>{[...room.used].reverse().map((u) => <li key={u.text} className={`t${u.tier}`} lang="zh">{z(u.text)}</li>)}</ol>}
        {alive ? (
          <form onSubmit={submit} className={myTurn && playing ? "hot" : ""}>
            <input ref={input} value={text} onChange={(e) => type(e.target.value)} maxLength={40} enterKeyHint="send" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault(); }}
              aria-label={t(["你的答案", "Your answer"])}
              placeholder={myTurn && playing ? (room.cat?.input === "hanzi" ? t(["写汉字", "In Chinese characters"]) : t(["汉字、拼音、英文都行", "Chinese, pinyin or English"])) : t(["先想好一个", "Get one ready"])} />
            {canAppeal ? <button type="button" className="btn blue" onClick={() => { send({ t: "appeal" }); input.current?.focus(); }}>{t(["申诉", "Appeal"])}</button> : <button className="btn" disabled={!myTurn || !playing || !text.trim()}>{t(["传！", "Pass"])}</button>}
          </form>
        ) : <p className="wait">{t(["你在吃水果看戏。", "You're out. Enjoy the fruit and the show."])}</p>}
        <div className="reacts">{REACTIONS.map((e, i) => <button key={e} title={SAYS[i]} onMouseDown={(ev) => ev.preventDefault()} onClick={() => send({ t: "react", e })}><b lang="zh">{z(e)}</b>{lang === "en" && <small>{SAYS[i]}</small>}</button>)}</div>
      </footer>
      {!live.online && <p className="offline" role="alert">{t(["断线了，正在重连…", "Lost the connection. Reconnecting…"])}</p>}
    </main>
  );
}

function Countdown({ until, who }: { until: number; who: string }) {
  const { t } = useI18n();
  const left = () => Math.max(1, Math.min(3, Math.ceil((until - Date.now()) / 1000)));
  const [n, set] = useState(left);
  useEffect(() => { const id = setInterval(() => set(left()), 120); return () => clearInterval(id); });
  return <><p key={n} className="count">{t([["", "一", "二", "三"][n], String(n)])}</p><p className="turn">{who}</p></>;
}

/* ---------- result ---------- */

function useSave(card: () => Promise<Blob>, text: string) {
  const { t } = useI18n();
  const [note, setNote] = useState("");
  const say = (c: Copy) => { setNote(t(c)); setTimeout(() => setNote(""), 2200); };
  const image = async () => {
    const file = new File([await card()], "pass-the-peony.png", { type: "image/png" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return void navigator.share({ files: [file], text }).catch(() => {});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    say(["图片存好了", "Picture saved"]);
  };
  const copy = async () => { await navigator.clipboard.writeText(text); say(["复制好了", "Copied"]); };
  return { image, copy, note };
}

function Result({ live, room, go }: { live: Live; room: RoomView; go: Go }) {
  const { t, z } = useI18n();
  const names = useNames();
  const { you } = live, me = room.players.find((p) => p.id === you), won = room.winner === you;
  const champ = room.players.find((p) => p.id === room.winner), star = me ?? champ!;
  const daily = room.mode === "daily", host = room.host === you;
  const done: DailyDone | null = daily && me ? { score: me.points, passes: me.passes, best: me.best, won, rank: room.rank } : null;
  useEffect(() => { if (done && room.date && !localStorage.getItem(`done:${room.date}`)) localStorage.setItem(`done:${room.date}`, JSON.stringify(done)); });
  const line = verdict(star, star.id === room.winner);
  const link = daily ? `${location.host}/daily` : location.host;
  const s = useSave(() => shareCard({ avatar: star.avatar, name: names(star), title: won ? t(["花落别家", "Last one sitting"]) : t(["花落我家", "Caught with the flower"]), verdict: t(line), by: t(["大姨点评", "Big Auntie's verdict"]), stats: stats(star), url: link }), `${t(["花落谁家", "Pass the Peony"])}: ${t(line)}\nhttps://${link}`);
  function stats(p: Player): [string, string][] {
    return [[t(["得分", "Points"]), String(p.points)], [t(["接住", "Passes"]), String(p.passes)], ...(p.best ? [[t(["最冷门", "Rarest"]), z(p.best.text)] as [string, string]] : [])];
  }
  if (done) return <DailyResult d={done} date={room.date!} go={go} />;
  const rows = [...room.players].sort((a, b) => Number(b.id === room.winner) - Number(a.id === room.winner) || b.points - a.points);
  return (
    <main className="page">
      {won && <Rain />}
      <div className="enamel result">
        <div className="champ"><Peony /><Avatar id={champ?.avatar ?? "mug"} mood="happy" /></div>
        <h1>{won ? t(["你坐到了最后", "You outlasted everyone"]) : t(["{n} 坐到了最后", "{n} outlasted everyone"], { n: names(champ) })}</h1>
        {me && <blockquote><Avatar id="dayi" mood={won ? "happy" : "calm"} /><p>{t(line)}</p></blockquote>}
        <table><thead><tr><th /><th>{t(["得分", "Points"])}</th><th>{t(["接住", "Passes"])}</th><th>{t(["最冷门", "Rarest"])}</th></tr></thead>
          <tbody>{rows.map((p) => <tr key={p.id} className={p.id === you ? "you" : ""}><th scope="row"><Avatar id={p.avatar} mood={p.id === room.winner ? "happy" : "out"} />{names(p)}</th><td>{p.points}</td><td>{p.passes}</td><td lang="zh">{p.best ? z(p.best.text) : ""}</td></tr>)}</tbody></table>
        <div className="acts">
          {host ? <button className="btn big" onClick={() => live.send({ t: "start" })}>{t(["再来一局", "Play again"])}</button> : <p className="wait">{t(["等 {n} 再开一局", "Waiting for {n} to start another"], { n: names(room.players.find((p) => p.id === room.host)) })}</p>}
          <button className="btn big blue" onClick={s.image}><Icon n="save" />{t(["存成图片", "Save as a picture"])}</button>
          {host && <button className="btn big plain" onClick={() => live.send({ t: "lobby" })}>{t(["换人换难度", "Change the table"])}</button>}
        </div>
        <p className="note" role="status">{s.note}</p>
      </div>
    </main>
  );
}

export function DailyResult({ d, date, go }: { d: DailyDone; date: string; go: Go }) {
  const { t, z } = useI18n();
  const me = loadMe() ?? { name: "", avatar: "mug" };
  const line = verdict({ points: d.score, passes: d.passes } as Player, d.won);
  const url = `${location.host}/daily`;
  const stats: [string, string][] = [[t(["得分", "Points"]), String(d.score)], [t(["接住", "Passes"]), String(d.passes)], ...(d.best ? [[t(["最冷门", "Rarest"]), z(d.best.text)] as [string, string]] : [])];
  const text = `${t(["花落谁家", "Pass the Peony"])} ${date}\n${"🌸".repeat(Math.min(d.passes, 12)) || "🥀"} ${t(["{n} 分", "{n} points"], { n: d.score })}\n${t(["大姨", "Big Auntie"])}: ${t(line)}\nhttps://${url}`;
  const s = useSave(() => shareCard({ avatar: me.avatar, name: me.name, title: t(["今日一局", "Today's game"]), verdict: t(line), by: t(["大姨点评", "Big Auntie's verdict"]), stats, url }), text);
  const next = new Date(); next.setHours(24, 0, 0, 0);
  const h = Math.floor((+next - Date.now()) / 3.6e6), m = Math.floor(((+next - Date.now()) % 3.6e6) / 6e4);
  return (
    <main className="page">
      <header className="top"><button className="chip" onClick={() => go("/")}><Icon n="leave" /><span>{t(["回首页", "Home"])}</span></button><LangPicker /></header>
      {d.won && <Rain />}
      <div className="enamel result">
        <div className="champ"><Peony /><Avatar id={me.avatar} mood={d.won ? "happy" : "shock"} /></div>
        <h1>{t(["今天 {n} 分", "{n} points today"], { n: d.score })}</h1>
        <blockquote><Avatar id="dayi" mood={d.won ? "happy" : "calm"} /><p>{t(line)}</p></blockquote>
        <dl>{stats.slice(1).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {d.rank && d.rank.plays >= 20 && <p>{t(["超过了今天 {b}% 的人。", "Better than {b}% of today's players."], { b: d.rank.beat })}</p>}
        <div className="acts">
          <button className="btn big" onClick={s.image}><Icon n="save" />{t(["存成图片", "Save as a picture"])}</button>
          <button className="btn big blue" onClick={s.copy}><Icon n="copy" />{t(["复制成绩", "Copy my result"])}</button>
        </div>
        <p className="note" role="status">{s.note || t(["{h} 小时 {m} 分后有新的一局。", "Next game in {h}h {m}m."], { h, m })}</p>
      </div>
    </main>
  );
}
