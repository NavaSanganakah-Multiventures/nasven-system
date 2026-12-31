"""Actual Cowork graph recovery on isolated CI PostgreSQL, never production."""
import os
import sys

from langchain_core.messages import HumanMessage
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.types import Command
from psycopg.conninfo import make_conninfo

# Use the existing graph builders, not a second implementation of the nodes.
from graph import _builder, _chat_builder

TOPIC = "प्रकाश संश्लेषण के काल्पनिक पाठ के नोट्स"
NEXT = "अब दोहराने के लिए एक प्रश्न"
DRAFT = f"Draft ready for: {TOPIC}"
SMOKE = {"configurable": {"thread_id": "ci-smoke-lesson"}}
CHAT = {"configurable": {"thread_id": "ci-chat-lesson"}}
OTHER = {"configurable": {"thread_id": "ci-unrelated-lesson"}}


def chat_history(chat, expected):
    messages = chat.get_state(CHAT).values["messages"]
    assert [message.type for message in messages] == ["human", "ai"] * len(expected)
    for index, note in enumerate(expected):
        assert messages[index * 2].content == note
        assert messages[index * 2 + 1].content == f"Local demo reply (no LLM key yet): {note}"


def run(phase, uri):
    with PostgresSaver.from_conn_string(uri) as saver:
        if phase == "prepare":
            saver.setup()
        smoke = _builder.compile(checkpointer=saver)
        chat = _chat_builder.compile(checkpointer=saver)

        if phase == "prepare":
            result = smoke.invoke({"topic": TOPIC}, SMOKE, durability="sync")
            assert result["draft"] == DRAFT
            paused = smoke.get_state(SMOKE)
            assert paused.next == ("approval",)
            assert paused.values["draft"] == DRAFT
            assert "approval" not in paused.values
            chat.invoke({"messages": [HumanMessage(content=TOPIC, id="ci-first")]},
                        CHAT, durability="sync")
            chat_history(chat, [TOPIC])
        elif phase == "resume":
            paused = smoke.get_state(SMOKE)
            assert paused.next == ("approval",)
            assert paused.values["draft"] == DRAFT
            chat_history(chat, [TOPIC])
            assert not chat.get_state(OTHER).values.get("messages")
            updates = list(smoke.stream(Command(resume="approved"), SMOKE,
                                        stream_mode="updates", durability="sync"))
            assert any(update.get("approval", {}).get("approval") == "approved"
                       for update in updates)
            assert not any("draft" in update for update in updates), "Committed draft replayed"
            finished = smoke.get_state(SMOKE)
            assert not finished.next
            assert finished.values == {"topic": TOPIC, "draft": DRAFT, "approval": "approved"}
            chat_updates = list(chat.stream(
                {"messages": [HumanMessage(content=NEXT, id="ci-second")]},
                CHAT, stream_mode="updates", durability="sync"))
            assert sum("reply" in update for update in chat_updates) == 1
            chat_history(chat, [TOPIC, NEXT])
        elif phase == "verify":
            done = smoke.get_state(SMOKE)
            assert not done.next
            assert done.values == {"topic": TOPIC, "draft": DRAFT, "approval": "approved"}
            chat_history(chat, [TOPIC, NEXT])
            assert not chat.get_state(OTHER).values.get("messages")
        else:
            raise ValueError("unknown CI phase")
        print(f"PASS checkpoint recovery: {phase}")


if __name__ == "__main__":
    assert os.environ.get("COWORK_LANGGRAPH_ENV") == "test"
    assert os.environ.get("COWORK_SKILL_EXECUTE") == "0"
    assert os.environ.get("LANGGRAPH_STRICT_MSGPACK") == "true"
    assert not os.environ.get("GOOGLE_API_KEY")
    assert not os.environ.get("LANGSMITH_API_KEY")
    # Build connection parameters only for the dedicated internal CI database.
    # There is no arbitrary URL override or credential checked into the repo.
    uri = make_conninfo(host="cowork-checkpoint-db", port=5432, user="checkpoint_ci",
                        dbname="checkpoint_ci", password=os.environ["POSTGRES_PASSWORD"],
                        connect_timeout=5)
    run(sys.argv[1], uri)
