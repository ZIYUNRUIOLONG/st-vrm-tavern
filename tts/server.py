#!/usr/bin/env python3
"""本机语音服务（OpenAI 兼容），两套引擎：

  POST /v1/audio/speech  {"input":"…","voice":"zh-CN-XiaoxiaoNeural|piper:zh_CN-huayan-medium","speed":1.0,"mode":"auto|dialogue|all"}
  GET  /v1/audio/voices
  GET  /info
  GET  /tts?text=…&voice=…&mode=…

引擎：
  edge   —— 微软 edge-tts，联网，mp3，几十个中文音色
  piper  —— 本地离线，wav，音色 = /root/workspace/piper-voices 下的 *.onnx

mode：
  auto（默认）—— 文本里有「」台词就只念台词，没有就整段念
  dialogue    —— 只念「」里的台词
  all         —— 整段照念（含旁白）
"""
import asyncio
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8777
PIPER_DIR = os.environ.get("PIPER_DIR", "/root/workspace/piper-voices")
DEFAULT_MODE = os.environ.get("TTS_MODE", "auto")
DEFAULT_ENGINE = os.environ.get("TTS_ENGINE", "edge")
LOG = "/root/workspace/local-tts/server.log"

VOICES = [
    ("zh-CN-XiaoxiaoNeural", "晓晓 · 女声 · 温柔"),
    ("zh-CN-XiaoyiNeural", "晓伊 · 女声 · 活泼"),
    ("zh-CN-YunxiNeural", "云希 · 男声 · 少年"),
    ("zh-CN-YunjianNeural", "云健 · 男声 · 成熟"),
    ("zh-CN-liaoning-XiaobeiNeural", "晓北 · 女声 · 东北口音"),
    ("zh-CN-shaanxi-XiaoniNeural", "晓妮 · 女声 · 陕西口音"),
]

DIALOGUE = re.compile(r"[「『“](.+?)[」』”]", re.S)
SPEAKER = re.compile(r"^\s*[^：:\n]{1,14}[：:]\s*")
SPEECH_ONLY = re.compile(r"[“\"](.+?)[”\"]", re.S)


def piper_voices():
    out = []
    if os.path.isdir(PIPER_DIR):
        for f in sorted(os.listdir(PIPER_DIR)):
            if f.endswith(".onnx"):
                out.append((f"piper:{f[:-5]}", f"{f[:-5]} · 离线"))
    return out


def extract_dialogue(text):
    """只留台词：引号里的内容，去掉「露比：」这种说话人前缀。"""
    lines = []
    for m in DIALOGUE.finditer(text):
        s = SPEAKER.sub("", m.group(1)).strip()
        s = s.strip("（）() ")
        if s:
            lines.append(s)
    if not lines:
        for m in SPEECH_ONLY.finditer(text):
            s = m.group(1).strip()
            if len(s) > 1 and "：" not in s[:6]:
                lines.append(s)
    return "\n".join(lines).strip()


def apply_mode(text, mode):
    mode = (mode or DEFAULT_MODE).lower()
    if mode == "all":
        return text
    d = extract_dialogue(text)
    if mode == "dialogue":
        return d
    return d or text  # auto


def synth_edge(text, voice, rate="+0%"):
    import edge_tts

    async def run():
        tts = edge_tts.Communicate(text, voice, rate=rate)
        buf = bytearray()
        async for chunk in tts.stream():
            if chunk["type"] == "audio":
                buf += chunk["data"]
        return bytes(buf)

    return asyncio.run(run())


def synth_piper(text, voice):
    name = voice.split(":", 1)[1] if ":" in voice else voice
    model = os.path.join(PIPER_DIR, name if name.endswith(".onnx") else f"{name}.onnx")
    if not os.path.exists(model):
        raise RuntimeError(f"piper voice not found: {name}")
    fd, out = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    try:
        p = subprocess.run(
            [sys.executable, "-m", "piper", "--model", model, "--output_file", out],
            input=text.encode(), capture_output=True, timeout=180, cwd=PIPER_DIR,
        )
        data = open(out, "rb").read()
        if not data:
            raise RuntimeError(p.stderr.decode()[-200:])
        return data
    finally:
        try:
            os.unlink(out)
        except Exception:
            pass


def synth(text, voice, rate="+0%"):
    """返回 (bytes, content-type)。"""
    if voice.startswith("piper:") or DEFAULT_ENGINE == "piper":
        return synth_piper(text, voice), "audio/wav"
    return synth_edge(text, voice, rate), "audio/mpeg"


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        try:
            with open(LOG, "a") as f:
                f.write(fmt % args + "\n")
        except Exception:
            pass

    def _send(self, code, body, ctype):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def _voices(self):
        return [{"id": i, "name": n} for i, n in (VOICES + piper_voices())]

    def do_OPTIONS(self):
        # 浏览器跨域预检（页面在 8799，TTS 在 8777）
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type,Authorization")
        self.send_header("Access-Control-Max-Age", "86400")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path in ("/v1/models", "/models"):
            body = json.dumps({"object": "list", "data": [{"id": "tts-1", "object": "model"}, {"id": "tts-1-hd", "object": "model"}]}).encode()
            return self._send(200, body, "application/json")
        if u.path in ("/v1/audio/voices", "/voices"):
            return self._send(200, json.dumps({"voices": self._voices()}, ensure_ascii=False).encode(), "application/json")
        if u.path == "/info":
            return self._send(200, json.dumps({
                "engine": DEFAULT_ENGINE, "mode": DEFAULT_MODE,
                "edge": len(VOICES), "piper": len(piper_voices()),
            }, ensure_ascii=False).encode(), "application/json")
        if u.path == "/tts":
            q = urllib.parse.parse_qs(u.query)
            text = (q.get("text") or q.get("input") or [""])[0]
            voice = (q.get("voice") or [VOICES[0][0]])[0]
            mode = (q.get("mode") or [DEFAULT_MODE])[0]
            if not text.strip():
                return self._send(400, b"missing text", "text/plain")
            try:
                audio, ctype = synth(apply_mode(text, mode), voice)
                return self._send(200, audio, ctype)
            except Exception as e:
                return self._send(500, str(e).encode(), "text/plain")
        self._send(404, b"not found", "text/plain")

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length") or 0)
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            payload = {}
        if u.path not in ("/v1/audio/speech", "/audio/speech"):
            return self._send(404, b"not found", "text/plain")
        text = payload.get("input") or payload.get("text") or ""
        voice = payload.get("voice") or VOICES[0][0]
        mode = payload.get("mode") or DEFAULT_MODE
        speed = payload.get("speed")
        rate = "+0%"
        if isinstance(speed, (int, float)) and speed > 0:
            rate = f"{round((speed - 1) * 100):+d}%"
        if not str(text).strip():
            return self._send(400, b"missing input", "text/plain")
        try:
            spoken = apply_mode(str(text), mode)
            if not spoken.strip():
                return self._send(400, b"no dialogue to speak", "text/plain")
            audio, ctype = synth(spoken, voice, rate)
            return self._send(200, audio, ctype)
        except Exception as e:
            return self._send(502, f"tts failed: {e}".encode(), "text/plain")


def main():
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"local-tts on http://127.0.0.1:{PORT}/v1  engine={DEFAULT_ENGINE} mode={DEFAULT_MODE} "
          f"edge={len(VOICES)} piper={len(piper_voices())}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
