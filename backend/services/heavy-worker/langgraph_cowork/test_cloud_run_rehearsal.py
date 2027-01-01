"""Offline boundary tests and internal-network checkpoint HTTP fixture."""
import json
import os
import sys
import threading
import time
import unittest
from http.server import HTTPServer
from unittest.mock import patch
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from cloud_run_rehearsal import TOPIC, handler, port_and_secret

SECRET = "a" * 64


def request(base, path, method="GET", secret=None, data=None):
    headers = {"x-cowork-secret": secret} if secret is not None else {}
    req = Request(base + path, method=method, headers=headers, data=data)
    try:
        with urlopen(req, timeout=8) as response:
            return response.status, json.load(response)
    except HTTPError as error:
        with error:
            return error.code, json.load(error)


class OfflineBoundary(unittest.TestCase):
    def test_isolation_and_port(self):
        settings = {"PORT": "8087", "COWORK_LANGGRAPH_ENV": "test",
                    "COWORK_SKILL_EXECUTE": "0", "LANGGRAPH_STRICT_MSGPACK": "true",
                    "LANGSMITH_TRACING": "false", "LANGCHAIN_TRACING_V2": "false",
                    "COWORK_LANGGRAPH_SECRET": SECRET}
        with patch.dict(os.environ, settings, clear=True):
            self.assertEqual(port_and_secret(), (8087, SECRET))
            for name, value in [("PORT", "0"), ("PORT", "not-a-port"), ("COWORK_LANGGRAPH_ENV", "production"),
                                ("COWORK_LANGGRAPH_SECRET", ""), ("OPENAI_API_KEY", "synthetic")]:
                with patch.dict(os.environ, {name: value}):
                    with self.assertRaises(ValueError):
                        port_and_secret()
            del os.environ["PORT"]
            with self.assertRaises(ValueError):
                port_and_secret()

    def test_auth_body_route_and_error(self):
        calls = []

        def operation(action):
            calls.append(action)
            if action == "resume":
                raise ValueError("private database detail")
            return 200, {"stage": "approval"}

        with HTTPServer(("127.0.0.1", 0), handler(SECRET, operation)) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            base = f"http://127.0.0.1:{server.server_port}"
            try:
                self.assertEqual(request(base, "/healthz"), (200, {"ok": True}))
                self.assertEqual(request(base, "/rehearsal/state")[0], 401)
                self.assertEqual(request(base, "/rehearsal/start", "POST", "wrong")[0], 401)
                self.assertEqual(request(base, "/rehearsal/start", "POST", SECRET, b"data")[0], 400)
                self.assertEqual(request(base, "/unexpected", secret=SECRET)[0], 404)
                self.assertEqual(calls, [])
                self.assertEqual(request(base, "/rehearsal/start", "POST", SECRET)[0], 200)
                self.assertEqual(request(base, "/rehearsal/resume", "POST", SECRET),
                                 (503, {"error": "rehearsal unavailable"}))
                self.assertEqual(calls, ["start", "resume"])
            finally:
                server.shutdown()
                thread.join()


def fixture(phase):
    # Fixed CI host/port tuples; never accept a target from user input.
    base = {"prepare": "http://cowork-http-a:8087",
            "resume": "http://cowork-http-b:9091",
            "verify": "http://cowork-http-c:8079"}[phase]
    secret = os.environ["COWORK_LANGGRAPH_SECRET"]
    for _ in range(30):
        try:
            if request(base, "/healthz") == (200, {"ok": True}):
                break
        except (URLError, TimeoutError):
            pass
        time.sleep(1)
    else:
        raise RuntimeError("rehearsal did not listen on PORT")
    assert request(base, "/rehearsal/state")[0] == 401
    # The smoke graph has a deterministic draft contract. Compare the exact
    # committed value after each replacement, not only the stage label.
    pending = {"stage": "approval", "draft": f"Draft ready for: {TOPIC}", "approval": None}
    done = {**pending, "stage": "done", "approval": "approved"}
    if phase == "prepare":
        assert request(base, "/rehearsal/resume", "POST", secret)[0] == 409
        assert request(base, "/rehearsal/start", "POST", secret) == (200, pending)
        assert request(base, "/rehearsal/start", "POST", secret) == (200, pending)
    elif phase == "resume":
        assert request(base, "/rehearsal/state", secret=secret) == (200, pending)
        assert request(base, "/rehearsal/resume", "POST", secret) == (200, done)
        assert request(base, "/rehearsal/resume", "POST", secret) == (200, done)
    else:
        assert request(base, "/rehearsal/state", secret=secret) == (200, done)
    print(f"PASS HTTP checkpoint rehearsal: {phase}")


if __name__ == "__main__":
    if len(sys.argv) == 2 and sys.argv[1] in ("prepare", "resume", "verify"):
        fixture(sys.argv[1])
    else:
        unittest.main()
