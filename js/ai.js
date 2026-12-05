/* ================= DeepSeek AI 接入 =================
   浏览器不直接请求 DeepSeek（官方 API 不允许跨域），
   而是请求同源本地服务器的 /api/chat，由它转发。 */

const AI_CONFIG_KEY = "mve_ai_config_v1";
const AI_DEFAULTS = { key: "", provider: "deepseek", base: "https://api.deepseek.com", model: "deepseek-v4-flash" };
/* 旧版本的默认模型，用于本地已保存配置的平滑迁移 */
const PREV_DEFAULT_MODEL = "deepseek-chat";

/* 常见 OpenAI 兼容供应商 */
const AI_PROVIDERS = [
  { id: "deepseek", name: "DeepSeek", base: "https://api.deepseek.com", model: "deepseek-v4-flash", hint: "在 platform.deepseek.com 获取" },
  { id: "openai", name: "OpenAI", base: "https://api.openai.com/v1", model: "gpt-4o-mini", hint: "在 platform.openai.com 获取" },
  { id: "qwen", name: "通义千问", base: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus", hint: "在 bailian.console.aliyun.com 获取" },
  { id: "kimi", name: "Moonshot Kimi", base: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k", hint: "在 platform.moonshot.cn 获取" },
  { id: "glm", name: "智谱 GLM", base: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4-flash", hint: "在 open.bigmodel.cn 获取" },
  { id: "silicon", name: "硅基流动", base: "https://api.siliconflow.cn/v1", model: "deepseek-ai/DeepSeek-V3", hint: "在 cloud.siliconflow.cn 获取" },
  { id: "openrouter", name: "OpenRouter", base: "https://openrouter.ai/api/v1", model: "deepseek/deepseek-chat", hint: "在 openrouter.ai 获取" },
  { id: "custom", name: "自定义", base: "", model: "", hint: "任意 OpenAI 兼容接口" },
];

function providerInfo(id) {
  return AI_PROVIDERS.find((p) => p.id === id) || AI_PROVIDERS[0];
}

function loadAIConfig() {
  let cfg;
  try {
    cfg = Object.assign({}, AI_DEFAULTS, JSON.parse(localStorage.getItem(AI_CONFIG_KEY) || "{}"));
  } catch {
    cfg = { ...AI_DEFAULTS };
  }
  /* 旧默认模型自动升级为新默认 */
  if (cfg.provider === "deepseek" && cfg.model === PREV_DEFAULT_MODEL) {
    cfg.model = AI_DEFAULTS.model;
  }
  return cfg;
}

function saveAIConfig(cfg) {
  localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(cfg));
}

function hasAIKey() {
  return !!loadAIConfig().key.trim();
}

/* 静态托管（例如 GitHub Pages）时没有 /api 代理，就直接问上游；
   主流厂商（DeepSeek / OpenRouter 等）允许浏览器跨域，Key 只存在本机浏览器。 */
function isProxyMissing(res) {
  return !res || res.status === 404 || res.status === 405 || res.status === 501;
}

function directChatUrl(cfg) {
  const base = String(cfg.base || "").trim().replace(/\/+$/, "");
  return base + "/chat/completions";
}

async function postDirect(cfg, body, signal) {
  return fetch(directChatUrl(cfg), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + String(cfg.key || "").trim(),
    },
    body: JSON.stringify(body),
    signal,
  });
}

async function apiChat(messages, opts = {}) {
  const cfg = loadAIConfig();
  const payload = {
    key: cfg.key,
    base: cfg.base,
    model: cfg.model,
    messages,
    temperature: opts.temperature !== undefined ? opts.temperature : 1.1,
    max_tokens: opts.max_tokens || 1800,
  };
  let res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => null);
  if (isProxyMissing(res)) {
    res = await postDirect(cfg, {
      model: cfg.model,
      messages,
      temperature: payload.temperature,
      max_tokens: payload.max_tokens,
    });
  }
  let data = null;
  try { data = await res.json(); } catch { /* 非 JSON 响应 */ }
  if (!res.ok) {
    const detail = data?.detail ? `（${String(data.detail).slice(0, 160)}）` : "";
    throw new Error((data?.error || `HTTP ${res.status}`) + detail);
  }
  if (data?.error) throw new Error(String(data.error));
  return data;
}

/* 流式聊天：边接收边回调，明显降低等待感 */
async function apiChatStream(messages, onDelta, opts = {}) {
  const cfg = loadAIConfig();
  let res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: opts.signal,
    body: JSON.stringify({
      key: cfg.key,
      base: cfg.base,
      model: cfg.model,
      messages,
      temperature: opts.temperature !== undefined ? opts.temperature : 1.15,
      max_tokens: opts.max_tokens || 1600,
      stream: true,
    }),
  }).catch(() => null);
  if (isProxyMissing(res)) {
    res = await postDirect(
      cfg,
      {
        model: cfg.model,
        messages,
        temperature: opts.temperature !== undefined ? opts.temperature : 1.15,
        max_tokens: opts.max_tokens || 1600,
        stream: true,
      },
      opts.signal,
    );
  }
  if (!res.ok || !res.body) {
    let data = null;
    try { data = await res.json(); } catch { /* 非 JSON */ }
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  const processLine = (line) => {
    const t = line.trim();
    if (!t.startsWith("data:")) return;
    const payload = t.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    try {
      const json = JSON.parse(payload);
      const delta = json.choices?.[0]?.delta?.content || "";
      if (delta) {
        full += delta;
        onDelta && onDelta(delta, full);
      }
    } catch { /* 忽略无法解析的帧 */ }
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf("\n")) >= 0) {
      processLine(buffer.slice(0, idx));
      buffer = buffer.slice(idx + 1);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) processLine(buffer);
  return full;
}

function contentFrom(data) {
  return data?.choices?.[0]?.message?.content || "";
}

async function testDeepSeek() {
  const data = await apiChat([{ role: "user", content: "请只回复：连接成功" }], { temperature: 0, max_tokens: 8 });
  return contentFrom(data);
}

/* 从 DeepSeek 官网拉取可用模型列表 */
async function fetchDeepSeekModels() {
  const cfg = loadAIConfig();
  let res = await fetch("/api/models", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: cfg.key, base: cfg.base }),
  }).catch(() => null);
  if (isProxyMissing(res)) {
    const base = String(cfg.base || "").trim().replace(/\/+$/, "");
    const direct = await fetch(base + "/models", {
      headers: { Authorization: "Bearer " + String(cfg.key || "").trim() },
    });
    const listing = await direct.json().catch(() => null);
    if (!direct.ok || !listing) {
      throw new Error(
        (listing && listing.error && listing.error.message) || `HTTP ${direct.status}`,
      );
    }
    return (listing.data || []).map((m) => m.id).filter(Boolean);
  }
  let data = null;
  try { data = await res.json(); } catch { /* 非 JSON 响应 */ }
  if (!res.ok) {
    const detail = data?.detail ? `（${String(data.detail).slice(0, 140)}）` : "";
    throw new Error((data?.error || `HTTP ${res.status}`) + detail);
  }
  if (data?.error) throw new Error(String(data.error));
  return data.models || [];
}

/* 把 AI 返回的行式文本解析成结构化故事 */
function parseAIStory(text) {
  const cleaned = String(text || "").trim();
  if (cleaned.startsWith("{")) {
    /* 兼容旧的 JSON 输出 */
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    const obj = JSON.parse(cleaned.slice(start, end + 1));
    if (!obj.title || !Array.isArray(obj.paragraphs) || !obj.paragraphs.length) {
      throw new Error("AI 返回内容不完整");
    }
    return {
      title: String(obj.title),
      placeLine: obj.placeLine ? String(obj.placeLine) : "",
      paragraphs: obj.paragraphs.map(String),
      milestones: Array.isArray(obj.milestones)
        ? obj.milestones.map((m) => ({ time: String(m.time || ""), text: String(m.text || "") }))
        : [],
      poem: obj.poem ? String(obj.poem) : "",
    };
  }
  const story = { title: "", placeLine: "", paragraphs: [], milestones: [], poem: "" };
  for (const raw of cleaned.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("T:")) story.title = line.slice(2).trim();
    else if (line.startsWith("L:")) story.placeLine = line.slice(2).trim();
    else if (line.startsWith("P:")) story.paragraphs.push(line.slice(2).trim());
    else if (line.startsWith("M:")) {
      const body = line.slice(2).trim();
      const idx = body.indexOf("|");
      story.milestones.push({
        time: idx > 0 ? body.slice(0, idx).trim() : "",
        text: idx > 0 ? body.slice(idx + 1).trim() : body,
      });
    } else if (line.startsWith("O:")) story.poem = line.slice(2).trim();
  }
  if (!story.title || !story.paragraphs.length) throw new Error("AI 返回内容不完整");
  return story;
}

/* 流式部分解析：最后一行为正在输入中的段落 */
function parseAIStoryPartial(text) {
  const lines = String(text || "").split("\n");
  const story = { title: "", placeLine: "", paragraphs: [], milestones: [], poem: "", typing: "" };
  const feed = (line) => {
    if (!line) return;
    if (line.startsWith("T:")) story.title = line.slice(2).trim();
    else if (line.startsWith("L:")) story.placeLine = line.slice(2).trim();
    else if (line.startsWith("P:")) story.paragraphs.push(line.slice(2).trim());
    else if (line.startsWith("M:")) {
      const body = line.slice(2).trim();
      const idx = body.indexOf("|");
      story.milestones.push({
        time: idx > 0 ? body.slice(0, idx).trim() : "",
        text: idx > 0 ? body.slice(idx + 1).trim() : body,
      });
    } else if (line.startsWith("O:")) story.poem = line.slice(2).trim();
  };
  for (let i = 0; i < lines.length - 1; i++) feed(lines[i].trim());
  const last = lines[lines.length - 1] || "";
  if (last.startsWith("P:")) story.typing = last.slice(2);
  else feed(last.trim());
  return story;
}

const AI_STORY_SYSTEM = `你是一位当代中文科幻小说家，文笔自然、克制而有画面感，擅长从具体细节里写出人与人之间微妙的引力。你的任务：根据给定的两位旅行者数据与宇宙参数，创作一段独一无二的平行宇宙相遇故事。

输出格式（严格按此，不要 JSON、不要代码块、不要空行、不要任何多余文字）：
T:六到十二字的标题
L:一行时空坐标
P:第一段正文
P:第二段正文
P:第三段正文
P:第四段正文
M:初次相遇|内容
M:共同的冒险|内容
M:命运转折|内容
M:此刻|内容
O:一句命运诗句

要求：
- 每段 P 为一行，六十到一百一十字，段内不要换行。
- 行文多写具体的动作、光线、气味、声音等细节，少用抽象抒情；第一段直接进入画面，不要“在某个宇宙里/如果/也许”这类开场白。
- 避免“缘分”“命中注定”“灵魂共鸣”“宇宙都在为你们让路”等陈词滥调；不要提及“AI”“模板”“数据”等词；不要复述输入参数，而是把它们自然化进情节。
- 性别代词必须正确（她/他/TA），名字直接用给定称呼。`;

async function generateAIStoryStream(context, onDelta, signal) {
  const content = await apiChatStream(
    [
      { role: "system", content: AI_STORY_SYSTEM },
      { role: "user", content: JSON.stringify(context, null, 2) },
    ],
    onDelta,
    { temperature: 1.15, max_tokens: 1600, signal }
  );
  return parseAIStory(content);
}
