"""Validate a pinned public configuration without GitHub write access."""
import base64
import hashlib
import http.client
import json
import os
import re
import sys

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


def read_version(token, path):
    if not token:
        raise ValueError("missing token")
    client = http.client.HTTPSConnection("secretmanager.googleapis.com", timeout=15)
    try:
        headers = {"Authorization": "Bearer " + token, "User-Agent": "NASVEN-config"}
        client.request("GET", path, headers=headers)
        response = client.getresponse()
        if response.status != 200:
            raise RuntimeError("unexpected status")
        return json.loads(response.read(131072))
    finally:
        client.close()


def validate_version(version, fingerprint, google, read=read_version):
    if not re.fullmatch('[1-9][0-9]{0,17}', version):
        raise ValueError("numeric version required")
    path = f"/v1/{SOURCE}/versions/{version}:access"
    response = read(google, path)
    validate(base64.b64decode(response["payload"]["data"], validate=True), fingerprint)
    print("Validated public widget ID and hostname. No GitHub writes.")


if __name__ == "__main__":
    try:
        validate_version(os.environ["VERSION"], os.environ["PIN"], os.environ["ACCESS_TOKEN"])
    except Exception:
        sys.exit("Public configuration validation failed. Check permissions, version and pin.")
