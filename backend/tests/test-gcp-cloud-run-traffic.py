"""Offline contract for the Core deploy helpers (no Google calls, no real secrets)."""
import importlib.util
import io
import json
import secrets
import sys
import threading
from contextlib import redirect_stdout
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / f'infrastructure/gcp/{name}.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


traffic, smoke = load('cloud_run_traffic'), load('core_smoke')
FAILS = []


def check(name, cond):
    print(('PASS ' if cond else 'FAIL ') + name)
    if not cond:
        FAILS.append(name)


def quiet(fn, *a, **k):
    with redirect_stdout(io.StringIO()) as out:
        return fn(*a, **k), out.getvalue()


def svc(*entries):
    return {'status': {'traffic': list(entries)}}


old = {'revisionName': 'core-00007', 'percent': 100, 'latestRevision': True}
cand = {'revisionName': 'core-00008', 'percent': 0, 'tag': 'candidate', 'url': 'https://candidate---core-x.a.run.app'}
check('serving picks the revision holding traffic, not the untrafficked candidate', traffic.serving(svc(old, cand)) == 'core-00007')
check('serving picks the largest share of a split', traffic.serving(svc({'revisionName': 'a', 'percent': 10}, {'revisionName': 'b', 'percent': 90})) == 'b')
check('serving is empty for a new service', traffic.serving({}) == '' and traffic.serving(svc()) == '' and traffic.serving({'status': {}}) == '')
check('serving ignores zero-percent entries', traffic.serving(svc({'revisionName': 'a', 'percent': 0})) == '')
check('tagged url and revision are found by tag', traffic.tagged_url(svc(old, cand), 'candidate') == cand['url'] and traffic.tagged_revision(svc(old, cand), 'candidate') == 'core-00008')
check('missing tag gives empty values', traffic.tagged_url(svc(old), 'candidate') == '' and traffic.tagged_revision(svc(old), 'candidate') == '')
check('a non-https tagged url is refused', traffic.tagged_url(svc({**cand, 'url': 'http://x'}), 'candidate') == '')

token = secrets.token_hex(8)
base = 'https://candidate---core-x.a.run.app'
issuer = 'https://api.example.test'


def server(routes):
    """routes: path -> (status, body); returns a get() that records the bearer and the paths."""
    seen = []

    def get(url, tok, timeout=20):
        path = url[len(base):]
        seen.append((path, tok))
        return routes.get(path, (404, b''))
    get.seen = seen
    return get


good = {'/live': (200, b'{}'), '/health': (200, b'{}'),
        '/.well-known/openid-configuration': (200, json.dumps({'issuer': issuer}).encode())}
ok, out = quiet(smoke.smoke, base, token, issuer, 2, 0, server(good))
check('smoke passes with live, health and a matching issuer', ok is True)
check('smoke output never contains the token', token not in out)
get = server(good)
quiet(smoke.smoke, base, token, issuer, 2, 0, get)
check('smoke sends the identity token on every request', {t for _, t in get.seen} == {token} and len(get.seen) == 3)
wrong = {**good, '/.well-known/openid-configuration': (200, json.dumps({'issuer': 'https://other.example.test'}).encode())}
check('smoke fails when the issuer differs', quiet(smoke.smoke, base, token, issuer, 1, 0, server(wrong))[0] is False)
check('smoke fails when the issuer only extends the expected one', quiet(smoke.smoke, base, token, issuer, 1, 0, server({**good, '/.well-known/openid-configuration': (200, json.dumps({'issuer': issuer + '/x'}).encode())}))[0] is False)
check('smoke fails when discovery is not JSON', quiet(smoke.smoke, base, token, issuer, 1, 0, server({**good, '/.well-known/openid-configuration': (200, b'<html>')}))[0] is False)
check('smoke fails when the discovery document is missing', quiet(smoke.smoke, base, token, issuer, 1, 0, server({'/live': (200, b''), '/health': (200, b'')}))[0] is False)
check('smoke fails when /health is 503', quiet(smoke.smoke, base, token, issuer, 2, 0, server({**good, '/health': (503, b'')}))[0] is False)
check('smoke fails when /live is unreachable', quiet(smoke.smoke, base, token, issuer, 2, 0, server({**good, '/live': (0, b'')}))[0] is False)
check('smoke without an expected issuer skips the discovery check', quiet(smoke.smoke, base, token, '', 1, 0, server({'/live': (200, b''), '/health': (200, b'')}))[0] is True)
check('smoke refuses a non-https base URL even when every route answers 200', quiet(smoke.smoke, 'http://x.example.test', token, '', 1, 0, lambda u, t, timeout=20: (200, b'{}'))[0] is False)

calls = []
flaky = iter([(503, b''), (200, b'')])
quiet(smoke.wait_ok, base, '/live', token, 3, 0, lambda u, t, timeout=20: (calls.append(u), next(flaky))[1])
check('smoke retries until the route answers 200', len(calls) == 2)


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200 if self.headers.get('Authorization') == f'Bearer {token}' else 401)
        self.end_headers()
        self.wfile.write(b'{}')

    def log_message(self, *args):
        pass


httpd = HTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()
status, _ = smoke.fetch(f'http://127.0.0.1:{httpd.server_port}/live', token)
status_no, _ = smoke.fetch(f'http://127.0.0.1:{httpd.server_port}/live', 'wrong')
httpd.shutdown()
check('fetch sends the bearer header and reports the status code', status == 200 and status_no == 401)
check('fetch reports 0 when the host is unreachable', smoke.fetch('http://127.0.0.1:1/live', token, timeout=1)[0] == 0)

workflow = (ROOT / '.github/workflows/deploy-core-cloud-run.yml').read_text()
check('workflow deploys an existing service with no traffic and a candidate tag', '--no-traffic --tag candidate' in workflow)
check('workflow promote input defaults to none', "promote:" in workflow and "default: none" in workflow and "options: [\"none\", \"10\", \"100\"]" in workflow)

print(f'{len(FAILS)} failure(s)')
sys.exit(1 if FAILS else 0)
