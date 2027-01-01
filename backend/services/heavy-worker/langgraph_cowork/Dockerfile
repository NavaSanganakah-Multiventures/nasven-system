# NASVEN Cowork LangGraph service — SUCCESSOR deployment unit.
# Runs ONLY the cowork graphs (chat_agent / skill_agent / smoke_agent).
# Browser traffic must never reach this container directly: core-api is the
# sole caller (COWORK_LANGGRAPH_URL + x-cowork-secret). Publish the port on
# loopback (same-host core-api) or on a private network/VPN between hosts —
# never on a public interface. See DEPLOY-VPS.md.
#
# Note: `langgraph dev` is the OSS dev server (single-process). For larger
# production scale use the licensed `langgraph up` platform with Postgres
# persistence instead; the graphs/auth/requirements here carry over.
FROM python:3.12-slim

WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY graph.py auth.py security.py chat_usage.py langgraph.json ./
COPY skills ./skills

# Run unprivileged: nothing here needs root, and a prompt-injected agent
# path must never own the container. The .langgraph_api volume is chowned
# to this uid by deploy-cowork.yml before the first non-root start.
RUN useradd --create-home --uid 10001 app \
 && chown -R app:app /app
USER app

EXPOSE 2024

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:2024/ok', timeout=4)"

CMD ["langgraph", "dev", "--no-browser", "--no-reload", "--host", "0.0.0.0", "--port", "2024"]
