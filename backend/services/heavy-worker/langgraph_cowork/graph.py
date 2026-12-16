"""NASVEN Cowork LangGraph service graphs.

- smoke_agent: draft -> approval interrupt (checkpoint/interrupt proof)
- chat_agent: plain chat via google-genai directly when GOOGLE_API_KEY is
  present, else deterministic demo reply. Direct calls avoid langchain
  content-block conversion quirks with UI image blocks.
- skill_agent: DeepAgents graph over ./skills (SKILL.md frontmatter
  discovery, read on demand). Production default is a read-only
  FilesystemBackend (no shell). COWORK_SKILL_EXECUTE=1 (local trusted
  dev only) switches to LocalShellBackend so .mjs scripts can run.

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


def _image_magic_ok(raw: bytes, mime: str) -> bool:
    if mime == "image/jpeg":
        return raw[:3] == b"\xff\xd8\xff"
    if mime == "image/png":
        return raw[:4] == b"\x89PNG"
    if mime == "image/gif":
        return raw[:4] == b"GIF8"
    if mime == "image/webp":
        return len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"
    return False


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
                    if not _image_magic_ok(raw, mime):
                        parts.append(types.Part(text="[invalid image]"))
                        continue
                    parts.append(types.Part.from_bytes(data=raw, mime_type=mime))
                elif t == "image_url":
                    url = (b.get("image_url") or {}).get("url", "")
                    if url.startswith("data:"):
                        header, _, data = url.partition(",")
                        mime = header.split(";")[0].split(":")[1] if ":" in header else "image/jpeg"
                        parts.append(types.Part.from_bytes(data=base64.b64decode(data), mime_type=mime))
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
# LocalShellBackend gives the agent read_file + execute (node scripts) tools,
# rooted at this folder. Wrapped in try/except so a deepagents failure can
# never take the dev server down (falls back to chat_graph alias).
try:
    from pathlib import Path as _Path

    from deepagents import create_deep_agent
    from deepagents.backends import LocalShellBackend

    _base = _Path(__file__).resolve().parent
    if os.environ.get("COWORK_SKILL_EXECUTE") == "1":
        # LOCAL TRUSTED DEV ONLY: the backing shell runs arbitrary commands
        # on this host. Production must use the read-only branch below.
        _backend = LocalShellBackend(root_dir=str(_base), timeout=120)
        _permissions = None
        _execute_hint = (
            "Ganana ke liye scripts/ ki .mjs files execute tool se node se chala sakte ho."
        )
    else:
        from deepagents.backends.filesystem import FilesystemBackend
        from deepagents.middleware.filesystem import FilesystemPermission

        _backend = FilesystemBackend(root_dir=str(_base))
        _permissions = [
            FilesystemPermission(operations=["write"], paths=["/**"], mode="deny")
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
    print("SKILL_AGENT_BUILD_FAILED", type(_exc).__name__, str(_exc)[:300])
    skill_agent = chat_graph
