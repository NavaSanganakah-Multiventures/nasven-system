"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Heavy Worker Central Configuration Module
"""

import os
from pathlib import Path

# Resolve base directories
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables from root or local .env if present
def _load_env_file():
    candidates = [
        # Monorepo root: <repo>/.env (layout: backend/services/heavy-worker)
        BASE_DIR.parents[2] / ".env",
        BASE_DIR.parent.parent / ".env",
        Path("/home/ubuntu/nasven-backend/.env"),
        Path.cwd() / ".env",
    ]
    for env_path in candidates:
        if env_path.is_file():
            try:
                with open(env_path, "r", encoding="utf-8") as f:
                    for line in f:
                        line = line.strip()
                        if line and not line.startswith("#") and "=" in line:
                            k, v = line.split("=", 1)
                            k = k.strip()
                            v = v.strip().strip("'\"")
                            if k and k not in os.environ:
                                os.environ[k] = v
            except Exception:
                pass
            break

_load_env_file()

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
