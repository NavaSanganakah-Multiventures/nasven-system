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
