"""Offline bootstrap.sh contract. A fake gcloud records every call (ledger); nothing
reaches Google. Proves: plan changes nothing, per-workflow WIF bindings, service-level
Cloud Run grants, no project-wide powerful roles, no cross-impersonation, no SA keys."""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BOOT = ROOT / 'infrastructure/gcp/bootstrap.sh'
DATA = json.loads((ROOT / 'infrastructure/gcp/core-api-runtime.json').read_text())
FAILS = []

FAKE = '''#!/usr/bin/env python3
import json, os, sys
argv = sys.argv[1:]
with open(os.environ['LEDGER'], 'a') as f:
    f.write(json.dumps(argv) + '\\n')
line = ' '.join(argv)
if argv[:2] == ['projects', 'describe']:
    print('424242424242')
elif 'get-iam-policy' in argv:
    print(os.environ.get('FAKE_POLICY_MEMBERS', ''))
elif 'describe' in argv:
    for token in filter(None, os.environ.get('FAKE_EXISTING', '').split(',')):
        if token in line:
            sys.exit(0)
    sys.exit(1)
'''
READ_ONLY = ('describe', 'list', 'get-iam-policy')


def check(name, cond):
    print(('PASS ' if cond else 'FAIL ') + name)
    if not cond:
        FAILS.append(name)


def boot(*args, existing='', policy='', extra_env=None):
    with tempfile.TemporaryDirectory() as tmp:
        bindir = Path(tmp) / 'bin'
        bindir.mkdir()
        fake = bindir / 'gcloud'
        fake.write_text(FAKE)
        fake.chmod(0o755)
        ledger = Path(tmp) / 'ledger'
        ledger.write_text('')
        env = dict(os.environ, PATH=f'{bindir}:{os.environ["PATH"]}', LEDGER=str(ledger),
                   FAKE_EXISTING=existing, FAKE_POLICY_MEMBERS=policy)
        env.update(extra_env or {})
        done = subprocess.run(['bash', str(BOOT), *args], env=env, capture_output=True, text=True)
        calls = [json.loads(x) for x in ledger.read_text().splitlines()]
    return done, calls


def mutating(calls):
    return [c for c in calls if not any(w in c for w in READ_ONLY) and c[:2] != ['projects', 'describe']]


def flat(c):
    return ' '.join(c)


def opt(call, name):
    return next((a.split('=', 1)[1] for a in call if a.startswith(name + '=')), None)


def bindings(calls, verb='add-iam-policy-binding'):
    return [c for c in mutating(calls) if verb in c]


POOL = 'projects/424242424242/locations/global/workloadIdentityPools/github-pool'
PROJECT = DATA['project']
CLOUD_TASKS_API = 'cloudtasks.googleapis.com'
core = DATA['environments']
hw = DATA['heavy_worker']['environments']


def principal(scope):
    return f'principalSet://iam.googleapis.com/{POOL}/attribute.deploy_scope/{scope}'


def sa_binding_members(calls):
    """{service account short name: [members]} for roles/iam.workloadIdentityUser."""
    out = {}
    for c in bindings(calls):
        if c[:3] == ['iam', 'service-accounts', 'add-iam-policy-binding'] and opt(c, '--role') == 'roles/iam.workloadIdentityUser':
            out.setdefault(c[3].split('@')[0], []).append(opt(c, '--member'))
    return out


BAD_ROLES = ('roles/run.admin', 'roles/run.invoker', 'roles/run.developer', 'roles/owner', 'roles/editor',
             'roles/iam.serviceAccountTokenCreator', 'roles/iam.serviceAccountKeyAdmin',
             'roles/iam.serviceAccountAdmin', 'roles/resourcemanager.projectIamAdmin')


def no_project_wide_power(calls):
    bad = []
    for c in mutating(calls):
        if c[:2] == ['projects', 'add-iam-policy-binding'] and opt(c, '--role') in BAD_ROLES:
            bad.append(flat(c))
        if c[:2] == ['projects', 'add-iam-policy-binding'] and 'projects/' in (opt(c, '--role') or '') \
                and 'condition' not in flat(c):
            bad.append(flat(c))
        if c[:3] == ['iam', 'service-accounts', 'keys'] or 'keys' in c and 'create' in c:
            bad.append(flat(c))
    return bad


# 1. Interface. Anything but component and env refuses before any gcloud call.
for args in ([], ['plan'], ['apply'], ['--component', 'core'], ['--env', 'staging'],
             ['--component', 'bogus', '--env', 'staging'], ['--component', 'core', '--env', 'dev'],
             ['--component', 'core', '--env', 'staging', 'destroy']):
    done, calls = boot(*args)
    check(f'bad or legacy usage {args} exits 2 with no gcloud call', done.returncode == 2 and not calls)
done, calls = boot('--component', 'scheduler', '--env', 'staging', 'apply')
check('scheduler is a reserved no-op', done.returncode == 0 and not calls and 'reserved' in done.stdout)

# 2. Plan is the default and changes nothing.
for comp in ('core', 'worker'):
    for env in ('staging', 'production'):
        done, calls = boot('--component', comp, '--env', env,
                           existing=f'{core[env]["service"]},{hw[env]["service"]},workload-identity-pools,roles')
        check(f'{comp} {env}: default mode is plan, exit 0, prints the intended commands',
              done.returncode == 0 and 'mode=plan' in done.stdout and '+ gcloud' in done.stdout)
        check(f'{comp} {env}: plan issues no mutating gcloud call', not mutating(calls))
        check(f'{comp} {env}: plan does not store config', not any(c[:2] == ['config', 'set'] for c in calls))
        check(f'{comp} {env}: explicit plan equals default', boot('--component', comp, '--env', env, 'plan',
                                                                existing=f'{core[env]["service"]},{hw[env]["service"]},workload-identity-pools,roles')[0].stdout == done.stdout)

# 3. Core apply. Provider condition comes from the ledger, not from a helper.
EXIST_ALL_SVC = ','.join([core['staging']['service'], core['production']['service'],
                          hw['staging']['service'], hw['production']['service']])
for env in ('staging', 'production'):
    other = 'production' if env == 'staging' else 'staging'
    done, calls = boot('--component', 'core', '--env', env, 'apply', existing=EXIST_ALL_SVC)
    check(f'core {env}: apply succeeds', done.returncode == 0)
    members = sa_binding_members(calls)
    dep = core[env]['deployer_sa']
    want = principal(f'deploy-core-cloud-run.yml:{env}')
    check(f'core {env}: deployer bound to the Core workflow+environment scope only', members.get(dep) == [want])
    check(f'core {env}: no binding on the bare environment subject or repo-wide principalSet',
          not any('principal://' in m or '/attribute.repository/' in m or '/attribute.environment/' in m
                  for ms in members.values() for m in ms))
    check(f'core {env}: no worker scope and no other environment scope is granted',
          not any('heavy-worker' in m or other in m.split('attribute.deploy_scope/')[-1]
                  for ms in members.values() for m in ms))
    check(f'core {env}: no worker account is touched',
          not any(x in flat(c) for c in mutating(calls) for w in hw.values()
                  for x in (w['runtime_sa'], w['deployer_sa'], w['service'], w['queue'])))
    check(f'core {env}: no project-wide powerful role or unconditioned custom role, no SA key',
          not no_project_wide_power(calls))
    svc = [c for c in bindings(calls) if c[:3] == ['run', 'services', 'add-iam-policy-binding']]
    check(f'core {env}: Cloud Run role only on its own service',
          len(svc) == 1 and svc[0][3] == core[env]['service'] and opt(svc[0], '--role') == 'roles/run.admin'
          and opt(svc[0], '--member') == f'serviceAccount:{dep}@{PROJECT}.iam.gserviceaccount.com')
    prov = [c for c in mutating(calls) if 'providers' in c and ('update-oidc' in c or 'create-oidc' in c)]
    check(f'core {env}: provider condition and mapping are sent', len(prov) == 1 and opt(prov[0], '--attribute-condition')
          and 'attribute.deploy_scope=' in opt(prov[0], '--attribute-mapping'))
    if env == 'staging':
        check('core staging: no production-only identities are created', not any(
            DATA['service_accounts']['seeder'] in flat(c) or DATA['service_accounts']['github_sync'] in flat(c)
            for c in mutating(calls)))
    else:
        check('core production: seeder and sync bound to the secrets workflow scope, not to Core or worker',
              all(sa_binding_members(calls).get(n) == [principal('gcp-secrets.yml:secrets-admin')]
                  for n in DATA['service_accounts'].values()))

# 4. Service not created yet: no service-level grant, clear note, nothing broad instead.
done, calls = boot('--component', 'core', '--env', 'staging', 'apply')
check('core: missing service gets a note and no Cloud Run grant',
      'does not exist yet' in done.stdout and not [c for c in mutating(calls) if c[:2] == ['run', 'services']])
check('core: missing service does not fall back to a project-wide role', not no_project_wide_power(calls))

# 5. Worker apply.
for env in ('staging', 'production'):
    done, calls = boot('--component', 'worker', '--env', env, 'apply', existing=EXIST_ALL_SVC)
    w = hw[env]
    check(f'worker {env}: apply succeeds', done.returncode == 0)
    members = sa_binding_members(calls)
    check(f'worker {env}: deployer bound to the worker workflow+environment scope only',
          members.get(w['deployer_sa']) == [principal(f'deploy-heavy-worker-cloud-run.yml:{env}')])
    check(f'worker {env}: no Core deployer binding is written', not any(
        c['deployer_sa'] in members for c in core.values()))
    check(f'worker {env}: no project-wide powerful role, no SA key', not no_project_wide_power(calls))
    svc = [c for c in bindings(calls) if c[:3] == ['run', 'services', 'add-iam-policy-binding']]
    got = {(c[3], opt(c, '--role'), opt(c, '--member').split('@')[0].replace('serviceAccount:', '')) for c in svc}
    check(f'worker {env}: deployer gets the custom role on the worker service only',
          (w['service'], f'projects/{PROJECT}/roles/nasvenHeavyWorkerDeployer', w['deployer_sa']) in got)
    check(f'worker {env}: Core runtime may invoke the worker service',
          (w['service'], 'roles/run.invoker', w['core_runtime_sa']) in got)
    check(f'worker {env}: worker runtime gets run.invoker on the Core service only (callback)',
          (core[env]['service'], 'roles/run.invoker', w['runtime_sa']) in got
          and not any(s == core[env]['service'] and m != w['runtime_sa'] for s, _, m in got))
    check(f'worker {env}: no Cloud Run role on any other service',
          {s for s, _, _ in got} <= {w['service'], core[env]['service']})
    check(f'worker {env}: nothing grants run.admin or run.developer',
          not any(r in ('roles/run.admin', 'roles/run.developer') for _, r, _ in got))
    role = [c for c in mutating(calls) if c[:3] == ['iam', 'roles', 'create']]
    perms = opt(role[0], '--permissions').split(',') if role else []
    check(f'worker {env}: deployer role cannot create, delete, invoke or edit IAM',
          bool(perms) and not any(p in perms for p in ('run.services.create', 'run.services.delete', 'run.services.setIamPolicy',
                                                        'run.routes.invoke')))
done, calls = boot('--component', 'worker', '--env', 'staging', 'apply')
check('worker: no service yet means no Cloud Run grant and a note',
      'does not exist yet' in done.stdout and not [c for c in mutating(calls) if c[:2] == ['run', 'services']])
check('worker: Cloud Tasks API enable is opt-in',
      not any(a == CLOUD_TASKS_API for c in mutating(calls) for a in c))
_, calls = boot('--component', 'worker', '--env', 'staging', 'apply', extra_env={'ENABLE_CLOUD_TASKS_API': '1'})
check('worker: ENABLE_CLOUD_TASKS_API=1 enables it', any(a == CLOUD_TASKS_API for c in mutating(calls) for a in c))

# 6. Read-only drift report in plan mode.
stale = f'principalSet://iam.googleapis.com/{POOL}/attribute.repository/x/y'
done, calls = boot('--component', 'core', '--env', 'staging', policy=stale)
check('plan reports a stale repository-wide binding and removes nothing',
      'STALE' in done.stdout and not mutating(calls) and not any('remove-iam-policy-binding' in c or 'set-iam-policy' in c for c in calls)
      and 'remove-iam-policy-binding' not in done.stdout)
done, calls = boot('--component', 'worker', '--env', 'production', 'apply', existing=EXIST_ALL_SVC, policy=stale)
check('apply with stale bindings reports them and never removes or overwrites a policy',
      done.returncode == 0 and 'STALE' in done.stdout
      and not any('remove-iam-policy-binding' in c or 'set-iam-policy' in c for c in calls))
check('stale report does not print the project number', '424242424242' not in ''.join(
    l for l in done.stdout.splitlines() if l.startswith('STALE')))

if FAILS:
    print(f'\n{len(FAILS)} failed')
    sys.exit(1)
print('\nall bootstrap ledger checks passed')
