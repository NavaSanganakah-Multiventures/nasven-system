"""NASVEN Cowork LangGraph service graphs.

- smoke_agent: draft -> approval interrupt (checkpoint/interrupt proof)
- chat_agent: plain chat via google-genai directly when GOOGLE_API_KEY is
  present, else deterministic demo reply (dev only; production without a
  key refuses to boot and a failing key fails loudly).
- skill_agent: DeepAgents graph over ./skills (SKILL.md frontmatter
  discovery, read on demand). Production default is a read-only
  FilesystemBackend (virtual mode; read-deny for .env, checkpoints,
  auth/security) — no shell. COWORK_SKILL_EXECUTE=1 switches to
  LocalShellBackend ONLY on a non-production deployment marker
  (security.exec_allowed); production ignores the flag.

Run locally (this folder):  langgraph dev --port 2024
core-api reaches this service via COWORK_LANGGRAPH_URL and never sends it
user credentials — identity stays in core-api.

Dev server provides persistence itself, so graphs compile WITHOUT a
custom checkpointer here.
"""
import base64
import os
from typing import TypedDict

from langchain_core.messages import AIMessage
from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.types import interrupt

import security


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


def _chat_reply(state: MessagesState) -> dict:
    if os.environ.get("GOOGLE_API_KEY"):
        try:
            return {"messages": [AIMessage(content=_gemini_text(state.get("messages", [])))]}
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
    return {"messages": [AIMessage(content=f"Local demo reply (no LLM key yet): {last[:200]}")]}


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
            "Ganana ke liye scripts/ ki .mjs files execute tool se node se chala sakte ho."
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
            "Ganana ke liye pehle skill ki scripts/ soochi aur README padho; "
            "tum khud shell nahi chala sakte, ganana kisi trusted path se hogi."
        )
    _model_name = os.environ.get("GOOGLE_MODEL", "gemini-3.5-flash-lite")
    skill_agent = create_deep_agent(
        model=f"google_genai:{_model_name}",
        backend=_backend,
        skills=["/skills/"],
        permissions=_permissions,
        system_prompt=(
            "Tum NASVEN ke jyotish sahayak ho. Jab sawal jyotish, kundli, "
            "panchang ya ganana se juda ho, to pehle relevant skill ki "
            "SKILL.md padho (read_file tool), phir uske steps follow karo. "
            + _execute_hint
            + " Jawab Hindi (Devanagari) me saaf do."
        ),
    )
    print("SKILL_AGENT_READY deepagents skills=/skills/")
except Exception as _exc:  # keep dev server alive no matter what
    print("SKILL_AGENT_BUILD_FAILED", type(_exc).__name__)
    if security.is_production():
        # Silent alias to plain chat would let the model answer jyotish
        # questions WITHOUT running the calculation scripts — fabricated
        # charts that look real. In production, skills are mandatory.
        raise
    skill_agent = chat_graph
