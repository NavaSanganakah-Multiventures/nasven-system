"""Narrow SDK-reported token metadata contract for the single-call chat graph."""

CHAT_REPLY_USAGE_SCOPE = "chat_reply_model"


def reported_chat_usage(raw_usage):
    """Copy only complete, bounded normalized counts; missing is not zero.

    These are SDK-reported counters, not a bill, money estimate, or aggregate
    across independent model calls. No raw provider metadata is retained.
    """
    keys = ("input_tokens", "output_tokens", "total_tokens")
    if isinstance(raw_usage, dict) and all(
        type(raw_usage.get(key)) is int and 0 <= raw_usage[key] <= 2_147_483_647
        for key in keys
    ):
        return {key: raw_usage[key] for key in keys}
    return None


def reported_gemini_usage(metadata):
    """Normalize the direct SDK response, including reported reasoning/tool tokens."""
    if metadata is None:
        return None
    prompt = getattr(metadata, "prompt_token_count", None)
    candidates = getattr(metadata, "candidates_token_count", None)
    total = getattr(metadata, "total_token_count", None)
    tool = getattr(metadata, "tool_use_prompt_token_count", None)
    thoughts = getattr(metadata, "thoughts_token_count", None)
    counts = (prompt, candidates, total, 0 if tool is None else tool, 0 if thoughts is None else thoughts)
    if not all(type(count) is int and 0 <= count <= 2_147_483_647 for count in counts):
        return None
    prompt, candidates, total, tool, thoughts = counts
    # Optional fields may be omitted only when all reported counts reconcile.
    if prompt + tool + candidates + thoughts != total:
        return None
    return reported_chat_usage({"input_tokens": prompt + tool, "output_tokens": candidates + thoughts, "total_tokens": total})
