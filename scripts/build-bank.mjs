// Builds content/bank.json from the curated lists and the extracted open datasets.
import { readFileSync, writeFileSync } from "node:fs";
import { pinyin } from "pinyin-pro";

const at = (f) => new URL(`../content/${f}`, import.meta.url);
const src = JSON.parse(readFileSync(at("sources.json"), "utf8"));
const wd = JSON.parse(readFileSync(at("wikidata.json"), "utf8"));
const chars = JSON.parse(readFileSync(at("chars.json"), "utf8"));
const S = new Map([...chars.t].map((c, i) => [c, [...chars.s][i]]));
const simp = (s) => [...s].map((c) => S.get(c) ?? c).join("");
const HAN = /[\u4e00-\u9fff]/;
const py = (s) => (HAN.test(s) ? pinyin(s, { nonZh: "consecutive", toneSandhi: false }) : "");

/** Tier from rank: shares for small lists, absolute caps so huge lists keep a sensible "common" band. */
function tier(rank, n) {
  const cut = (share, cap) => rank < Math.min(Math.max(1, Math.round(n * share)), cap);
  return cut(0.22, 60) ? 0 : cut(0.48, 200) ? 1 : cut(0.76, 700) ? 2 : cut(0.94, 2500) ? 3 : 4;
}
const bank = [];
/** items: [hanzi, aliases, starred?, pinyin?] most common first. */
function add(id, lv, zh, en, items, input = "any", top = 4) {
  const seen = new Map(), out = [];
  for (const [w, al = [], star, p] of items) {
    const k = simp(w);
    if (seen.has(k)) { const e = seen.get(k); for (const a of al) if (!e[3].includes(a)) e[3].push(a); continue; }
    const e = [k, p ?? py(k), star ? 4 : -1, [...new Set(al.filter((a) => a && a !== k))]];
    seen.set(k, e);
    out.push(e);
  }
  const plain = out.filter((e) => e[2] < 0);
  plain.forEach((e, i) => (e[2] = Math.min(top, tier(i, plain.length))));
  if (bank.some((c) => c.id === id)) throw new Error(`${id} is used twice`);
  if (out.length < 30) throw new Error(`${id} has only ${out.length} answers`);
  bank.push({ id, lv, zh, en, input, a: out });
}

// Curated lists.
const authored = {};
for (const block of readFileSync(at("authored.txt"), "utf8").split(/^## /m).slice(1)) {
  const [head, ...rest] = block.split("\n");
  const [id, lv, zh, en] = head.split("|").map((x) => x.trim());
  // Entries are separated by a space that is followed by a new hanzi (or starred) answer.
  const items = rest.join(" ").trim().split(/ (?=\*?[\u4e00-\u9fff])|(?<=\S) (?=(?:T恤|uno|u盘|xo酱|oppo|vivo|tcl|qq|\*biangbiang)(?:\/|\s))/).map((t) => {
    const star = t.startsWith("*"), [w, ...al] = t.replace(/^\*/, "").trim().split("/");
    return [w, al, star];
  });
  authored[id] = items;
  add(id, Number(lv), zh, en, items, "any", 3); // only hand-starred answers are heirlooms
}
/** Interleave lists so each one's common answers stay near the top. */
const merge = (...ids) => {
  const L = ids.map((i) => authored[i].filter((x) => !x[2])), out = [];
  for (let r = 0; r < 1; r += 0.004) for (const l of L) out.push(...l.slice(Math.floor(r * l.length), Math.floor((r + 0.004) * l.length)));
  return [...out, ...ids.flatMap((i) => authored[i].filter((x) => x[2]))];
};
add("food", 1, "说出一种能吃的东西", "Name anything you can eat", merge("dish", "fruit", "snack", "breakfast", "veg", "dimsum", "noodles", "seafood", "hotpot", "grain", "mushroom"), "any", 3);
add("market", 1, "说出华人超市里能买到的东西", "Name something sold at a Chinese supermarket", merge("seasoning", "snack", "veg", "hotpot", "noodles", "drink", "fruit", "seafood", "grain", "mushroom"), "any", 3);

// Wikidata lists, ranked by how many Wikipedias cover the subject (and Chinese usage where known).
const WD = {
  country: [1, "说出一个国家或地区", "Name a country or region"],
  city: [2, "说出一个世界城市", "Name a city anywhere in the world"],
  sport: [1, "说出一种运动", "Name a sport"],
  instrument: [2, "说出一种乐器", "Name a musical instrument"],
  dog: [2, "说出一种狗", "Name a dog breed"],
  singer: [2, "说出一位华人歌手", "Name a Chinese-language singer"],
  actor: [2, "说出一位华人演员", "Name an actor from the Chinese-speaking world"],
  film: [2, "说出一部华语电影", "Name a Chinese-language film"],
  tv: [3, "说出一部华语电视剧或节目", "Name a Chinese-language TV show"],
  university: [2, "说出一所大学", "Name a university"],
  carbrand: [1, "说出一个汽车品牌", "Name a car brand"],
  airline: [2, "说出一家航空公司", "Name an airline"],
  element: [3, "说出一种化学元素", "Name a chemical element", "noPinyin"],
};
for (const [id, [lv, zh, en, input]] of Object.entries(WD)) if (wd[id]?.length) add(id, lv, zh, en, wd[id].map(([w, al]) => [w, al]), input);

// Words beginning with a given character.
const CRUDE = /vulgar|\(slang\)|sex|prostitut|penis|testic|vagina|rape|derog|whore|masturbat|porn|fart|excrement|feces|brothel|genital|syphilis|abortion|massacre|corpse/i;
const EN = { 大: "big", 小: "small", 老: "old", 火: "fire", 水: "water", 电: "electric", 手: "hand", 心: "heart", 花: "flower", 天: "sky", 开: "open", 打: "hit", 马: "horse", 牛: "ox", 红: "red", 白: "white" };
for (const [c, list] of Object.entries(src.words))
  if (list.length >= 80) add(`word-${EN[c]}`, "大小火水电手花天".includes(c) ? 1 : 2, `说出一个「${c}」字开头的词`, `Name a word starting with ${c} (${EN[c]})`, list.filter(([, , g]) => !CRUDE.test(g)).map(([w, , g]) => [w, [g.replace(/\(.*?\)/g, "").split(/[;,]/)[0].trim().toLowerCase()].filter((x) => /^[a-z][a-z ]{2,18}$/.test(x))]));

// Characters sharing a radical.
const RAD = { water: ["氵", "三点水", "the water radical"], wood: ["木", "木字旁", "the wood radical"], mouth: ["口", "口字旁", "the mouth radical"], woman: ["女", "女字旁", "the woman radical"], grass: ["艹", "草字头", "the grass radical"], speech: ["讠", "言字旁", "the speech radical"], person: ["亻", "单人旁", "the person radical"], hand: ["扌", "提手旁", "the hand radical"], heart: ["忄", "心字旁", "the heart radical"], fire: ["火", "火字旁", "the fire radical"], metal: ["钅", "金字旁", "the metal radical"], insect: ["虫", "虫字旁", "the insect radical"], foot: ["足", "足字旁", "the foot radical"], silk: ["纟", "绞丝旁", "the silk radical"] };
for (const [k, [r, name, en]] of Object.entries(RAD)) add(`rad-${k}`, 2, `写一个${name}（${r}）的字`, `Write a character with ${en} (${r})`, src.radicals[k].map(([c]) => [c]), "hanzi");

// Idioms.
const ID = {
  yi: [(w) => w[0] === "一", "说出一个「一」字开头的成语", "Name an idiom starting with 一"],
  animal: [(w) => /[虎龙马牛羊狗犬鸡猪蛇鼠兔猴鸟鱼狼狐鹤凤蚁蝉燕鹰象驴猫鸭鹿虫龟]/.test(w), "说出一个带动物的成语", "Name an idiom with an animal in it"],
  body: [(w) => /[手心头目眼口耳鼻舌齿面眉足背胸腹骨血肝胆肠]/.test(w), "说出一个带身体部位的成语", "Name an idiom with a body part in it"],
  number: [(w) => /[一二三四五六七八九十百千万两双]/.test(w), "说出一个带数字的成语", "Name an idiom with a number in it"],
  sky: [(w) => /[天地]/.test(w), "说出一个带「天」或「地」的成语", "Name an idiom containing 天 or 地"],
  nature: [(w) => /[风花雪月云雨雷电日星]/.test(w), "说出一个带天气或日月星的成语", "Name an idiom with weather, sun, moon or stars"],
  colour: [(w) => /[红黄蓝绿青黑白紫朱丹金银]/.test(w), "说出一个带颜色的成语", "Name an idiom with a colour in it"],
  person: [(w) => w.includes("人"), "说出一个带「人」的成语", "Name an idiom containing 人"],
  bu: [(w) => w.includes("不"), "说出一个带「不」的成语", "Name an idiom containing 不"],
};
for (const [k, [f, zh, en]] of Object.entries(ID)) add(`idiom-${k}`, k === "yi" || k === "animal" || k === "number" ? 2 : 3, zh, en, src.idioms.filter(([w]) => f(w)).map(([w, , p]) => [w, [], false, p.replace(/，/g, "")]));

// 飞花令: lines of classical verse containing a character.
for (const [c, en] of Object.entries({ 月: "moon", 花: "flower", 春: "spring", 山: "mountain", 风: "wind", 水: "water", 酒: "wine", 人: "person", 雪: "snow", 夜: "night" }))
  add(`verse-${en}`, 3, `飞花令：说一句带「${c}」的古诗`, `Quote a line of classical poetry containing ${c} (${en})`, src.poems.filter(([l]) => l.includes(c)).map(([l]) => [l]));

// Surnames: the common hundred in order, with the spellings the diaspora actually uses.
const ROM = "王 wong ong heng|李 lee lei|张 cheung chong teo cheong|刘 lau low liew|陈 chan tan chin ting|杨 yeung young yeo yong|黄 wong ng oei wee|赵 chiu chao teo|吴 ng goh wu|周 chow chou chew|徐 tsui hsu chee|孙 suen soon|马 mah|朱 chu choo|胡 woo oh wu|郭 kwok quek kuo|何 ho hor|林 lam lim lum|高 ko kou|罗 law lo loh|郑 cheng tay tang|梁 leung leong neo|谢 tse hsieh chia cheah|宋 sung soong|唐 tong tang thong|许 hui hsu koh khoo|邓 tang teng|冯 fung foong pang|韩 hon han|曹 cho tsao|曾 tsang chang chan zeng|彭 pang phang|肖 siu hsiao|蔡 choi tsai chua choy|潘 poon pun phua|田 tin tien|董 tung tong|袁 yuen yuan|于 yu|余 yu yee yue|叶 yip yeh yap ip|蒋 chiang cheung|杜 to doo toh|苏 so su soh|魏 ngai wei gwee|程 ching cheng|吕 lui lu loo|丁 ting ding|沈 shum shen sim|任 yam jen|姚 yiu yao|卢 lo lu loh|傅 fu foo poh|钟 chung cheong|姜 keung chiang geung|崔 chui tsui|谭 tam tan hum|廖 liu liao liew|范 fan hwan|汪 wong wang|陆 luk lu loke|金 kam chin kim|石 shek shih|戴 tai tye|贾 ka chia|韦 wai wei|夏 ha hsia|邱 yau chiu khoo|方 fong fang png|侯 hau hou|邹 chow tsou chau|熊 hung hsiung|孟 mang meng|秦 chun chin|白 pak pai peh|江 kong chiang kang|阎 yim yen|薛 sit hsueh see|尹 wan yin|段 tuen tuan|雷 lui lei looi|黎 lai|史 sze shih|龙 lung loong|陶 to tao|贺 ho hor|顾 ku koo|毛 mo mao|郝 kok hao|龚 kung|邵 shiu shao siu|万 man wan|钱 chin chien|严 yim yen giam|覃 tam chin|武 mo wu|戚 chik chi|莫 mok|孔 hung kung|向 heung hsiang|汤 tong tang|温 wan wen woon|康 hong kang|施 sze shih see|文 man wen boon|牛 ngau niu|樊 fan|葛 kot ko|邢 ying hsing|安 on an|齐 chai chi|易 yik i|乔 kiu chiao|伍 ng wu|庞 pong pang|颜 ngan yen gan|倪 ngai ni geh|庄 chong chuang chng|聂 nip nieh|章 cheung chang|鲁 lo lu|岳 ngok yueh|翟 chak chai|殷 yan yin|申 san shen|欧 au ou|耿 kang keng|关 kwan kuan|焦 chiu chiao|俞 yu|左 cho tso|柳 lau liu|甘 kam kan|祝 chuk chu|包 pao bao|宁 ning|尚 sheung shang|符 foo fu|舒 shu|阮 yuen juan nguyen|柯 or ko kua quah|纪 kei chi|梅 mui mei moy|童 tung|凌 ling|毕 pat pi|单 sin shan|裴 pui pei|霍 fok huo|涂 to tu|成 shing cheng|苗 miu miao|谷 kuk ku|盛 shing sheng|曲 kuk chu|翁 yung weng ang|冉 yim jan|骆 lok loh|蓝 lam lan nah|路 lo lu|游 yau yu|辛 san hsin|靳 kan chin|管 koon kuan|柴 chai|蒙 mung meng|鲍 pau pao|华 wah hua|喻 yu|祁 kei chi|蒲 po pu|房 fong fang|滕 tang teng|屈 wat chu|饶 yiu jao|解 hai hsieh|牟 mau mou|艾 ngai ai|尤 yau yu|阳 yeung yang|时 si shih|穆 muk mu|农 nung|司 sze|卓 cheuk cho toh|古 kwu ku|吉 kat chi|缪 miu mou|简 kan chien|车 che|项 hong hsiang|连 lin lien|芦 lo lu|麦 mak mai|褚 chu|娄 lau lou|窦 tau tou|戚 chik|岑 shum sum tsen|景 king ching|党 tong tang|宫 kung|费 fai fei|卜 puk pu|冷 lang leng|晏 an yen|席 chik hsi|卫 wai wei|米 mai mi|柏 pak pai|宗 chung tsung|瞿 kui chu|桂 kwai kuei|全 chuen chuan|佟 tung|应 ying|臧 tsong tsang|闵 man min|苟 kau kou|邬 wu|边 pin pien|卞 pin pien|姬 kei chi|师 sze shih|和 wo ho|仇 chau chiu|栾 luen luan|隋 chui sui|商 sheung shang|刁 tiu tiao|沙 sa sha|荣 wing jung yong|巫 mo wu|寇 kau kou|桑 song sang|郎 long lang|甄 yan chen|丛 chung tsung|仲 chung|虞 yu|敖 ngo ao|巩 kung|明 ming|佘 she|池 chi|查 cha zha|麻 ma|苑 yuen yuan|迟 chi|邝 kwong kuang fong|官 koon kuan|封 fung feng|谈 tam tan|匡 hong kuang|鞠 kuk chu|惠 wai hui|荆 king ching|乐 lok yue|冀 kei chi|郁 yuk yu|胥 sui hsu|南 nam nan|班 pan|储 chu|原 yuen yuan|栗 lut li|燕 yin yen|楚 cho chu|鄢 yin yen|劳 lo lao|谌 sham chen|奚 hai hsi|皮 pei pi|粟 suk su|冼 sin hsien|蔺 lun lin|楼 lau lou|盘 pun pan|满 mun man|闻 man wen|位 wai wei|厉 lai li|伊 yi|仝 tung|区 au ou";
const compound = "欧阳 au yeung/au-yeung/ouyang/auyeung|司马 sima/szema/sze ma|上官 shangguan/sheung kwun|诸葛 zhuge/chu kot|司徒 situ/szeto/seto|夏侯 xiahou|皇甫 huangfu|尉迟 yuchi|公孙 gongsun|慕容 murong|令狐 linghu|东方 dongfang|独孤 dugu|南宫 nangong|西门 ximen|端木 duanmu|轩辕 xuanyuan|长孙 zhangsun|宇文 yuwen|百里 baili|呼延 huyan|完颜 wanyan|拓跋 tuoba|东郭 dongguo|钟离 zhongli";
const common = ROM.split("|").map((x) => { const [c, ...r] = x.split(" "); return [c, r]; });
const have = new Set(common.map(([c]) => c));
add("surname", 1, "说出一个中国姓氏", "Name a Chinese surname", [
  ...common.slice(0, 60), ...compound.split("|").slice(0, 2).map((x) => [x.split(" ")[0], x.slice(3).split("/")]), ...common.slice(60),
  ...compound.split("|").slice(2).map((x) => [x.split(" ")[0], x.slice(3).split("/"), true]),
  ...src.surnames.filter((c) => !have.has(c)).map((c) => [c]),
]);
add("cncity", 2, "说出一个中国大陆的城市", "Name a city in mainland China", src.cities.map(([c]) => [c]));

writeFileSync(at("bank.json"), JSON.stringify(bank));
const n = bank.reduce((a, c) => a + c.a.length, 0);
console.log(`${bank.length} categories, ${n} answers, ${bank.reduce((a, c) => a + c.a.reduce((x, e) => x + 1 + e[3].length, 0), 0)} accepted spellings`);
for (const lv of [1, 2, 3]) console.log(`level ${lv}:`, bank.filter((c) => c.lv === lv).map((c) => `${c.id}(${c.a.length})`).join(" "));
