"""Offline contract for infrastructure/gcp (no Google or GitHub calls)."""
import importlib.util
import json
import re
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('rt', ROOT / 'infrastructure/gcp/core_api_runtime.py')
rt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rt)
data = rt.load()
FAILS = []


def check(name, cond):
    print(('PASS ' if cond else 'FAIL ') + name)
    if not cond:
        FAILS.append(name)


def raises(fn):
    try:
        fn()
    except SystemExit:
        return True
    return False


good_vars = json.dumps({
    'API_PUBLIC_URL': 'https://api.example.test', 'OIDC_ISSUER': 'https://api.example.test',
    'ALLOWED_ORIGINS': 'https://app.example.test', 'ACCOUNT_LOGIN_URL': 'https://account.example.test',
    'R2_ACCOUNT_ID': 'acct', 'R2_BUCKET': 'nasven-stage-media', 'SMTP_HOST': '  ',
})
all_versions = lambda sid: '3'
env_vars, refs, skipped = rt.render(data, 'staging', good_vars, all_versions)
check('fixed runtime values cannot be overridden', env_vars['PLATFORM'] == 'cloud-run' and env_vars['STORAGE_DRIVER'] == 'r2')
check('pool bound comes from registry', env_vars['DATABASE_POOL_MAX'] == '5')
check('blank optional values are dropped', 'SMTP_HOST' not in env_vars)
check('secret refs are pinned numeric versions', all(r.endswith(':3') for r in refs.split(',')))
check('staging ids use staging prefix', 'DATABASE_URL=nasven-system-staging-database-url:3' in refs)
check('no secret name leaks into env vars', not set(env_vars) & {s['name'] for s in data['protected_env']})

only_required = lambda sid: '1' if any(rt.resource_id('staging', s['name']) == sid for s in data['protected_env'] if s.get('required')) else None
_, refs2, skipped2 = rt.render(data, 'staging', good_vars, only_required)
check('optional secrets are skipped, not fatal', 'GEMINI_API_KEY' in skipped2 and 'GEMINI_API_KEY' not in refs2)
check('missing required secret blocks deploy', raises(lambda: rt.render(data, 'staging', good_vars, lambda sid: None)))

bad = json.loads(good_vars)
check('unknown variable rejected', raises(lambda: rt.validate_vars(data, json.dumps({**bad, 'PLATFORM': 'vps'}))))
check('secret name in vars rejected', raises(lambda: rt.validate_vars(data, json.dumps({**bad, 'JWT_ACCESS_SECRET': 'x'}))))
check('non-https API URL rejected', raises(lambda: rt.validate_vars(data, json.dumps({**bad, 'API_PUBLIC_URL': 'http://x'}))))
check('missing required variable rejected', raises(lambda: rt.validate_vars(data, json.dumps({'R2_BUCKET': 'b'}))))
check('non-object vars rejected', raises(lambda: rt.validate_vars(data, '[]')))

url = rt.normalize_database_url('postgresql://u:p@h.example/db?sslmode=require&channel_binding=require')
check('database URL gets exactly one verify-full', url.count('sslmode=') == 1 and 'sslmode=verify-full' in url and 'channel_binding=require' in url)
check('strict IP/CIDR accepted', rt.strict_networks('203.0.113.4, 198.51.100.0/24'))
check('wildcard IP rejected', not rt.strict_networks('103.21.*'))
check('zero prefix and netmask rejected like preflight', not rt.strict_networks('0.0.0.0/0') and not rt.strict_networks('10.0.0.0/255.255.255.0'))
check('IPv6 CIDR accepted', rt.strict_networks('2001:db8::/48'))
check('zone id and non-ASCII prefix rejected cleanly', not rt.strict_networks('fe80::1%eth0') and not rt.strict_networks('10.0.0.0/\u00b2'))
cfgs = {e: rt.settings(data, e)['DEPLOYER_SA'] for e in ('staging', 'production')}
check('staging and production use separate deployers', cfgs['staging'] != cfgs['production'])

with tempfile.TemporaryDirectory() as tmp:
    out = Path(tmp) / 'env.yaml'
    rt.write_env_file(out, {'A': 'x: "y"'})
    check('env file is private and quoted', (out.stat().st_mode & 0o777) == 0o600 and out.read_text() == 'A: "x: \\"y\\""\n')

written = {}
source = {'NEON_DATABASE_URL': 'postgres://u:p@h/db?sslmode=require', 'JWT_ACCESS_SECRET': 'a' * 32,
          'ADMIN_ALLOWED_IPS': '103.21.*', 'R2_BUCKET': 'nasven-media', 'CATALYST_AI_TOKEN': 'never'}
existing = {rt.resource_id('production', 'JWT_ACCESS_SECRET')}
report = rt.seed(data, 'production', False, source.get, lambda sid: '1' if sid in existing else None,
                 lambda sid, v: written.__setitem__(sid, v))
check('seed writes normalized database URL', 'verify-full' in written.get('nasven-system-production-database-url', ''))
check('seed keeps existing version', 'JWT_ACCESS_SECRET' in report['kept'])
check('seed rejects wildcard admin list', any(r.startswith('ADMIN_ALLOWED_IPS') for r in report['rejected']))
check('seed never reads GitHub for Secret-Manager-only names', not any('catalyst' in k for k in written))
check('seed stores variables as JSON', json.loads(written['nasven-system-production-core-api-vars']) == {'R2_BUCKET': 'nasven-media'})
check('unknown environment rejected', raises(lambda: rt.environment(data, 'dev')))

calls = []
store = {'nasven-system-github-sync-token': 'tok', 'nasven-system-production-smtp-pass': 'p',
         'nasven-system-production-database-url': 'postgres://x', 'nasven-system-production-core-api-vars':
         json.dumps({'TURNSTILE_SITE_KEY': 'site', 'LIVEKIT_URL': 'wss://x', 'NOT_ALLOWED': 'x'})}
rep = rt.sync_github(data, True, store.get, lambda cmd, **kw: calls.append((cmd, kw['input'])))
targets = [c[0][3] for c in calls]
check('sync maps DATABASE_URL back to NEON_DATABASE_URL', 'NEON_DATABASE_URL' in targets)
check('sync renames Turnstile site variable', 'ACCOUNT_WIDGET_SITE_ID' in targets)
check('sync ignores unregistered variable', 'NOT_ALLOWED' not in targets)
kinds = {c[0][3]: c[0][1] for c in calls}
check('names GitHub reads from secrets.* sync as secrets', kinds.get('LIVEKIT_URL') == 'secret' and kinds.get('ACCOUNT_WIDGET_SITE_ID') == 'variable')
check('sync never passes values in argv', all('p' not in c[0] and 'tok' not in c[0] for c in calls))
dry = []
rt.sync_github(data, False, store.get, lambda *a, **k: dry.append(a))
check('sync dry run writes nothing', dry == [])

wf = (ROOT / '.github/workflows/gcp-secrets.yml').read_text(encoding='utf-8')
seed_env = set(re.findall(r'^\s{10}([A-Z][A-Z0-9_]*): \$\{\{', wf, re.M))
wanted = {s.get('github', s['name']) for s in data['protected_env'] if s.get('github', s['name'])}
check('seed workflow exposes every registry secret', not (wanted - seed_env))
check('seed workflow exposes required variables present in GitHub', {'R2_ACCOUNT_ID', 'R2_BUCKET'} <= seed_env)
check('seed reads secret-stored variables from secrets.*', all(re.search(rf'^\s+{n}: \$\{{\{{ secrets\.{n} \}}\}}$', wf, re.M) for n in data['github_secret_variables']))
deploy = (ROOT / '.github/workflows/deploy-core-cloud-run.yml').read_text(encoding='utf-8')
check('deploy workflow uses no GitHub secrets', not re.search(r'\$\{\{\s*secrets\.', deploy))
check('deploy workflow pins actions by SHA', all(re.fullmatch(r'[0-9a-f]{40}', u.split('@')[1]) for u in re.findall(r'uses: (\S+)', deploy + wf)))
check('gcp-secrets jobs use access token file', wf.count('auth/access_token_file') >= 2)
check('deploy job uses access token file', 'auth/access_token_file' in deploy)
check('access token format requested for token file', wf.count('token_format: access_token') >= 2 and deploy.count('token_format: access_token') >= 1)
boot = (ROOT / 'infrastructure/gcp/bootstrap.sh').read_text(encoding='utf-8')
check('bootstrap subject uses immutable ids', '@$OWNER_ID' in boot and '@$REPO_ID' in boot)
check('bootstrap drops name-only subject', 'subject/repo:$REPO:environment:' not in boot)
check('provider condition pins event and workflow', 'assertion.event_name' in boot and 'assertion.workflow_ref' in boot)
check('workflows preflight before secret access', wf.count('Preflight Google access') >= 2 and 'Preflight Google access' in deploy)
check('permission probe action exists', "inputs.action == 'probe'" in wf and 'nasven-system-production-permission-probe --data-file=-' in wf)

print(f'{len(FAILS)} failure(s)')
sys.exit(1 if FAILS else 0)
