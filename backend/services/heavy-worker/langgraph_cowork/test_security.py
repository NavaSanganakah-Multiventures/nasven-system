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

print("\nRESULT:", "ALL PASS" if ok else "FAILURES PRESENT")
sys.exit(0 if ok else 1)
