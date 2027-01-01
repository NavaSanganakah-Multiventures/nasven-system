# Cowork saved-thread recovery contract

During the stateless migration a conversation's assigned LangGraph thread is
durable state, not a cache. A run HTTP 404 no longer clears the saved thread
or creates a replacement. If the thread state can be read and a fresh
assistant search returns a different ID, both wait and stream may retry once
against the same thread, retaining same-thread deduplication and provider.
Otherwise return the existing error envelope with a fixed, recovery-oriented
message (no raw upstream response). A missing or unreachable thread must be
recovered or the user must explicitly create a new conversation; a successful
new response does not prove old history was restored.

This preserves existing conversation identifiers and prevents a silently
forked history during a restart or staged migration. It does not implement
checkpoint import, cross-instance routing or automated restoration. No route,
database schema or mandatory request fields change.
