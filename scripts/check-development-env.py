#!/usr/bin/env python3
"""Keep the one tracked development env file free of runtime credentials."""

from pathlib import Path
import subprocess


ROOT = Path(__file__).resolve().parents[1]
ENV_FILE = ROOT / ".env.development"


def valid_contents(contents: str) -> bool:
    active = [line.strip() for line in contents.splitlines()
              if line.strip() and not line.lstrip().startswith("#")]
    return active == ["NODE_ENV=development"]


def main() -> None:
    tracked = subprocess.run(
        ["git", "ls-files", "--error-unmatch", "--", ".env.development"],
        cwd=ROOT, capture_output=True, check=False,
    ).returncode == 0
    try:
        resolved = ENV_FILE.resolve(strict=True)
    except (OSError, RuntimeError):
        resolved = None
    if (not tracked or resolved != ENV_FILE or not ENV_FILE.is_file()
            or not valid_contents(ENV_FILE.read_text(encoding="utf-8"))):
        raise SystemExit("FAIL: tracked root .env.development must contain only NODE_ENV=development")
    print("PASS: tracked root .env.development contains only NODE_ENV=development")


if __name__ == "__main__":
    main()
