"""
Offline test for infrastructure/scripts/vault-to-r2.py (fake vault, fake S3 client).
Run: python3 -IB backend/tests/test-vault-to-r2.py
"""
import hashlib
import importlib.util
import io
import json
import os
import stat
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('vault_to_r2', ROOT / 'infrastructure/scripts/vault-to-r2.py')
v2r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v2r)

failures = 0


def check(label, cond):
    global failures
    print(('PASS ' if cond else 'FAIL ') + label)
    if not cond:
        failures += 1


class NotFound(Exception):
    response = {'Error': {'Code': 'NoSuchKey'}}


class FakeS3:
    def __init__(self, corrupt=False):
        self.buckets, self.calls, self.corrupt = {}, [], corrupt

    def get_object(self, Bucket, Key):
        self.calls.append(('get', Bucket, Key))
        data = self.buckets.get(Bucket, {}).get(Key)
        if data is None:
            raise NotFound()
        return {'Body': io.BytesIO(data)}

    def upload_file(self, path, bucket, key, ExtraArgs=None):
        self.calls.append(('put', bucket, key))
        data = Path(path).read_bytes()
        self.buckets.setdefault(bucket, {})[key] = data + b'x' if self.corrupt else data


class Args:
    def __init__(self, vault, manifest, apply=False):
        self.vault, self.manifest, self.apply = vault, manifest, apply


tmp = Path(tempfile.mkdtemp())
vault = tmp / 'vault'
(vault / 'public/org1').mkdir(parents=True)
(vault / 'private/org1').mkdir(parents=True)
(vault / 'public/org1/logo.png').write_bytes(b'public-bytes')
(vault / 'private/org1/report.pdf').write_bytes(b'%PDF private bytes')
(vault / 'private/link.pdf').symlink_to(vault / 'private/org1/report.pdf')
(vault / 'scratch').mkdir()
(vault / 'scratch/tmp.bin').write_bytes(b'not a zone')
before = {p: p.read_bytes() for p in vault.rglob('*') if p.is_file() and not p.is_symlink()}
sha = lambda b: hashlib.sha256(b).hexdigest()

# Secret-looking value is built at runtime; it must never reach output or the manifest.
SECRET = 'S' + 'ecret' + '-' + 'x9'
env = {'R2_BUCKET': 'priv-b', 'R2_PUBLIC_BUCKET': 'pub-b', 'R2_ENDPOINT': 'https://r2.fixture.invalid',
       'R2_ACCESS_KEY_ID': 'fixture-id', 'R2_SECRET_ACCESS_KEY': SECRET}


def go(apply, client, e=env, manifest=None):
    lines = []
    m = manifest or str(tmp / 'm.json')
    code = v2r.run(Args(str(vault), m, apply), e, client, lines.append)
    return code, lines, json.loads(Path(m).read_text())


# Dry run: no client, no network, manifest written 0600.
class Boom:
    def __getattr__(self, name):
        raise AssertionError('dry run touched the network')
code, lines, man = go(False, Boom())
st = {e['key']: e['status'] for e in man['entries']}
check('dry run exits 0 and copies nothing', code == 0 and st['public/org1/logo.png'] == 'would_copy' and st['private/org1/report.pdf'] == 'would_copy')
check('dry run records size, sha256 and bucket per zone', {e['key']: (e['bucket'], e['sha256']) for e in man['entries']}['public/org1/logo.png'] == ('pub-b', sha(b'public-bytes')))
check('symlink and unknown zone are skipped, never followed', st['private/link.pdf'] == 'skipped_not_regular' and st['scratch'] == 'skipped_unknown_zone')
check('manifest is owner-only (0600)', stat.S_IMODE((tmp / 'm.json').stat().st_mode) == 0o600)

# Apply: right bucket, verified, idempotent.
fake = FakeS3()
code, lines, man = go(True, fake)
st = {e['key']: e['status'] for e in man['entries']}
check('apply copies public to the public bucket and private to the private bucket',
      fake.buckets['pub-b'] == {'public/org1/logo.png': b'public-bytes'} and fake.buckets['priv-b'] == {'private/org1/report.pdf': b'%PDF private bytes'})
check('apply reports copied_verified and exits 0', code == 0 and st['public/org1/logo.png'] == 'copied_verified' and st['private/org1/report.pdf'] == 'copied_verified')
fake.calls.clear()
code, _, man = go(True, fake)
check('second run skips identical objects and uploads nothing', code == 0 and not [c for c in fake.calls if c[0] == 'put']
      and {e['status'] for e in man['entries'] if e['bucket']} == {'skipped_identical'})

# Conflict: different content already in R2 is never overwritten.
fake.buckets['priv-b']['private/org1/report.pdf'] = b'someone else'
code, _, man = go(True, fake)
check('different existing object is a conflict, not overwritten, exit 1',
      code == 1 and fake.buckets['priv-b']['private/org1/report.pdf'] == b'someone else'
      and {e['key']: e['status'] for e in man['entries']}['private/org1/report.pdf'] == 'conflict_different_content')

# Verification catches a bad upload.
code, _, man = go(True, FakeS3(corrupt=True))
check('checksum mismatch after upload is verify_failed, exit 1', code == 1 and any(e['status'] == 'verify_failed' for e in man['entries']))

# No public bucket: public files are refused, private still copied.
fake = FakeS3()
code, _, man = go(True, fake, {k: val for k, val in env.items() if k != 'R2_PUBLIC_BUCKET'})
st = {e['key']: e['status'] for e in man['entries']}
check('no public bucket: public refused (exit 1), private copied, nothing under public/ uploaded',
      code == 1 and st['public/org1/logo.png'] == 'error_no_public_bucket' and st['private/org1/report.pdf'] == 'copied_verified'
      and list(fake.buckets) == ['priv-b'])

# Symlinked / missing zone: recorded, warned, exit 1 for a symlink; a missing zone is recorded only.
# A 0644 manifest that already exists is rewritten as 0600.
zv = tmp / 'zvault'
(zv / 'public').mkdir(parents=True)
(zv / 'public/a.png').write_bytes(b'a')
(zv / 'real-private').mkdir()
(zv / 'private').symlink_to(zv / 'real-private')
zm = tmp / 'zm.json'
zm.write_text('old')
zm.chmod(0o644)
zl = []
zcode = v2r.run(Args(str(zv), str(zm), False), env, Boom(), zl.append)
zst = {e['key']: e['status'] for e in json.loads(zm.read_text())['entries']}
check('symlinked zone is recorded as zone_skipped_symlink, warned, exit 1',
      zcode == 1 and zst.get('private') == 'zone_skipped_symlink' and any('WARNING' in l and 'private' in l for l in zl))
check('pre-existing 0644 manifest is tightened to 0600', stat.S_IMODE(zm.stat().st_mode) == 0o600)
(zv / 'private').unlink()
zcode = v2r.run(Args(str(zv), str(zm), False), env, Boom(), lambda s: None)
check('missing zone is recorded as zone_skipped_missing (not silent)',
      {e['key']: e['status'] for e in json.loads(zm.read_text())['entries']}.get('private') == 'zone_skipped_missing')
check('one missing zone exits 1 by default (wrong path / partial restore)', zcode == 1)
class AllowArgs(Args):
    allow_missing_zone = True
zcode = v2r.run(AllowArgs(str(zv), str(zm), False), env, Boom(), lambda s: None)
check('--allow-missing-zone accepts one absent zone (exit 0)', zcode == 0)
# Both zones absent, or zones without files: error even with the flag.
wv = tmp / 'wrongvault'
(wv / 'other').mkdir(parents=True)
wl = []
check('both zones missing exits 1 with a clear error, even with the flag',
      v2r.run(AllowArgs(str(wv), str(tmp / 'w.json'), False), env, Boom(), wl.append) == 1 and any('ERROR' in l and 'wrong --vault' in l for l in wl))
ev = tmp / 'emptyvault'
(ev / 'public').mkdir(parents=True)
(ev / 'private').mkdir()
el = []
check('zones present but zero files exits 1 with a clear error',
      v2r.run(Args(str(ev), str(tmp / 'e.json'), False), env, Boom(), el.append) == 1 and any('no files found' in l for l in el))

# Misconfiguration.
def exits(e, apply=False):
    try:
        v2r.run(Args(str(vault), str(tmp / 'x.json'), apply), e, FakeS3(), lambda s: None)
    except SystemExit:
        return True
    return False
check('public bucket equal to private bucket is refused', exits({**env, 'R2_PUBLIC_BUCKET': 'priv-b'}))
check('--apply without credentials is refused', exits({k: val for k, val in env.items() if k != 'R2_SECRET_ACCESS_KEY'}, True))

# No secret in output or manifest; source vault untouched.
_, lines, _ = go(True, FakeS3())
blob = '\n'.join(lines) + (tmp / 'm.json').read_text()
check('credentials never appear in output or manifest', SECRET not in blob and 'fixture-id' not in blob)
check('vault is unchanged (nothing deleted or rewritten)', before == {p: p.read_bytes() for p in vault.rglob('*') if p.is_file() and not p.is_symlink()})

# Credentials only from the environment: no CLI option can carry them.
src = (ROOT / 'infrastructure/scripts/vault-to-r2.py').read_text()
check('script has no credential command-line options', '--secret' not in src and '--access-key' not in src and '--key-id' not in src)

# Read-only DB comparison.
keys = tmp / 'db_keys.txt'
keys.write_text('public/org1/logo.png\nprivate/org1/gone.pdf\n')
out = []
code = v2r.compare_keys(str(vault), str(keys), out.append)
check('compare lists DB rows without a file and files without a DB row',
      code == 1 and any('db_row_without_file' in l and 'gone.pdf' in l for l in out)
      and any('file_without_db_row' in l and 'report.pdf' in l for l in out))

# CLI defaults to dry run.
rc = v2r.main(['--vault', str(vault), '--manifest', str(tmp / 'cli.json')], env, Boom())
check('CLI without --apply is a dry run', rc == 0 and json.loads((tmp / 'cli.json').read_text())['mode'] == 'dry-run')

print(f'{failures} failure(s)')
sys.exit(1 if failures else 0)
