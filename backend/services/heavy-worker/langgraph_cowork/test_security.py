"""Local verification for the cowork LangGraph security gates.

Run with the langgraph-local venv python, from the service folder:
  python _sec_test.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import security


def setenv(**kw):
    for k, v in kw.items():
        if v is None:
            os.environ.pop(k, None)
        else:
            os.environ[k] = v


def check(name, got, want):
    # Never print the compared values: some of them are secret-shaped env
    # values and CodeQL rightly flags logging secret-derived data.
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'} {name}")
    return ok


ok = True

# --- is_production: fail-closed matrix ---
setenv(COWORK_LANGGRAPH_ENV=None, NODE_ENV=None)
ok &= check("no marker -> production", security.is_production(), True)
setenv(COWORK_LANGGRAPH_ENV="production")
ok &= check("production -> production", security.is_production(), True)
setenv(COWORK_LANGGRAPH_ENV="prod")
ok &= check("prod -> production", security.is_production(), True)
setenv(COWORK_LANGGRAPH_ENV="live")
ok &= check("live -> production", security.is_production(), True)
setenv(COWORK_LANGGRAPH_ENV="  Production ")
ok &= check("padded Production -> production", security.is_production(), True)
setenv(COWORK_LANGGRAPH_ENV="garbage!@#")
ok &= check("garbage -> production", security.is_production(), True)
setenv(COWORK_LANGGRAPH_ENV="development")
ok &= check("development -> dev", security.is_production(), False)
setenv(COWORK_LANGGRAPH_ENV=None, NODE_ENV="production")
ok &= check("NODE_ENV production -> production", security.is_production(), True)
setenv(COWORK_LANGGRAPH_ENV=None, NODE_ENV=None)

# --- exec_allowed ---
setenv(COWORK_LANGGRAPH_ENV="development", COWORK_SKILL_EXECUTE="1")
ok &= check("dev+flag -> exec", security.exec_allowed(), True)
setenv(COWORK_LANGGRAPH_ENV="production", COWORK_SKILL_EXECUTE="1")
ok &= check("prod+flag -> NO exec", security.exec_allowed(), False)
setenv(COWORK_LANGGRAPH_ENV="development", COWORK_SKILL_EXECUTE="0")
ok &= check("dev+no flag -> NO exec", security.exec_allowed(), False)
setenv(COWORK_LANGGRAPH_ENV="development", COWORK_SKILL_EXECUTE=None)

# --- require_secret_in_production ---
setenv(COWORK_LANGGRAPH_ENV="production", COWORK_LANGGRAPH_SECRET=None)
try:
    security.require_secret_in_production()
    ok &= check("prod+no secret -> SystemExit", False, True)
except SystemExit:
    ok &= check("prod+no secret -> SystemExit", True, True)
setenv(COWORK_LANGGRAPH_ENV="production", COWORK_LANGGRAPH_SECRET="x" * 32)
security.require_secret_in_production()
ok &= check("prod+secret -> boots", True, True)
setenv(COWORK_LANGGRAPH_ENV="development", COWORK_LANGGRAPH_SECRET=None)
security.require_secret_in_production()
ok &= check("dev+no secret -> boots", True, True)

# --- verify_cowork_secret ---
setenv(COWORK_LANGGRAPH_ENV="development", COWORK_LANGGRAPH_SECRET="unit-test-secret")
import auth  # noqa: E402  (import after env is set; module runs boot check)

ok &= check(
    "matching header -> True",
    auth.verify_cowork_secret({"x-cowork-secret": "unit-test-secret"}),
    True,
)
ok &= check(
    "mismatch -> False",
    auth.verify_cowork_secret({"x-cowork-secret": "wrong"}),
    False,
)
ok &= check(
    "non-ascii header -> False (no crash)",
    auth.verify_cowork_secret({"x-cowork-secret": "\u0928\u093e\u0938\u094d\u0935\u0947\u0928"}),
    False,
)
ok &= check(
    "bytes header -> True",
    auth.verify_cowork_secret({b"x-cowork-secret": b"unit-test-secret"}),
    True,
)
setenv(COWORK_LANGGRAPH_SECRET=None)
ok &= check(
    "no secret -> always False",
    auth.verify_cowork_secret({"x-cowork-secret": "anything"}),
    False,
)

# --- AI provider header parsing (transient per-request credentials) ---
_provider_headers = {
    b"x-cowork-ai-provider": b"groq",
    b"x-cowork-ai-key": b"test-key-value",
    b"x-cowork-ai-model": b"llama-3.3-70b-versatile",
    b"x-cowork-ai-region": b"us-chicago-1",
}
_parsed = auth.ai_provider_config(_provider_headers)
ok &= check("provider header parsed", _parsed.get("provider"), "groq")
ok &= check("provider key parsed", _parsed.get("api_key"), "test-key-value")
ok &= check("provider model parsed", _parsed.get("model"), "llama-3.3-70b-versatile")
ok &= check("provider unknown header ignored", "project" in _parsed, False)
ok &= check(
    "unknown provider -> no config",
    auth.ai_provider_config({"x-cowork-ai-provider": "evil", "x-cowork-ai-key": "k"}),
    {},
)
ok &= check(
    "local_ai provider accepted (keyless)",
    auth.ai_provider_config({"x-cowork-ai-provider": "local_ai", "x-cowork-ai-model": "master"}),
    {"provider": "local_ai", "model": "master"},
)
ok &= check(
    "missing provider -> no config",
    auth.ai_provider_config({"x-cowork-ai-key": "k"}),
    {},
)

# --- backend root + read-deny patterns ---
ok &= check(
    "backend root is the service folder",
    security.backend_root().replace("\\", "/").endswith("/langgraph_cowork"),
    True,
)
import wcmatch.glob as wcglob  # noqa: E402

_flags = wcglob.BRACE | wcglob.GLOBSTAR | wcglob.DOTGLOB
for pat in security.READ_DENY_PATHS:
    sample = {
        "/.env*": "/.env.local",
        "/.langgraph_api/**": "/.langgraph_api/core.sqlite",
        "/auth.py": "/auth.py",
        "/security.py": "/security.py",
        "/Dockerfile": "/Dockerfile",
        "/docker-compose*.yml": "/docker-compose.oracle.yml",
    }[pat]
    ok &= check(
        f"deny pattern {pat} matches {sample}",
        wcglob.globmatch(sample, pat, flags=_flags),
        True,
    )
ok &= check(
    "deny pattern does not block a skill file",
    wcglob.globmatch("/skills/example/SKILL.md", "/.env*", flags=_flags)
    or wcglob.globmatch("/skills/example/SKILL.md", "/.langgraph_api/**", flags=_flags),
    False,
)

# --- prompt trim (_trim_messages_for_model): bounded history, images kept ---
try:
    import graph as cowork_graph  # noqa: E402
except Exception:
    cowork_graph = None

if cowork_graph is None:
    print("SKIP trim tests (graph deps unavailable in this env)")
else:

    class _FakeMsg:
        def __init__(self, type_, content):
            self.type = type_
            self.content = content

    _trim = cowork_graph._trim_messages_for_model
    _agent_sys = _FakeMsg("system", "You are the NASVEN Cowork workspace ke sahayak ho. short prompt")
    _ctx_old = _FakeMsg("system", "old context " + "o" * 5000)
    _ctx_new = _FakeMsg("system", "new context")
    _human1 = _FakeMsg("human", "first question")
    _ai1 = _FakeMsg("ai", "assistant reply")
    _img = _FakeMsg(
        "human",
        [{"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + "A" * 500000}}],
    )
    _kept = _trim([_agent_sys, _ctx_old, _human1, _ai1, _ctx_new, _img])
    ok &= check("trim keeps agent system", _agent_sys in _kept, True)
    ok &= check("trim drops stale context system", _ctx_old in _kept, False)
    ok &= check("trim keeps latest context system", _ctx_new in _kept, True)
    ok &= check("trim keeps oversized latest image message", _img in _kept, True)
    _seq = [_agent_sys]
    for _i in range(30):
        _seq.append(_FakeMsg("human", f"q{_i}"))
        _seq.append(_FakeMsg("ai", "call"))
        _seq.append(_FakeMsg("tool", "result"))
    _kept2 = _trim(_seq)
    _non_system = [m for m in _kept2 if m.type != "system"]
    ok &= check(
        "trim drops orphan leading tool result",
        bool(_non_system) and _non_system[0].type != "tool",
        True,
    )
    ok &= check("trim empty input", _trim([]), [])

# --- narrow chat usage metadata contract: no model imports/network required ---
from chat_usage import CHAT_REPLY_USAGE_SCOPE, reported_chat_usage  # noqa: E402
_raw = {"input_tokens": 41, "output_tokens": 17, "total_tokens": 58,
        "private_provider_details": "synthetic metadata must not be forwarded"}
_expected = {"input_tokens": 41, "output_tokens": 17, "total_tokens": 58}
ok &= check("chat usage preserves only reported safe counts", reported_chat_usage(_raw), _expected)
for _bad in (None, {}, {"input_tokens": 2, "output_tokens": 3},
             {"input_tokens": -1, "output_tokens": 1, "total_tokens": 0},
             {"input_tokens": True, "output_tokens": 1, "total_tokens": 2},
             {"input_tokens": 2.5, "output_tokens": 1, "total_tokens": 3}):
    ok &= check("absent or invalid report remains unknown", reported_chat_usage(_bad), None)
_zero = {"input_tokens": 0, "output_tokens": 0, "total_tokens": 0}
ok &= check("explicit SDK-reported zero is not unknown", reported_chat_usage(_zero), _zero)
if cowork_graph is not None:
    _message = cowork_graph._chat_reply_message("fixture", _raw)
    ok &= check("actual AIMessage wrapper retains only safe counts", _message.usage_metadata, _expected)
    ok &= check("actual AIMessage wrapper marks attribution", _message.response_metadata,
                {"nasven_usage_scope": CHAT_REPLY_USAGE_SCOPE})
    ok &= check("actual AIMessage missing report remains unknown",
                cowork_graph._chat_reply_message("fixture").usage_metadata, None)
    from unittest.mock import patch
    _run_ref = "00000000-0000-4000-8000-000000000001"
    with patch.object(cowork_graph, "get_config", return_value={"configurable": {"nasven_usage_run": _run_ref}}):
        ok &= check("final reply includes only validated current run reference",
                    cowork_graph._chat_reply_message("fixture", _raw).response_metadata.get("nasven_usage_run"), _run_ref)
    with patch.object(cowork_graph, "get_config", return_value=None):
        ok &= check("None graph config keeps report but no attribution reference",
                    cowork_graph._chat_reply_message("fixture", _raw).response_metadata,
                    {"nasven_usage_scope": CHAT_REPLY_USAGE_SCOPE})
    with patch.object(cowork_graph, "get_config", return_value={"configurable": {"nasven_usage_run": "invalid"}}):
        ok &= check("invalid run config remains unattributable",
                    "nasven_usage_run" in cowork_graph._chat_reply_message("fixture", _raw).response_metadata, False)

    # Actual pinned Google SDK response objects; stub the single client call.
    from google.genai import types
    from langchain_core.messages import HumanMessage
    from types import SimpleNamespace
    _fixture = {"prompt_token_count": 40, "candidates_token_count": 10,
                "thoughts_token_count": 7, "tool_use_prompt_token_count": 1, "total_token_count": 58}
    for _fields, _wanted in (
        (_fixture, _expected),
        ({"prompt_token_count": 41, "candidates_token_count": 17, "total_token_count": 58}, _expected),
        ({"prompt_token_count": 0, "candidates_token_count": 0, "total_token_count": 0}, _zero),
        ({"prompt_token_count": 41, "candidates_token_count": 17, "total_token_count": 70}, None),
        ({"prompt_token_count": 41, "total_token_count": 41}, None),
        (None, None),
    ):
        _metadata = types.GenerateContentResponseUsageMetadata(**_fields) if _fields is not None else None
        _response = types.GenerateContentResponse(
            candidates=[types.Candidate(content=types.Content(parts=[types.Part(text="fixture")]))],
            usage_metadata=_metadata,
        )
        with patch.object(cowork_graph, "_provider_config", return_value=None), \
             patch.object(cowork_graph, "_client", SimpleNamespace(models=SimpleNamespace(generate_content=lambda **kw: _response))), \
             patch.dict(os.environ, {"GOOGLE_API_KEY": "synthetic-fixture"}):
            _runtime = {"configurable": {"nasven_usage_run": _run_ref}}
            _reply = cowork_graph.chat_graph.invoke({"messages": [HumanMessage(content="fixture")]}, config=_runtime)["messages"][-1]
            ok &= check("direct SDK fallback retains reconciled or unknown usage",
                        (_reply.content, _reply.usage_metadata, _reply.response_metadata.get("nasven_usage_run")),
                        ("fixture", _wanted, _run_ref))

print("\nRESULT:", "ALL PASS" if ok else "FAILURES PRESENT")
sys.exit(0 if ok else 1)
