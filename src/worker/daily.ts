import { DurableObject } from "cloudflare:workers";

/** One per calendar date: a histogram of finished daily scores. */
export class Daily extends DurableObject {
  async record(score: number): Promise<{ plays: number; beat: number }> {
    const h = (await this.ctx.storage.get<Record<number, number>>("h")) ?? {};
    let plays = 0, below = 0;
    for (const [s, n] of Object.entries(h)) {
      plays += n;
      if (Number(s) < score) below += n;
    }
    h[score] = (h[score] ?? 0) + 1;
    await this.ctx.storage.put("h", h);
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 7 * 86_400_000);
    return { plays, beat: plays ? Math.round((below / plays) * 100) : 0 };
  }
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
