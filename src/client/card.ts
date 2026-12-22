import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Avatar, Peony } from "./art";

interface Card { avatar: string; name: string; title: string; verdict: string; by: string; stats: [string, string][]; url: string }
const W = 1080, H = 1440, DISPLAY = '"Bricolage Grotesque Variable", "WDXL Lubrifont SC", "WDXL Lubrifont TC", sans-serif', TEXT = '"Bricolage Grotesque Variable", "PingFang SC", "Noto Sans SC", sans-serif';

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const svg = (el: React.ReactElement) => load(`data:image/svg+xml,${encodeURIComponent(renderToStaticMarkup(el).replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"'))}`);

/** Break anywhere for Chinese, at spaces for English. */
function wrap(c: CanvasRenderingContext2D, s: string, max: number) {
  const parts = /[a-z]/i.test(s) ? s.split(/(?<= )/) : [...s], lines = [""];
  for (const p of parts) {
    if (c.measureText(lines.at(-1)! + p).width > max && lines.at(-1) && !/^[，。？！…]$/.test(p)) lines.push("");
    lines[lines.length - 1] += p;
  }
  return lines;
}

export async function shareCard(d: Card): Promise<Blob> {
  const all = `花落谁家花落誰家Pass the Peony${d.title}${d.verdict}${d.stats.flat().join("")}`;
  const [quilt, face, aunt, flower] = await Promise.all([load("/quilt.svg"), svg(createElement(Avatar, { id: d.avatar, mood: "happy" })), svg(createElement(Avatar, { id: "dayi", mood: "calm" })), svg(createElement(Peony, {})), document.fonts.load(`80px "WDXL Lubrifont SC"`, all), document.fonts.load(`80px "WDXL Lubrifont TC"`, all), document.fonts.load(`800 80px ${TEXT}`, "abc123"), document.fonts.load(`700 40px ${TEXT}`, "abc123")]);
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d")!;
  for (let y = -90; y < H; y += 720) for (let x = -180; x < W; x += 720) c.drawImage(quilt, x, y, 720, 720);
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string, lw = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
  box(90, 306, 900, 930, 70, "#06382f");
  box(90, 290, 900, 930, 70, "#f7faf8", "#1e3fae", 22);
  box(116, 316, 848, 878, 48, "transparent", "#1e3fae", 4);
  c.drawImage(flower, W / 2 - 215, 60, 430, 430);
  c.beginPath(); c.arc(W / 2, 275, 118, 0, 7); c.fillStyle = "#f7faf8"; c.fill(); c.strokeStyle = "#1e3fae"; c.lineWidth = 12; c.stroke();
  c.drawImage(face, W / 2 - 92, 183, 184, 184);
  c.textAlign = "center"; c.fillStyle = "#10213f";
  c.font = `700 38px ${TEXT}`; c.fillText(d.name, W / 2, 548);
  c.font = `800 88px ${DISPLAY}`; c.fillStyle = "#c4123f"; c.fillText(d.title, W / 2, 645, 800);
  c.fillStyle = "#10213f";
  const w = 800 / d.stats.length;
  d.stats.forEach(([k, v], i) => {
    const x = 140 + w * (i + 0.5);
    c.font = `600 30px ${TEXT}`; c.fillStyle = "#3b4d70"; c.fillText(k, x, 725);
    c.font = `800 72px ${DISPLAY}`; c.fillStyle = "#1e3fae"; c.fillText(v, x, 805, w - 24);
  });
  box(150, 862, 780, 270, 40, "#ffe3ea");
  c.drawImage(aunt, 170, 910, 200, 200);
  c.textAlign = "left"; c.fillStyle = "#8d0b31"; c.font = `600 30px ${TEXT}`; c.fillText(d.by, 395, 925);
  c.fillStyle = "#10213f"; c.font = `800 56px ${DISPLAY}`;
  wrap(c, d.verdict, 500).slice(0, 3).forEach((l, i) => c.fillText(l, 395, 990 + i * 58));
  c.textAlign = "center";
  box(120, 1254, 840, 146, 60, "#ffc629");
  c.fillStyle = "#10213f"; c.font = `800 56px ${DISPLAY}`; c.fillText("花落谁家 Pass the Peony", W / 2, 1324, 760);
  c.font = `600 32px ${TEXT}`; c.fillText(d.url, W / 2, 1372, 760);
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("canvas"))), "image/png"));
}
