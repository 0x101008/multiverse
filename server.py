# -*- coding: utf-8 -*-
"""平行宇宙 · 相遇模拟器 本地服务器

同时负责：
1. 托管静态站点（index.html / css / js）
2. 提供 /api/chat 接口，把浏览器的请求转发给 DeepSeek（解决浏览器 CORS 限制）

用法：python server.py [端口]   （默认 8787）
"""

import ipaddress
import json
import os
import socket
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT") or (sys.argv[1] if len(sys.argv) > 1 else 8787))
HOST = os.environ.get("HOST", "127.0.0.1")
DEFAULT_BASE = "https://api.deepseek.com"

# 服务端密钥：配了它，浏览器就不用再把 Key 存在 localStorage 里
SERVER_KEY = (os.environ.get("UNIVERSE_API_KEY") or os.environ.get("DEEPSEEK_API_KEY") or "").strip()

# 允许转发的接口域名白名单（防止本服务被当成 SSRF 跳板去打内网）
ALLOWED_HOSTS = {
    "api.deepseek.com",
    "api.openai.com",
    "dashscope.aliyuncs.com",
    "api.moonshot.cn",
    "open.bigmodel.cn",
    "api.siliconflow.cn",
    "openrouter.ai",
    "api.minimax.chat",
    "ark.cn-beijing.volces.com",
}
ALLOW_ANY_BASE = os.environ.get("UNIVERSE_ALLOW_ANY_BASE") == "1"
MAX_BODY = 2 * 1024 * 1024  # 2MB，够放很长的对话历史

PRIVATE_NETS = [
    ipaddress.ip_network(n)
    for n in ("127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "169.254.0.0/16", "::1/128", "fc00::/7", "fe80::/10")
]


def check_base(base: str):
    """校验接口地址：协议、白名单、私网地址，返回 (ok, 错误信息)。"""
    parts = urlsplit(base)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        return False, "接口地址必须以 http:// 或 https:// 开头"
    if ALLOW_ANY_BASE:
        return True, ""
    host = parts.hostname.lower()
    if host in ALLOWED_HOSTS:
        return True, ""
    # 允许自建反代：显式配置 UNIVERSE_EXTRA_HOSTS=host1,host2
    extra = {h.strip().lower() for h in os.environ.get("UNIVERSE_EXTRA_HOSTS", "").split(",") if h.strip()}
    if host in extra:
        return True, ""
    # 其余情况先看是不是私网/本机地址，是就直接拒绝（防 SSRF）
    try:
        infos = socket.getaddrinfo(host, parts.port or (443 if parts.scheme == "https" else 80))
        for info in infos:
            ip = ipaddress.ip_address(info[4][0])
            if any(ip in net for net in PRIVATE_NETS):
                return False, "出于安全考虑，不允许把请求转发到内网或本机地址"
    except (socket.gaierror, ValueError):
        return False, "无法解析接口地址：" + host
    return False, (
        "接口域名不在白名单内：" + host + "。如确认可信，启动时设置 "
        "UNIVERSE_EXTRA_HOSTS=" + host + "，或用 UNIVERSE_ALLOW_ANY_BASE=1 关闭校验"
    )


class UniverseServer(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path == "/api/health":
            self._json({
                "ok": True,
                "service": "universe-encounter-engine",
                "server_key": bool(SERVER_KEY),
                "allow_any_base": ALLOW_ANY_BASE,
            })
        else:
            super().do_GET()

    def do_POST(self):
        if self.path == "/api/chat":
            self._chat()
        elif self.path == "/api/models":
            self._models()
        else:
            self.send_error(404)

    def _json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_body(self):
        """读取并限制请求体大小，超限抛 ValueError。"""
        length = int(self.headers.get("Content-Length", 0) or 0)
        if length > MAX_BODY:
            raise ValueError("请求体过大（上限 2MB）")
        return self.rfile.read(length) if length else b"{}"

    def _chat(self):
        try:
            raw = self._read_body()
            data = json.loads(raw or b"{}")
        except ValueError as err:
            self._json({"error": str(err)}, 413)
            return
        except Exception:
            self._json({"error": "请求体不是合法 JSON"}, 400)
            return

        key = (data.get("key") or "").strip() or SERVER_KEY
        base = (data.get("base") or DEFAULT_BASE).strip().rstrip("/")
        model = (data.get("model") or "deepseek-chat").strip()
        messages = data.get("messages")

        if not key:
            self._json({"error": "缺少 API Key（也可以在启动服务器时设置 UNIVERSE_API_KEY 环境变量）"}, 400)
            return
        if not isinstance(messages, list) or not messages:
            self._json({"error": "缺少 messages"}, 400)
            return
        ok, why = check_base(base)
        if not ok:
            self._json({"error": why}, 400)
            return

        payload = {
            "model": model,
            "messages": messages,
            "temperature": data.get("temperature", 1.1),
            "max_tokens": data.get("max_tokens", 1600),
            "stream": bool(data.get("stream")),
        }
        req = Request(
            base + "/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer " + key,
            },
            method="POST",
        )
        try:
            resp = urlopen(req, timeout=300)
        except HTTPError as err:
            detail = ""
            try:
                detail = err.read().decode("utf-8", "replace")[:600]
            except Exception:
                pass
            self._json({"error": "DeepSeek HTTP " + str(err.code), "detail": detail}, err.code)
            return
        except (URLError, OSError) as err:
            self._json({"error": "转发失败：" + str(err)}, 502)
            return

        if payload["stream"]:
            """流式输出：原样转发 SSE 事件，让浏览器能边接收边显示进度。"""
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("X-Accel-Buffering", "no")
            self.end_headers()
            try:
                while True:
                    chunk = resp.read(4096)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                pass
            finally:
                resp.close()
        else:
            self._json(json.loads(resp.read().decode("utf-8")))

    def _models(self):
        """把 GET {base}/models 转发给 DeepSeek 官网，返回可用模型列表。"""
        try:
            data = json.loads(self._read_body() or b"{}")
        except ValueError as err:
            self._json({"error": str(err)}, 413)
            return
        except Exception:
            self._json({"error": "请求体不是合法 JSON"}, 400)
            return

        key = (data.get("key") or "").strip() or SERVER_KEY
        base = (data.get("base") or DEFAULT_BASE).strip().rstrip("/")
        if not key:
            self._json({"error": "缺少 API Key（也可以在启动服务器时设置 UNIVERSE_API_KEY 环境变量）"}, 400)
            return
        ok, why = check_base(base)
        if not ok:
            self._json({"error": why}, 400)
            return

        req = Request(
            base + "/models",
            headers={
                "Authorization": "Bearer " + key,
                "Accept": "application/json",
            },
            method="GET",
        )
        try:
            with urlopen(req, timeout=60) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            models = [
                m.get("id")
                for m in (payload.get("data") or [])
                if isinstance(m, dict) and m.get("id")
            ]
            self._json({"models": models})
        except HTTPError as err:
            detail = ""
            try:
                detail = err.read().decode("utf-8", "replace")[:400]
            except Exception:
                pass
            self._json({"error": "DeepSeek HTTP " + str(err.code), "detail": detail}, err.code)
        except (URLError, OSError) as err:
            self._json({"error": "转发失败：" + str(err)}, 502)

    def log_message(self, fmt, *args):
        sys.stdout.write("[universe-server] " + (fmt % args) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    print("=" * 52)
    print("  平行宇宙 · 相遇模拟器 服务器运行中")
    print(f"  打开： http://{'localhost' if HOST in ('127.0.0.1', '0.0.0.0') else HOST}:{PORT}")
    print(f"  监听： {HOST}:{PORT}" + ("（服务端已内置 API Key，浏览器无需再填）" if SERVER_KEY else ""))
    print(f"  AI 转发： http://localhost:{PORT}/api/chat")
    print("  关闭本窗口即可停止服务器。")
    print("=" * 52)
    ThreadingHTTPServer(("127.0.0.1", PORT), UniverseServer).serve_forever()
