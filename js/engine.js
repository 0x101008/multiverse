/* ================= 缘分引擎 ================= */

/* 可复现的伪随机数（mulberry32） */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function getZodiac(month, day) {
  const bounds = [
    [1, 20, "水瓶"], [2, 19, "双鱼"], [3, 21, "白羊"], [4, 20, "金牛"],
    [5, 21, "双子"], [6, 22, "巨蟹"], [7, 23, "狮子"], [8, 23, "处女"],
    [9, 23, "天秤"], [10, 24, "天蝎"], [11, 23, "射手"], [12, 22, "摩羯"],
  ];
  for (const [m, d, sign] of bounds) {
    if ((month === m && day >= d) || (month === m % 12 + 1 && day < d)) return sign;
  }
  return "摩羯";
}

function lifePath(dateStr) {
  if (!dateStr) return 0;
  let sum = dateStr.replace(/-/g, "").split("").reduce((s, c) => s + Number(c), 0);
  while (sum > 9 && sum !== 11 && sum !== 22 && sum !== 33) {
    sum = String(sum).split("").reduce((s, c) => s + Number(c), 0);
  }
  return sum;
}

/* MBTI 契合度：字母频段 + 黄金配对 + 阴影配对修正 */
function mbtiScore(typeA, typeB) {
  let s = 0.5;
  const axes = [
    [0, "EI", 0.09], [1, "NS", 0.16], [2, "TF", 0.12], [3, "PJ", 0.09],
  ];
  for (const [idx, , w] of axes) {
    if (typeA[idx] === typeB[idx]) s += w;
    else s += w * 0.45;
  }
  const keyA = [typeA, typeB].sort().join("-");
  if (GOLDEN_PAIRS.some(p => [p.join("-"), p.slice().reverse().join("-")].includes(keyA))) {
    s += 0.14;
  }
  /* 完全相反的影子配对：意外的张力 */
  if (typeA[0] !== typeB[0] && typeA[1] !== typeB[1] && typeA[2] !== typeB[2] && typeA[3] !== typeB[3]) {
    s += 0.06;
  }
  return clamp01(s);
}

function zodiacScore(dateA, dateB) {
  const d1 = dateA ? new Date(dateA) : null;
  const d2 = dateB ? new Date(dateB) : null;
  if (!d1 || !d2) return 0.55;
  const z1 = getZodiac(d1.getMonth() + 1, d1.getDate());
  const z2 = getZodiac(d2.getMonth() + 1, d2.getDate());
  const elemScore = ELEMENT_HARMONY[ZODIAC_INFO[z1].element][ZODIAC_INFO[z2].element];
  let life = 0.5;
  const lp1 = lifePath(dateA), lp2 = lifePath(dateB);
  if (lp1 && lp2) {
    if (lp1 === lp2) life = 0.92;
    else if ([10, 11, 13, 16].includes(lp1 + lp2)) life = 0.86;
    else life = 0.55;
  }
  return clamp01(elemScore * 0.62 + life * 0.38);
}

function interestScore(aInts, bInts) {
  const setA = new Set(aInts), setB = new Set(bInts);
  if (!setA.size || !setB.size) return 0.5;
  const inter = [...setA].filter(x => setB.has(x)).length;
  const union = new Set([...setA, ...setB]).size;
  const jaccard = inter / union;
  return clamp01(0.35 + jaccard * 0.65);
}

function rhythmScore(rhA, rhB) {
  if (!rhA || !rhB) return 0.55;
  if (rhA === rhB) return 0.9;
  if ((rhA === "晨光型" && rhB === "夜幕型") || (rhA === "夜幕型" && rhB === "晨光型")) return 0.32;
  return 0.68;
}

function beliefScore(belA, belB) {
  if (!belA || !belB) return 0.5;
  const a = new Set(belA.trim()), b = new Set(belB.trim());
  let shared = 0;
  for (const ch of a) if (b.has(ch) && /[\u4e00-\u9fa5]/.test(ch)) shared++;
  const denom = Math.max(1, Math.min(a.size, b.size));
  return clamp01(0.45 + (shared / denom) * 0.55);
}

/* 灵魂共振度 0-100 */
function soulScore(p1, p2) {
  const parts = {
    mbti: mbtiScore(p1.mbti, p2.mbti),
    star: zodiacScore(p1.birth, p2.birth),
    interest: interestScore(p1.interests, p2.interests),
    rhythm: rhythmScore(p1.rhythm, p2.rhythm),
    belief: beliefScore(p1.belief, p2.belief),
  };
  const weights = { mbti: 0.3, star: 0.18, interest: 0.26, rhythm: 0.12, belief: 0.14 };
  const total = Object.keys(weights).reduce((s, k) => s + parts[k] * weights[k], 0);
  return { value: Math.round(clamp01(total) * 100), parts };
}

/* 宇宙推演 */
function simulateUniverses(p1, p2, count) {
  const seedStr = `${p1.name}|${p1.birth}|${p1.mbti}|${p2.name}|${p2.birth}|${p2.mbti}|${Date.now()}`;
  const rng = mulberry32(hashString(seedStr));
  const soul = soulScore(p1, p2);
  const soulN = soul.value / 100;
  /* 本轮「宇宙运气」：在灵魂契合度两侧浮动 ±0.25，既相关又有随机感 */
  const fate = (rng() - 0.5) * 0.5;
  const runP = clamp01(soulN + fate);
  const now = new Date().getFullYear();
  const universes = [];

  for (let i = 0; i < count; i++) {
    const scene = pick(rng, SCENES);
    const yearOffset = Math.floor(rng() * 56) - 8; // 过去 8 年 ~ 未来 47 年
    const year = now + yearOffset;
    const luck = 0.25 + rng() * 0.75;
    const noise = (rng() - 0.5) * 0.1;
    /* 相遇概率 = 灵魂契合度基准 + 本轮运气 + 单宇宙微扰 */
    const overlap = clamp01(runP + noise);
    const met = rng() < overlap;
    const twist = pick(rng, TWISTS);
    const strength = Math.round(clamp01(soulN * 0.4 + luck * 0.35 + overlap * 0.25) * 100);
    universes.push({
      id: i,
      code: `U-${String(1000 + i)}`,
      year,
      place: pick(rng, scene.seed),
      scene: scene.id,
      sceneName: scene.name,
      echo: scene.echo,
      luck: Math.round(luck * 100),
      overlap: Math.round(overlap * 100),
      strength,
      met,
      twist,
      age: clamp01(soulN * 0.5 + rng() * 0.5),
    });
  }
  return { universes, soul, seedStr, count };
}

/* 命运扭结：让每个宇宙都有一枚独一无二的因果偏转 */
const TWISTS = [
  "一枚被算错的航班号",
  "一本借书卡上重叠的名字",
  "一场忽然降临的停电",
  "一条被误发的短信",
  "一个迟到了七分钟的电话",
  "一颗提前三秒划过的流星",
  "一杯被拿错的咖啡",
  "一场临时改签的车票",
  "一次被取消的航班",
  "一只横穿马路的猫",
  "一场只有他们记得的日出",
  "一扇修了三年忽然修好的电梯",
  "一封寄错地址的信",
  "一个共享了同一副耳机的雨天",
];
