import { DurableObject, exports } from "cloudflare:workers";
import * as E from "../shared/engine";
import { AVATARS, BOTS, REACTIONS, type BotId, type ClientMsg, type Level, type ServerMsg } from "../shared/types";
import { category, judgeAnswer, pickCategory, seeded } from "./bank";

const IDLE_MS = 30 * 60_000;
type Tag = { id: string; tokens: number; at: number };

export class Room extends DurableObject {
  private s: E.State | null = null;
  private tokens: Record<string, string> = {};

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => {
      this.s = (await ctx.storage.get<E.State>("s")) ?? null;
      this.tokens = (await ctx.storage.get<Record<string, string>>("tokens")) ?? {};
    });
  }

  async create(code: string, date?: string): Promise<boolean> {
    if (this.s) return false;
    this.s = E.newRoom(code, date ? "daily" : "party", date);
    await this.save();
    return true;
  }
  exists() {
    return this.s !== null;
  }

  private engine(): E.Env {
    const s = this.s!;
    // The daily game plays the same prompts and fuses for everyone on that date.
    const rand = s.mode === "daily" ? seeded(`${s.date}:${s.round}:${s.used.length}:${s.phase}`) : Math.random;
    return {
      now: Date.now(), rand, category, judge: judgeAnswer,
      pick: (level, seen, round) =>
        s.mode === "daily" ? pickCategory((round % 3 === 0 ? 2 : 1) as Level, seen, seeded(`${s.date}#${round}`)) : pickCategory(level, seen, Math.random),
    };
  }

  private async save() {
    await this.ctx.storage.put({ s: this.s, tokens: this.tokens });
    const next = E.nextEvent(this.s!);
    await this.ctx.storage.setAlarm(next ?? Date.now() + IDLE_MS);
  }
  private send(ws: WebSocket, m: ServerMsg) {
    try { ws.send(JSON.stringify(m)); } catch { /* closing */ }
  }
  private who = (ws: WebSocket) => (ws.deserializeAttachment() as Tag | null)?.id;
  private broadcast(m?: ServerMsg, except?: WebSocket) {
    const room = m ? null : E.view(this.s!, { category });
    for (const ws of this.ctx.getWebSockets()) {
      const you = this.who(ws);
      if (you && ws !== except) this.send(ws, m ?? { t: "room", room: room!, you, now: Date.now() });
    }
  }
  private async commit() {
    await this.save();
    this.broadcast();
  }

  async alarm() {
    if (!this.s) return;
    const next = E.nextEvent(this.s);
    if (next === null) {
      if (this.ctx.getWebSockets().some((ws) => this.who(ws))) return void (await this.save());
      this.s = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    if (E.tick(this.s, this.engine())) {
      const s = this.s, me = s.players.find((p) => p.id === s.host);
      if (s.phase === "over" && s.mode === "daily" && me && !s.rank) s.rank = await exports.Daily.getByName(s.date!).record(me.points);
      await this.commit();
    } else await this.save();
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (!this.s) {
      this.send(server, { t: "error", code: "missing" });
      server.close(4004, "missing");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (!this.s || typeof raw !== "string" || raw.length > 600) return;
    let m: ClientMsg;
    try { m = JSON.parse(raw); } catch { return; }
    const s = this.s, id = this.who(ws);
    if (!id) return m.t === "join" ? this.join(ws, m) : undefined;

    const tag = ws.deserializeAttachment() as Tag, now = Date.now();
    tag.tokens = Math.min(20, tag.tokens + (now - tag.at) / 100) - 1;
    tag.at = now;
    ws.serializeAttachment(tag);
    if (tag.tokens < 0) return;

    const host = s.host === id, idle = s.phase === "lobby" || s.phase === "over", before = s.seq;
    switch (m.t) {
      case "typing":
        if (s.turn === id && s.phase === "play") this.broadcast({ t: "typing", by: id, text: String(m.text).slice(0, 40) }, ws);
        return;
      case "react":
        if (REACTIONS.includes(m.e)) this.broadcast({ t: "react", by: id, e: m.e });
        return;
      case "answer": E.answer(s, id, String(m.text), this.engine()); break;
      case "appeal": E.appeal(s, id); break;
      case "vote": {
        const word = E.vote(s, id, this.engine());
        // Words friends vote in are the best source of missing answers.
        if (word) console.log(JSON.stringify({ event: "voted_in", category: s.catId, word }));
        break;
      }
      case "set":
        if (!host || !idle || s.mode === "daily") return;
        if (m.level && [1, 2, 3].includes(m.level)) s.level = m.level;
        if (m.startPetals && [1, 2, 3].includes(m.startPetals)) s.startPetals = m.startPetals;
        s.seq++; s.fx = null;
        break;
      case "bot":
        if (!host || s.phase !== "lobby" || s.mode === "daily" || !(m.id in BOTS)) return;
        if (m.add) E.addBot(s, m.id);
        else E.removePlayer(s, `bot-${m.id}`, this.engine());
        break;
      case "start":
        if (!host || (s.mode === "daily" && s.phase === "over")) return;
        s.players = s.players.filter((p) => p.bot || p.connected);
        E.start(s, this.engine());
        break;
      case "lobby":
        if (host && s.mode === "party") E.toLobby(s);
        break;
    }
    if (s.seq !== before) await this.commit();
  }

  private async join(ws: WebSocket, m: Extract<ClientMsg, { t: "join" }>) {
    const s = this.s!;
    let token = String(m.token ?? ""), id = this.tokens[token];
    const first = !s.players.length;
    const known = id && s.players.find((p) => p.id === id);
    if (known) known.connected = true;
    else {
      const name = String(m.name).trim().slice(0, 12) || "?";
      const avatar = (AVATARS as readonly string[]).includes(m.avatar) ? m.avatar : AVATARS[0];
      id = crypto.randomUUID().slice(0, 8);
      token = crypto.randomUUID();
      if (s.mode === "daily" && s.host) return this.send(ws, { t: "error", code: "started" });
      if (!E.addPlayer(s, { id, name, avatar })) return this.send(ws, { t: "error", code: s.phase === "lobby" ? "full" : "started" });
      this.tokens[token] = id;
      if (s.mode === "daily") for (const b of Object.keys(BOTS) as BotId[]) E.addBot(s, b);
      else if (first) E.addBot(s, "dayi"); // Someone to play against while friends arrive.
    }
    if (!s.players.some((p) => p.id === s.host && p.connected)) s.host = id;
    ws.serializeAttachment({ id, tokens: 20, at: Date.now() } satisfies Tag);
    this.send(ws, { t: "welcome", id, token });
    s.seq++; s.fx = null;
    await this.commit();
  }

  async webSocketClose(ws: WebSocket) {
    const id = this.who(ws), s = this.s;
    if (!id || !s || this.ctx.getWebSockets().some((o) => o !== ws && this.who(o) === id)) return;
    const p = s.players.find((x) => x.id === id);
    if (!p) return;
    p.connected = false;
    if (s.host === id && s.mode === "party") s.host = s.players.find((x) => !x.bot && x.connected)?.id ?? id;
    if (s.appeal && s.appeal.by === id) s.appeal = null;
    s.seq++; s.fx = null;
    await this.commit();
  }
  webSocketError(ws: WebSocket) {
    return this.webSocketClose(ws);
  }
}
