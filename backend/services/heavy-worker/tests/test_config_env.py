"""
Offline test for the worker .env loader (app/config.py).

An unreadable or unexpected .env location (for example /home/ubuntu on a CI runner,
which exists but is not readable) must never break the import. Run from
backend/services/heavy-worker:
    python3 -IB tests/test_config_env.py
"""

import os
import stat
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

tmp = Path(tempfile.mkdtemp())
missing = tmp / "absent.env"
# Import with an explicit, absent file so the import itself reads no host path.
os.environ["WORKER_ENV_FILE"] = str(missing)
os.environ.pop("K_SERVICE", None)
os.environ.pop("CLOUD_RUN_JOB", None)
from app import config  # noqa: E402

failures = []


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)
    if not ok:
        failures.append(name)


class DeniedPath(type(Path())):
    """A path whose stat() is denied, like /home/ubuntu/nasven-backend/.env on a runner."""

    def is_file(self):
        raise PermissionError(13, "Permission denied", str(self))


check("import with an absent WORKER_ENV_FILE succeeds", config.INTERNAL_WORKER_SECRET)
check("denied stat is skipped, not raised", config._read_env_file(DeniedPath("/home/ubuntu/x/.env")) is False)

if hasattr(os, "geteuid") and os.geteuid() != 0:
    locked = tmp / "locked.env"
    locked.write_text("LOCKED_KEY=1\n")
    locked.chmod(0)
    check("unreadable file is skipped", config._read_env_file(locked) is False and "LOCKED_KEY" not in os.environ)
    locked.chmod(stat.S_IRUSR | stat.S_IWUSR)

good = tmp / "good.env"
good.write_text("# c\nENVTEST_A=1\nENVTEST_B='two'\nENVTEST_KEEP=file\n")
os.environ["ENVTEST_KEEP"] = "process"
check("readable file is loaded", config._read_env_file(good) is True
      and os.environ["ENVTEST_A"] == "1" and os.environ["ENVTEST_B"] == "two")
check("process env wins over file", os.environ["ENVTEST_KEEP"] == "process")

os.environ["WORKER_ENV_FILE"] = str(good)
check("WORKER_ENV_FILE is the only candidate", config._env_file_candidates() == [good])
os.environ.pop("WORKER_ENV_FILE")
cands = config._env_file_candidates()
check("default candidates keep the legacy VPS path as a guarded fallback", config._VPS_ENV_FILE in cands)
os.environ["WORKER_ENV_FILE"] = str(good)
os.environ["K_SERVICE"] = "heavy-worker"
check("no .env is read on Cloud Run", config._env_file_candidates() == [])
os.environ.pop("K_SERVICE")
os.environ.pop("CLOUD_RUN_JOB", None)
os.environ["CLOUD_RUN_JOB"] = "j"
check("no .env is read in a Cloud Run job", config._env_file_candidates() == [])

if failures:
    raise SystemExit(f"{len(failures)} check(s) failed")
print("all worker env loader checks passed")
