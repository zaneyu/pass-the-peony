import type { BotId, Fx, Player, RoomView } from "../shared/types";
import type { Copy } from "./i18n";

type Kind = "pop" | "me" | "easy" | "rare" | "no" | "used";
const LINES: Record<BotId, Record<Kind, Copy[]>> = {
  dayi: {
    pop: [["中文学校的钱白交了。", "All that money on Chinese school."], ["没事，吃点水果。", "Never mind. Have some fruit."], ["你表姐五岁就会了。", "Your cousin knew that at five."], ["是不是最近又熬夜了？", "Up late again, were you?"]],
    me: [["我刚刚在看锅！", "I was watching the stove!"], ["不算不算，我没听清。", "Doesn't count. I didn't hear."]],
    easy: [["就这？", "That's it?"], ["这个谁不会啊。", "Who doesn't know that one."], ["瘦了，多吃点再想。", "You're thin. Eat, then think."]],
    rare: [["哎哟，有出息了！", "Aiyo, look who's grown up!"], ["这孩子像我。", "Gets it from my side."], ["有对象了没？", "So, are you seeing anyone?"]],
    no: [["瞎说。", "Nonsense."], ["谁教你的？", "Who taught you that?"]],
    used: [["说过了！耳朵呢？", "Already said! Where are your ears?"]],
  },
  erjiu: {
    pop: [["来，喝一杯就想起来了。", "Have a drink. It'll come back to you."], ["不慌，二舅当年也这样。", "Relax. I was the same at your age."], ["这题出得不好。", "Bad question, that one."]],
    me: [["话到嘴边了！", "It was on the tip of my tongue!"], ["我让着你们的。", "I'm going easy on you."], ["烟灰掉手机上了。", "Dropped ash on my phone."]],
    easy: [["稳。", "Steady."], ["这也行？", "That counts?"]],
    rare: [["这个我也知道，没说而已。", "I knew that. Just didn't say it."], ["可以啊，来我公司上班。", "Not bad. Come work for me."]],
    no: [["听着像真的。", "Sounded real, though."], ["我看可以算。", "I'd allow it."]],
    used: [["刚说过，我都记得。", "Even I remember that one."]],
  },
  biaojie: {
    pop: [["没关系，重在参与。", "It's the taking part that counts."], ["需要我推荐几本书吗？", "Want me to recommend some books?"], ["我可以帮你补课。", "I could tutor you."]],
    me: [["这不在考试范围内。", "That wasn't on the syllabus."], ["别告诉我妈。", "Don't tell my mum."]],
    easy: [["嗯，基础题。", "Mm. The warm-up question."], ["也对吧。", "I suppose that's right."]],
    rare: [["……你查过？", "…did you look that up?"], ["还可以。我论文写过。", "Decent. I wrote a paper on it."]],
    no: [["建议查一下字典。", "There are dictionaries, you know."]],
    used: [["第二个说的不加分哦。", "No marks for copying."]],
  },
};

/** What a relative at the table says about the latest event. Same for everyone, since it keys off the event number. */
export function heckle(room: RoomView): { who: string; line: Copy } | null {
  const fx: Fx | null = room.fx;
  const bots = room.players.filter((p): p is Player & { bot: BotId } => !!p.bot);
  if (!fx || !bots.length) return null;
  const n = room.seq * 31 + room.round * 7;
  const other = (id: string) => { const l = bots.filter((b) => b.id !== id); return l[n % l.length]; };
  let who: (Player & { bot: BotId }) | undefined, kind: Kind;
  if (fx.k === "pop") {
    who = bots.find((b) => b.id === fx.who);
    kind = who ? "me" : "pop";
    who ??= other(fx.who);
  } else if (fx.k === "no") { who = other(fx.by); kind = fx.why === "used" ? "used" : "no"; }
  else if (fx.k === "pass" && !bots.some((b) => b.id === fx.by) && (fx.tier >= 3 || (fx.tier === 0 && n % 3 === 0))) { who = other(fx.by); kind = fx.tier >= 3 ? "rare" : "easy"; }
  else return null;
  if (!who) return null;
  const l = LINES[who.bot][kind];
  return { who: who.id, line: l[n % l.length] };
}

/** Big Auntie's summing-up on the result card. */
export function verdict(p: Player, won: boolean): Copy {
  const avg = p.passes ? p.points / p.passes : 0;
  if (!p.passes) return ["一个字没说，光顾着吃了。", "Didn't say a word. Just ate."];
  if (won && avg >= 28) return ["清华北大随便挑。", "Tsinghua or Peking. Take your pick."];
  if (won) return ["不错，红包给你包厚点。", "Good. Your red envelope just got thicker."];
  if (avg >= 28) return ["肚子里有货，就是嘴慢。", "Knows plenty. Slow to spit it out."];
  if (p.passes >= 6) return ["中文学校没白上。", "Chinese school was worth it after all."];
  if (p.passes >= 3) return ["听得懂，不太会说。", "Understands everything, says very little."];
  return ["回去把动画片换成中文的。", "Switch your cartoons to Chinese."];
}
