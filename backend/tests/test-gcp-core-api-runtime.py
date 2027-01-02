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
wifspec = importlib.util.spec_from_file_location('wifp', ROOT / 'infrastructure/gcp/wif_policy.py')
wifp = importlib.util.module_from_spec(wifspec)
wifspec.loader.exec_module(wifp)
wif_condition = wifp.condition(data)
check('bootstrap binds per workflow scope, not the environment subject', 'attribute.deploy_scope' in boot and 'principal://' not in boot and 'subject/repo:' not in boot)
check('provider condition pins immutable ids, event and workflow', all(c in wif_condition for c in ("assertion.repository_id=='1438677555'", "assertion.repository_owner_id=='287885080'", 'assertion.event_name==', 'assertion.workflow_ref in [')))
check('workflows preflight before secret access', wf.count('Preflight Google access') >= 2 and 'Preflight Google access' in deploy)
check('permission probe action exists', "inputs.action == 'probe'" in wf and 'nasven-system-production-permission-probe --data-file=-' in wf)

# Heavy worker (Cloud Run + Cloud Tasks) registry
import copy
hw = data['heavy_worker']
core_accounts = {e[k] for e in data['environments'].values() for k in ('runtime_sa', 'deployer_sa')} | set(data['service_accounts'].values())
check('core vars accept dispatch variables', {'JOB_DISPATCH_MODE', 'GCP_PROJECT', 'CLOUD_TASKS_LOCATION', 'CLOUD_TASKS_QUEUE', 'CLOUD_TASKS_INVOKER_SA', 'PYTHON_WORKER_URL'} <= set(data['variables']['optional']))
check('core vars keep INTERNAL_WORKER_SECRET protected', 'INTERNAL_WORKER_SECRET' in {s['name'] for s in data['protected_env']})
check('worker has no public flag in any environment', all('public' not in c and not c.get('allow_unauthenticated') for c in hw['environments'].values()))
check('worker scales from zero to at most 3', all(c['min_instances'] == 0 and 1 <= c['max_instances'] <= 3 for c in hw['environments'].values()))
check('worker concurrency 1 and timeout 300', all(c['concurrency'] == 1 and c['timeout_seconds'] == 300 for c in hw['environments'].values()))
check('worker sizing is 2 vCPU and 4Gi', hw['cpu'] == 2 and hw['memory'] == '4Gi')
check('worker accounts are distinct from Core accounts', all({c['runtime_sa'], c['deployer_sa']}.isdisjoint(core_accounts) for c in hw['environments'].values()))
check('worker accounts differ between environments', len({c[k] for c in hw['environments'].values() for k in ('runtime_sa', 'deployer_sa')}) == 4)
check('worker queue is enqueued by the Core runtime account of the same env', all(c['core_runtime_sa'] == data['environments'][e]['runtime_sa'] for e, c in hw['environments'].items()))
check('worker run endpoint uses IAM auth and R2 storage', hw['fixed_env']['WORKER_RUN_AUTH'] == 'iam' and hw['fixed_env']['STORAGE_DRIVER'] == 'r2')
check('worker requires a successful upload', hw['fixed_env']['WORKER_REQUIRE_UPLOAD'] == 'true')
check('worker job timeout is below the request timeout', int(hw['fixed_env']['JOB_TIMEOUT_SECONDS']) < 300)
check('queue limits match the plan', hw['queue_limits'] == {'max_attempts': 3, 'min_backoff_seconds': 10, 'max_backoff_seconds': 60, 'max_concurrent_dispatches': 2, 'max_dispatches_per_second': 1})
ws = rt.worker_settings(data, 'production')
check('worker settings are env specific', ws['SERVICE'] == 'nasven-heavy-worker' and rt.worker_settings(data, 'staging')['QUEUE'] == 'nasven-jobs-staging')
check('worker image lives in the shared repository', ws['IMAGE'].endswith('/nasven/heavy-worker'))
check('worker secrets come from the Core registry', set(hw['protected_env']) <= {s['name'] for s in data['protected_env']})
check('unknown worker environment rejected', raises(lambda: rt.worker_settings(data, 'dev')))


def broken(mutate):
    clone = copy.deepcopy(data)
    mutate(clone)
    return raises(lambda: rt.validate_heavy_worker(clone))


check('validator rejects a public worker', broken(lambda d: d['heavy_worker']['environments']['production'].update(public=True)))
check('validator rejects allow_unauthenticated', broken(lambda d: d['heavy_worker']['environments']['staging'].update(allow_unauthenticated=True)))
check('validator rejects min instances above zero', broken(lambda d: d['heavy_worker']['environments']['staging'].update(min_instances=1)))
check('validator rejects max instances above 3', broken(lambda d: d['heavy_worker']['environments']['staging'].update(max_instances=4)))
check('validator rejects Core service account reuse', broken(lambda d: d['heavy_worker']['environments']['staging'].update(runtime_sa='nasven-core-staging-run')))
check('validator rejects malformed account name', broken(lambda d: d['heavy_worker']['environments']['staging'].update(deployer_sa='Bad_Name')))
check('validator rejects secret auth mode', broken(lambda d: d['heavy_worker']['fixed_env'].update(WORKER_RUN_AUTH='secret')))
check('validator rejects a worker without required upload', broken(lambda d: d['heavy_worker']['fixed_env'].update(WORKER_REQUIRE_UPLOAD='false')))
check('validator rejects job timeout at the request timeout', broken(lambda d: d['heavy_worker']['fixed_env'].update(JOB_TIMEOUT_SECONDS='300')))
check('validator rejects unknown worker secret', broken(lambda d: d['heavy_worker']['protected_env'].append('NOT_REGISTERED')))

good_worker = json.dumps({'CORE_API_URL': 'https://api.example.test', 'R2_ACCOUNT_ID': 'acct', 'R2_BUCKET': 'nasven-stage-media', 'R2_ENDPOINT': ' '})
w_env, w_refs = rt.worker_render(data, 'staging', good_worker, all_versions)
check('worker env keeps fixed values and drops blanks', w_env['WORKER_RUN_AUTH'] == 'iam' and 'R2_ENDPOINT' not in w_env and w_env['R2_BUCKET'] == 'nasven-stage-media')
check('worker env pins the invoker account per environment (ID token email)', w_env['WORKER_EXPECTED_INVOKER_SA'] == 'nasven-core-staging-run@nasven.iam.gserviceaccount.com' and rt.worker_render(data, 'production', good_worker, all_versions)[0]['WORKER_EXPECTED_INVOKER_SA'] == 'nasven-core-prod-run@nasven.iam.gserviceaccount.com')
check('worker env no longer relies on the public queue header', 'WORKER_EXPECTED_QUEUE' not in w_env)
check('worker vars accept the OIDC audience URL only as https', rt.validate_worker_vars(data, json.dumps({**json.loads(good_worker), 'WORKER_OIDC_AUDIENCE': 'https://w.example.run.app'}))['WORKER_OIDC_AUDIENCE'] == 'https://w.example.run.app' and raises(lambda: rt.validate_worker_vars(data, json.dumps({**json.loads(good_worker), 'WORKER_OIDC_AUDIENCE': 'http://w.example'}))))
check('reconcile secret is optional and kept out of GitHub sync', [x for x in data['protected_env'] if x['name'] == 'JOB_RECONCILE_SECRET'][0].get('github', 'x') is None and not [x for x in data['protected_env'] if x['name'] == 'JOB_RECONCILE_SECRET'][0].get('required'))
check('core vars accept the worker URL and quota variables', {'CLOUD_TASKS_WORKER_URL', 'JOB_QUOTA_USER_ACTIVE', 'JOB_QUOTA_ORG_ACTIVE', 'JOB_QUOTA_USER_PER_HOUR', 'JOB_QUOTA_ORG_PER_HOUR'} <= set(data['variables']['optional']))
check('worker secret refs are pinned versions', w_refs.split(',') == [f'{n}=nasven-system-staging-{n.lower().replace("_", "-")}:3' for n in hw['protected_env']])
check('worker refs exclude Core-only secrets', 'JWT_ACCESS_SECRET' not in w_refs and 'DATABASE_URL' not in w_refs)
check('worker render blocks when a secret has no version', raises(lambda: rt.worker_render(data, 'staging', good_worker, lambda sid: None)))
check('worker vars reject unknown names', raises(lambda: rt.validate_worker_vars(data, json.dumps({**json.loads(good_worker), 'DATABASE_URL': 'x'}))))
check('worker vars reject http Core URL', raises(lambda: rt.validate_worker_vars(data, json.dumps({**json.loads(good_worker), 'CORE_API_URL': 'http://x'}))))
check('worker vars require R2 settings', raises(lambda: rt.validate_worker_vars(data, json.dumps({'CORE_API_URL': 'https://x.example'}))))

# Two buckets: the public bucket is optional (unset = public uploads fail closed) and never the private one.
pub_ok = {'R2_PUBLIC_BUCKET': 'nasven-stage-public', 'R2_PUBLIC_BASE_URL': 'https://files.example.test'}
check('R2_PUBLIC_BUCKET is a registered optional name for Core and the worker', all('R2_PUBLIC_BUCKET' in d and 'R2_PUBLIC_BUCKET' not in r for d, r in ((data['variables']['optional'], data['variables']['required']), (hw['variables']['optional'], hw['variables']['required']))))
check('core vars accept a distinct public bucket', rt.validate_vars(data, json.dumps({**json.loads(good_vars), **pub_ok}))['R2_PUBLIC_BUCKET'] == 'nasven-stage-public')
check('core vars without a public bucket stay valid (public uploads fail closed)', 'R2_PUBLIC_BUCKET' not in rt.validate_vars(data, good_vars))
check('core vars reject public bucket equal to private bucket', raises(lambda: rt.validate_vars(data, json.dumps({**json.loads(good_vars), **pub_ok, 'R2_PUBLIC_BUCKET': json.loads(good_vars)['R2_BUCKET']}))))
check('core vars reject a public domain without a public bucket', raises(lambda: rt.validate_vars(data, json.dumps({**json.loads(good_vars), 'R2_PUBLIC_BASE_URL': 'https://files.example.test'}))))
check('core vars reject a non-https public domain', raises(lambda: rt.validate_vars(data, json.dumps({**json.loads(good_vars), **pub_ok, 'R2_PUBLIC_BASE_URL': 'http://files.example.test'}))))
check('worker vars reject public bucket equal to private bucket', raises(lambda: rt.validate_worker_vars(data, json.dumps({**json.loads(good_worker), 'R2_PUBLIC_BUCKET': json.loads(good_worker)['R2_BUCKET']}))))
check('worker vars accept a distinct public bucket', rt.validate_worker_vars(data, json.dumps({**json.loads(good_worker), 'R2_PUBLIC_BUCKET': 'nasven-stage-public'}))['R2_PUBLIC_BUCKET'] == 'nasven-stage-public')

hwf = (ROOT / '.github/workflows/deploy-heavy-worker-cloud-run.yml').read_text(encoding='utf-8')
check('worker workflow pins actions by SHA', all(re.fullmatch(r'[0-9a-f]{40}', u.split('@')[1]) for u in re.findall(r'uses: (\S+)', hwf)))
check('worker workflow uses no GitHub secrets', not re.search(r'\$\{\{\s*secrets\.', hwf))
check('worker workflow never makes the service public or edits its IAM policy', '--allow-unauthenticated' not in hwf and 'add-iam-policy-binding' not in hwf and 'set-iam-policy' not in hwf)
check('worker workflow fails when the policy has a public member', 'get-iam-policy' in hwf and 'allUsers' in hwf and 'allAuthenticatedUsers' in hwf)
check('worker workflow tests a no-traffic candidate before moving traffic', '--no-traffic --tag candidate' in hwf and hwf.index('Smoke test') < hwf.index('Move traffic to the tested revision') < hwf.index('Roll traffic back'))
check('worker workflow deploys by digest', 'RepoDigests' in hwf and '--image "$IMAGE_REF"' in hwf)
check('worker workflow deploys only from dispatch on main', "github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'" in hwf)
check('worker workflow rejects unauthenticated requests in smoke test', 'unauthenticated' in hwf and '401' in hwf)
check('worker workflow rolls back on failure', 'update-traffic' in hwf and 'if: failure()' in hwf)
check('worker workflow runs the offline worker tests', all(t in hwf for t in ('test-job-dispatch-cloud-tasks.ts', 'test-job-callback-owner.ts', 'test_run_endpoint.py')))
check('WIF condition allows the worker workflow', 'deploy-heavy-worker-cloud-run.yml@refs/heads/main' in wif_condition)
check('bootstrap gates Cloud Tasks API behind a flag', 'ENABLE_CLOUD_TASKS_API' in boot and re.search(r'(?m)^\s*run gcloud services enable cloudtasks\.googleapis\.com$', boot) is not None)
check('bootstrap gives the worker deployer no project-wide invoker', 'proj_role "$w_dep" roles/run.invoker' not in boot)
check('bootstrap never grants allUsers', 'allUsers' not in boot)
worker_section = boot[boot.index('if [[ "$COMPONENT" == worker ]]'):]
worker_code = '\n'.join(l for l in worker_section.splitlines() if not l.lstrip().startswith('#'))
check('bootstrap gives the worker deployer neither run.admin nor run.developer', 'roles/run.admin' not in worker_code and 'run.developer' not in worker_code)
perms = re.search(r'WORKER_ROLE_PERMS=(\S+)', boot).group(1).split(',')
check('worker deployer role has no invoke, IAM policy write or delete permission', not [p for p in perms if p in ('run.routes.invoke', 'run.services.setIamPolicy', 'run.services.delete', 'run.revisions.delete') or p.endswith('.setIamPolicy') or p.endswith('.delete')])
check('worker deployer role is bound on the one worker service resource, not the project', 'run services add-iam-policy-binding "$w_svc"' in worker_section and '--role="projects/$PROJECT/roles/$WORKER_ROLE"' in worker_section and 'proj_role "$w_dep"' not in worker_section)
check('worker deployer role cannot create services', 'run.services.create' not in perms)

# Callback identity rendering (FEAT-003 needs JOB_CALLBACK_AUDIENCE and JOB_CALLBACK_WORKER_SA in Core).
ct_vars = {**json.loads(good_vars), 'JOB_DISPATCH_MODE': 'cloud-tasks', 'JOB_CALLBACK_AUDIENCE': 'https://core.example.test/'}
ev, _, _ = rt.render(data, 'staging', json.dumps(ct_vars), all_versions)
check('cloud-tasks render derives the worker SA from the registry', ev['JOB_CALLBACK_WORKER_SA'] == 'nasven-worker-staging-run@nasven.iam.gserviceaccount.com')
check('cloud-tasks render keeps the audience without a trailing slash', ev['JOB_CALLBACK_AUDIENCE'] == 'https://core.example.test')
ev, _, _ = rt.render(data, 'production', json.dumps(ct_vars), all_versions)
check('production uses the production worker SA', ev['JOB_CALLBACK_WORKER_SA'].startswith('nasven-worker-prod-run@'))
check('cloud-tasks render needs an https audience', raises(lambda: rt.render(data, 'staging', json.dumps({**ct_vars, 'JOB_CALLBACK_AUDIENCE': ''}), all_versions))
      and raises(lambda: rt.render(data, 'staging', json.dumps({**ct_vars, 'JOB_CALLBACK_AUDIENCE': 'http://core.example.test'}), all_versions)))
check('cloud-tasks render refuses another worker SA', raises(lambda: rt.render(
    data, 'staging', json.dumps({**ct_vars, 'JOB_CALLBACK_WORKER_SA': 'other@nasven.iam.gserviceaccount.com'}), all_versions)))
ev, _, _ = rt.render(data, 'staging', good_vars, all_versions)
check('VPS dispatch renders no callback identity', 'JOB_CALLBACK_WORKER_SA' not in ev)
# Review v1 #1: secret callback mode under cloud-tasks dispatch would drop the ID token check.
check('cloud-tasks render refuses JOB_CALLBACK_AUTH=secret', raises(lambda: rt.render(
    data, 'staging', json.dumps({**ct_vars, 'JOB_CALLBACK_AUTH': 'secret', 'JOB_CALLBACK_AUDIENCE': ''}), all_versions)))
check('cloud-tasks render accepts an explicit JOB_CALLBACK_AUTH=iam', 'JOB_CALLBACK_WORKER_SA' in rt.render(
    data, 'staging', json.dumps({**ct_vars, 'JOB_CALLBACK_AUTH': 'iam'}), all_versions)[0])
ev, _, _ = rt.render(data, 'staging', json.dumps({**json.loads(good_vars), 'JOB_CALLBACK_AUTH': 'secret'}), all_versions)
check('VPS dispatch may keep secret callback mode', 'JOB_CALLBACK_WORKER_SA' not in ev)

# Review v1 #3 and #4: separate callback and reconcile keys, mandatory with Cloud Tasks.
def without(*names):
    return lambda sid: None if any(rt.resource_id('staging', n) == sid for n in names) else '1'
check('cloud-tasks render needs JOB_RECONCILE_SECRET', raises(lambda: rt.render(
    data, 'staging', json.dumps(ct_vars), without('JOB_RECONCILE_SECRET'))))
check('cloud-tasks render needs JOB_CALLBACK_SECRET', raises(lambda: rt.render(
    data, 'staging', json.dumps(ct_vars), without('JOB_CALLBACK_SECRET'))))
check('VPS dispatch still renders without the separate keys', bool(rt.render(
    data, 'staging', good_vars, without('JOB_RECONCILE_SECRET', 'JOB_CALLBACK_SECRET'))))
check('JOB_CALLBACK_SECRET is a Core registry secret, optional and kept out of GitHub sync', [x for x in data['protected_env'] if x['name'] == 'JOB_CALLBACK_SECRET'] == [{'name': 'JOB_CALLBACK_SECRET', 'github': None}])
check('worker receives JOB_CALLBACK_SECRET through the registry', 'JOB_CALLBACK_SECRET' in hw['protected_env'])

# Cloud Scheduler (two OIDC jobs, repo only)
sc = data['scheduler']
sch_sas = {c['service_account'] for c in sc['environments'].values()}
other_sas = core_accounts | {c[k] for c in hw['environments'].values() for k in ('runtime_sa', 'deployer_sa')}


def sbroken(mutate):
    clone = copy.deepcopy(data)
    mutate(clone)
    return raises(lambda: rt.validate_scheduler(clone))


check('core vars accept scheduler variables', {'SCHEDULER_AUTH', 'SCHEDULER_OIDC_AUDIENCE', 'SCHEDULER_INVOKER_SA', 'SCHEDULER_INVOKER_SUB', 'JOB_RECONCILE_MIN_MINUTES'} <= set(data['variables']['optional']))
check('scheduler manifest is valid', not sbroken(lambda d: None))
check('scheduler has the two planned jobs', [j['name'] for j in sc['jobs']] == ['nasven-outbox-tick', 'nasven-job-reconcile'])
check('scheduler schedules are every 1 and 5 minutes', [j['schedule'] for j in sc['jobs']] == ['* * * * *', '*/5 * * * *'])
check('scheduler targets only internal Core paths', all(j['path'].startswith('/api/v1/') and 'internal' in j['path'] for j in sc['jobs']))
check('scheduler runs in the registry region', sc['location'] == data['region'] == 'asia-south1')
check('scheduler accounts are distinct from Core and worker accounts', not sch_sas & other_sas and len(sch_sas) == 2)
check('default jobs fit the 3 free jobs', sum(len(sc['jobs']) for c in sc['environments'].values() if c['default_enabled']) <= 3)
check('staging scheduler is opt-in', sc['environments']['staging']['default_enabled'] is False)
check('scheduler audience is derived, never stored', sc['audience'] == 'core_service_url' and 'http' not in json.dumps(sc))
check('scheduler job names differ per environment', rt.scheduler_jobs(data, 'production')[0].split('|')[0] == 'nasven-outbox-tick' and rt.scheduler_jobs(data, 'staging')[0].split('|')[0] == 'nasven-outbox-tick-staging')
check('scheduler settings are env specific', rt.scheduler_settings(data, 'production')['CORE_SERVICE'] == 'nasven-core-api' and rt.scheduler_settings(data, 'staging')['SCHEDULER_SA'].startswith('nasven-scheduler-staging@'))
check('unknown scheduler environment rejected', raises(lambda: rt.scheduler_settings(data, 'dev')))
check('validator rejects a fourth default job', sbroken(lambda d: d['scheduler']['jobs'].append({**d['scheduler']['jobs'][0], 'name': 'nasven-extra-job'}) or d['scheduler']['jobs'].append({**d['scheduler']['jobs'][0], 'name': 'nasven-extra-two'})))
check('validator rejects malformed scheduler account', sbroken(lambda d: d['scheduler']['environments']['production'].update(service_account='Bad_Name')))
check('validator rejects Core account reuse by scheduler', sbroken(lambda d: d['scheduler']['environments']['production'].update(service_account='nasven-core-prod-run')))
check('validator rejects a public path', sbroken(lambda d: d['scheduler']['jobs'][0].update(path='/api/v1/auth/login')))
check('validator rejects a path outside /api/v1/', sbroken(lambda d: d['scheduler']['jobs'][0].update(path='/internal/tick')))
check('validator rejects a bad cron string', sbroken(lambda d: d['scheduler']['jobs'][0].update(schedule='every minute')))
check('validator rejects unbounded retries', sbroken(lambda d: d['scheduler']['jobs'][1].update(max_retry_attempts=9)))
check('validator rejects a long attempt deadline', sbroken(lambda d: d['scheduler']['jobs'][0].update(attempt_deadline_seconds=900)))
check('validator rejects a missing audience rule', sbroken(lambda d: d['scheduler'].pop('audience')))
check('validator rejects a stored audience URL', sbroken(lambda d: d['scheduler'].update(audience='https://api.example.test')))
check('validator rejects another region', sbroken(lambda d: d['scheduler'].update(location='us-central1')))
check('scheduler vars validate without a secret', rt.validate_vars(data, json.dumps({**json.loads(good_vars), 'SCHEDULER_AUTH': 'oidc', 'SCHEDULER_OIDC_AUDIENCE': 'https://core.example.test', 'SCHEDULER_INVOKER_SA': 'nasven-scheduler-prod@nasven.iam.gserviceaccount.com'}))['SCHEDULER_AUTH'] == 'oidc')

sec8 = boot.split('== 8. Cloud Scheduler', 1)[1].split('== GitHub repository variables', 1)[0] if '== 8. Cloud Scheduler' in boot else ''
check('bootstrap has a Cloud Scheduler section', bool(sec8) and 'gcloud scheduler jobs create http' in sec8 and 'gcloud scheduler jobs update http' in sec8)
check('scheduler section describes before create', 'gcloud scheduler jobs describe' in sec8 and 'gcloud iam service-accounts describe' in sec8)
check('scheduler jobs use POST with OIDC and Core URL audience', '--http-method=POST' in sec8 and '--oidc-service-account-email' in sec8 and '--oidc-token-audience="$core_url"' in sec8)
check('scheduler invoker grant keeps its plan line visible', sec8.count('runq gcloud run services add-iam-policy-binding') == 1 and not re.search(r'^\s*run gcloud run services add-iam-policy-binding', sec8, re.M) and 'runq() { echo "+ $*";' in sec8)
check('scheduler jobs are created paused', 'gcloud scheduler jobs pause' in sec8)
check('scheduler URL comes from Cloud Run, not a literal', 'gcloud run services describe' in sec8 and not re.search(r'run\.app', sec8))
check('scheduler account gets only run.invoker', set(re.findall(r'--role=(\S+)', sec8)) == {'roles/run.invoker'} and 'proj_role' not in sec8 and 'serviceAccountUser' not in sec8)
check('scheduler account gets no keys', 'keys create' not in sec8 and 'allUsers' not in sec8)
check('scheduler section never enables an API', 'services enable' not in sec8 and 'services list --enabled' in sec8)
check('scheduler section has no secret reference', not re.search(r'MIGRATION_ADMIN_SECRET|INTERNAL_WORKER_SECRET|secrets (create|versions)|PRIVATE KEY', sec8))
check('bootstrap never references the migration secret for the scheduler', 'MIGRATION_ADMIN_SECRET' not in boot)
check('staging scheduler is gated by a flag', 'ENABLE_STAGING_SCHEDULER' in boot)
check('scheduler registry and section carry no secret literal', not re.search(r'eyJ|-----BEGIN|AIza|ya29\.|[A-Za-z0-9_-]{40,}', json.dumps(sc) + sec8))
runbook = ROOT / 'infrastructure/gcp/scheduler-runbook.md'
check('scheduler runbook exists with kill switch', runbook.exists() and 'gcloud scheduler jobs pause' in runbook.read_text(encoding='utf-8'))

qm_secrets = {'QUICKML_CLIENT_ID', 'QUICKML_CLIENT_SECRET', 'QUICKML_REFRESH_TOKEN'}
qm_vars = {'AI_QUICKML_ENABLED', 'QUICKML_ORG_ID', 'QUICKML_PROJECT_ID', 'QUICKML_ENDPOINT_URL', 'QUICKML_API_DOMAIN',
           'QUICKML_EXPIRES_AT', 'QUICKML_SYSTEM_PROMPT_SHA256', 'QUICKML_MONTHLY_CAP_INR', 'QUICKML_DAILY_TOKENS', 'QUICKML_DAILY_CALLS',
           'QUICKML_USER_DAILY_CALLS', 'QUICKML_ORG_DAILY_CALLS'}
qm_entries = {s['name']: s for s in data['protected_env'] if s['name'] in qm_secrets}
check('QuickML secrets are registered and optional', set(qm_entries) == qm_secrets and not any(s.get('required') for s in qm_entries.values()))
check('QuickML secrets are never read from GitHub', all(s.get('github', 'x') is None for s in qm_entries.values()))
check('QuickML variables are registered as optional', qm_vars <= set(data['variables']['optional']) and not qm_vars & set(data['variables']['required']))
check('QuickML secret names are not accepted as variables', all(raises(lambda n=n: rt.validate_vars(data, json.dumps({**bad, n: 'x'}))) for n in qm_secrets))
check('QuickML flag is not a GitHub secret variable', not (qm_vars & set(data['github_secret_variables'])))
qm_written = {}
qm_source = {'NEON_DATABASE_URL': 'postgres://u:p@h/db?sslmode=require', 'QUICKML_CLIENT_SECRET': 'never', 'QUICKML_REFRESH_TOKEN': 'never',
             'QUICKML_CLIENT_ID': 'never', 'AI_QUICKML_ENABLED': 'true'}
rt.seed(data, 'production', False, qm_source.get, lambda sid: None, lambda sid, v: qm_written.__setitem__(sid, v))
check('seed never copies QuickML secrets from GitHub', not any('quickml' in k for k in qm_written))
check('QuickML secrets are optional at deploy time', all(n in rt.render(data, 'staging', good_vars, only_required)[2] for n in qm_secrets))
check('enabling the flag is not possible through unregistered names', raises(lambda: rt.validate_vars(data, json.dumps({**bad, 'QUICKML_UNKNOWN': '1'}))))

# C0: scheduler switch, LiveKit Cloud URL, LiveKit and job secrets attach only when an enabled version exists.
check('IN_PROCESS_SCHEDULER is a registered optional variable', 'IN_PROCESS_SCHEDULER' in data['variables']['optional'])
check('IN_PROCESS_SCHEDULER=off and unset are accepted on Cloud Run', all(
    rt.validate_vars(data, json.dumps({**bad, **extra}))['R2_BUCKET'] for extra in ({}, {'IN_PROCESS_SCHEDULER': 'off'}, {'IN_PROCESS_SCHEDULER': ' OFF '})))
check('IN_PROCESS_SCHEDULER=on or an unknown value is refused on Cloud Run', all(
    raises(lambda v=v: rt.validate_vars(data, json.dumps({**bad, 'IN_PROCESS_SCHEDULER': v}))) for v in ('on', 'maybe', '1')))
check('IN_PROCESS_SCHEDULER is never a secret or a GitHub-synced name', 'IN_PROCESS_SCHEDULER' not in {s['name'] for s in data['protected_env']} | set(data['github_secret_variables']))
lk_vars = {**json.loads(good_vars), 'LIVEKIT_URL': 'wss://nasven-test.livekit.cloud'}
check('LiveKit Cloud URL is accepted and rendered unchanged', rt.render(data, 'production', json.dumps(lk_vars), all_versions)[0]['LIVEKIT_URL'] == 'wss://nasven-test.livekit.cloud')
lk_secrets = ('LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET', 'JOB_CALLBACK_SECRET', 'JOB_RECONCILE_SECRET')
_, lk_refs, lk_skipped = rt.render(data, 'production', json.dumps(lk_vars), all_versions)
check('LiveKit and job secrets attach when an enabled version exists', all(f'{n}=nasven-system-production-{n.lower().replace("_", "-")}:3' in lk_refs for n in lk_secrets))
_, lk_refs2, lk_skipped2 = rt.render(data, 'staging', json.dumps(lk_vars), without(*lk_secrets))
check('LiveKit and job secrets are skipped, not fatal, without an enabled version', all(n in lk_skipped2 and n not in lk_refs2 for n in lk_secrets))
check('production smoke issuer comes from the registry, staging has none', rt.settings(data, 'production')['ISSUER'] == 'https://api.nasven.com' and rt.settings(data, 'staging')['ISSUER'] == '')
_issuer_data = json.loads(json.dumps(data))
_issuer_data['environments']['production']['expected_issuer'] = 'http://api.example.test/x'
check('a non-https or pathful expected issuer is refused', raises(lambda: rt.settings(_issuer_data, 'production')))

print(f'{len(FAILS)} failure(s)')
sys.exit(1 if FAILS else 0)
