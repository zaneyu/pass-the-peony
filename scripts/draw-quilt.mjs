// Draws the seamless 东北大花布 tiles the whole site sits on (a cool one, and a hot one for when the drum speeds up), plus the favicon.
import { writeFileSync } from "node:fs";
import { leaf, peony, petal, GOLD, PINK, RED, rng, WHITE } from "../src/client/flower.ts";

const T = 720, D = 180;
const COOL = { ground: "#07594a", a: PINK, b: RED, c: WHITE, l: ["#0f8a63", "#7fe0b2"], m: ["#053a31", "#1c9a75"], berry: "#8fb4ff", puff: "#bfffe3", dip: "#02231d" };
const HOT = { ground: "#b80f35", a: PINK, b: GOLD, c: WHITE, l: ["#0b6b50", "#5fce9a"], m: ["#7d0626", "#e0405f"], berry: "#ffd75e", puff: "#ffd0c2", dip: "#4a0013" };

// Diagonal quilting: each diamond is a stuffed pillow, lit from the top and sewn down along its edges.
const quilting = (p) => {
  let pads = "", seams = "";
  for (let y = -D / 2; y <= T; y += D / 2) for (let x = (y / (D / 2)) % 2 ? 0 : -D / 2; x <= T; x += D) pads += `<use href="#pad" x="${x}" y="${y}"/>`;
  for (let k = -T; k <= T; k += D) seams += `M${k} 0L${k + T} ${T}M${k + T} 0L${k} ${T}`;
  return { defs: `<radialGradient id="g" cx=".42" cy=".3" r=".62"><stop offset="0" stop-color="${p.puff}" stop-opacity=".3"/><stop offset=".45" stop-color="${p.puff}" stop-opacity=".05"/><stop offset=".72" stop-color="${p.dip}" stop-opacity=".08"/><stop offset="1" stop-color="${p.dip}" stop-opacity=".5"/></radialGradient><path id="pad" d="M0 ${-D / 2}L${D / 2} 0 0 ${D / 2} ${-D / 2} 0Z" fill="url(#g)"/>`,
    body: `${pads}<path d="${seams}" fill="none" stroke="${p.dip}" stroke-opacity=".42" stroke-width="4"/><path d="${seams}" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="2.2" stroke-dasharray="9 7.97"/>` };
};

function quilt(p) {
  const r = rng(11);
  const bud = `<g>${leaf(46, 15, ...p.l)}<path d="${petal(34, 15, r)}" fill="${p.a[1]}"/><path d="${petal(27, 9, r)}" fill="${p.a[2]}"/></g>`;
  const spray = `<path d="M0 0C10-30-6-54 6-84" fill="none" stroke="${p.l[1]}" stroke-width="3"/>` +
    [[6, -84], [-9, -62], [15, -56], [-4, -36], [14, -28]].map(([x, y]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle r="5" cx="0" cy="-6" fill="${p.berry}" transform="rotate(${a})"/>`).join("")}<circle r="3.4" fill="#ffc629"/></g>`).join("");
  const q = quilting(p);
  const defs = `<defs><g id="a">${peony(3, p.a)}</g><g id="b">${peony(8, p.b)}</g><g id="c">${peony(5, p.c)}</g>` +
    `<g id="l">${leaf(120, 32, ...p.l)}</g><g id="m">${leaf(104, 28, ...p.m)}</g><g id="u">${bud}</g><g id="s">${spray}</g>${q.defs}</defs>`;
  let body = "";
  for (const [s, x, y, k, a] of place) for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
    const R = 200 * k;
    if (x + dx > -R && x + dx < T + R && y + dy > -R && y + dy < T + R) body += `<use href="#${s}" transform="translate(${x + dx} ${y + dy}) rotate(${a}) scale(${k})"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}" viewBox="0 0 ${T} ${T}">${defs}<rect width="${T}" height="${T}" fill="${p.ground}"/>${body}${q.body}</svg>`;
}

// [symbol, x, y, scale, rotation]; foliage first so the blooms sit on top.
const place = [
  ["m", 150, 170, 1.95, -60], ["l", 150, 170, 2.07, 100], ["m", 150, 170, 1.83, 165], ["l", 150, 170, 1.83, -10],
  ["l", 520, 330, 2.07, 40], ["m", 520, 330, 2.07, -45], ["l", 520, 330, 1.95, -110], ["m", 520, 330, 1.83, 150],
  ["l", 210, 560, 1.95, 70], ["m", 210, 560, 1.95, -100], ["l", 210, 560, 1.71, 190], ["m", 210, 560, 1.71, 20],
  ["m", 560, 660, 1.59, 90], ["l", 560, 660, 1.59, -60], ["l", 430, 80, 1.34, 60], ["m", 430, 80, 1.34, -70],
  ["s", 330, 330, 1, -20], ["s", 660, 150, 1, 25], ["s", 380, 690, 1, 10], ["s", 20, 400, 1, 200], ["u", 350, 205, 1.1, 130], ["u", 45, 640, 1.1, -30], ["u", 690, 510, 1.1, 40],
  ["a", 150, 170, 1.32, 0], ["b", 520, 330, 1.4, 20], ["c", 210, 560, 1.15, 10], ["a", 560, 660, 0.82, 50], ["c", 430, 80, 0.62, 30], ["b", 20, 400, 0.6, 15],
];
writeFileSync(new URL("../public/quilt.svg", import.meta.url), quilt(COOL));
writeFileSync(new URL("../public/quilt-hot.svg", import.meta.url), quilt(HOT));
writeFileSync(new URL("../public/favicon.svg", import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-104 -104 208 208">${peony(3, PINK)}</svg>`);
