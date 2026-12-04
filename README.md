# 平行宇宙 · 相遇模拟器

![CI](https://github.com/0x101008/multiverse/actions/workflows/ci.yml/badge.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Python](https://img.shields.io/badge/python-3.10%2B-3776ab.svg)
![No Dependencies](https://img.shields.io/badge/runtime%20deps-zero-success.svg)

<p align="center">
  <img src="docs/screen-home.png" alt="首页：输入两个人的坐标" width="880">
</p>

<p align="center">
  <img src="docs/screen-starmap.png" alt="推演结果：相遇概率与平行宇宙星图" width="880">
</p>

输入两个人的 MBTI、生日、性别与兴趣，引擎会推演无穷无尽的平行宇宙，计算他们相遇的概率，并允许你随机踏入其中一个宇宙，阅读独属于那个世界的故事。

> 🎇 一款科幻风格的浪漫互动网站：输入两个人的「坐标」，推演无数个平行宇宙中他们相遇的可能性，然后踏入其中一个世界，读一段由 AI 现场书写的相遇故事。

## 功能一览

- 推演 ∞ 个平行宇宙，给出相遇概率与「灵魂契合度」（概率以契合度为基准 ±25% 浮动）
- 可拖拽旋转、缩放、双击聚焦的 3D 银河星图，金色星点代表相遇的世界
- AI 现场创作故事（DeepSeek / OpenAI / 通义千问 / Kimi / 智谱 / 硅基流动 / OpenRouter 等），流式打字机直显
- 五维缘分雷达图、缘分档案（概率漂移区间）、缘分海报下载、故事收藏夹
- 双人协作分享链接、环境音效、全屏观星模式
- 内置 19 个场景的本地备选剧本，未配置 AI 或网络异常时自动回退

## 运行方式

方式一：双击项目根目录的 **`启动网站.bat`**，会自动启动服务器并打开浏览器（推荐，遇到「拒绝连接」时用它）。

方式二：直接双击打开 `index.html`（无需安装任何依赖，但不经过本地服务器，AI 功能会因 CORS 不可用）。

### 方式三：Docker（部署到服务器/群晖最省事）

```bash
git clone https://github.com/0x101008/multiverse.git
cd multiverse
docker compose up -d --build
# 访问 http://<服务器IP>:8787
```

想让「不填 Key 也能直接聊」，把服务端 Key 塞进环境变量（**推荐**，这样 Key 永远不进浏览器）：

```bash
cat > .env <<'ENV'
UNIVERSE_API_KEY=sk-your-key
ENV
docker compose up -d
```

`docker-compose.yml` 认的三个环境变量：

| 变量 | 作用 |
|---|---|
| `UNIVERSE_API_KEY` / `DEEPSEEK_API_KEY` | 服务端统一转发用的 Key；设置后网页里可以留空 |
| `UNIVERSE_EXTRA_HOSTS` | 额外允许的接口域名（逗号分隔），有自建反代时用 |
| `UNIVERSE_ALLOW_ANY_BASE` | 设为 `1` 关闭接口地址白名单校验（**不建议**，等于开放 SSRF） |

也可以不写 compose，直接 `PORT=8787 HOST=0.0.0.0 python server.py`。


方式三：在项目目录打开终端手动运行：

```bash
python server.py 8787
```

然后访问 `http://localhost:8787`。

## 项目结构

```text
multiverse/
├── index.html        # 页面结构
├── styles.css        # 科幻风格样式
├── server.py         # 本地静态服务器 + AI 转发接口（解决浏览器跨域）
├── 启动网站.bat      # Windows 一键启动
├── js/
│   ├── data.js       # MBTI / 星座 / 场景等数据
│   ├── engine.js     # 缘分算法与宇宙推演引擎
│   ├── prose.js      # 本地备选剧本
│   ├── ai.js         # 多供应商 AI 接入（流式）
│   ├── audio.js      # 环境音效（Web Audio 合成）
│   └── main.js       # 主程序与 3D 星图
└── README.md
```

## 技术栈

纯原生 HTML / CSS / JavaScript，无构建步骤；Python 标准库静态服务器；Web Audio 合成音效；Canvas 3D 透视星图。

## 数据与隐私

- 所有数据（AI 密钥、收藏、缘分档案）只保存在本机浏览器（localStorage）与本地进程中，不经过任何第三方。
- AI 密钥经本地 `server.py` 转发给所选供应商，不直接暴露给页面之外的网络。
- 本工具为娱乐向模拟，概率与契合度由程序算法生成，不代表任何现实结论。

## 玩法

1. 录入两位旅行者的坐标（称呼、MBTI、生日、性别、作息、兴趣、人生信条）。
2. 点击「启动宇宙引擎」——系统推演无穷无尽的平行宇宙，给出相遇概率与灵魂契合度。
3. 在「宇宙之海」中拖拽旋转星图、滚动缩放，点击任意金色的光点，或在「命定之选」（三个）中选择一个宇宙进入。
4. 也可以直接点击「随机进入其中一个宇宙」，让命运替你掷骰子。

## DeepSeek AI 文案

故事文案默认由 DeepSeek 现场生成，不再使用预设模板：

1. 点击页面右上角「AI 配置」，选择供应商（DeepSeek / OpenAI / 通义千问 / Moonshot Kimi / 智谱 GLM / 硅基流动 / OpenRouter / 自定义），填入对应 API Key。
2. 默认模型为 deepseek-v4-flash；如需其他模型，点击「从官网获取」拉取官方列表，或手动填写后保存并「测试连接」确认可用。
3. 之后进入任何一个宇宙，故事都会由所选 AI 根据两人的 MBTI、星座、兴趣、相遇场景与宇宙参数实时创作（流式输出，边生成边显示进度）。

说明：
- 所有供应商 API 都经本地转发服务器（`server.py`）中转，规避浏览器跨域限制；密钥只保存在本机浏览器与本地进程中，不会经过任何第三方。
- AI 功能必须通过「启动网站.bat」运行；直接双击 `index.html` 时无法转发请求，将使用本地备选文案。
- 未配置 Key 或网络异常时，会自动回退到本地备选故事（内置 19 个场景、数十段叙事模板），保证页面不会空白。

## 技术说明

- 纯原生 HTML / CSS / JavaScript，无构建步骤。
- 缘分算法：MBTI 配对（含经典黄金配对）、星座元素与生命数字、兴趣重合度、作息节律、信条共鸣，加权合成「灵魂契合度」。
- 相遇概率以灵魂契合度为基准（±0.25 浮动）：契合度越高，概率整体越高；同时每次推演会掷出一枚「宇宙运气」骰子，让结果在契合度附近自然浮动，不会永远固定在同一个数值。
- 每个宇宙由可复现的种子随机生成，故事由叙事模板组合而成，每次进入同一个宇宙会读到相同的故事。
- 背景为 Canvas 星海：闪烁的恒星、偶尔划过的流星与流动的星云。
- 宇宙之海是一张可交互的 3D 银河星图：中心棒状核球 + 宽旋臂 + 铺满盘面的场星，拖拽旋转视角（静止时不再自动旋转）、滚轮缩放、点击金色星点进入对应宇宙。
- 星图支持按钮缩放（＋/－）、复位视角（⌖）与缩放百分比指示。
- 推演宇宙约 4 秒，共 11 个步骤，配合粒子向心旋涡的科幻加载动画。
- 推演时有低频脉冲音效，进入宇宙时有星海白噪音，右上角可一键静音。
- 星图支持惯性拖拽（松手后滑行减速）、双击金色星点自动推近镜头后进入故事。
- 右上角「⛶」可进入全屏观星模式，隐藏所有面板只留银河；Esc 退出。
- 结果页新增「缘分维度」五维雷达图（MBTI / 星座 / 兴趣 / 作息 / 信条）。
- 结果页新增「缘分档案」：记录每次推演的概率，展示命运漂移区间与轨迹。
- 点击「生成缘分海报」可下载一张科幻风缘分卡片（概率 + 契合度 + 诗句）。
- 故事页可「☆ 收藏」，右上角收藏夹随时重读或删除。
- AI 故事改为流式打字机直显：标题与正文随生成过程逐字浮现，无需等待完成。
- 「双人协作」可生成分享链接：对方打开后自动载入你填好的信息，补全自己那半边即可共同推演。
- 细节优化：启动引擎防连点、AI 生成中途可安全切换/关闭（自动中断请求）、Esc 关闭故事、拖拽/滚轮可取消双击聚焦、所有图标按钮带无障碍标注、支持「减少动效」系统偏好。

## 关于转发服务的安全设计

`server.py` 不只是个静态服务器，它会把浏览器的请求转发给 AI 接口。这部分做了几件事：

- **接口地址白名单**：只允许 DeepSeek / OpenAI / 通义 / Kimi / 智谱 / 硅基流动 / OpenRouter / MiniMax / 火山方舟这些域名；解析后若指向 `127/8`、`10/8`、`172.16/12`、`192.168/16`、`169.254/16`、`::1`、`fc00::/7`、`fe80::/10`，一律拒绝——避免有人把你这台服务器当成打内网的跳板（SSRF）
- **请求体上限 2MB**，超限直接 413
- **Key 可以只留在服务端**：配了 `UNIVERSE_API_KEY` 后，浏览器提交空 Key 也能用，前端不会把 Key 存进 `localStorage`
- **只绑本机**：默认 `HOST=127.0.0.1`；要在局域网/公网访问请显式设置 `HOST`，并自己套一层带认证的反代

## 目录结构

```
.
├── index.html          # 单页应用外壳
├── styles.css          # 全部样式（科幻银河风）
├── js/
│   ├── main.js         # 页面装配与交互
│   ├── engine.js       # 宇宙推演引擎（概率 / 契合度 / 漂移区间）
│   ├── ai.js           # AI 客户端（非流式 + 流式 SSE）
│   ├── prose.js        # 提示词与文风
│   ├── data.js         # 场景、19 个本地备选剧本
│   └── audio.js        # 环境音效
├── server.py           # 静态托管 + /api/chat、/api/models、/api/health
├── Dockerfile / docker-compose.yml
└── pyproject.toml      # ruff 配置（运行期无第三方依赖）
```

## 开发

```bash
python -m compileall -q server.py     # 语法
ruff check .                          # 规范（pip install -r requirements-dev.txt）
for f in js/*.js; do node --check $f; done
python server.py 8787                 # 本地起服务
```

CI 会跑：Python 编译 + ruff、全部 JS 的 `node --check`、以及一轮冒烟测试（健康检查、首页 200、以及「把 `base` 指到内网必须被拒绝」这条 SSRF 断言）。

## 常见问题

**双击 `index.html` 后 AI 不工作？** 浏览器直连第三方接口会被 CORS 拦，用 `server.py`（或 Docker）访问 `http://localhost:8787`。

**提示「接口域名不在白名单内」？** 你用的是自建/中转接口，把它加到 `UNIVERSE_EXTRA_HOSTS`。

**故事是本地编的吗？** 没配 AI 或调用失败时会回退到内置的 19 个本地剧本，保证页面不空着。

**数据存在哪？** 全部在浏览器 `localStorage`（AI 配置、收藏夹），服务端不落库、不记日志到文件。
