import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientMsg, RoomView, ServerMsg } from "../shared/types";

export interface Live {
  room: RoomView | null;
  you: string;
  /** Add to Date.now() to get the server's clock. */
  skew: number;
  typing: { by: string; text: string } | null;
  reacts: { id: number; by: string; e: string }[];
  error: Extract<ServerMsg, { t: "error" }>["code"] | null;
  online: boolean;
  send: (m: ClientMsg) => void;
}

export function useRoom(code: string, me: { name: string; avatar: string } | null): Live {
  const [s, set] = useState<Omit<Live, "send">>({ room: null, you: "", skew: 0, typing: null, reacts: [], error: null, online: false });
  const sock = useRef<WebSocket | null>(null);
  const who = useRef(me);
  who.current = me;
  const ready = !!me;

  useEffect(() => {
    if (!ready) return;
    let stop = false, wait = 400, retry = 0, n = 0;
    const key = `seat:${code}`;
    const open = () => {
      clearTimeout(retry);
      if (stop || sock.current?.readyState === WebSocket.OPEN || sock.current?.readyState === WebSocket.CONNECTING) return;
      const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/rooms/${code}/ws`);
      sock.current = ws;
      ws.onopen = () => ws.send(JSON.stringify({ t: "join", ...who.current!, token: localStorage.getItem(key) ?? undefined } satisfies ClientMsg));
      ws.onmessage = (ev) => {
        if (ev.data === "pong") return;
        const m = JSON.parse(ev.data) as ServerMsg;
        if (m.t === "welcome") { wait = 400; localStorage.setItem(key, m.token); }
        else if (m.t === "room") set((o) => ({ ...o, room: m.room, you: m.you, skew: m.now - Date.now(), online: true, typing: m.room.turn === o.room?.turn && m.room.fx?.k !== "no" ? o.typing : null }));
        else if (m.t === "typing") set((o) => ({ ...o, typing: m }));
        else if (m.t === "react") {
          const id = ++n;
          set((o) => ({ ...o, reacts: [...o.reacts, { id, by: m.by, e: m.e }] }));
          setTimeout(() => set((o) => ({ ...o, reacts: o.reacts.filter((r) => r.id !== id) })), 1800);
        } else { if (m.code !== "bad") stop = true; set((o) => ({ ...o, error: m.code })); }
      };
      ws.onclose = () => {
        if (sock.current === ws) sock.current = null;
        if (stop) return;
        set((o) => ({ ...o, online: false }));
        retry = window.setTimeout(open, wait);
        wait = Math.min(wait * 2, 6000);
      };
    };
    open();
    const ping = setInterval(() => sock.current?.readyState === WebSocket.OPEN && sock.current.send("ping"), 25_000);
    const back = () => document.visibilityState === "visible" && open();
    document.addEventListener("visibilitychange", back);
    addEventListener("online", back);
    return () => {
      stop = true;
      clearTimeout(retry);
      clearInterval(ping);
      document.removeEventListener("visibilitychange", back);
      removeEventListener("online", back);
      sock.current?.close();
      sock.current = null;
    };
  }, [code, ready]);

  const send = useCallback((m: ClientMsg) => { if (sock.current?.readyState === WebSocket.OPEN) sock.current.send(JSON.stringify(m)); }, []);
  return { ...s, send };
}
