#!/usr/bin/env python3
"""
Vishtuti model server (OpenAI-compatible /v1) for NASVEN Cowork.

Serves the self-trained Vishtuti LlamaForCausalLM (~262 MB safetensors,
bf16, 12 layers, hidden 768) on CPU: no GPU needed, low RAM.

Endpoints:
  GET  /health
  GET  /v1/models
  POST /v1/chat/completions   (stream=true supported, SSE)

Deploy: installs from the model zip via GitHub Actions
(.github/workflows/deploy-vishtuti.yml); the service runs behind Caddy
with VISHTUTI_TOKEN as the bearer key.

Env:
  VISHTUTI_MODEL_DIR   directory with config.json + model.safetensors
  VISHTUTI_PORT        default 8090
  VISHTUTI_TOKEN       optional bearer token (Cowork sends it as api key)
  VISHTUTI_MAX_TOKENS  generation cap, default 256
"""

import json
import os
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL_DIR = os.environ.get("VISHTUTI_MODEL_DIR", "/opt/vishtuti/model")
PORT = int(os.environ.get("VISHTUTI_PORT", "8090"))
TOKEN = os.environ.get("VISHTUTI_TOKEN", "")
MAX_NEW = int(os.environ.get("VISHTUTI_MAX_TOKENS", "256"))
MODEL_ID = "vishtuti-v1.2-vach"

print(f"[vishtuti] loading {MODEL_DIR} on CPU…", flush=True)
_t0 = time.time()
_tokenizer = AutoTokenizer.from_pretrained(MODEL_DIR)
_model = AutoModelForCausalLM.from_pretrained(
    MODEL_DIR, torch_dtype=torch.float32, low_cpu_mem_usage=True
)
_model.eval()
print(f"[vishtuti] ready in {time.time() - _t0:.1f}s", flush=True)
_lock = threading.Lock()


def _generate(messages, max_tokens, temperature):
    """Plain completion over a rendered chat transcript (no chat template in
    this checkpoint: tokens are joined with newlines and the model continues)."""
    parts = []
    for m in messages:
        role = m.get("role", "user")
        text = m.get("content", "")
        if isinstance(text, list):
            text = " ".join(
                str(b.get("text", "")) for b in text if isinstance(b, dict) and b.get("type") == "text"
            )
        parts.append(f"{role}: {text}")
    prompt = "\n".join(parts) + "\nassistant:"
    inputs = _tokenizer(prompt, return_tensors="pt", truncation=True, max_length=768)
    with _lock, torch.no_grad():
        out = _model.generate(
            **inputs,
            max_new_tokens=max(1, min(int(max_tokens or MAX_NEW), 512)),
            do_sample=float(temperature or 0) > 0,
            temperature=max(float(temperature or 0), 0.01),
            pad_token_id=_tokenizer.pad_token_id or _tokenizer.eos_token_id,
        )
    gen = out[0][inputs["input_ids"].shape[1]:]
    return _tokenizer.decode(gen, skip_special_tokens=True).strip()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # keep server logs quiet
        print(f"[vishtuti] {fmt % args}", flush=True)

    def _auth_ok(self):
        if not TOKEN:
            return True
        return self.headers.get("Authorization", "") == f"Bearer {TOKEN}"

    def _json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            return self._json(200, {"status": "ok", "model": MODEL_ID})
        if self.path == "/v1/models":
            if not self._auth_ok():
                return self._json(401, {"error": {"message": "unauthorized"}})
            return self._json(200, {"object": "list", "data": [{"id": MODEL_ID, "object": "model"}]})
        self._json(404, {"error": {"message": "not found"}})

    def do_POST(self):
        if self.path != "/v1/chat/completions":
            return self._json(404, {"error": {"message": "not found"}})
        if not self._auth_ok():
            return self._json(401, {"error": {"message": "unauthorized"}})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(length) or b"{}")
            messages = data.get("messages") or []
            text = _generate(messages, data.get("max_tokens"), data.get("temperature"))
            now = int(time.time())
            base = {
                "id": f"chatcmpl-{uuid.uuid4().hex[:24]}",
                "object": "chat.completion",
                "created": now,
                "model": data.get("model") or MODEL_ID,
            }
            if data.get("stream"):
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Connection", "keep-alive")
                self.end_headers()

                def chunk(delta, finish=None):
                    payload = {
                        **base,
                        "object": "chat.completion.chunk",
                        "choices": [{"index": 0, "delta": delta, "finish_reason": finish}],
                    }
                    self.wfile.write(f"data: {json.dumps(payload, ensure_ascii=False)}\n\n".encode())
                    self.wfile.flush()

                chunk({"role": "assistant", "content": ""})
                for piece in text.split(" ") if text else []:
                    chunk({"content": piece + " "})
                chunk({}, "stop")
                self.wfile.write(b"data: [DONE]\n\n")
                self.wfile.flush()
                return
            return self._json(200, {
                **base,
                "choices": [{"index": 0, "message": {"role": "assistant", "content": text}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
            })
        except Exception as exc:  # never leak internals to the client
            print(f"[vishtuti] ERROR {type(exc).__name__}", flush=True)
            self._json(500, {"error": {"message": "generation failed"}})


if __name__ == "__main__":
    print(f"[vishtuti] serving on :{PORT} (auth={'on' if TOKEN else 'off'})", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
