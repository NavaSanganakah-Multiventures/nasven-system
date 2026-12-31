import base64
import hashlib
import json
import runpy
import unittest

sync = runpy.run_path("infrastructure/scripts/sync-public-vars.py")["sync"]
SITE = "ACCOUNT_WIDGET_SITE_ID"
HOSTS = "TURNSTILE_HOSTNAMES"
PUBLIC = {SITE: "example-public-site-id", HOSTS: "account.nasven.com"}
PIN = hashlib.sha256(PUBLIC[SITE].encode()).hexdigest()


class TestSync(unittest.TestCase):
    def setUp(self):
        self.raw = json.dumps(PUBLIC)
        self.store = {}
        self.methods = []

    def call(self, host, token, method, path, payload=None, allowed=None):
        if host == "secretmanager.googleapis.com":
            self.assertEqual(path, "/v1/projects/nasven/secrets/nasven-system-prod-github-vars/versions/3:access")
            return {"payload": {"data":base64.b64encode(self.raw.encode())}}
        self.assertEqual(host, "api.github.com")
        self.assertTrue(path.startswith("/repos/NavaSanganakah-Multiventures/nasven-system/actions/variables"))
        self.methods.append(method)
        if method == "GET":
            return self.store.get(path.split("/")[-1])
        self.store[payload["name"]] = payload

    def execute(self, dry=False, version="3", pin=PIN):
        sync(version, pin, dry, "mock", "mock", self.call)

    def test_dry_run(self):
        self.execute(True)
        self.assertFalse(self.methods)

    def test_create_retry_and_update(self):
        self.execute()
        self.assertEqual(self.methods.count("POST"), 2)
        self.execute()
        self.assertEqual(self.methods.count("POST"), 2)
        self.assertNotIn("PATCH", self.methods)
        self.store[SITE]["value"] = "old"
        self.execute()
        self.assertEqual(self.methods.count("PATCH"), 1)

    def test_fail_closed(self):
        for field, value in [(HOSTS,"account.nasven.com.evil.test"), (SITE,123),
                             ("TURNSTILE_SECRET_KEY","invalid"), (SITE,"different-public-site-id")]:
            self.raw = json.dumps({**PUBLIC,field:value})
            with self.assertRaises(ValueError):
                self.execute()
        for raw in ["{}", "[]", "not JSON", self.raw[:-1]+',"TURNSTILE_HOSTNAMES":"account.nasven.com"}']:
            self.raw = raw
            with self.assertRaises(ValueError):
                self.execute()
        with self.assertRaises(ValueError):
            self.execute(version="latest")
        self.assertFalse(self.methods)


if __name__ == "__main__":
    unittest.main()
