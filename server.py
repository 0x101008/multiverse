# -*- coding: utf-8 -*-
"""平行宇宙 · 相遇模拟器 本地服务器

同时负责：
1. 托管静态站点（index.html / css / js）
2. 提供 /api/chat 接口，把浏览器的请求转发给 DeepSeek（解决浏览器 CORS 限制）

用法：python server.py [端口]   （默认 8787）
"""

import json
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
DEFAULT_BASE = "https://api.deepseek.com"


class UniverseServer(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path == "/api/health":
            self._json({"ok": True, "service": "universe-encounter-engine"})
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

    def _chat(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            data = json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            self._json({"error": "请求体不是合法 JSON"}, 400)
            return

        key = (data.get("key") or "").strip()
        base = (data.get("base") or DEFAULT_BASE).strip().rstrip("/")
        model = (data.get("model") or "deepseek-chat").strip()
        messages = data.get("messages")

        if not key:
            self._json({"error": "缺少 DeepSeek API Key"}, 400)
            return
        if not isinstance(messages, list) or not messages:
            self._json({"error": "缺少 messages"}, 400)
            return
        if not (base.startswith("http://") or base.startswith("https://")):
            self._json({"error": "接口地址必须以 http:// 或 https:// 开头"}, 400)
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
            length = int(self.headers.get("Content-Length", 0))
            data = json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            self._json({"error": "请求体不是合法 JSON"}, 400)
            return

        key = (data.get("key") or "").strip()
        base = (data.get("base") or DEFAULT_BASE).strip().rstrip("/")
        if not key:
            self._json({"error": "缺少 DeepSeek API Key"}, 400)
            return
        if not (base.startswith("http://") or base.startswith("https://")):
            self._json({"error": "接口地址必须以 http:// 或 https:// 开头"}, 400)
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
    print(f"  打开： http://localhost:{PORT}")
    print(f"  AI 转发： http://localhost:{PORT}/api/chat")
    print("  关闭本窗口即可停止服务器。")
    print("=" * 52)
    ThreadingHTTPServer(("127.0.0.1", PORT), UniverseServer).serve_forever()
