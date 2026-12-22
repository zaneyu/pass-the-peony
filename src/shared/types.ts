export type Phase = "lobby" | "ready" | "play" | "pop" | "over";
export type Level = 1 | 2 | 3;
export type Mode = "party" | "daily";
export type BotId = "dayi" | "erjiu" | "biaojie";

export interface Player {
  id: string;
  name: string;
  avatar: string;
  bot?: BotId;
  connected: boolean;
  petals: number;
  meter: number;
  passes: number;
  points: number;
  best?: { text: string; tier: number };
}
export interface UsedAnswer {
  text: string;
  py: string;
  en: string;
  tier: number;
  by: string;
}
export type Fx =
  | { k: "pass"; by: string; to: string; text: string; tier: number; gain: number; petal: boolean; fixed: boolean }
  | { k: "no"; by: string; text: string; why: "used" | "unknown" }
  | { k: "pop"; who: string; out: boolean; missed: { text: string; py: string; en: string; tier: number }[] }
  | { k: "over"; winner: string }
  | { k: "appeal"; by: string; text: string };

export interface RoomView {
  code: string;
  mode: Mode;
  date?: string;
  phase: Phase;
  host: string;
  players: Player[];
  level: Level;
  startPetals: number;
  round: number;
  turn: string | null;
  cat: { id: string; zh: string; en: string; input: "any" | "noPinyin" | "hanzi"; size: number } | null;
  used: UsedAnswer[];
  /** When the round began and the phase ends, server clock. The fuse itself is never sent. */
  roundAt: number;
  phaseEnds: number;
  appeal: { by: string; text: string; yes: string[]; need: number } | null;
  winner: string | null;
  seq: number;
  fx: Fx | null;
  /** Daily only, once finished. */
  rank?: { plays: number; beat: number };
}
export type ServerMsg =
  | { t: "room"; room: RoomView; you: string; now: number }
  | { t: "welcome"; id: string; token: string }
  | { t: "typing"; by: string; text: string }
  | { t: "react"; by: string; e: string }
  | { t: "error"; code: "full" | "started" | "missing" | "bad" };
export type ClientMsg =
  | { t: "join"; name: string; avatar: string; token?: string }
  | { t: "set"; level?: Level; startPetals?: number }
  | { t: "bot"; add: boolean; id: BotId }
  | { t: "start" }
  | { t: "answer"; text: string }
  | { t: "typing"; text: string }
  | { t: "appeal" }
  | { t: "vote" }
  | { t: "react"; e: string }
  | { t: "lobby" };

export const MAX_PLAYERS = 8;
export const TIER_POINTS = [10, 15, 30, 60, 100] as const;
export const METER = 300;
export const MAX_PETALS = 5;
export const REACTIONS = ["哈哈", "666", "绝了", "救命", "加油", "吃瓜"];
export const AVATARS = ["mug", "thermos", "cabbage", "cat", "tile", "bao", "orange", "slipper"] as const;
export const BOTS: Record<BotId, { zh: string; en: string }> = {
  dayi: { zh: "大姨", en: "Big Auntie" },
  erjiu: { zh: "二舅", en: "Second Uncle" },
  biaojie: { zh: "表姐", en: "Perfect Cousin" },
};
