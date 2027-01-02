"""Smoke test for a Core revision URL (tagged candidate or the service URL). Reads no secret values.

Usage: TOKEN=<google id token> [EXPECTED_ISSUER=https://...] python3 -IB core_smoke.py <https base URL>
Checks /live and /health return 200 (six tries, ten seconds apart) and, when EXPECTED_ISSUER is set,
that /.well-known/openid-configuration reports exactly that issuer. Only status codes and the
issuer comparison are printed, never response bodies or the token.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

TRIES = 6
PAUSE = 10


def fetch(url, token, timeout=20):
    """Returns (status, body bytes); status 0 when the request itself failed."""
    req = urllib.request.Request(url, headers={'Authorization': f'Bearer {token}'} if token else {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.read(1_000_000)
    except urllib.error.HTTPError as exc:
        return exc.code, b''
    except (urllib.error.URLError, OSError):
        return 0, b''


def wait_ok(base, path, token, tries=TRIES, pause=PAUSE, get=fetch):
    for attempt in range(1, tries + 1):
        status, _ = get(base + path, token)
        print(f'{path} attempt {attempt} -> HTTP {status}')
        if status == 200:
            return True
        if attempt < tries:
            time.sleep(pause)
    return False


def check_issuer(base, token, expected, get=fetch):
    status, body = get(base + '/.well-known/openid-configuration', token)
    print(f'/.well-known/openid-configuration -> HTTP {status}')
    if status != 200:
        return False
    try:
        issuer = json.loads(body).get('issuer')
    except (ValueError, AttributeError):
        print('discovery document is not a JSON object')
        return False
    print('issuer matches expected' if issuer == expected else 'issuer does NOT match expected')
    return issuer == expected


def smoke(base, token, expected_issuer='', tries=TRIES, pause=PAUSE, get=fetch):
    if not base.startswith('https://'):
        print('base URL must be https')
        return False
    base = base.rstrip('/')
    ok = all([wait_ok(base, p, token, tries, pause, get) for p in ('/live', '/health')])
    if ok and expected_issuer:
        ok = check_issuer(base, token, expected_issuer.rstrip('/'), get)
    return ok


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 1:
        return __doc__
    return 0 if smoke(argv[0], os.environ.get('TOKEN', ''), os.environ.get('EXPECTED_ISSUER', '')) else 1


if __name__ == '__main__':
    sys.exit(main())
