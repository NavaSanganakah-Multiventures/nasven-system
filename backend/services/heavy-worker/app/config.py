"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Heavy Worker Central Configuration Module
"""

import os
from pathlib import Path

# Resolve base directories
BASE_DIR = Path(__file__).resolve().parent.parent

# Legacy VPS location, used only when the file is present and readable.
_VPS_ENV_FILE = Path("/home/ubuntu/nasven-backend/.env")


def _env_file_candidates():
    """Ordered .env files to try. Never used on Cloud Run (env comes from the service)."""
    if os.environ.get("K_SERVICE") or os.environ.get("CLOUD_RUN_JOB"):
        return []
    explicit = (os.environ.get("WORKER_ENV_FILE") or "").strip()
    if explicit:
        return [Path(explicit)]
    # Walk up from the app directory (works for both the monorepo checkout and
    # the Docker image, where the app lives at /app/app).
    return [parent / ".env" for parent in BASE_DIR.parents] + [_VPS_ENV_FILE, Path.cwd() / ".env"]


def _read_env_file(env_path):
    """Load one .env file. Returns False when it is absent or not readable (skip it)."""
    try:
        if not env_path.is_file():
            return False
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    k = k.strip()
                    v = v.strip().strip("'\"")
                    if k and k not in os.environ:
                        os.environ[k] = v
    except (OSError, UnicodeDecodeError):
        # e.g. PermissionError on /home/ubuntu of a CI runner: not a config source.
        return False
    return True


# Load environment variables from the first usable .env file, if any.
def _load_env_file():
    for env_path in _env_file_candidates():
        if _read_env_file(env_path):
            break

_load_env_file()

# Secrets & Authentication
_IS_PRODUCTION = any(
    (os.getenv(k) or "").strip().lower() == "production"
    for k in ("APP_ENV", "ENV", "NODE_ENV")
)
_raw_worker_secret = (os.getenv("INTERNAL_WORKER_SECRET") or "").strip()
if _IS_PRODUCTION and len(_raw_worker_secret) < 16:
    raise RuntimeError("INTERNAL_WORKER_SECRET must be configured (>= 16 chars) in production")
INTERNAL_WORKER_SECRET = _raw_worker_secret or "dev-only-internal-worker-secret-change-me"

# Core API Endpoint for Webhook Callbacks
CORE_API_URL = os.getenv("CORE_API_URL", "http://127.0.0.1:3000")

# Storage Path (VPS Dual-Zone Vault)
DEFAULT_STORAGE = "/var/nasven/storage" if _IS_PRODUCTION else str(BASE_DIR.parent.parent / "storage_vault")
STORAGE_VAULT_PATH = os.getenv("STORAGE_VAULT_PATH", DEFAULT_STORAGE)

# Media storage driver: "local" = disk vault, "r2" = Cloudflare R2 (S3 API)
STORAGE_DRIVER = os.getenv("STORAGE_DRIVER", "local").strip().lower()
R2_ACCOUNT_ID = os.getenv("R2_ACCOUNT_ID", "").strip()
R2_ACCESS_KEY_ID = os.getenv("R2_ACCESS_KEY_ID", "").strip()
R2_SECRET_ACCESS_KEY = os.getenv("R2_SECRET_ACCESS_KEY", "").strip()
R2_BUCKET = os.getenv("R2_BUCKET", "nasven-media").strip()
R2_ENDPOINT = os.getenv("R2_ENDPOINT", "").strip() or (
    f"https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com" if R2_ACCOUNT_ID else ""
)
# Public zone bucket (`public/` keys only). Unset: public uploads fail closed.
R2_PUBLIC_BUCKET = os.getenv("R2_PUBLIC_BUCKET", "").strip()
# VPS-only transitional switch: public keys go to R2_BUCKET (old single bucket).
R2_SINGLE_BUCKET_TRANSITIONAL = os.getenv("R2_SINGLE_BUCKET_TRANSITIONAL", "").strip().lower() == "true"
R2_PUBLIC_BASE_URL = os.getenv("R2_PUBLIC_BASE_URL", "").strip().rstrip("/")

# Worker Service Settings
HOST = os.getenv("WORKER_HOST", "127.0.0.1")
PORT = int(os.getenv("WORKER_PORT", "8000"))
DEBUG = os.getenv("DEBUG", "false").lower() == "true"

# Synchronous run endpoint (Cloud Tasks): "iam" verifies a Google ID token in the
# worker (see app/auth.py); "secret" accepts only X-Internal-Secret.
WORKER_RUN_AUTH = os.getenv("WORKER_RUN_AUTH", "secret").strip().lower()
# Must stay below the Cloud Run request timeout (300 s) so the callback still fits.
JOB_TIMEOUT_SECONDS = min(int(os.getenv("JOB_TIMEOUT_SECONDS", "240")), 280)
# iam mode: the ID token audience (this service URL, as Cloud Tasks sends it) and
# the only account allowed to call /internal/jobs/run (the Core runtime account).
WORKER_OIDC_AUDIENCE = os.getenv("WORKER_OIDC_AUDIENCE", "").strip().rstrip("/")
WORKER_EXPECTED_INVOKER_SA = os.getenv("WORKER_EXPECTED_INVOKER_SA", "").strip()
# Cloud Run disk is ephemeral: a job whose upload did not happen must not be reported as done.
WORKER_REQUIRE_UPLOAD = os.getenv("WORKER_REQUIRE_UPLOAD", "false").strip().lower() == "true"

# Worker -> Core claim and callback authentication (Core: JOB_CALLBACK_AUTH).
# Always a per-job HMAC (key JOB_CALLBACK_SECRET, else INTERNAL_WORKER_SECRET). In iam mode
# (default when WORKER_RUN_AUTH=iam) the request also carries a Google ID token of this
# service's runtime account, audience = Core URL.
CALLBACK_SECRET = os.getenv("JOB_CALLBACK_SECRET", "").strip()
WORKER_CALLBACK_AUTH = (
    os.getenv("WORKER_CALLBACK_AUTH", "").strip().lower()
    or ("iam" if WORKER_RUN_AUTH == "iam" else "secret")
)
CALLBACK_AUDIENCE = (os.getenv("WORKER_CALLBACK_AUDIENCE", "").strip() or CORE_API_URL).rstrip("/")
