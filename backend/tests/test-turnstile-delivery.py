"""Exercise the production packer with disposable non-production fixtures."""
import base64
import json
import secrets
import subprocess
import sys
import unittest

SITE = "0x4AAAAAAHLPA7PoMtIfak3-"
HOST = "account.nasven.com"


class Delivery(unittest.TestCase):
    def pack(self, secret="", site="", host="", invalid=False):
        result = subprocess.run([sys.executable, "-I", "infrastructure/scripts/pack-app-secrets.py"],
            capture_output=True, env={"TURNSTILE_SECRET_KEY": secret, "TURNSTILE_SITE_KEY": site,
            "TURNSTILE_HOSTNAMES": host, "LIVEKIT_URL": "wss://example.invalid"})
        if secret:
            self.assertNotIn(secret.encode(), result.stderr)
        if invalid:
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(result.stdout, b"")
            return
        self.assertEqual(result.returncode, 0)
        return json.loads(base64.b64decode(result.stdout))

    def test_surrounding_whitespace(self):
        value = secrets.token_hex(18)
        data = self.pack(" " + value + "\n", SITE + " ", " " + HOST)
        self.assertEqual(data["TURNSTILE_SECRET_KEY"], value)
        self.pack(value + "\n" + value, invalid=True)

    def test_existing_and_synced_public_values(self):
        value = secrets.token_hex(18)
        for data in (self.pack(value), self.pack(value, SITE, HOST)):
            self.assertEqual(data["TURNSTILE_SITE_KEY"], SITE)
            self.assertEqual(data["TURNSTILE_HOSTNAMES"], HOST)
            self.assertEqual(data["TURNSTILE_SECRET_KEY"], value)

    def test_no_partial_rotation(self):
        self.assertFalse(any(k.startswith("TURNSTILE_") for k in self.pack("", SITE, HOST)))
        self.pack(SITE, invalid=True)
        self.pack(secrets.token_hex(18), "different", HOST, True)
        self.pack(secrets.token_hex(18), SITE, "localhost", True)
        self.pack("bad\nvalue", invalid=True)


if __name__ == "__main__":
    unittest.main()
