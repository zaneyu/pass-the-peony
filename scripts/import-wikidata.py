"""Turn fetched Wikidata entities into content/wikidata.json, ranked by fame."""
import json, re, sys, math
ids, ents, chars, freq, out = (json.load(open(p)) if i < 4 else p for i, p in enumerate(sys.argv[1:6]))
langs = json.load(open(sys.argv[6]))  # {Qid: {lang: [...], land: [...]}} for films and TV
S = dict(zip(chars["t"], chars["s"])); simp = lambda s: "".join(S.get(c, c) for c in s)
han = re.compile(r"[\u4e00-\u9fff]")
SUFFIX = {"丹麦王国": "丹麦", "荷兰王国": "荷兰", "city": "市", "instrument": None}
EXTRA = {"country": [("台湾", ["taiwan"]), ("香港", ["hong kong", "hongkong", "hk"]), ("澳门", ["macau", "macao"]), ("巴勒斯坦", ["palestine"]), ("科索沃", ["kosovo"]), ("格陵兰", ["greenland"]), ("波多黎各", ["puerto rico"])]}
CHINESE = {"Q7850", "Q9192", "Q9186", "Q727694", "Q36778", "Q36495", "Q24841726", "Q13414913", "Q262828", "Q15913890"}
SINO = {"Q148", "Q8646", "Q865", "Q14773"}
FIX = {"丹麦王国": "丹麦", "荷兰王国": "荷兰", "大韩民国": "韩国", "本田技研工业": "本田", "铃木株式会社": "铃木", "中华民国": "台湾", "梅赛德斯-奔驰": "奔驰", "萨克斯管": "萨克斯"}
SKIP = {"陀螺", "耳机", "弦乐器", "打击乐器", "管乐器", "键盘乐器", "彭丽媛", "吴亦凡", "乐器", "麦克风", "扬声器", "多媒体", "江青", "AV"}
# Household names, most famous first. They lead the ranking, and fill what the Wikidata pull missed.
FAMOUS = {k: [w.split("/") for w in v.split()] for k, v in json.load(open("content/famous.json")).items()}
bare = lambda n: re.sub(r"[\W_]", "", n)
res = {}
for cat, lst in ids.items():
    rows = []
    for q in lst:
        e = ents.get(q)
        if not e: continue
        if cat in ("film", "tv"):  # drop foreign co-productions: Chinese must come first, or be spoken in a film from CN, HK or TW
            x = langs.get(q, {"lang": [], "land": []})
            sino = bool(x["land"]) and x["land"][0] in SINO
            if not (sino if not x["lang"] else x["lang"][0] in CHINESE or sino and CHINESE & set(x["lang"])): continue
        L, A = e["l"], e["a"]
        zh = [x for k in ("zh-hans", "zh-cn", "zh") if (x := L.get(k)) and han.search(x)]
        if not zh and e.get("zw"): zh = [e["zw"]]
        if not zh: continue
        clean = lambda x: re.sub(r"[（(].*?[)）]", "", simp(x)).strip()
        name = clean(zh[0])
        al = [clean(x) for k in ("zh-hans", "zh-cn", "zh", "zh-tw", "zh-hk", "zh-hant") for x in [L.get(k)] + A.get(k, []) if x and han.search(x)]
        al += [clean(e["zw"])] if e.get("zw") else []
        en = [L["en"]] if "en" in L else []
        en += [x for x in A.get("en", []) if re.fullmatch(r"[A-Za-z][\w .'&-]{1,30}", x)]
        for n in [name] + al:
            if cat == "city" and n.endswith("市") and len(n) > 2: al.append(n[:-1])
            if cat == "country": al += [re.sub(r"(民主|人民|联邦|伊斯兰|阿拉伯|联合)*(共和国|王国|联邦|合众国)$", "", n)]
            if cat == "university" and n.endswith("大学") and len(n) > 4: al.append(n[:-2])
        if cat == "city" and name.endswith("市") and len(name) > 2: name = name[:-1]
        if cat == "carbrand": name = re.sub(r"(汽车|公司)+$", "", name) or name
        if cat in ("singer", "actor") and not 2 <= len(name) <= 5: continue
        if name.startswith("中华人民共和国"): name = "中国"
        if name in SKIP: continue
        if name in FIX: al.append(name); name = FIX[name]
        f = max([freq.get(n, 0) for n in {name, *al}] + [0])
        k = {"singer": 0, "actor": 0, "film": 0, "tv": 0, "carbrand": 0}.get(cat, .35)  # names that double as everyday words
        rows.append((math.log(1 + e["n"]) + k * math.log(1 + f) * .4, name, [a for a in dict.fromkeys(al) if len(a) > 1 or cat == "element"][:10] + [x.lower() for x in dict.fromkeys(en)][:8]))
    rows.sort(key=lambda r: -r[0])
    items, seen = {}, {}
    for _, n, a in rows:  # "不能说的·秘密" and "不能说的秘密" are one film
        n = seen.setdefault(bare(n), n)
        items.setdefault(n, []).extend(x for x in a if x not in items.get(n, []))
    top = {}
    for n, *a in FAMOUS.get(cat, []):
        a = [x.replace("_", " ") for x in a]
        top[n] = a + [x for x in items.pop(seen.get(bare(n), n), []) if x not in a]
    items = [[n, a] for n, a in {**top, **items}.items()]
    have = {n for n, _ in items}
    items += [[n, a] for n, a in EXTRA.get(cat, []) if n not in have]
    if cat == "country":  # well-known places first despite not being in the sovereign-state list
        items = items[:12] + [x for x in items[12:] if x[0] in ("台湾", "香港", "澳门")] + [x for x in items[12:] if x[0] not in ("台湾", "香港", "澳门")]
    res[cat] = items
    print(cat, len(items), [n for n, _ in items[:22]])
json.dump(res, open(out, "w"), ensure_ascii=False, separators=(",", ":"))
