let ctx: AudioContext | null = null;
let muted = localStorage.getItem("muted") === "1";
export const isMuted = () => muted;
export function setMuted(m: boolean) { muted = m; localStorage.setItem("muted", m ? "1" : "0"); }
/** Browsers only allow sound after a tap, so call this from one. */
export function wake() { ctx ??= new AudioContext(); if (ctx.state === "suspended") void ctx.resume(); }

function tone(type: OscillatorType, from: number, to: number, len: number, vol: number, at = 0) {
  if (!ctx || muted || ctx.state !== "running") return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len * 0.6);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + len);
}
export const drum = (accent: boolean) => { tone("sine", accent ? 170 : 130, 48, 0.28, accent ? 0.5 : 0.32); tone("triangle", 420, 180, 0.05, 0.12); };
export const clack = (tier: number) => { tone("square", 900 + tier * 90, 500, 0.07, 0.07); if (tier >= 2) [0, 4, 7, 12].slice(0, tier).forEach((s, i) => tone("triangle", 587 * 2 ** (s / 12), 587 * 2 ** (s / 12), 0.35, 0.14, 0.06 + i * 0.07)); };
export const nope = () => tone("sawtooth", 170, 110, 0.18, 0.08);
export const gong = () => [1, 1.48, 2.09, 2.71, 3.42, 4.1].forEach((m, i) => tone("sine", 92 * m, 88 * m, 2.6 - i * 0.32, 0.3 / (i + 1)));
export const yourTurn = () => { tone("triangle", 784, 784, 0.16, 0.16); tone("triangle", 1047, 1047, 0.26, 0.16, 0.1); };
