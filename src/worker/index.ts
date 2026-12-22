import { exports } from "cloudflare:workers";
import { usedFrom } from "../shared/engine";
import { category, judgeAnswer } from "./bank";
export { Room } from "./room";
export { Daily } from "./daily";

const LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
const newCode = () => [...crypto.getRandomValues(new Uint8Array(4))].map((b) => LETTERS[b % LETTERS.length]).join("");
const DAY = 86_400_000;
const TASTERS = ["dimsum", "family", "surname"];

/** A player's own calendar date, if it's one that some timezone is on right now. */
function localDate(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d\d-\d\d$/.test(v)) return null;
  return Math.abs(Date.parse(v) + DAY / 2 - Date.now()) <= 1.5 * DAY ? v : null;
}

export default {
  async fetch(req): Promise<Response> {
    const { pathname, searchParams } = new URL(req.url);
    if (pathname === "/api/rooms" && req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as { mode?: string; date?: string };
      const date = body.mode === "daily" ? localDate(body.date) : undefined;
      if (date === null) return Response.json({ error: "date" }, { status: 400 });
      for (let i = 0; i < 6; i++) {
        const code = newCode();
        if (await exports.Room.getByName(code).create(code, date)) return Response.json({ code });
      }
      return Response.json({ error: "busy" }, { status: 503 });
    }
    // The home page's "try a word" box.
    if (pathname === "/api/try") {
      const id = searchParams.get("c") ?? "";
      if (!TASTERS.includes(id)) return Response.json({ error: "category" }, { status: 400 });
      const cat = category(id), v = judgeAnswer(cat, (searchParams.get("q") ?? "").slice(0, 40), new Set());
      return Response.json(v.ok ? usedFrom(cat, v.i, "") : null);
    }
    const m = pathname.match(/^\/api\/rooms\/([A-Z]{4})(\/ws)?$/);
    if (m) {
      const room = exports.Room.getByName(m[1]);
      if (m[2]) return room.fetch(req);
      return Response.json({ exists: await room.exists() });
    }
    return Response.json({ error: "not found" }, { status: 404 });
  },
} satisfies ExportedHandler;
