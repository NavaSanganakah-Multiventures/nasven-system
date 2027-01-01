"""CI-only HTTP port/restart rehearsal. Never a production Agent Server."""
import hmac
import json
import os
import re
from http.server import BaseHTTPRequestHandler, HTTPServer

TOPIC = "काल्पनिक पाठ: जल चक्र"
THREAD = {"configurable": {"thread_id": "ci-cloud-run-http-smoke"}}


def port_and_secret():
    if (os.environ.get("COWORK_LANGGRAPH_ENV") != "test"
            or os.environ.get("COWORK_SKILL_EXECUTE") != "0"
            or os.environ.get("LANGGRAPH_STRICT_MSGPACK") != "true"
            or os.environ.get("LANGSMITH_TRACING") != "false"
            or os.environ.get("LANGCHAIN_TRACING_V2") != "false"
            or any(os.environ.get(name) for name in
                   ("GOOGLE_API_KEY", "OPENAI_API_KEY", "LANGSMITH_API_KEY"))):
        raise ValueError("isolated rehearsal required")
    secret = os.environ.get("COWORK_LANGGRAPH_SECRET", "")
    if not re.fullmatch(r"[0-9a-f]{64}", secret):
        raise ValueError("missing disposable rehearsal secret")
    port = int(os.environ.get("PORT", ""))
    if not 1 <= port <= 65535:
        raise ValueError("invalid port")
    return port, secret


def checkpoint(action):
    # DB is the existing disposable, isolated CI container only. No URL override.
    from langgraph.checkpoint.postgres import PostgresSaver
    from langgraph.types import Command
    from psycopg.conninfo import make_conninfo
    from graph import _builder

    uri = make_conninfo(host="cowork-checkpoint-db", port=5432, user="checkpoint_ci",
                        dbname="checkpoint_ci", password=os.environ["POSTGRES_PASSWORD"],
                        connect_timeout=5)
    with PostgresSaver.from_conn_string(uri) as saver:
        # Schema setup is completed by the preceding prepare phase, not at startup.
        graph = _builder.compile(checkpointer=saver)
        state = graph.get_state(THREAD)
        if action == "start" and not state.values:
            graph.invoke({"topic": TOPIC}, THREAD, durability="sync")
        elif action == "resume":
            if not state.values:
                return 409, {"error": "not started"}
            if state.next == ("approval",):
                updates = list(graph.stream(Command(resume="approved"), THREAD,
                                            stream_mode="updates", durability="sync"))
                if any("draft" in update for update in updates):
                    raise RuntimeError("committed draft replayed")
            elif state.next:
                return 409, {"error": "not awaiting approval"}
        state = graph.get_state(THREAD)
        if not state.values:
            return 404, {"error": "not started"}
        return 200, {"stage": "approval" if state.next else "done",
                     "draft": state.values.get("draft"), "approval": state.values.get("approval")}


def handler(secret, operation=checkpoint):
    class RehearsalHandler(BaseHTTPRequestHandler):
        # Never log headers, paths, request or checkpoint data in public CI.
        def log_message(self, *_args):
            return

        def setup(self):
            super().setup()
            self.connection.settimeout(5)

        def reply(self, status, value):
            payload = json.dumps(value, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def dispatch(self, method):
            if self.path == "/healthz" and method == "GET":
                self.reply(200, {"ok": True})
                return
            supplied = self.headers.get("x-cowork-secret", "").encode("utf-8")
            if not hmac.compare_digest(supplied, secret.encode("ascii")):
                self.reply(401, {"error": "unauthorized"})
                return
            if self.headers.get("Transfer-Encoding") or self.headers.get("Content-Length", "0") != "0":
                self.reply(400, {"error": "body not accepted"})
                return
            action = {
                ("GET", "/rehearsal/state"): "state",
                ("POST", "/rehearsal/start"): "start",
                ("POST", "/rehearsal/resume"): "resume",
            }.get((method, self.path))
            if action is None:
                self.reply(404, {"error": "not found"})
                return
            try:
                status, value = operation(action)
            except Exception:
                status, value = 503, {"error": "rehearsal unavailable"}
            self.reply(status, value)

        def do_GET(self):
            self.dispatch("GET")

        def do_POST(self):
            self.dispatch("POST")

    return RehearsalHandler


if __name__ == "__main__":
    port, secret = port_and_secret()
    # Single request at a time; multi-instance writer fencing is NOT implied.
    with HTTPServer(("0.0.0.0", port), handler(secret)) as server:
        server.serve_forever()
