"""Log-safe rendering of identifiers that came from a request (log injection guard)."""


def clean(value: object) -> str:
    """Drop line breaks and other control characters and cap the length, so a value
    taken from a request body can never forge or split a log line."""
    text = str(value).replace("\r", "").replace("\n", "")
    return "".join(ch for ch in text if ch.isprintable())[:80]
