# Production Dockerfile for Nasven Heavy Worker (Python 3.11 + FastAPI)
# 100% Portable: Runs identically on Google Cloud Run, VPS, or Docker Compose
#
# Track A note: on Cloud Run this image mounts the GCS media bucket at
# /var/nasven/storage. No application code changes are needed; the worker keeps
# writing to STORAGE_VAULT_PATH exactly as it does on the VPS.

FROM python:3.11-slim

WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

# System libraries for WeasyPrint/Pango + Devanagari (Hindi) text shaping.
# The Devanagari fonts are required: the VPS installs them via
# infrastructure/scripts/system/0009_install_devanagari_fonts_and_pango.sh,
# and without them Hindi horoscope PDFs render as boxes or blanks.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    fontconfig \
    fonts-deva \
    fonts-lohit-deva \
    fonts-gargi \
    fonts-noto-core \
    libcairo2 \
    libffi-dev \
    libgdk-pixbuf-2.0-0 \
    libharfbuzz0b \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    libpangoft2-1.0-0 \
    shared-mime-info \
    && fc-cache -f \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Default user is root so the VPS bind mount keeps working unchanged. The Cloud
# Run deploy workflow builds with --build-arg WORKER_USER=nasven (uid 10001).
ARG WORKER_USER=root
RUN useradd --system --uid 10001 --no-create-home nasven \
    && mkdir -p /var/nasven/storage \
    && chown -R nasven:nasven /var/nasven/storage

# Copy application source
COPY app ./app

# Cloud Run injects PORT; keep 8000 as the VPS/local default.
ENV PORT=8000

EXPOSE 8000

USER ${WORKER_USER}

# Respect Cloud Run's injected PORT env var, defaulting to 8000 for VPS/local
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
