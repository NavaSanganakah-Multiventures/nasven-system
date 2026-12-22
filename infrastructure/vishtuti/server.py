#!/usr/bin/env python3
"""
Vishtuti model server (OpenAI-compatible /v1) for NASVEN Cowork.

Serves every installed Vishtuti checkpoint (self-trained LlamaForCausalLM,
~125-131M params, bf16) from one CPU-only process. Model directory layout
(written by deploy-vishtuti.yml, versioned and never overwritten):

  /opt/vishtuti/models/<version>/          immutable checkpoint dirs
  /opt/vishtuti/models/current            -> the newest deployed version

The model id in a request (`model`) is matched against the directory name
(e.g. "v6.0-pure") or a prefix ("vach"); the newest match wins. Cowork's
default alias ("master"), empty id, and "current" always follow the `current`
symlink so promotions and rollbacks apply immediately. Requests load a model
lazily and keep a bounded LRU cache.

Endpoints:
  GET  /health
  GET  /v1/models
  POST /v1/chat/completions   (stream=true supported, SSE)

Env:
  VISHTUTI_MODELS_DIR  default /opt/vishtuti/models (or VISHTUTI_MODEL_DIR)
  VISHTUTI_PORT        default 2025
  VISHTUTI_TOKEN       optional bearer token (Cowork sends it as api key)
  VISHTUTI_MAX_TOKENS  generation cap, default 256
"""

from collections import OrderedDict
import hmac
import json
import os
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer, TextIteratorStreamer

# CPU tuning: use every core, and keep the checkpoint in bf16 (the dtype it
# was trained in) so the 262 MB weights need ~half the RAM and math is faster.
torch.set_num_threads(max(2, os.cpu_count() or 4))
try:
    torch.set_num_interop_threads(1)
except Exception:
    pass

MODELS_DIR = os.environ.get("VISHTUTI_MODELS_DIR") or os.environ.get(
    "VISHTUTI_MODEL_DIR", "/opt/vishtuti/models"
)
PORT = int(os.environ.get("VISHTUTI_PORT", "2025"))
TOKEN = os.environ.get("VISHTUTI_TOKEN", "")
MAX_NEW = int(os.environ.get("VISHTUTI_MAX_TOKENS", "128"))
REPETITION_PENALTY = max(1.0, float(os.environ.get("VISHTUTI_REPETITION_PENALTY", "1.15")))
NO_REPEAT_NGRAM = max(0, int(os.environ.get("VISHTUTI_NO_REPEAT_NGRAM", "3")))
MAX_LOADED = 3

# ---- model discovery -------------------------------------------------------
_dir_cache = (None, None, [])  # (dir_mtime_ns, current_target, [(ver, path)])
_dir_cache_lock = threading.Lock()


def _current_target():
    try:
        return os.path.basename(os.path.realpath(os.path.join(MODELS_DIR, "current")))
    except OSError:
        return ""


def _version_dirs():
    """[(version, abs_path)] of real checkpoint dirs, cached until MODELS_DIR
    mtime or the `current` symlink target changes."""
    global _dir_cache
    try:
        mtime = os.stat(MODELS_DIR).st_mtime_ns
    except FileNotFoundError:
        return []
    target = _current_target()
    with _dir_cache_lock:
        if _dir_cache[0] == mtime and _dir_cache[1] == target:
            return _dir_cache[2]
    out = {}
    try:
        for name in sorted(os.listdir(MODELS_DIR)):
            if name.startswith("."):
                continue
            path = os.path.join(MODELS_DIR, name)
            real = os.path.realpath(path)
            if os.path.isfile(os.path.join(real, "config.json")):
                out[os.path.basename(real)] = real
    except FileNotFoundError:
        return []
    items = sorted(out.items(), key=lambda kv: os.path.getmtime(kv[1]))
    with _dir_cache_lock:
        _dir_cache = (mtime, target, items)
    return items


def resolve_model_id(requested):
    """Pin Cowork's master alias to the promoted checkpoint, including rollback."""
    versions = [v for v, _ in _version_dirs()]
    if not versions:
        return None
    active = _current_target()
    want = (requested or "").strip().lower()
    if active in versions and want in ("", "master", "current"):
        return active
    for version in versions:
        if version.lower() == want:
            return version
    for version in reversed(versions):
        if want and want in version.lower():
            return version
    return active if active in versions else versions[-1]


_loaded = OrderedDict()  # version -> (tokenizer, model, path)
_load_lock = threading.Lock()
_gen_lock = threading.Lock()


def _dtype_kwarg(torch_mod, transformers_ver):
    major = int(str(transformers_ver).split(".", 1)[0]) if str(transformers_ver)[:1].isdigit() else 4
    return {"dtype": torch_mod.bfloat16} if major >= 5 else {"torch_dtype": torch_mod.bfloat16}


def _get_model(version):
    import transformers as _tf
    with _load_lock:
        versions = dict(_version_dirs())
        path = versions.get(version)
        if not path:
            raise KeyError(version)
        hit = _loaded.get(version)
        if hit and hit[2] == path:
            _loaded.move_to_end(version)
            return hit
        print(f"[vishtuti] loading {version} from {path}…", flush=True)
        t0 = time.time()
        tok = AutoTokenizer.from_pretrained(path)
        mdl = AutoModelForCausalLM.from_pretrained(
            path, low_cpu_mem_usage=True, **_dtype_kwarg(torch, getattr(_tf, "__version__", "4"))
        )
        mdl.config.use_cache = True
        mdl.eval()
        while len(_loaded) >= MAX_LOADED:
            _loaded.popitem(last=False)
        _loaded[version] = (tok, mdl, path)
        print(f"[vishtuti] {version} ready in {time.time() - t0:.1f}s", flush=True)
        return _loaded[version]


def _gen_kwargs(tok, max_tokens, temperature, streamer=None):
    """Build generation kwargs with repetition guards and valid sampling flags."""
    temp = float(temperature or 0)
    pad_id = tok.pad_token_id if tok.pad_token_id is not None else tok.eos_token_id
    kwargs = dict(
        max_new_tokens=max(1, min(int(max_tokens or MAX_NEW), 512)),
        use_cache=True,
        repetition_penalty=REPETITION_PENALTY,
        no_repeat_ngram_size=NO_REPEAT_NGRAM,
        do_sample=temp > 0,
        pad_token_id=pad_id,
    )
    if tok.eos_token_id is not None:
        kwargs["eos_token_id"] = tok.eos_token_id
    if temp > 0:
        kwargs["temperature"] = temp
    if streamer is not None:
        kwargs["streamer"] = streamer
    return kwargs


def _generate_stream(version, messages, max_tokens, temperature):
    """Token-by-token generation: yields text pieces as they are produced, so
    the UI shows words immediately instead of waiting for the whole answer."""
    tok, mdl, _ = _get_model(version)
    prompt = _render_prompt(messages)
    inputs = tok(prompt, return_tensors="pt", truncation=True, max_length=768)
    streamer = TextIteratorStreamer(tok, skip_prompt=True, skip_special_tokens=True)
    kwargs = {**inputs, **_gen_kwargs(tok, max_tokens, temperature, streamer=streamer)}
    with _gen_lock:
        thread = threading.Thread(target=mdl.generate, kwargs=kwargs, daemon=True)
        thread.start()
        for piece in streamer:
            if piece:
                yield piece


def _render_prompt(messages) -> str:
    parts = []
    for m in messages:
        text = m.get("content", "")
        if isinstance(text, list):
            text = " ".join(
                str(b.get("text", "")) for b in text if isinstance(b, dict) and b.get("type") == "text"
            )
        parts.append(f"{m.get('role', 'user')}: {text}")
    return "\n".join(parts) + "\nassistant:"


def _generate(version, messages, max_tokens, temperature):
    """Plain completion over a rendered chat transcript (the checkpoints have
    no chat template: roles are joined as text and the model continues)."""
    tok, mdl, _ = _get_model(version)
    prompt = _render_prompt(messages)
    inputs = tok(prompt, return_tensors="pt", truncation=True, max_length=768)
    kwargs = {**inputs, **_gen_kwargs(tok, max_tokens, temperature)}
    with _gen_lock, torch.no_grad():
        out = mdl.generate(**kwargs)
    gen = out[0][inputs["input_ids"].shape[1]:]
    return tok.decode(gen, skip_special_tokens=True).strip()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        print(f"[vishtuti] {fmt % args}", flush=True)

    def _auth_ok(self):
        if not TOKEN:
            return True
        return hmac.compare_digest(self.headers.get("Authorization", ""), f"Bearer {TOKEN}")

    def _json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            return self._json(200, {"status": "ok", "models": [v for v, _ in _version_dirs()]})
        if self.path == "/v1/models":
            if not self._auth_ok():
                return self._json(401, {"error": {"message": "unauthorized"}})
            return self._json(200, {
                "object": "list",
                "data": [{"id": f"vishtuti-{v}", "object": "model"} for v, _ in _version_dirs()],
            })
        self._json(404, {"error": {"message": "not found"}})

    def do_POST(self):
        if self.path != "/v1/chat/completions":
            return self._json(404, {"error": {"message": "not found"}})
        if not self._auth_ok():
            return self._json(401, {"error": {"message": "unauthorized"}})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(length) or b"{}")
            requested = str(data.get("model") or "")
            version = resolve_model_id(requested)
            if not version:
                return self._json(503, {"error": {"message": "no model installed"}})
            messages = data.get("messages") or []
            now = int(time.time())
            base = {
                "id": f"chatcmpl-{uuid.uuid4().hex[:24]}",
                "object": "chat.completion",
                "created": now,
                "model": f"vishtuti-{version}",
            }
            if data.get("stream"):
                self.close_connection = True
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Connection", "close")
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
                for piece in _generate_stream(version, messages, data.get("max_tokens"), data.get("temperature")):
                    chunk({"content": piece})
                chunk({}, "stop")
                self.wfile.write(b"data: [DONE]\n\n")
                self.wfile.flush()
                return
            text = _generate(version, messages, data.get("max_tokens"), data.get("temperature"))
            return self._json(200, {
                **base,
                "choices": [{"index": 0, "message": {"role": "assistant", "content": text}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
            })
        except Exception as exc:  # never leak internals to the client
            print(f"[vishtuti] ERROR {type(exc).__name__}", flush=True)
            self._json(500, {"error": {"message": "generation failed"}})


if __name__ == "__main__":
    print(
        f"[vishtuti] serving on :{PORT} (auth={'on' if TOKEN else 'off'}, models={[v for v, _ in _version_dirs()]})",
        flush=True,
    )
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
