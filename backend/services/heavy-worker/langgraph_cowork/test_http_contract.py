"""CI-only loopback contract for the existing LangGraph HTTP server."""
import json
import os
from urllib.error import HTTPError
from urllib.request import Request, build_opener, ProxyHandler, HTTPRedirectHandler
from uuid import UUID


BASE = "http://127.0.0.1:2024"
FIRST = "काल्पनिक पाठ: प्रकाश संश्लेषण"
SECOND = "एक अभ्यास प्रश्न तैयार करें"
REPLY = "Local demo reply (no LLM key yet): "
MAX_BODY = 1_000_000


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def request(path, data=None, method=None, auth="valid", stream=False):
    headers = {"Content-Type": "application/json"}
    if auth == "valid":
        headers["x-cowork-secret"] = os.environ["COWORK_LANGGRAPH_SECRET"]
    elif auth == "wrong":
        headers["x-cowork-secret"] = "invalid-ci-header"
    if stream:
        headers["Accept"] = "text/event-stream"
    req = Request(BASE + path, headers=headers,
                  data=None if data is None else json.dumps(data).encode(), method=method)
    try:
        response = build_opener(ProxyHandler({}), NoRedirect()).open(req, timeout=40)
    except HTTPError as exc:
        response = exc
    with response:
        raw = response.read(MAX_BODY + 1)
        assert len(raw) <= MAX_BODY, "Response exceeds the synthetic test limit"
        return response.code, response.headers.get("Content-Type", ""), raw


def get_json(path, data=None, method=None, expected=(200, 201)):
    status, _, raw = request(path, data, method)
    assert status in expected, f"Unexpected HTTP status {status} on test endpoint"
    return json.loads(raw)


def assistant(graph_id):
    result = get_json("/assistants/search", {"graph_id": graph_id, "limit": 1})
    items = result if isinstance(result, list) else result["assistants"]
    value = items[0]["assistant_id"]
    UUID(value)
    return value


def thread():
    value = get_json("/threads", {})["thread_id"]
    UUID(value)
    return value


def message_types(messages):
    return [m.get("type", m.get("role")) for m in messages]


def read_sse(raw):
    # Match the application's current SSE contract (array message payloads).
    text = raw.decode("utf-8").replace("\r\n", "\n")
    replies = []
    for frame in text.split("\n\n"):
        event = ""
        data = []
        for line in frame.split("\n"):
            if line.startswith("event:"):
                event = line[6:].strip()
            elif line.startswith("data:"):
                data.append(line[5:].lstrip(" "))
        assert event != "error", "Upstream SSE error frame"
        if not data:
            continue
        payload = json.loads("\n".join(data))
        if isinstance(payload, list):
            for msg in payload:
                if isinstance(msg, dict) and msg.get("type", msg.get("role")) in ("ai", "assistant"):
                    if isinstance(msg.get("content"), str) and msg["content"]:
                        replies.append(msg["content"])
    return replies


def run():
    assert os.environ.get("COWORK_LANGGRAPH_ENV") == "test"
    assert os.environ.get("COWORK_SKILL_EXECUTE") == "0"
    assert os.environ.get("COWORK_LANGGRAPH_SECRET")
    assert not os.environ.get("GOOGLE_API_KEY")
    for mode in ("missing", "wrong"):
        status, _, _ = request("/threads", {}, auth=mode)
        assert status == 401, f"Thread creation must reject {mode} auth"
    assert request("/ok")[0] == 200
    chat = assistant("chat_agent")
    smoke = assistant("smoke_agent")
    tid = thread()
    other = thread()
    for mode in ("missing", "wrong"):
        assert request(f"/threads/{tid}/state", auth=mode)[0] == 401

    request_body = {"assistant_id": chat, "input": {"messages": [{"role": "user", "content": FIRST}]}}
    waited = get_json(f"/threads/{tid}/runs/wait", request_body)
    assert not waited.get("__error__"), "Wait run returned an error"
    assert waited["messages"][-1]["content"] == REPLY + FIRST
    assert message_types(waited["messages"])[-2:] in (["human", "ai"], ["user", "assistant"])

    request_body["input"]["messages"][0]["content"] = SECOND
    request_body["stream_mode"] = ["messages"]
    status, content_type, raw = request(f"/threads/{tid}/runs/stream", request_body, stream=True)
    assert status == 200 and content_type.startswith("text/event-stream")
    replies = read_sse(raw)
    assert replies and replies[-1] == REPLY + SECOND, "Current Core SSE parser requires complete assistant text"
    state = get_json(f"/threads/{tid}/state")
    assert [m["content"] for m in state["values"]["messages"]] == [
        FIRST, REPLY + FIRST, SECOND, REPLY + SECOND]
    empty = get_json(f"/threads/{other}/state")
    assert not empty.get("values", {}).get("messages")

    sid = thread()
    get_json(f"/threads/{sid}/runs/wait", {"assistant_id": smoke, "input": {"topic": FIRST}})
    pending = get_json(f"/threads/{sid}/state")
    assert pending["values"]["draft"] == "Draft ready for: " + FIRST
    assert "approval" in pending["next"]
    get_json(f"/threads/{sid}/runs/wait", {"assistant_id": smoke, "command": {"resume": "approved"}})
    finished = get_json(f"/threads/{sid}/state")
    assert finished["values"]["approval"] == "approved" and not finished["next"]
    for target in (tid, other, sid):
        assert request(f"/threads/{target}", method="DELETE")[0] in (200, 204)
        assert request(f"/threads/{target}/state")[0] == 404
    print("PASS: auth rejection, assistant and thread lifecycle, wait, SSE messages, history, approval and deletion")


if __name__ == "__main__":
    run()
