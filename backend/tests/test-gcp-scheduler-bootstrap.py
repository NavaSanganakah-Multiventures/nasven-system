"""Offline contract for `bootstrap.sh --component scheduler`. A stateful fake gcloud records
every call and the job state at that moment; nothing reaches Google. Proves: the scheduler
touches only its account, run.invoker on its own Core service and its two jobs (never WIF,
other accounts, other services, secrets, APIs, worker or core sections); jobs are never
ENABLED with their real schedule; failures never report ready; resume is a separate step."""
import json
import os
import re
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
sp = os.environ['STATE']
st = json.load(open(sp))
def save(): json.dump(st, open(sp, 'w'))
def opt(n):
    return next((a.split('=', 1)[1] for a in argv if a.startswith(n + '=')), None)
job = argv[3] if argv[:2] == ['scheduler', 'jobs'] and len(argv) > 3 else None
if job == 'http':
    job = argv[4]
with open(os.environ['LEDGER'], 'a') as f:
    f.write(json.dumps({'argv': argv, 'pre': (st['jobs'].get(job) or {}).get('state') if job else None}) + '\\n')
cfg = json.loads(os.environ.get('FAKE', '{}'))
if argv[:2] == ['projects', 'describe']:
    print('424242424242')
elif argv[:2] == ['services', 'list']:
    if any(a == 'cloudscheduler.googleapis.com' for a in cfg.get('apis', [])):
        print('cloudscheduler.googleapis.com')
elif argv[:3] == ['run', 'services', 'describe']:
    if cfg.get('run_error'):
        sys.stderr.write('ERROR: PERMISSION_DENIED: caller lacks run.services.get\\n'); sys.exit(1)
    if argv[3] not in cfg.get('cores', {}):
        sys.stderr.write('ERROR: NOT_FOUND: Cannot find service [%s]\\n' % argv[3]); sys.exit(1)
    if any(a.startswith('--format=json') for a in argv):
        print(json.dumps(cfg['core_docs'][argv[3]]) if argv[3] in cfg.get('core_docs', {}) else 'not json')
    else:
        print(cfg['cores'][argv[3]])
elif argv[:3] == ['iam', 'service-accounts', 'describe']:
    if argv[3] in st['sas']:
        if '--format=value(uniqueId)' in argv:
            print(cfg.get('unique_id', '108374562910293847561'))
        lag = st['lag'].get(argv[3], 0)
        if lag > 0:
            st['lag'][argv[3]] = lag - 1; save(); sys.exit(1)
        sys.exit(0)
    sys.exit(1)
elif argv[:3] == ['iam', 'service-accounts', 'create']:
    st['sas'].append(argv[3] + '@nasven.iam.gserviceaccount.com')
    st['lag'][st['sas'][-1]] = cfg.get('sa_lag', 0); save()
elif argv[:3] == ['run', 'services', 'add-iam-policy-binding']:
    if st['bind_fail'] > 0:
        st['bind_fail'] -= 1; save(); sys.stderr.write('ERROR: service account does not exist\\n'); sys.exit(1)
elif job is not None and argv[2] == 'describe':
    if job not in st['jobs']:
        sys.exit(1)
    j = st['jobs'][job]
    if any(a == '--format=json' for a in argv):
        print(json.dumps({'state': j['state'], 'schedule': j.get('schedule'), 'httpTarget': {
            'uri': j.get('uri'), 'httpMethod': j.get('method', 'POST'),
            'oidcToken': {'serviceAccountEmail': j.get('sa'), 'audience': j.get('aud')}},
            'attemptDeadline': j.get('deadline'), 'retryConfig': j.get('retry')}))
    else:
        print(j['state'])
elif job is not None and argv[2] == 'create':
    st['jobs'][job] = {'state': 'ENABLED', 'schedule': opt('--schedule')}; save()
elif job is not None and argv[2] == 'pause':
    if cfg.get('pause_fails'):
        sys.stderr.write('ERROR: pause failed\\n'); sys.exit(1)
    if not cfg.get('pause_noop'):
        st['jobs'][job]['state'] = 'PAUSED'; save()
elif job is not None and argv[2] == 'resume':
    if job in cfg.get('resume_fails', []):
        sys.stderr.write('ERROR: resume failed\\n'); sys.exit(1)
    st['jobs'][job]['state'] = 'ENABLED'; save()
elif job is not None and argv[2] == 'update':
    st['jobs'][job]['schedule'] = opt('--schedule')
    if cfg.get('update_resumes'):
        st['jobs'][job]['state'] = 'ENABLED'
    save()
'''
READ_ONLY = ('describe', 'list')


def check(name, cond):
    print(('PASS ' if cond else 'FAIL ') + name)
    if not cond:
        FAILS.append(name)


PROJECT = DATA['project']
SC = DATA['scheduler']
REAL = {j['name']: j['schedule'] for j in SC['jobs']}
URLS = {'nasven-core-api': 'https://nasven-core-api-abc123-el.a.run.app',
        'nasven-core-api-staging': 'https://nasven-core-api-staging-abc123-el.a.run.app'}


def names(env):
    sfx = SC['environments'][env]['job_suffix']
    return [j['name'] + sfx for j in SC['jobs']]


def sa(env):
    return f"{SC['environments'][env]['service_account']}@{PROJECT}.iam.gserviceaccount.com"


def svc(env):
    return DATA['environments'][env]['service']


def core_doc(env, **over):
    """Core service containers JSON as gcloud prints it, with the variables the jobs need (override to break)."""
    vals = {'SCHEDULER_AUTH': 'oidc', 'SCHEDULER_OIDC_AUDIENCE': URLS[svc(env)], 'SCHEDULER_INVOKER_SA': sa(env), 'NODE_ENV': 'production'}
    vals.update(over)
    env_list = [{'name': k, 'value': v} for k, v in vals.items() if v is not None]
    return {'spec': {'template': {'spec': {'containers': [{'env': env_list}]}}}}


def registry_retry(reg, **over):
    """retryConfig as gcloud prints it (proto JSON: durations are strings, zero values are omitted)."""
    cfg = {'retryCount': reg['max_retry_attempts'], 'minBackoffDuration': f"{reg['min_backoff_seconds']}s",
           'maxBackoffDuration': f"{reg['max_backoff_seconds']}s", 'maxRetryDuration': f"{reg['max_retry_duration_seconds']}s",
           'maxDoublings': reg['max_doublings']}
    cfg.update(over)
    return {k: v for k, v in cfg.items() if v is not None and v != 0}


def seed_job(env, name, spec):
    """A deployed job as the registry wants it (target, account, audience, schedule). `spec` is the state,
    or a dict with 'state' and field overrides to model drift."""
    spec = {'state': spec} if isinstance(spec, str) else dict(spec)
    base = name[:-len(SC['environments'][env]['job_suffix'])] if SC['environments'][env]['job_suffix'] else name
    reg = next((j for j in SC['jobs'] if j['name'] == base), None)
    doc = {'schedule': '?'}
    if reg:
        doc = {'schedule': reg['schedule'], 'uri': URLS[svc(env)] + reg['path'], 'sa': sa(env), 'aud': URLS[svc(env)],
               'deadline': f"{reg['attempt_deadline_seconds']}s", 'retry': registry_retry(reg)}
    doc.update(spec)
    return doc


def run(env, *args, apis=True, cores=None, jobs=None, sas=(), flag=True, fake=None, extra_env=None):
    cfg = {'apis': ['cloudscheduler.googleapis.com'] if apis else [],
           'cores': URLS if cores is None else cores,
           'core_docs': {svc(e): core_doc(e) for e in ('staging', 'production')}}
    cfg.update(fake or {})
    with tempfile.TemporaryDirectory() as tmp:
        bindir = Path(tmp) / 'bin'
        bindir.mkdir()
        g = bindir / 'gcloud'
        g.write_text(FAKE)
        g.chmod(0o755)
        state = Path(tmp) / 'state.json'
        state.write_text(json.dumps({'jobs': {k: seed_job(env, k, v) for k, v in (jobs or {}).items()},
                                     'sas': list(sas), 'lag': {}, 'bind_fail': cfg.pop('bind_fail', 0)}))
        ledger = Path(tmp) / 'ledger'
        ledger.write_text('')
        e = dict(os.environ, PATH=f'{bindir}:{os.environ["PATH"]}', LEDGER=str(ledger), STATE=str(state),
                 FAKE=json.dumps(cfg), SCHEDULER_RETRY_SLEEP='0')
        e.pop('ENABLE_STAGING_SCHEDULER', None)
        if flag:
            e['ENABLE_STAGING_SCHEDULER'] = '1'
        e.update(extra_env or {})
        done = subprocess.run(['bash', str(BOOT), '--component', 'scheduler', '--env', env, *args],
                              env=e, capture_output=True, text=True)
        events = [json.loads(x) for x in ledger.read_text().splitlines()]
        final = json.loads(state.read_text())['jobs']
    return done, events, final


def calls(events):
    return [e['argv'] for e in events]


def mutating(events):
    return [c for c in calls(events) if not any(w in c for w in READ_ONLY) and c[:2] != ['projects', 'describe']]


def flat(c):
    return ' '.join(c)


def opt(call, name):
    return next((a.split('=', 1)[1] for a in call if a.startswith(name + '=')), None)


def job_of(c):
    return c[4] if c[3] == 'http' else c[3]


def allowed_writes(env, events):
    """Every write is the scheduler account, its invoker grant on its own Core service, or its own jobs."""
    for c in mutating(events):
        if c[:3] == ['iam', 'service-accounts', 'create'] and c[3] == SC['environments'][env]['service_account']:
            continue
        if c[:3] == ['run', 'services', 'add-iam-policy-binding'] and c[3] == svc(env) \
                and opt(c, '--member') == f'serviceAccount:{sa(env)}' and opt(c, '--role') == 'roles/run.invoker':
            continue
        if c[:2] == ['scheduler', 'jobs'] and job_of(c) in names(env):
            continue
        return False
    return True


FORBIDDEN = ('workload-identity-pools', 'workloadIdentityUser', 'secrets', 'tasks', 'artifacts', 'iam roles',
             'projects add-iam-policy-binding', 'get-iam-policy', 'set-iam-policy', 'remove-iam-policy-binding',
             'keys', 'services enable', 'allUsers', 'serviceAccountUser', 'run.admin', 'delete')


def sees_nothing_forbidden(events):
    text = '\n'.join(flat(c) for c in calls(events))
    return not any(w in text for w in FORBIDDEN)


# 1. Plan changes nothing, in both environments, and touches no forbidden area.
for env in ('staging', 'production'):
    done, ev, _ = run(env)
    check(f'{env}: plan exits 0, is the default, makes no write', done.returncode == 0 and 'mode=plan' in done.stdout and not mutating(ev))
    check(f'{env}: plan prints the account, grant and job commands',
          'iam service-accounts create' in done.stdout and 'add-iam-policy-binding' in done.stdout
          and all(n in done.stdout for n in names(env)))
    check(f'{env}: plan reads no WIF, secret, policy or other-component resource', sees_nothing_forbidden(ev))
    check(f'{env}: plan prints no GitHub variable block', 'GCP_WIF_PROVIDER' not in done.stdout)

# 2. Apply: ledger shows only the scheduler scope.
for env in ('staging', 'production'):
    other = 'production' if env == 'staging' else 'staging'
    done, ev, final = run(env, 'apply')
    check(f'{env}: apply succeeds and reports ready', done.returncode == 0 and 'ready:' in done.stdout)
    check(f'{env}: apply writes only its account, its invoker grant on its Core service, its jobs', allowed_writes(env, ev))
    check(f'{env}: no WIF, secret, Tasks, IAM-policy, API or project-role call', sees_nothing_forbidden(ev))
    check(f'{env}: the other environment is never named in any call',
          not any(a == svc(other) or a == sa(other) or a == SC['environments'][other]['service_account']
                  or (a in names(other) and a not in names(env)) for c in calls(ev) for a in c)
          and sa(other) not in flat(sum(calls(ev), [])))
    binds = [c for c in mutating(ev) if 'add-iam-policy-binding' in c]
    check(f'{env}: exactly one grant: run.invoker on its own Core service', len(binds) == 1 and binds[0][3] == svc(env))
    check(f'{env}: both jobs end PAUSED', final and set(final) == set(names(env)) and all(v['state'] == 'PAUSED' for v in final.values()))
    check(f'{env}: jobs end with the registry schedules',
          all(final.get(n + SC['environments'][env]['job_suffix'], {}).get('schedule') == s for n, s in REAL.items()))
    creates = [c for c in mutating(ev) if c[:4] == ['scheduler', 'jobs', 'create', 'http']]
    check(f'{env}: created with a schedule that cannot fire, never the real one',
          len(creates) == 2 and all(opt(c, '--schedule') == '0 0 29 2 *' for c in creates))
    updates = [e for e in ev if e['argv'][:4] == ['scheduler', 'jobs', 'update', 'http']]
    check(f'{env}: the real schedule is only set while the job is PAUSED', updates and all(e['pre'] == 'PAUSED' for e in updates))
    for c in creates + [e['argv'] for e in updates]:
        url = URLS[svc(env)]
        check(f'{env}: {job_of(c)} audience, identity and target come from the registry and Cloud Run',
              opt(c, '--oidc-token-audience') == url and opt(c, '--oidc-service-account-email') == sa(env)
              and opt(c, '--uri').startswith(url + '/api/v1/') and opt(c, '--http-method') == 'POST')
    check(f'{env}: apply never resumes a job', not any('resume' in c for c in calls(ev)))

# 3. Independent environments: the second one does not need or change the first.
done, ev, _ = run('production', 'apply', cores={'nasven-core-api': URLS['nasven-core-api']}, jobs={n: 'ENABLED' for n in names('staging')})
check('production apply ignores staging jobs and staging Core', done.returncode == 0 and allowed_writes('production', ev))

# 4. Staging is opt-in.
done, ev, _ = run('staging', 'apply', flag=False)
check('staging without ENABLE_STAGING_SCHEDULER does nothing', done.returncode == 0 and 'skip' in done.stdout and not mutating(ev))

# 5. Preflight failures stop with zero writes (plan and apply).
for mode in ([], ['apply']):
    label = mode[0] if mode else 'plan'
    done, ev, _ = run('production', *mode, apis=False)
    check(f'{label}: Scheduler API disabled exits 1 with zero writes and never enables it',
          done.returncode == 1 and not mutating(ev) and 'not enabled' in done.stderr and not any('enable' in c for c in calls(ev)))
    done, ev, _ = run('production', *mode, cores={})
    check(f'{label}: Core service missing exits 1 with zero writes', done.returncode == 1 and not mutating(ev) and 'does not exist' in done.stderr)
    done, ev, _ = run('production', *mode, fake={'run_error': True})
    check(f'{label}: unreadable Core service (permission) exits 1 with zero writes', done.returncode == 1 and not mutating(ev))
    for bad in ('', 'http://nasven.a.run.app', 'https://nasven.a.run.app/', 'https://nasven.a.run.app/api', 'https://a b', 'nasven.a.run.app'):
        done, ev, _ = run('production', *mode, cores={'nasven-core-api': bad})
        check(f'{label}: invalid audience {bad!r} exits 1 with zero writes', done.returncode == 1 and not mutating(ev))

# 6. Re-apply: paused stays paused, enabled existing job is not altered.
done, ev, final = run('production', 'apply', jobs={n: 'PAUSED' for n in names('production')}, sas=[sa('production')])
check('re-apply with paused jobs: no create, pause or resume, still PAUSED',
      done.returncode == 0 and not [c for c in calls(ev) if c[:3] in (['scheduler', 'jobs', 'create'], ['scheduler', 'jobs', 'pause'], ['scheduler', 'jobs', 'resume'])]
      and all(v['state'] == 'PAUSED' for v in final.values()))
done, ev, final = run('production', 'apply', jobs={n: 'ENABLED' for n in names('production')}, sas=[sa('production')])
check('re-apply with enabled jobs: updated in place, never paused, resumed or recreated, still ENABLED',
      done.returncode == 0 and not [c for c in calls(ev) if c[:3] in (['scheduler', 'jobs', 'create'], ['scheduler', 'jobs', 'pause'], ['scheduler', 'jobs', 'resume'])]
      and all(v['state'] == 'ENABLED' for v in final.values()) and any(c[:4] == ['scheduler', 'jobs', 'update', 'http'] for c in calls(ev)))
done, ev, _ = run('production', 'apply', fake={'update_resumes': True}, jobs={n: 'PAUSED' for n in names('production')}, sas=[sa('production')])
check('an update that changes the state exits 1 and does not report ready', done.returncode == 1 and 'changed state' in done.stderr and 'ready:' not in done.stdout)
done, ev, _ = run('production', 'apply', jobs={names('production')[0]: 'DISABLED'}, sas=[sa('production')])
check('a job in an unexpected state is not touched', done.returncode == 1 and not [c for c in mutating(ev) if c[:2] == ['scheduler', 'jobs']])

# 7. Failed pause never reports ready and the real schedule is never set.
done, ev, final = run('production', 'apply', fake={'pause_fails': True})
check('failed pause exits 1, says the job is ENABLED, never reports ready',
      done.returncode == 1 and 'could not be paused' in done.stderr and 'ready:' not in done.stdout)
check('failed pause: the real schedule is never set', not any(c[:4] == ['scheduler', 'jobs', 'update', 'http'] for c in calls(ev)))
done, ev, final = run('production', 'apply', fake={'pause_noop': True})
check('pause that does not take effect exits 1 before the real schedule, never ready',
      done.returncode == 1 and 'not PAUSED' in done.stderr and 'ready:' not in done.stdout
      and not any(c[:4] == ['scheduler', 'jobs', 'update', 'http'] for c in calls(ev)))

# 8. IAM lag after account creation: bounded retry, then stop before any job.
done, ev, _ = run('production', 'apply', fake={'bind_fail': 2})
check('invoker grant retries through IAM lag and succeeds', done.returncode == 0 and sum(1 for c in mutating(ev) if 'add-iam-policy-binding' in c) == 3)
done, ev, _ = run('production', 'apply', fake={'bind_fail': 99})
check('persistent grant failure exits 1 before any job is created', done.returncode == 1 and not [c for c in mutating(ev) if c[:2] == ['scheduler', 'jobs']])
done, ev, _ = run('production', 'apply', fake={'sa_lag': 3})
check('new account is awaited before the grant', done.returncode == 0)

# 9. Activation is a separate, explicit, confirmed step that only resumes.
done, ev, _ = run('production', '--activate', 'apply', jobs={n: 'PAUSED' for n in names('production')}, sas=[sa('production')])
check('--activate apply without ACTIVATE_CONFIRM refuses before any gcloud call', done.returncode == 2 and not ev)
done, ev, _ = run('production', '--activate', 'apply', extra_env={'ACTIVATE_CONFIRM': 'staging'}, jobs={n: 'PAUSED' for n in names('production')})
check('--activate apply with the other environment confirmed refuses', done.returncode == 2 and not ev)
done, ev, final = run('production', '--activate', jobs={n: 'PAUSED' for n in names('production')})
check('--activate plan resumes nothing', done.returncode == 0 and not mutating(ev) and all(v['state'] == 'PAUSED' for v in final.values()))
done, ev, final = run('production', '--activate', 'apply', extra_env={'ACTIVATE_CONFIRM': 'production'}, jobs={n: 'PAUSED' for n in names('production')})
check('--activate apply resumes both jobs and nothing else',
      done.returncode == 0 and all(v['state'] == 'ENABLED' for v in final.values())
      and {flat(c) for c in mutating(ev)} == {f'scheduler jobs resume {n} --location={SC["location"]}' for n in names('production')})
done, ev, final = run('production', '--activate', 'apply', extra_env={'ACTIVATE_CONFIRM': 'production'}, jobs={names('production')[0]: 'PAUSED'})
check('--activate with a missing job resumes nothing', done.returncode == 1 and not mutating(ev))
done, ev, _ = run('production', '--activate', 'apply', extra_env={'ACTIVATE_CONFIRM': 'production'}, apis=False, jobs={n: 'PAUSED' for n in names('production')})
check('--activate honours the same preflight', done.returncode == 1 and not mutating(ev))
out = subprocess.run(['bash', str(BOOT), '--component', 'core', '--env', 'staging', '--activate'], capture_output=True, text=True)
check('--activate is refused for other components', out.returncode == 2)

# 9a. Every job target is verified before the first resume (#978 review); a partial resume is rolled back.
pa = dict(extra_env={'ACTIVATE_CONFIRM': 'production'})
n0, n1 = names('production')
for label, drift in (('URI', {'uri': 'https://evil.a.run.app/api/v1/x'}), ('OIDC account', {'sa': 'x@y.iam.gserviceaccount.com'}),
                     ('audience', {'aud': 'https://other.a.run.app'}), ('schedule', {'schedule': '* * * * *' if REAL[n0] != '* * * * *' else '0 0 1 1 *'}),
                     ('method', {'method': 'GET'}),
                     ('attempt deadline', {'deadline': '180s'}),
                     ('attempt deadline (missing)', {'deadline': None}),
                     ('retry count', {'retry': registry_retry(SC['jobs'][0], retryCount=3)}),
                     ('min backoff', {'retry': registry_retry(SC['jobs'][0], minBackoffDuration='60s')}),
                     ('max backoff', {'retry': registry_retry(SC['jobs'][0], maxBackoffDuration='3600s')}),
                     ('max retry duration', {'retry': registry_retry(SC['jobs'][0], maxRetryDuration='600s')}),
                     ('max doublings', {'retry': registry_retry(SC['jobs'][0], maxDoublings=5)}),
                     ('retry policy (missing)', {'retry': None}),
                     ('retry policy (unreadable duration)', {'retry': registry_retry(SC['jobs'][0], minBackoffDuration='soon')})):
    for pos, (first, second) in enumerate(((drift, 'PAUSED'), ('PAUSED', drift))):
        target = {n0: {'state': 'PAUSED', **first} if isinstance(first, dict) else first,
                  n1: {'state': 'PAUSED', **second} if isinstance(second, dict) else second}
        for mode in (['--activate'], ['--activate', 'apply']):
            done, ev, final = run('production', *mode, jobs=target, **pa)
            check(f'{" ".join(mode)}: drifted {label} on job {pos + 1} resumes nothing (exit 1)',
                  done.returncode == 1 and not mutating(ev) and all(v['state'] == 'PAUSED' for v in final.values())
                  and 'does not match the registry' in done.stderr)
done, ev, final = run('production', '--activate', jobs={n0: 'PAUSED', n1: {'state': 'PAUSED', 'retry': registry_retry(SC['jobs'][1], retryCount=0)}}, **pa)
check('an omitted retryCount (zero) on a job that must retry is drift', done.returncode == 1 and 'does not match the registry' in done.stderr)
done, ev, final = run('production', '--activate', jobs={n0: {'state': 'PAUSED', 'deadline': f"{SC['jobs'][0]['attempt_deadline_seconds']}.000s"},
                                                        n1: {'state': 'PAUSED', 'retry': registry_retry(SC['jobs'][1], minBackoffDuration=f"{SC['jobs'][1]['min_backoff_seconds']}.0s")}}, **pa)
check('equal durations in another spelling (30.000s) are not drift', done.returncode == 0)
done, ev, final = run('production', '--activate', 'apply', jobs={n0: 'PAUSED', n1: 'PAUSING'}, **pa)
check('--activate with a job in an unexpected state resumes nothing', done.returncode == 1 and not mutating(ev) and final[n0]['state'] == 'PAUSED')
done, ev, final = run('production', '--activate', 'apply', jobs={n0: 'PAUSED', n1: 'PAUSED'}, fake={'resume_fails': [n1]}, **pa)
check('--activate: failure resuming the second job pauses the first again and exits 1',
      done.returncode == 1 and all(v['state'] == 'PAUSED' for v in final.values()) and 'Pausing the jobs' in done.stderr
      and [flat(c) for c in mutating(ev)] == [f'scheduler jobs resume {n0} --location={SC["location"]}', f'scheduler jobs resume {n1} --location={SC["location"]}',
                                              f'scheduler jobs pause {n1} --location={SC["location"]}', f'scheduler jobs pause {n0} --location={SC["location"]}'])
done, ev, final = run('production', '--activate', 'apply', jobs={n0: 'ENABLED', n1: 'PAUSED'}, fake={'resume_fails': [n1]}, **pa)
check('--activate rollback never pauses a job that was already ENABLED before the run',
      done.returncode == 1 and final[n0]['state'] == 'ENABLED' and not any(c[2] == 'pause' and c[3] == n0 for c in mutating(ev)))

# 9a2. Create and update send exactly the registry's deadline and retry policy (what scheduler-job-check compares).
for label, seeded in (('create', None), ('update', {n: 'PAUSED' for n in names('production')})):
    done, ev, _ = run('production', 'apply', jobs=seeded, sas=[sa('production')])
    writes = [c for c in mutating(ev) if c[:2] == ['scheduler', 'jobs'] and c[2] in ('create', 'update') and opt(c, '--attempt-deadline')]
    check(f'{label}: every job gets the registry deadline and retry policy',
          done.returncode == 0 and len(writes) == len(SC['jobs']) * (2 if seeded is None else 1) and all(
              opt(c, '--attempt-deadline') == f"{reg['attempt_deadline_seconds']}s" and opt(c, '--max-retry-attempts') == str(reg['max_retry_attempts'])
              and opt(c, '--min-backoff') == f"{reg['min_backoff_seconds']}s" and opt(c, '--max-backoff') == f"{reg['max_backoff_seconds']}s"
              and opt(c, '--max-retry-duration') == f"{reg['max_retry_duration_seconds']}s" and opt(c, '--max-doublings') == str(reg['max_doublings'])
              for c in writes for reg in [SC['jobs'][names('production').index(job_of(c))]]))

# 9b. Activation checks that Core is configured for OIDC before resuming anything.
act = dict(extra_env={'ACTIVATE_CONFIRM': 'production'}, jobs={n: 'PAUSED' for n in names('production')})
for label, over in (('SCHEDULER_AUTH unset', {'SCHEDULER_AUTH': None}), ('secret mode', {'SCHEDULER_AUTH': 'secret'}),
                    ('wrong audience', {'SCHEDULER_OIDC_AUDIENCE': 'https://other.a.run.app'}),
                    ('audience unset', {'SCHEDULER_OIDC_AUDIENCE': None}), ('wrong account', {'SCHEDULER_INVOKER_SA': 'x@y.iam.gserviceaccount.com'})):
    for mode in (['--activate'], ['--activate', 'apply']):
        docs = {svc('production'): core_doc('production', **over)}
        done, ev, final = run('production', *mode, fake={'core_docs': docs}, **act)
        check(f'{" ".join(mode)}: Core with {label} refuses, resumes nothing',
              done.returncode == 1 and not mutating(ev) and all(v['state'] == 'PAUSED' for v in final.values()) and 'not configured' in done.stderr)
done, ev, _ = run('production', '--activate', 'apply', fake={'core_docs': {}}, **act)
check('--activate with an unreadable Core configuration resumes nothing', done.returncode == 1 and not mutating(ev))

# 9c. The token sub (account unique id) is printed, read only, so Core can bind it.
done, ev, _ = run('production', 'apply', sas=[sa('production')], fake={'unique_id': '111222333444555666777'})
check('apply prints SCHEDULER_INVOKER_SUB from the account unique id', 'SCHEDULER_INVOKER_SUB=111222333444555666777' in done.stdout and allowed_writes('production', ev))
done, ev, _ = run('production', fake={'unique_id': 'not-a-number'}, sas=[sa('production')])
check('a malformed unique id is never printed as a value', 'SCHEDULER_INVOKER_SUB=' not in done.stdout and 'uniqueId' in done.stdout)
done, ev, _ = run('production')
check('plan before the account exists says how to read the sub', done.returncode == 0 and 'SCHEDULER_INVOKER_SUB:' in done.stdout and not mutating(ev))

# 10. Registry, Core variables and env.scheduler.ts agree; WIF needs no scheduler scope.
sys.path.insert(0, str(ROOT / 'infrastructure/gcp'))
import core_api_runtime as rt  # noqa: E402
ts = (ROOT / 'backend/services/core-api/src/core/config/env.scheduler.ts').read_text()
read_by_core = set(re.findall(r'process\.env\.(SCHEDULER_[A-Z_]+)', ts))
for env in ('staging', 'production'):
    v = rt.scheduler_core_vars(DATA, env, URLS[svc(env)])
    check(f'{env}: Core variables are registered, read by env.scheduler.ts, and match the account',
          set(v) <= set(DATA['variables']['optional']) and set(v) <= read_by_core
          and v['SCHEDULER_AUTH'] == 'oidc' and v['SCHEDULER_INVOKER_SA'] == sa(env))
check('SCHEDULER_TICK_SECRET stays out of the registry (VPS secret mode only, refused on Cloud Run)',
      'SCHEDULER_TICK_SECRET' in read_by_core and 'SCHEDULER_TICK_SECRET' not in json.dumps(DATA))
check('secret mode is refused on Cloud Run', "'secret_mode_on_cloud_run'" in ts)
wif = subprocess.run(['python3', str(ROOT / 'infrastructure/gcp/wif_policy.py'), 'bindings'], capture_output=True, text=True).stdout
check('WIF policy has no scheduler identity (scheduler is not deployed by GitHub)',
      wif.strip() != '' and 'scheduler' not in wif)
check('scheduler component has no WIF, API enable or secret text in its bootstrap section',
      not re.search(r'wif_member|bind_wif|\$WIF|workload-identity|services enable|secrets ', re.search(r'scheduler_main\(\) \{.*?\n\}\n', BOOT.read_text(), re.S).group(0)))
readme = (ROOT / 'infrastructure/cloud-run/README.md').read_text()
check('Cloud Run README no longer puts a secret into a scheduler job or promises the old 403',
      '--headers="X-Internal-Secret' not in readme and 'INTERNAL_WORKER_SECRET}' not in readme
      and 'scheduler-runbook.md' in readme)
for bad in ('', ' https://x.run.app', 'https://x.run.app/', 'http://x.run.app', 'https://x.run.app?a=1', 'https://u@x.run.app'):
    try:
        rt.scheduler_audience(DATA, 'production', bad)
        check(f'audience {bad!r} is rejected', False)
    except SystemExit:
        check(f'audience {bad!r} is rejected', True)

if FAILS:
    print(f'\n{len(FAILS)} failed')
    sys.exit(1)
print('\nall scheduler bootstrap checks passed')
