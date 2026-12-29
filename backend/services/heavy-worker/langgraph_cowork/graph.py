"""NASVEN Cowork LangGraph service graphs.

- smoke_agent: draft -> approval interrupt (checkpoint/interrupt proof)
- chat_agent: plain chat via google-genai directly when GOOGLE_API_KEY is
  present, via the caller's configured AI provider when present, else a
  deterministic demo reply (dev only; production without a key refuses to
  boot and a failing key fails loudly).
- skill_agent: DeepAgents graph over ./skills (SKILL.md frontmatter
  discovery, read on demand). Production default is a read-only
  FilesystemBackend (virtual mode; read-deny for .env, checkpoints,
  auth/security) — no shell. COWORK_SKILL_EXECUTE=1 switches to
  LocalShellBackend ONLY on a non-production deployment marker
  (security.exec_allowed); production ignores the flag.

Per-request AI providers (Sarvam, Vertex, Oracle Cloud, Groq, OpenCode,
Gemini) come from core-api as transient auth headers; the provider model is
built per run and never persisted. Without a provider the env default
(GOOGLE_MODEL / GOOGLE_API_KEY) is used.

Run locally (this folder):  langgraph dev --port 2024
core-api reaches this service via COWORK_LANGGRAPH_URL and never sends it
user identities — only provider credentials per request for the run.

Dev server provides persistence itself, so graphs compile WITHOUT a
custom checkpointer here.
"""
import base64
import os
import re
from typing import TypedDict

from langchain.agents.middleware import AgentMiddleware
from langchain_core.messages import AIMessage
from langgraph.config import get_config
from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.types import interrupt

import security
from chat_usage import CHAT_REPLY_USAGE_SCOPE, reported_chat_usage


class State(TypedDict, total=False):
    topic: str
    draft: str
    approval: str


def draft_node(state: State) -> dict:
    return {"draft": f"Draft ready for: {state.get('topic', '')}"}


def approval_node(state: State) -> dict:
    decision = interrupt({"question": "Approve this draft?", "draft": state.get("draft", "")})
    return {"approval": str(decision)}


_builder = StateGraph(State)
_builder.add_node("draft", draft_node)
_builder.add_node("approval", approval_node)
_builder.add_edge(START, "draft")
_builder.add_edge("draft", "approval")
_builder.add_edge("approval", END)
graph = _builder.compile()


# Decoded image size cap: providers accept single-digit-MB images; the cap
# exists so a huge base64 blob cannot blow up container memory before the
# provider ever sees it.
_MAX_IMAGE_BYTES = 10 * 1024 * 1024


def _image_magic_ok(raw: bytes, mime: str) -> bool:
    # Full signatures: partial prefixes (4 of 8 PNG bytes, GIF8<anything>)
    # let polyglot headers pass as "valid image".
    if mime == "image/jpeg":
        return raw[:3] == b"\xff\xd8\xff"
    if mime == "image/png":
        return raw[:8] == b"\x89PNG\r\n\x1a\n"
    if mime == "image/gif":
        return raw[:6] in (b"GIF87a", b"GIF89a")
    if mime == "image/webp":
        return len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"
    return False


def _image_part(raw: bytes, mime: str):
    """Validate and build an image Part; returns text Part on any failure.

    Both image branches (base64 block and data: URI) must route through
    this helper — the data: branch previously skipped size limits, strict
    base64 validation and magic-byte sniffing, trusting the
    attacker-supplied MIME in the URI header.
    """
    from google.genai import types

    if len(raw) > _MAX_IMAGE_BYTES:
        return types.Part(text="[invalid image]")
    if not _image_magic_ok(raw, mime):
        return types.Part(text="[invalid image]")
    return types.Part.from_bytes(data=raw, mime_type=mime)


_client = None


def _gemini_text(messages) -> str:
    global _client
    from google import genai
    from google.genai import types

    if _client is None:
        _client = genai.Client(api_key=os.environ["GOOGLE_API_KEY"])
    contents = []
    system_parts = []
    for m in messages or []:
        mtype = getattr(m, "type", "human")
        content = getattr(m, "content", "")
        if mtype == "system":
            system_parts.append(content if isinstance(content, str) else str(content))
            continue
        parts = []
        if isinstance(content, list):
            for b in content:
                if not isinstance(b, dict):
                    parts.append(types.Part(text=str(b)))
                    continue
                t = b.get("type")
                if t == "text":
                    parts.append(types.Part(text=b.get("text", "")))
                elif t == "image" and b.get("data"):
                    mime = b.get("mimeType") or b.get("mime_type") or "image/jpeg"
                    try:
                        raw = base64.b64decode(b["data"], validate=True)
                    except Exception:
                        parts.append(types.Part(text="[invalid image]"))
                        continue
                    parts.append(_image_part(raw, mime))
                elif t == "image_url":
                    url = (b.get("image_url") or {}).get("url", "")
                    if url.startswith("data:"):
                        header, _, data = url.partition(",")
                        mime = header.split(";")[0].split(":")[1] if ":" in header else "image/jpeg"
                        try:
                            raw = base64.b64decode(data, validate=True)
                        except Exception:
                            parts.append(types.Part(text="[invalid image]"))
                            continue
                        parts.append(_image_part(raw, mime))
                    else:
                        parts.append(types.Part(text="[image url]"))
                else:
                    parts.append(types.Part(text=f"[{t} block]"))
        else:
            parts.append(types.Part(text=str(content)))
        contents.append(types.Content(role="model" if mtype == "ai" else "user", parts=parts))
    config = None
    if system_parts:
        config = types.GenerateContentConfig(system_instruction="\n".join(system_parts))
    resp = _client.models.generate_content(
        model=os.environ.get("GOOGLE_MODEL", "gemini-3.5-flash-lite"),
        contents=contents,
        config=config,
    )
    return resp.text or ""


# ---------------- Per-request AI provider models ----------------

_PROVIDER_NAMES = ("sarvam", "vertex", "oracle", "groq", "opencode", "gemini", "local_ai")
_REGION_RE = re.compile(r"^[a-z0-9-]{1,40}$")
_SESSION_RE = re.compile(r"^[A-Za-z0-9_-]{1,80}$")


def _log_provider_failure(cfg: dict[str, str] | None, exc: Exception) -> None:
    """Log only provider, numeric HTTP status and exception class (never keys or prompts)."""
    status = getattr(exc, "status_code", None)
    status_label = str(status) if isinstance(status, int) and not isinstance(status, bool) else "-"
    provider = (cfg or {}).get("provider") or "unknown"
    print("AI_PROVIDER_CALL_FAILED", provider, status_label, type(exc).__name__)


def _user_value(user, key: str) -> str:
    getter = getattr(user, "get", None)
    if callable(getter):
        try:
            value = getter(key)
        except Exception:
            value = None
        if isinstance(value, str) and value:
            return value
    try:
        value = getattr(user, key, None)
    except Exception:
        return ""
    return value if isinstance(value, str) else ""


def _provider_config() -> dict[str, str] | None:
    """Read transient provider config from the current run's auth user."""
    try:
        cfg = get_config()
    except Exception:
        return None
    configurable = cfg.get("configurable") if isinstance(cfg, dict) else None
    if not isinstance(configurable, dict):
        return None
    user = configurable.get("langgraph_auth_user")
    if user is None:
        return None
    provider = _user_value(user, "provider").strip().lower()
    if provider not in _PROVIDER_NAMES:
        return None
    out = {"provider": provider}
    for key in ("model", "api_key", "project", "location", "region"):
        value = _user_value(user, key).strip()
        if value:
            out[key] = value
    thread_id = configurable.get("thread_id")
    if isinstance(thread_id, str):
        cleaned = thread_id.strip()
        if _SESSION_RE.match(cleaned):
            out["session_id"] = cleaned
    return out


def build_provider_model(cfg: dict[str, str]):
    """Build a LangChain chat model for one run's provider credentials."""
    provider = cfg.get("provider", "").strip().lower()
    api_key = cfg.get("api_key", "").strip()
    if not api_key and provider != "local_ai":
        raise ValueError("AI provider API key missing")
    model = cfg.get("model", "").strip()

    if provider in ("gemini", "vertex"):
        from langchain_google_genai import ChatGoogleGenerativeAI

        if provider == "gemini":
            return ChatGoogleGenerativeAI(
                model=model or os.environ.get("GOOGLE_MODEL", "gemini-3.5-flash-lite"),
                api_key=api_key,
            )
        kwargs: dict = {
            "model": model or "gemini-3.5-flash-lite",
            "api_key": api_key,
            "vertexai": True,
        }
        if cfg.get("project"):
            kwargs["project"] = cfg["project"]
        kwargs["location"] = cfg.get("location") or "global"
        return ChatGoogleGenerativeAI(**kwargs)

    from langchain_openai import ChatOpenAI

    if provider == "sarvam":
        return ChatOpenAI(streaming=True,
            model=model or "sarvam-105b",
            base_url="https://api.sarvam.ai/v1",
            api_key=api_key,
            default_headers={"api-subscription-key": api_key},
        )
    if provider == "oracle":
        if not model:
            raise ValueError("Oracle Cloud AI model missing")
        region = cfg.get("region") or "us-chicago-1"
        if not _REGION_RE.match(region):
            raise ValueError("Invalid Oracle region")
        return ChatOpenAI(streaming=True,
            model=model,
            base_url=f"https://inference.generativeai.{region}.oci.oraclecloud.com/openai/v1",
            api_key=api_key,
        )
    if provider == "groq":
        return ChatOpenAI(streaming=True,
            model=model or "llama-3.3-70b-versatile",
            base_url="https://api.groq.com/openai/v1",
            api_key=api_key,
        )
    if provider == "opencode":
        headers = {}
        session_id = cfg.get("session_id", "").strip()
        if session_id and _SESSION_RE.match(session_id):
            # OpenCode Console/Go expects one stable session header per conversation thread.
            headers["x-opencode-session"] = (
                session_id if session_id.startswith("ses_") else f"ses_{session_id}"
            )
        return ChatOpenAI(streaming=True,
            model=model or "big-pickle",
            base_url="https://opencode.ai/inference/openai/v1",
            api_key=api_key,
            default_headers=headers or None,
            timeout=120,
            max_retries=1,
        )
    if provider == "local_ai":
        # Our own small models (Vishtuti) behind an OpenAI-compatible server
        # on our infrastructure. URL from env, never hardcoded.
        base_url = (os.environ.get("VISHTUTI_BASE_URL") or "").strip().rstrip("/")
        if not base_url:
            raise ValueError("VISHTUTI_BASE_URL missing")
        headers = {}
        token = (os.environ.get("VISHTUTI_TOKEN") or "").strip()
        if token:
            headers["Authorization"] = f"Bearer {token}"
        return ChatOpenAI(streaming=True,
            model=model or "master",
            base_url=base_url,
            api_key="local",
            default_headers=headers or None,
            max_tokens=128,
            timeout=80,
            max_retries=0,
        )
    raise ValueError(f"Unknown AI provider: {provider}")


def _normalize_image_block(block):
    """Convert core-api `{type:'image', mimeType, data}` to image_url when needed."""
    if (
        isinstance(block, dict)
        and block.get("type") == "image"
        and block.get("data")
        and "source" not in block
    ):
        mime = block.get("mimeType") or block.get("mime_type") or "image/jpeg"
        if isinstance(mime, str) and mime.startswith("image/"):
            data = str(block["data"])
            return {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{data}"}}
    return block


def _normalize_message(message):
    content = getattr(message, "content", None)
    if not isinstance(content, list):
        return message
    if not any(
        isinstance(b, dict) and b.get("type") == "image" and b.get("data") and "source" not in b
        for b in content
    ):
        return message
    new_content = [_normalize_image_block(b) for b in content]
    if hasattr(message, "model_copy"):
        try:
            return message.model_copy(update={"content": new_content})
        except Exception:
            pass
    return message


class DynamicProviderMiddleware(AgentMiddleware):
    """Swap the model per model call using the run's provider credentials."""

    def _prepare(self, request):
        messages = [_normalize_message(m) for m in request.messages]
        messages = _trim_messages_for_model(messages)
        cfg = _provider_config()
        if not cfg:
            return request.override(messages=messages)
        model = build_provider_model(cfg)
        return request.override(model=model, messages=messages)

    def wrap_model_call(self, request, handler):
        cfg = _provider_config()
        try:
            prepared = self._prepare(request)
            return handler(prepared)
        except Exception as exc:
            _log_provider_failure(cfg, exc)
            raise

    async def awrap_model_call(self, request, handler):
        cfg = _provider_config()
        try:
            prepared = self._prepare(request)
            return await handler(prepared)
        except Exception as exc:
            _log_provider_failure(cfg, exc)
            raise


def _content_text(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for b in content:
            if isinstance(b, dict):
                if b.get("type") == "text" and isinstance(b.get("text"), str):
                    parts.append(b["text"])
            elif isinstance(b, str):
                parts.append(b)
        return "".join(parts)
    return str(content or "")


_MODEL_CONTEXT_MAX_CHARS = 120000
_MODEL_RECENT_MESSAGES = 24


def _message_char_len(message) -> int:
    content = getattr(message, "content", "")
    if isinstance(content, str):
        return len(content)
    if isinstance(content, list):
        total = 0
        for block in content:
            if isinstance(block, str):
                total += len(block)
            elif isinstance(block, dict):
                text = block.get("text")
                if isinstance(text, str):
                    total += len(text)
                # Images count at a fixed token-equivalent cost, never by
                # base64 length: a real photo must not blow the budget and
                # get silently dropped from the prompt.
                if (
                    block.get("type") in ("image", "image_url")
                    or "image_url" in block
                    or "mimeType" in block
                    or "mime_type" in block
                ):
                    total += 2000
                elif isinstance(block.get("data"), str):
                    total += 2000
        return total
    return len(str(content or ""))


def _is_agent_system(message) -> bool:
    return getattr(message, "type", None) == "system" and (
        "NASVEN Cowork workspace ke sahayak ho"
        in _content_text(getattr(message, "content", ""))
    )


def _trim_messages_for_model(messages) -> list:
    """Bound the model prompt: core-api context snapshots are appended as a
    fresh system message every turn, so checkpoint history otherwise grows
    without limit and long threads time out at the provider (HTTP 502).
    Keep the agent system prompt + only the latest context system message,
    plus the most recent conversation messages within budget."""
    try:
        msgs = list(messages or [])
        if not msgs:
            return msgs
        keep: set[int] = set()
        context_systems: list[int] = []
        for idx, message in enumerate(msgs):
            if getattr(message, "type", None) != "system":
                continue
            if _is_agent_system(message):
                keep.add(idx)
            else:
                context_systems.append(idx)
        if context_systems:
            keep.add(context_systems[-1])
            # A short first system message is an agent prompt, not a context
            # snapshot (those are long): preserve it even if reworded later.
            first_system = context_systems[0]
            if _message_char_len(msgs[first_system]) <= 4000:
                keep.add(first_system)
        last_non_system = max(
            (idx for idx, m in enumerate(msgs) if getattr(m, "type", None) != "system"),
            default=-1,
        )
        total = sum(_message_char_len(msgs[idx]) for idx in sorted(keep))
        recent = 0
        for idx in range(len(msgs) - 1, -1, -1):
            if getattr(msgs[idx], "type", None) == "system":
                continue
            if recent >= _MODEL_RECENT_MESSAGES:
                break
            size = _message_char_len(msgs[idx])
            # The latest user/tool message is always kept, whatever its size.
            if idx != last_non_system and total + size > _MODEL_CONTEXT_MAX_CHARS and (keep or recent > 0):
                break
            keep.add(idx)
            total += size
            recent += 1
        ordered = [message for idx, message in enumerate(msgs) if idx in keep]
        # Drop orphan tool results at the trim boundary (their AI tool-call
        # message was cut): providers reject unpaired tool messages.
        result: list = []
        prev_non_system = None
        for message in ordered:
            mtype = getattr(message, "type", None)
            if mtype == "system":
                result.append(message)
                continue
            if mtype == "tool" and (
                prev_non_system is None
                or getattr(prev_non_system, "type", None) not in ("ai", "tool")
            ):
                continue
            result.append(message)
            prev_non_system = message
        # Only the latest message may carry images: older image blocks are
        # replaced by a placeholder so prompt wire size stays bounded even
        # though trim counts images at a fixed cost.
        latest = None
        for message in result:
            if getattr(message, "type", None) != "system":
                latest = message
        stripped: list = []
        for message in result:
            content = getattr(message, "content", None)
            if (
                message is not latest
                and getattr(message, "type", None) != "system"
                and isinstance(content, list)
                and any(
                    isinstance(block, dict)
                    and (
                        block.get("type") in ("image", "image_url")
                        or "image_url" in block
                        or "mimeType" in block
                        or "mime_type" in block
                    )
                    for block in content
                )
            ):
                text_blocks = [
                    block
                    for block in content
                    if not (
                        isinstance(block, dict)
                        and (
                            block.get("type") in ("image", "image_url")
                            or "image_url" in block
                            or "mimeType" in block
                            or "mime_type" in block
                        )
                    )
                ]
                text_blocks.append({"type": "text", "text": "[छवि पहले भेजी गई थी]"})
                try:
                    message = message.model_copy(update={"content": text_blocks})
                except Exception:
                    pass
            stripped.append(message)
        return stripped
    except Exception:
        return list(messages or [])


def _chat_reply_message(text: str, raw_usage=None) -> AIMessage:
    # The graph node's final reply is authoritative for this single model call.
    # Never copy provider headers/raw metadata, infer missing counts or sum
    # provider callback chunks (the graph may also emit those separately).
    metadata = {"nasven_usage_scope": CHAT_REPLY_USAGE_SCOPE}
    try:
        run_ref = get_config().get("configurable", {}).get("nasven_usage_run")
        if isinstance(run_ref, str) and re.fullmatch(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", run_ref):
            metadata["nasven_usage_run"] = run_ref
    except Exception:
        # Older/missing graph config => no attributable current run.
        pass
    return AIMessage(content=text, usage_metadata=reported_chat_usage(raw_usage), response_metadata=metadata)


def _chat_reply(state: MessagesState) -> dict:
    cfg = _provider_config()
    if cfg:
        model = build_provider_model(cfg)
        msgs = _trim_messages_for_model(
            [_normalize_message(m) for m in state.get("messages", [])]
        )
        try:
            reply = model.invoke(msgs)
        except Exception as exc:
            _log_provider_failure(cfg, exc)
            raise
        text = getattr(reply, "text", None)
        if not isinstance(text, str) or not text:
            text = _content_text(getattr(reply, "content", ""))
        return {"messages": [_chat_reply_message(text, getattr(reply, "usage_metadata", None))]}
    if os.environ.get("GOOGLE_API_KEY"):
        try:
            return {
                "messages": [
                    _chat_reply_message(
                        _gemini_text(
                            _trim_messages_for_model(state.get("messages", []))
                        )
                    )
                ]
            }
        except Exception as exc:  # keep UI alive if provider fails
            print("GEMINI_CALL_FAILED", type(exc).__name__)
            if security.is_production():
                # A configured-but-failing key must never masquerade as a
                # working assistant: quota burn, expired or wrong-model
                # keys would all look like normal replies to users and
                # monitoring. Fail loudly instead.
                raise
    elif security.is_production():
        print("COWORK_SECURITY_FATAL production without GOOGLE_API_KEY")
        raise RuntimeError("AI service not configured")
    last = ""
    if state.get("messages"):
        c = state["messages"][-1].content
        if isinstance(c, list):
            last = " ".join(str(b.get("text", "")) for b in c if isinstance(b, dict) and b.get("type") == "text")
        else:
            last = str(c)
    return {"messages": [_chat_reply_message(f"Local demo reply (no LLM key yet): {last[:200]}")]}


_chat_builder = StateGraph(MessagesState)
_chat_builder.add_node("reply", _chat_reply)
_chat_builder.add_edge(START, "reply")
_chat_builder.add_edge("reply", END)
chat_graph = _chat_builder.compile()


# --- skill_agent: DeepAgents graph; reads SKILL.md skills from ./skills ---
# LocalShellBackend gives the agent read_file + execute (node scripts) tools.
# Shell exec requires BOTH the explicit dev flag and a non-production
# deployment marker (security.exec_allowed) — in production the flag alone
# used to be enough, which would hand the model a host shell. The read-only
# backend keeps the service-folder root (skills resolve as /skills/) but runs
# in virtual mode with read-deny rules: auth, checkpoints (.langgraph_api)
# and secret files are unreadable even though they sit beside ./skills.
# virtual_mode=True is passed explicitly so absolute/.. paths and symlinked
# targets outside the root can never escape (containment).
try:
    from pathlib import Path as _Path

    from deepagents import create_deep_agent
    from deepagents.backends import LocalShellBackend

    _base = _Path(__file__).resolve().parent
    if security.exec_allowed():
        # LOCAL TRUSTED DEV ONLY: the backing shell runs arbitrary commands
        # on this host. security.exec_allowed() blocks this in production
        # even if COWORK_SKILL_EXECUTE=1 leaks into the env.
        _backend = LocalShellBackend(root_dir=str(_base), timeout=120)
        _permissions = None
        _execute_hint = (
            "Zaroorat par scripts/ ki files execute tool se chala sakte ho."
        )
    else:
        from deepagents.backends.filesystem import FilesystemBackend
        from deepagents.middleware.filesystem import FilesystemPermission

        _backend = FilesystemBackend(
            root_dir=security.backend_root(), virtual_mode=True
        )
        _permissions = [
            # No writes anywhere in the sandbox.
            FilesystemPermission(operations=["write"], paths=["/**"], mode="deny"),
            # Defence in depth: the agent reads SKILL.md files and their
            # scripts, never deploy secrets, the checkpoint store or the
            # auth module (cross-tenant prompts live in the checkpoints).
            FilesystemPermission(
                operations=["read"],
                paths=list(security.READ_DENY_PATHS),
                mode="deny",
            ),
        ]
        _execute_hint = (
            "Tum khud shell nahi chala sakte — skill ki files padhkar unke "
            "steps follow karo."
        )
    # Constructible startup model: provider credentials arrive per request
    # through DynamicProviderMiddleware; a placeholder key keeps import-time
    # construction safe and production without a key fails loudly on call.
    from langchain_google_genai import ChatGoogleGenerativeAI as _ChatGoogle

    _model_name = os.environ.get("GOOGLE_MODEL", "gemini-3.5-flash-lite")
    _startup_model = _ChatGoogle(
        model=_model_name,
        api_key=os.environ.get("GOOGLE_API_KEY") or "unset",
    )
    skill_agent = create_deep_agent(
        model=_startup_model,
        middleware=[DynamicProviderMiddleware()],
        backend=_backend,
        skills=["/skills/"],
        permissions=_permissions,
        system_prompt=(
            "Tum NASVEN Cowork workspace ke sahayak ho. Jab sawal kisi "
            "registered skill se juda ho, to pehle relevant skill ki "
            "SKILL.md padho (read_file tool), phir uske steps follow karo. "
            + _execute_hint
            + " Jawab user ki bhasha me saaf do."
        ),
    )
    print("SKILL_AGENT_READY deepagents skills=/skills/")
except Exception as _exc:  # keep dev server alive no matter what
    print("SKILL_AGENT_BUILD_FAILED", type(_exc).__name__)
    if security.is_production():
        # Silent alias to plain chat would let the model answer without
        # running its skill steps — fabricated results that look real.
        # In production, skills are mandatory.
        raise
    skill_agent = chat_graph
