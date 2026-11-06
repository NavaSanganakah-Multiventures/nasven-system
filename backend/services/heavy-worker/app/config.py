"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Heavy Worker Central Configuration Module
"""

import os
from pathlib import Path

# Resolve base directories
BASE_DIR = Path(__file__).resolve().parent.parent

# Secrets & Authentication
INTERNAL_WORKER_SECRET = os.getenv(
    "INTERNAL_WORKER_SECRET",
    "dev-only-internal-worker-secret-change-me"
)

# Core API Endpoint for Webhook Callbacks
CORE_API_URL = os.getenv("CORE_API_URL", "http://127.0.0.1:3000")

# Storage Path (VPS Dual-Zone Vault)
DEFAULT_STORAGE = "/var/nasven/storage" if os.getenv("NODE_ENV") == "production" else str(BASE_DIR.parent.parent / "storage_vault")
STORAGE_VAULT_PATH = os.getenv("STORAGE_VAULT_PATH", DEFAULT_STORAGE)

# Worker Service Settings
HOST = os.getenv("WORKER_HOST", "127.0.0.1")
PORT = int(os.getenv("WORKER_PORT", "8000"))
DEBUG = os.getenv("DEBUG", "false").lower() == "true"
