"""Read a pinned public configuration and update only approved repo variables."""
import base64
import hashlib
import http.client
import json
import os
import re
import sys

REPO = "NavaSanganakah-Multiventures/nasven-system"
SOURCE = "projects/nasven/secrets/nasven-system-prod-github-vars"
SITE = "ACCOUNT_WIDGET_SITE_ID"
HOSTS = "TURNSTILE_HOSTNAMES"


def unique(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError("duplicate field")
    return dict(pairs)


def validate(raw, fingerprint):
    data = json.loads(raw, object_pairs_hook=unique)
    if not isinstance(data, dict) or set(data) != {SITE, HOSTS}:
        raise ValueError("unexpected fields")
    if data[HOSTS] != "account.nasven.com":
        raise ValueError("unexpected hostname")
    site = data[SITE]
    if not isinstance(site, str) or not re.fullmatch(r'[A-Za-z0-9_-]{16,128}', site):
        raise ValueError("invalid public ID")
    if hashlib.sha256(site.encode()).hexdigest() != fingerprint:
        raise ValueError("unapproved public ID")
    return data


def request(host, token, method, path, payload=None, allowed=(200,)):
    if not token:
        raise ValueError("missing token")
    client = http.client.HTTPSConnection(host, timeout=15)
    try:
        headers = {"Authorization": "Bearer " + token, "User-Agent": "NASVEN-config",
                   "Content-Type": "application/json"}
        client.request(method, path, json.dumps(payload) if payload else None, headers)
        response = client.getresponse()
        if response.status not in allowed:
            raise RuntimeError("unexpected status")
        return json.loads(response.read(131072)) if response.status == 200 else None
    finally:
        client.close()


def sync(version, fingerprint, dry, google, github, call=request):
    if not re.fullmatch('[1-9][0-9]{0,17}', version):
        raise ValueError("numeric version required")
    path = f"/v1/{SOURCE}/versions/{version}:access"
    response = call("secretmanager.googleapis.com", google, "GET", path)
    data = validate(base64.b64decode(response["payload"]["data"], validate=True), fingerprint)
    if dry:
        print("Validated public widget ID and hostname. No GitHub writes.")
        return
    root = f"/repos/{REPO}/actions/variables"
    def api(method, suffix, **kwargs):
        return call("api.github.com", github, method, root + suffix, **kwargs)
    current = {k: api("GET", "/" + k, allowed=(200,404)) for k in (HOSTS,SITE)}
    for key, old in current.items():
        if old is None:
            api("POST", "", payload={"name":key, "value":data[key]}, allowed=(201,))
        elif old["value"] != data[key]:
            api("PATCH", "/" + key, payload={"name":key, "value":data[key]}, allowed=(204,))
        if api("GET", "/" + key)["value"] != data[key]:
            raise RuntimeError("verification failed")
        print("Verified", key)


if __name__ == "__main__":
    try:
        sync(os.environ["VERSION"], os.environ["PIN"], os.environ["DRY_RUN"] != "false",
             os.environ["ACCESS_TOKEN"], os.getenv("GH_TOKEN"))
    except Exception:
        sys.exit("Public configuration sync failed. Check permissions, version and pin. Verify both variables before release.")
