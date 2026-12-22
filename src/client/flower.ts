/** The peony, drawn from rings of ruffled petals. Plain strings so the quilt script and the app share it. */
const f = (n: number) => +n.toFixed(1);
export function rng(seed: number) {
  let a = seed * 7919;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One petal pointing up from the origin, with a notched, ruffled lip. */
export function petal(len: number, w: number, r: () => number): string {
  const j = () => 0.94 + r() * 0.12;
  const y = -len;
  return `M0 0C${f(-w * 0.55)} ${f(y * 0.18)} ${f(-w * 1.05 * j())} ${f(y * 0.5)} ${f(-w * 0.86)} ${f(y * 0.8)}` +
    `C${f(-w * 0.8)} ${f(y * 0.98 * j())} ${f(-w * 0.46)} ${f(y * 1.03)} ${f(-w * 0.3)} ${f(y * 0.93)}` +
    `C${f(-w * 0.2)} ${f(y * 1.1 * j())} ${f(w * 0.12)} ${f(y * 1.1)} ${f(w * 0.2)} ${f(y * 0.95)}` +
    `C${f(w * 0.4)} ${f(y * 1.05)} ${f(w * 0.82)} ${f(y * 0.98 * j())} ${f(w * 0.87)} ${f(y * 0.78)}` +
    `C${f(w * 1.05 * j())} ${f(y * 0.48)} ${f(w * 0.55)} ${f(y * 0.18)} 0 0Z`;
}

export const PINK = ["#ffc2d4", "#ff7fa6", "#e8336d", "#c4123f", "#8d0b31"];
export const RED = ["#ff8d8a", "#f04a56", "#d11a3c", "#a50e33", "#6f0626"];
export const GOLD = ["#ffe9a8", "#ffcf4a", "#f7a51c", "#d9730d", "#8f3c05"];
export const WHITE = ["#ffffff", "#ffe3ea", "#ffb6ca", "#f2719a", "#d43a6d"];

export function peony(seed: number, c = PINK): string {
  const r = rng(seed);
  let out = "";
  const ring = (n: number, len: number, w: number, fill: string, tip: string, off: number) => {
    for (let i = 0; i < n; i++) {
      const a = (360 / n) * i + off + (r() - 0.5) * 9, L = len * (0.94 + r() * 0.12), d = petal(L, w, r);
      out += `<g transform="rotate(${f(a)})"><path d="${d}" fill="${fill}"/>` +
        `<path d="${petal(L, w, r)}" fill="${tip}" transform="scale(.8 .72)"/>` +
        `<path d="M0 ${f(-L * 0.3)}Q${f(-w * 0.28)} ${f(-L * 0.6)} ${f(-w * 0.34)} ${f(-L * 0.84)}M0 ${f(-L * 0.3)}V${f(-L * 0.86)}M0 ${f(-L * 0.3)}Q${f(w * 0.28)} ${f(-L * 0.6)} ${f(w * 0.36)} ${f(-L * 0.84)}" fill="none" stroke="${fill}" stroke-width="1.6" stroke-linecap="round"/></g>`;
    }
  };
  ring(6, 97, 52, c[0], c[1], 0);
  ring(6, 78, 45, c[1], c[2], 29);
  ring(5, 60, 36, c[0], c[2], 10);
  ring(5, 43, 27, c[2], c[3], 40);
  ring(3, 27, 20, c[1], c[3], 15);
  ring(3, 16, 12, c[2], c[4], 70);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + r(), d = 4 + r() * 9;
    out += `<circle cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" r="2.6" fill="#ffc629"/>`;
  }
  return out;
}

export function leaf(len: number, w: number, dark: string, light: string): string {
  const y = -len;
  let veins = "";
  for (const t of [0.3, 0.48, 0.66]) veins += `M0 ${f(y * t)}L${f(-w * 0.62)} ${f(y * (t + 0.17))}M0 ${f(y * t)}L${f(w * 0.62)} ${f(y * (t + 0.17))}`;
  return `<path d="M0 0C${f(-w * 1.3)} ${f(y * 0.3)} ${f(-w)} ${f(y * 0.8)} 0 ${f(y)}C${f(w)} ${f(y * 0.8)} ${f(w * 1.3)} ${f(y * 0.3)} 0 0Z" fill="${dark}"/>` +
    `<path d="M0 0V${f(y * 0.92)}${veins}" fill="none" stroke="${light}" stroke-width="2.4" stroke-linecap="round"/>`;
}
