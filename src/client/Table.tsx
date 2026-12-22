import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { Avatar, Peony, Petals, type Mood } from "./art";
import { petal, PINK, rng } from "./flower";
import { useI18n } from "./i18n";

export interface Seat { id: string; name: string; avatar: string; mood: Mood; petals?: number; of?: number; meter?: number; away?: boolean; out?: boolean; me?: boolean; react?: { id: number; e: string } }

/** Seats run clockwise from the bottom, where the player sits. */
const at = (i: number, n: number, r = 1) => {
  const a = Math.PI / 2 + (i / n) * Math.PI * 2;
  return { x: 50 + 50 * r * Math.cos(a), y: 50 + 50 * r * Math.sin(a) };
};
const css = (p: { x: number; y: number }) => ({ left: `${p.x}%`, top: `${p.y}%` });
/** Where the flower rests for a seat: inside the rim, clear of the name tag. */
const rest = (i: number, n: number, named: boolean) => {
  const p = at(i, n, named ? 0.71 : 0.79);
  if (!named || p.y > 60) return p;
  return p.y < 40 ? { x: p.x, y: 50 + (p.y - 50) * 0.8 } : { x: p.x, y: p.y - 5 };
};

/** Two rings of petals behind the rim. CSS opens them from --open, so the table itself flowers as the round goes on. */
const RINGS = (() => {
  const r = rng(21);
  return [0, 1].flatMap((ring) => Array.from({ length: 18 }, (_, i) => {
    const k = (i + (ring ? 0 : 0.5)) / 18;
    return { ring, spot: css(at(k, 1, 0.97)), turn: 180 + k * 360, d: petal(100, 50, r), inner: petal(100, 50, r), spin: r() * 500 - 250, fill: ring ? PINK[1] : PINK[0], tip: ring ? PINK[2] : PINK[1] };
  }));
})();
const Corolla = () => <>{RINGS.map((p, i) => (
  <svg key={i} className={`sepal ${p.ring ? "in" : "out"}`} viewBox="-60 -112 120 114" aria-hidden="true" style={{ ...p.spot, "--turn": `${p.turn}deg`, "--spin": `${p.spin}deg` } as CSSProperties}>
    <path d={p.d} fill={p.fill} /><path d={p.inner} fill={p.tip} transform="scale(.8 .74)" /><path d="M0-30Q-14-60-17-84M0-30V-86M0-30Q14-60 18-84" fill="none" stroke={p.fill} strokeWidth="2" strokeLinecap="round" />
  </svg>
))}</>;

/** Loose petals left hanging in the air along the throw. */
function Trail({ from, to }: { from: { x: number; y: number }; to: { x: number; y: number } }) {
  const bits = useMemo(() => { const r = rng(Math.round(from.x * 7 + to.y * 13) + 1); return Array.from({ length: 7 }, (_, i) => ({ k: (i + 0.5) / 7, d: petal(34, 15, r), c: PINK[i % 3], spin: r() * 400 - 200 })); }, [from.x, to.y]);
  return <>{bits.map((b, i) => <svg key={i} className="loose" viewBox="-20 -44 40 48" aria-hidden="true" style={{ ...css({ x: from.x + (to.x - from.x) * b.k, y: from.y + (to.y - from.y) * b.k }), "--spin": `${b.spin}deg`, animationDelay: `${b.k * 0.3}s` } as CSSProperties}><path d={b.d} fill={b.c} /></svg>)}</>;
}

export function Table({ seats, holder, beat, open, popped, children }: { seats: Seat[]; holder: string | null; beat?: (el: HTMLElement) => () => void; open?: number; popped?: boolean; children?: ReactNode }) {
  const { z } = useI18n();
  const n = seats.length, named = !!seats[0]?.name, now = seats.findIndex((s) => s.id === holder), flower = useRef<HTMLDivElement>(null), toss = useRef<HTMLDivElement>(null);
  const was = useRef({ now, from: now });
  if (was.current.now !== now) was.current = { now, from: was.current.now };
  const { from } = was.current, thrown = now >= 0 && from >= 0 && from !== now;
  useEffect(() => (beat && flower.current ? beat(flower.current) : undefined), [beat, now < 0]);
  useEffect(() => {
    if (!thrown || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    toss.current?.animate([{ transform: "none" }, { transform: "translateY(-46%) scale(1.45) rotate(200deg)", offset: 0.45 }, { transform: "scale(.86) rotate(360deg)", offset: 0.85 }, { transform: "rotate(360deg)" }], { duration: 460, easing: "ease-in-out" });
  }, [now, thrown]);
  const eye = now >= 0 ? rest(now, n, named) : null;
  return (
    <div className={`table${popped ? " popped" : ""}`} data-n={n} style={open === undefined ? undefined : { "--open": open } as CSSProperties}>
      <Corolla />
      <div className="tray"><i className="ripple" /><div className="well">{children}</div></div>
      {seats.map((s, i) => {
        const p = at(i, n), d = eye && Math.hypot(eye.x - p.x, eye.y - p.y);
        return (
          <div key={s.id} className={`seat${s.id === holder ? " holding" : ""}${s.out ? " gone" : ""}${s.me ? " me" : ""}${s.away ? " away" : ""}`} style={{ ...css(p), "--lx": eye && d ? ((eye.x - p.x) / d) * 3.4 : 0, "--ly": eye && d ? ((eye.y - p.y) / d) * 3 : 0, "--nap": `${-i * 1.7}s` } as CSSProperties}>
            <div className="face" style={{ "--meter": s.meter ?? 0 } as CSSProperties}><Avatar id={s.avatar} mood={s.mood} />{s.react && <b key={s.react.id} className="react" lang="zh">{z(s.react.e)}</b>}</div>
            {s.name && <div className="who"><span>{s.name}</span>{s.petals !== undefined && <Petals n={s.petals} of={s.of ?? s.petals} />}</div>}
          </div>
        );
      })}
      {thrown && <Trail key={`${from}-${now}`} from={rest(from, n, named)} to={rest(now, n, named)} />}
      {now >= 0 && <div className="flower" style={css(rest(now, n, named))}><div ref={toss}><div ref={flower}><Peony /></div></div></div>}
    </div>
  );
}
