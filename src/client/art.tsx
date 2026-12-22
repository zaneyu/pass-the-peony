import { useMemo } from "react";
import { PINK, peony, petal, rng } from "./flower";

export type Mood = "calm" | "think" | "happy" | "shock" | "out";
const line = { fill: "none", stroke: "#10213f", strokeWidth: 2.6, strokeLinecap: "round" } as const;
const INK = "#10213f", COBALT = "#1e3fae", ENAMEL = "#f7faf8", RED = "#d11a3c", PEONY = "#e8336d", YOLK = "#ffc629", SKIN = "#f8d0a9", GREEN = "#0a7a58";

function Face({ x = 50, y = 58, mood, gap = 10, blush = "#ff9db4" }: { x?: number; y?: number; mood: Mood; gap?: number; blush?: string }) {
  const L = x - gap, R = x + gap;
  const eyes = {
    calm: <><circle cx={L} cy={y} r="3.1" /><circle cx={R} cy={y} r="3.1" /></>,
    think: <><circle cx={L + 1.5} cy={y - 2.5} r="3.1" /><circle cx={R + 1.5} cy={y - 2.5} r="3.1" /><path d={`M${R - 4} ${y - 10}l8 -2`} {...line} /></>,
    happy: <path d={`M${L - 4} ${y + 1}q4 -6 8 0M${R - 4} ${y + 1}q4 -6 8 0`} {...line} />,
    shock: <><circle cx={L} cy={y - 1} r="5" fill="#fff" stroke={INK} strokeWidth="2" /><circle cx={R} cy={y - 1} r="5" fill="#fff" stroke={INK} strokeWidth="2" /><circle cx={L} cy={y - 1} r="1.8" /><circle cx={R} cy={y - 1} r="1.8" /></>,
    out: <path d={`M${L - 3} ${y - 3}l6 6m0 -6l-6 6M${R - 3} ${y - 3}l6 6m0 -6l-6 6`} {...line} />,
  }[mood];
  const mouth = {
    calm: <path d={`M${x - 4} ${y + 8}q4 4 8 0`} {...line} />,
    think: <path d={`M${x - 3} ${y + 10}h6`} {...line} />,
    happy: <path d={`M${x - 6} ${y + 6}q6 11 12 0z`} fill="#8d0b31" />,
    shock: <ellipse cx={x} cy={y + 11} rx="3.6" ry="5" fill="#8d0b31" />,
    out: <path d={`M${x - 5} ${y + 11}q2.5 -4 5 0t5 0`} {...line} />,
  }[mood];
  return (
    <g fill={INK} className="face">
      <ellipse cx={L - 5} cy={y + 7} rx="4" ry="2.6" fill={blush} /><ellipse cx={R + 5} cy={y + 7} rx="4" ry="2.6" fill={blush} />
      <g className="eyes"><g className="lids">{eyes}</g></g>{mouth}
    </g>
  );
}

const BODIES: Record<string, (m: Mood) => React.ReactNode> = {
  mug: (m) => <>
    <path d="M70 42h9a12 12 0 0 1 0 28h-9" fill="none" stroke={COBALT} strokeWidth="7" />
    <path d="M20 28h52v46a10 10 0 0 1-10 10H30a10 10 0 0 1-10-10z" fill={ENAMEL} />
    <path d="M20 78a10 10 0 0 0 10 8h32a10 10 0 0 0 10-8z" fill="#cfdcec" />
    <rect x="16" y="22" width="60" height="9" rx="4.5" fill={COBALT} />
    <path d="M20 47q5 2 3 7l-3 3z" fill={INK} />
    <path d="M35 42l2.4-4 2.4 4 4.4.4-3 3.4.8 4.6-4.6-2-4.4 2 .8-4.6-3-3.4z" fill={RED} transform="translate(8 -3)" />
    <Face x={46} y={60} mood={m} />
  </>,
  thermos: (m) => <>
    <path d="M70 34q16 18 0 40" fill="none" stroke="#9fb0c8" strokeWidth="5" />
    <rect x="40" y="6" width="20" height="10" rx="3" fill="#c98b4e" />
    <path d="M34 26q0-11 10-11h12q10 0 10 11z" fill="#d7e0ec" />
    <rect x="27" y="25" width="46" height="66" rx="9" fill={PEONY} />
    <rect x="27" y="25" width="46" height="7" fill="#c4123f" /><path d="M27 82h46a9 9 0 0 1-9 9H36a9 9 0 0 1-9-9z" fill="#c4123f" />
    {[[36, 41], [64, 41], [50, 38]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><circle r="4.4" fill="#ffc2d4" /><circle r="1.7" fill={YOLK} /></g>)}
    <Face y={58} mood={m} gap={9} blush="#ffc2d4" />
  </>,
  cabbage: (m) => <>
    <path d="M50 90C24 90 14 62 18 38c2-12 12-8 12-18 6-10 14-2 20-8 6 6 14-2 20 8 0 10 10 6 12 18 4 24-6 52-32 52z" fill="#6cc04a" />
    <path d="M50 92C32 92 26 66 28 46c2-10 8-6 10-14 6-4 18-4 24 0 2 8 8 4 10 14 2 20-4 46-22 46z" fill="#a9de7a" />
    <path d="M50 92c-14 0-19-20-17-36 8-6 26-6 34 0 2 16-3 36-17 36z" fill="#f4f8e6" />
    <path d="M50 14v28M38 22l5 20M62 22l-5 20" fill="none" stroke="#f4f8e6" strokeWidth="3" strokeLinecap="round" />
    <Face y={66} mood={m} gap={9} />
  </>,
  cat: (m) => <>
    <path d="M74 60V30" stroke="#fff" strokeWidth="15" strokeLinecap="round" /><path d="M71 27v5M77 27v5" stroke="#ff9db4" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M22 34l2-20 16 10zM66 34l-2-20-16 10z" fill="#fff" /><path d="M26 27l1-7 7 5zM62 27l-1-7-7 5z" fill="#ff9db4" />
    <path d="M44 92c-18 0-24-10-22-24h44c2 14-4 24-22 24z" fill="#fff" />
    <ellipse cx="44" cy="45" rx="27" ry="24" fill="#fff" /><path d="M62 28q9 4 9 16-9-2-14-14z" fill="#f2a23a" />
    <path d="M24 66q20 9 40 0v7q-20 8-40 0z" fill={RED} /><circle cx="44" cy="75" r="6" fill={YOLK} /><path d="M41 76h6" stroke={INK} strokeWidth="1.6" />
    <Face x={44} y={44} mood={m} gap={11} />
  </>,
  tile: (m) => <>
    <rect x="22" y="14" width="60" height="76" rx="10" fill={GREEN} /><rect x="17" y="11" width="60" height="76" rx="10" fill="#cfdcec" /><rect x="15" y="9" width="60" height="75" rx="10" fill={ENAMEL} />
    <path d="M45 15v25M33 21h24v11H33z" fill="none" stroke={RED} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <Face x={45} y={57} mood={m} />
  </>,
  bao: (m) => <>
    <path d="M50 18c26 4 40 24 40 44 0 18-16 26-40 26S10 80 10 62c0-20 14-40 40-44z" fill="#fffdf6" />
    <path d="M14 72c6 12 20 16 36 16s30-4 36-16c0 14-16 20-36 20S14 86 14 72z" fill="#e5e2d2" />
    <path d="M50 20c-2 8-10 14-18 16M50 20c0 8-4 16-9 20M50 20c0 8 4 16 9 20M50 20c2 8 10 14 18 16" fill="none" stroke="#d8d3bd" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M45 19q5-8 10 0-5 5-10 0z" fill={PEONY} /><Face y={59} mood={m} gap={12} />
  </>,
  orange: (m) => <>
    <circle cx="50" cy="56" r="35" fill="#f98a1c" /><path d="M18 70a35 35 0 0 0 64 0q-32 16-64 0z" fill="#e26d08" />
    <path d="M50 24q-2-8 3-14" fill="none" stroke="#7a4a1c" strokeWidth="4" strokeLinecap="round" /><path d="M54 16q14-12 26 0-14 10-26 0z" fill={GREEN} />
    <path d="M42 27q8-6 16 0-8 5-16 0z" fill={GREEN} /><Face y={56} mood={m} gap={12} blush="#ffb36b" />
  </>,
  slipper: (m) => <>
    <path d="M50 6c20 0 28 14 26 32-1 12-5 16-4 28 1 16-6 28-22 28S27 82 28 66c1-12-3-16-4-28C22 20 30 6 50 6z" fill="#3e6be0" />
    <path d="M50 11c16 0 23 11 21 27-1 12-5 16-4 28 1 13-5 23-17 23S32 79 33 66c1-12-3-16-4-28-2-16 5-27 21-27z" fill="#8fb4ff" />
    <path d="M20 44c4-16 20-22 30-22s26 6 30 22c-4 6-12 6-16 0-8-8-20-8-28 0-4 6-12 6-16 0z" fill={PEONY} />
    <circle cx="50" cy="29" r="5.5" fill="#ffc2d4" /><circle cx="50" cy="29" r="2" fill={YOLK} /><Face y={62} mood={m} gap={9} />
  </>,
  dayi: (m) => <>
    <path d="M14 100c2-16 16-22 36-22s34 6 36 22z" fill={PEONY} />{[[28, 92], [46, 95], [66, 90], [78, 97]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.4" fill="#ffc2d4" />)}
    <path d="M42 70h16v12q-8 6-16 0z" fill="#eebd92" />
    {[[24, 42], [22, 56], [29, 28], [42, 18], [58, 18], [71, 28], [76, 42], [78, 56], [50, 24]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="13" fill="#3a2230" />)}
    <ellipse cx="50" cy="51" rx="24" ry="26" fill={SKIN} /><path d="M27 42q8-16 23-14 15-2 23 14-10-8-23-6-13-2-23 6z" fill="#3a2230" />
    <circle cx="26" cy="64" r="3.4" fill="#22b07d" /><circle cx="74" cy="64" r="3.4" fill="#22b07d" />
    <path d="M36 42q5-4 9-1M55 41q4-3 9 1" fill="none" stroke="#3a2230" strokeWidth="2.6" strokeLinecap="round" /><Face y={51} mood={m} />
  </>,
  erjiu: (m) => <>
    <path d="M14 100c2-16 16-20 36-20s34 4 36 20z" fill="#2f7ed8" /><path d="M38 80l12 10 12-10-4-4H42z" fill={ENAMEL} />
    <path d="M42 70h16v10q-8 7-16 0z" fill="#dda67a" />
    <circle cx="25" cy="54" r="6" fill="#efbd90" /><circle cx="75" cy="54" r="6" fill="#efbd90" />
    <path d="M50 20c18 0 26 14 25 32-1 16-12 26-25 26S26 68 25 52c-1-18 7-32 25-32z" fill="#f3c294" />
    <path d="M25 48c-3-10 0-18 6-22-1 8-2 12-2 20zM75 48c3-10 0-18-6-22 1 8 2 12 2 20z" fill={INK} /><path d="M31 27q18-14 38-1-20-7-38 1zM34 23q16-12 32-2" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
    <Face y={51} mood={m} gap={11} /><g fill="none" stroke="#6b4a2f" strokeWidth="2.6"><rect x="29" y="43" width="18" height="15" rx="4" /><rect x="53" y="43" width="18" height="15" rx="4" /><path d="M47 49h6" /></g>
  </>,
  biaojie: (m) => <>
    <path d="M22 78V46c0-20 12-28 28-28s28 8 28 28v32z" fill="#1d1b2c" /><path d="M16 100c2-14 16-20 34-20s32 6 34 20z" fill={ENAMEL} /><path d="M40 80l10 12 10-12-3-4H43z" fill={RED} />
    <path d="M43 70h14v10q-7 6-14 0z" fill="#eebd92" /><ellipse cx="50" cy="52" rx="22" ry="24" fill={SKIN} /><path d="M27 50c0-18 10-24 23-24s23 6 23 24q-4-12-10-14-14 4-26 0-6 2-10 14z" fill="#1d1b2c" />
    <Face y={54} mood={m} /><g fill="none" stroke={RED} strokeWidth="2.2"><circle cx="40" cy="54" r="7.5" /><circle cx="60" cy="54" r="7.5" /><path d="M47.5 54h5" /></g>
    <path d="M50 4l36 13-36 13-36-13z" fill={COBALT} /><path d="M32 23v8q18 7 36 0v-8L50 30z" fill="#16308a" /><path d="M80 19v16" stroke={YOLK} strokeWidth="2.6" /><circle cx="80" cy="37" r="3.6" fill={YOLK} />
  </>,
};

export function Avatar({ id, mood = "calm", size }: { id: string; mood?: Mood; size?: number | string }) {
  return <svg className={`avatar ${mood}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">{(BODIES[id] ?? BODIES.mug)(mood)}</svg>;
}

const ICONS = {
  leave: "M15 5l-7 7 7 7",
  sound: "M4 10v4h4l5 4V6l-5 4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11",
  mute: "M4 10v4h4l5 4V6l-5 4zM17 9.5l5 5M22 9.5l-5 5",
  invite: "M12 15V4M8 7.5l4-4 4 4M5 13v6h14v-6",
  save: "M12 4v11M8 11.5l4 4 4-4M5 19.5h14",
  copy: "M9 9h11v11H9zM15 5H4v11",
};
export const Icon = ({ n }: { n: keyof typeof ICONS }) => (
  <svg className="icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[n]} /></svg>
);

const BLOOM = peony(3, PINK);
export const Peony = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="-114 -114 228 228" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BLOOM }} />
);

/** Petals flung outward when the drum stops. */
export function Burst({ seed }: { seed: number }) {
  const bits = useMemo(() => {
    const r = rng(seed + 1);
    return Array.from({ length: 22 }, (_, i) => ({ d: petal(26 + r() * 16, 12 + r() * 6, r), c: PINK[Math.floor(r() * 4)], a: (i / 22) * 360 + r() * 14, far: 110 + r() * 230, spin: r() * 900 - 450, t: 0.9 + r() * 0.8 }));
  }, [seed]);
  return (
    <div className="burst" aria-hidden="true">
      {bits.map((b, i) => (
        <svg key={i} viewBox="-20 -44 40 48" style={{ "--a": `${b.a}deg`, "--far": `${b.far}px`, "--spin": `${b.spin}deg`, "--t": `${b.t}s` } as React.CSSProperties}><path d={b.d} fill={b.c} /></svg>
      ))}
    </div>
  );
}

/** Petals drifting down over a winner. */
export function Rain() {
  const bits = useMemo(() => {
    const r = rng(Math.ceil(Math.random() * 999));
    return Array.from({ length: 34 }, () => ({ d: petal(26 + r() * 18, 12 + r() * 7, r), c: PINK[Math.floor(r() * 3)], x: r() * 100, sway: r() * 160 - 80, spin: 200 + r() * 700, t: 2.6 + r() * 2.4, wait: r() * 1.6 }));
  }, []);
  return (
    <div className="rain" aria-hidden="true">
      {bits.map((b, i) => <svg key={i} viewBox="-20 -44 40 48" style={{ left: `${b.x}%`, "--sway": `${b.sway}px`, "--spin": `${b.spin}deg`, "--t": `${b.t}s`, animationDelay: `${b.wait}s` } as React.CSSProperties}><path d={b.d} fill={b.c} /></svg>)}
    </div>
  );
}

/** Lives. A lost petal stays as an outline so the count is readable at a glance. */
export function Petals({ n, of }: { n: number; of: number }) {
  return (
    <span className="petals" role="img" aria-label={`${n}`}>
      {Array.from({ length: Math.max(n, of) }, (_, i) => (
        <svg key={i} viewBox="-13 -26 26 28" className={i < n ? "on" : ""}><path d="M0 0C-7-4-12-12-9-20-8-25-4-25-3-22-2-26 2-26 3-22 5-25 9-25 10-20 12-12 7-4 0 0Z" /></svg>
      ))}
    </span>
  );
}
