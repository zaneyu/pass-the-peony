# 花落谁家 / Pass the Peony

A bilingual party word game. Name something that fits, pass the flower, and don't be holding it when the drum stops.

**[Play it](https://pass-the-peony.zaneyu2005.workers.dev)**. Free, no sign-up, two to eight players, or you against the relatives.

![The home page](docs/home.jpg)

| The drum is about to stop | On a phone |
| --- | --- |
| ![A round in full bloom](docs/play.jpg) | ![A round on a phone](docs/phone.jpg) |

- Answer in simplified, traditional, pinyin, English, or the Cantonese spelling on the menu. One typo is forgiven.
- Rarer answers score more.
- Word not on the list? Appeal, and the table votes.
- Nobody can see the timer, and the server never sends it, so there's nothing to peek at.
- A daily game, the same for everyone, with a result you can share.

The idea is 击鼓传花, the banquet game, crossed with [Krillion's party mode](https://krillion.io/party). This is an independent project with its own code, art and word lists.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run bank     # rebuild content/bank.json after editing the lists
```

## Put up your own

You need a Cloudflare account; it is built to fit the free plan.

```bash
npx wrangler login
cp .env.example .env   # then set VITE_SITE to your address, for link previews
npm run deploy         # tests, builds and publishes
```

## Where things are

- `content/authored.txt`: hand-written answer lists. Start here when something is missing.
- `content/famous.json`: well-known films and shows that must be present.
- `src/shared/`: the rules and the answer matcher, with no network or browser code.
- `src/worker/`: one Durable Object per table, plus the daily game.
- `src/client/`: the screens, drawings and sound. All the art is drawn in code.
- `scripts/draw-quilt.mjs`: sews the two quilts.

Answers that friends vote in are logged as `voted_in`. Those logs are the list of what to add next.

## Licence

Code and art: [MIT](LICENSE).

Word lists: CC-CEDICT (CC BY-SA 4.0), Wikidata (CC0), and the MIT-licensed chinese-poetry, chinese-xinhua, THUOCL, jieba and OpenCC. `content/bank.json` and `content/sources.json` contain CC-CEDICT material, so they stay under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
