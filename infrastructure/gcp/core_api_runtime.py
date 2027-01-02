#!/usr/bin/env python3
"""Core API on Cloud Run: registry helpers shared by the GCP workflows.

Values never pass through argv or stdout. Secret payloads move between
processes on stdin only; logs contain names and version numbers.

Subcommands
  settings     --env E                 service settings as KEY=value lines (no secrets)
  resource-ids --env E                 every Secret Manager id for E (one per line)
  render       --env E --vars-file F --env-file OUT
               validate the non-secret JSON, write the gcloud env-vars YAML and
               print the --set-secrets value pinned to numeric versions
  seed         --env E [--overwrite]   copy GitHub-provided env values into Secret Manager
  sync-github  [--apply]               copy production Secret Manager values into GitHub
  worker-settings --env E              heavy worker service settings as KEY=value lines
  worker-render   --env E --vars-file F --env-file OUT
               validate the worker JSON, write its env-vars YAML, print pinned --set-secrets
  scheduler-settings --env E           Cloud Scheduler settings and JOB=... lines (no secrets)
  scheduler-core-check --env E --url U  (stdin: Core service containers JSON) fail unless Core has
                                       SCHEDULER_AUTH=oidc and the audience and account the jobs use
  scheduler-job-check --env E --url U --name N  (stdin: one scheduler job JSON) fail unless the job's
                                       target URI, method, OIDC account, audience, schedule,
                                       attempt deadline and retry policy match the registry
  scheduler-audience --env E --url U   validate the Core URL used as OIDC audience, print the Core
                                       variables JSON (SCHEDULER_AUTH, audience, account email)
"""
import argparse
import ipaddress
import json
import os
import re
import subprocess
import sys
from fractions import Fraction
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

MANIFEST = Path(__file__).with_name('core-api-runtime.json')
NAME_RE = re.compile(r'^[A-Z][A-Z0-9_]*$')
# Optional for the VPS path, mandatory with Cloud Tasks: separate keys, so the worker's
# INTERNAL_WORKER_SECRET can neither sign callbacks nor sweep jobs.
CLOUD_TASKS_REQUIRED = {'JOB_CALLBACK_SECRET', 'JOB_RECONCILE_SECRET'}
RESERVED = {'PORT', 'K_SERVICE', 'K_REVISION', 'K_CONFIGURATION', 'DATABASE_POOL_MAX'}


def load(path=MANIFEST):
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    names = [s['name'] for s in data['protected_env']]
    variables = data['variables']['required'] + data['variables']['optional']
    every = names + variables + list(data['fixed_env'])
    if len(every) != len(set(every)) or not all(NAME_RE.match(n) for n in every):
        raise SystemExit('Manifest names must be unique UPPER_SNAKE names')
    if RESERVED & set(every):
        raise SystemExit('Manifest must not set Cloud Run reserved names')
    if 'heavy_worker' in data:
        validate_heavy_worker(data)
    if 'scheduler' in data:
        validate_scheduler(data)
    return data


SA_RE = re.compile(r'^[a-z][a-z0-9-]{4,28}[a-z0-9]$')
SERVICE_RE = re.compile(r'^[a-z][a-z0-9-]{0,48}[a-z0-9]$')


def validate_heavy_worker(data):
    """Guard rails for the private heavy worker: no public access, bounded scale, own identities."""
    hw = data['heavy_worker']
    core_sas = {e['runtime_sa'] for e in data['environments'].values()}
    core_sas |= {e['deployer_sa'] for e in data['environments'].values()}
    core_sas |= set(data['service_accounts'].values())
    names = [s for s in hw['protected_env']]
    known = {s['name'] for s in data['protected_env']}
    if not set(names) <= known:
        raise SystemExit('heavy_worker.protected_env must be Core registry secrets')
    if set(hw['protected_env']) & (set(hw['variables']['required']) | set(hw['variables']['optional'])):
        raise SystemExit('heavy_worker protected_env and variables must not overlap')
    if set(hw['fixed_env']) & (set(hw['protected_env']) | set(hw['variables']['required']) | set(hw['variables']['optional']) | RESERVED):
        raise SystemExit('heavy_worker fixed_env collides with secrets, variables or reserved names')
    if hw['fixed_env'].get('WORKER_RUN_AUTH') != 'iam' or hw['fixed_env'].get('STORAGE_DRIVER') != 'r2':
        raise SystemExit('heavy_worker must run with WORKER_RUN_AUTH=iam and STORAGE_DRIVER=r2')
    if hw['fixed_env'].get('WORKER_REQUIRE_UPLOAD') != 'true':
        raise SystemExit('heavy_worker must run with WORKER_REQUIRE_UPLOAD=true (Cloud Run disk is ephemeral)')
    if int(hw['fixed_env']['JOB_TIMEOUT_SECONDS']) >= min(e['timeout_seconds'] for e in hw['environments'].values()):
        raise SystemExit('JOB_TIMEOUT_SECONDS must stay below the Cloud Run timeout')
    if set(hw['environments']) != set(data['environments']):
        raise SystemExit('heavy_worker environments must match the Core environments')
    seen = set()
    for env, cfg in hw['environments'].items():
        if 'public' in cfg or cfg.get('allow_unauthenticated'):
            raise SystemExit('heavy_worker is private: no public flag is allowed')
        if int(cfg['min_instances']) != 0 or not 1 <= int(cfg['max_instances']) <= 3:
            raise SystemExit('heavy_worker needs min_instances 0 and max_instances between 1 and 3')
        if not 1 <= int(cfg['concurrency']) <= 2 or int(cfg['timeout_seconds']) > 300:
            raise SystemExit('heavy_worker concurrency must be 1 or 2 and timeout at most 300')
        own = {cfg['runtime_sa'], cfg['deployer_sa']}
        if len(own) != 2 or own & core_sas or own & seen:
            raise SystemExit('heavy_worker service accounts must be distinct from Core and each other')
        seen |= own
        if not all(SA_RE.match(n) for n in own) or not SERVICE_RE.match(cfg['service']) or not SERVICE_RE.match(cfg['queue']):
            raise SystemExit('heavy_worker service, queue or service account name is malformed')
        if cfg['core_runtime_sa'] != data['environments'][env]['runtime_sa']:
            raise SystemExit('heavy_worker core_runtime_sa must be the Core runtime account of the same environment')
        if cfg['service'] == data['environments'][env]['service']:
            raise SystemExit('heavy_worker service must differ from the Core service')
    limits = hw['queue_limits']
    if not 1 <= int(limits['max_attempts']) <= 5 or int(limits['max_concurrent_dispatches']) > int(hw['environments']['production']['max_instances']):
        raise SystemExit('heavy_worker queue limits are out of range')


CRON_RE = re.compile(r'^[0-9*/,-]+( [0-9*/,-]+){4}$')
JOB_RE = re.compile(r'^[a-z][a-z0-9-]{2,48}[a-z0-9]$')
PATH_RE = re.compile(r'^/api/v1/[a-z0-9/_-]+$')


def validate_scheduler(data):
    """Guard rails for Cloud Scheduler: internal paths, bounded retries, free-tier job count, no stored audience."""
    sc = data['scheduler']
    if sc.get('audience') != 'core_service_url':
        raise SystemExit('scheduler audience must be derived from the Core service URL (audience: core_service_url)')
    if sc['location'] != data['region']:
        raise SystemExit('scheduler location must equal the registry region')
    if set(sc['environments']) != set(data['environments']):
        raise SystemExit('scheduler environments must match the Core environments')
    jobs = sc['jobs']
    if not jobs or len({j['name'] for j in jobs}) != len(jobs):
        raise SystemExit('scheduler jobs must be non-empty with unique names')
    for job in jobs:
        if not JOB_RE.match(job['name']):
            raise SystemExit('scheduler job name is malformed')
        if len(job['schedule']) > 40 or not CRON_RE.match(job['schedule']):
            raise SystemExit('scheduler job schedule must be a bounded five-field cron string')
        path = job['path']
        if not PATH_RE.match(path) or 'internal' not in path or '..' in path:
            raise SystemExit('scheduler job path must be an internal /api/v1/ route')
        if not 15 <= int(job['attempt_deadline_seconds']) <= 60:
            raise SystemExit('scheduler attempt deadline must be between 15 and 60 seconds')
        if not 0 <= int(job['max_retry_attempts']) <= 3:
            raise SystemExit('scheduler max_retry_attempts must be between 0 and 3')
        if not 1 <= int(job['min_backoff_seconds']) <= int(job['max_backoff_seconds']) <= 300:
            raise SystemExit('scheduler backoff must satisfy 1 <= min <= max <= 300 seconds')
        if not 0 <= int(job['max_retry_duration_seconds']) <= 3600:
            raise SystemExit('scheduler max_retry_duration_seconds must be between 0 (no limit) and 3600')
        if not 0 <= int(job['max_doublings']) <= 16:
            raise SystemExit('scheduler max_doublings must be between 0 and 16')
    enabled = [e for e, c in sc['environments'].items() if c.get('default_enabled')]
    if len(enabled) * len(jobs) > int(sc['max_free_jobs']) or int(sc['max_free_jobs']) > 3:
        raise SystemExit('scheduler jobs created by default must stay within the 3 free jobs')
    core_sas = {e['runtime_sa'] for e in data['environments'].values()}
    core_sas |= {e['deployer_sa'] for e in data['environments'].values()}
    core_sas |= set(data['service_accounts'].values())
    if 'heavy_worker' in data:
        for cfg in data['heavy_worker']['environments'].values():
            core_sas |= {cfg['runtime_sa'], cfg['deployer_sa']}
    seen = set()
    for cfg in sc['environments'].values():
        sa = cfg['service_account']
        if not SA_RE.match(sa) or sa in core_sas or sa in seen:
            raise SystemExit('scheduler service account must be well formed and distinct from every other account')
        seen.add(sa)
        if cfg['job_suffix'] not in ('', '-staging') or len(jobs[0]['name'] + cfg['job_suffix']) > 50:
            raise SystemExit('scheduler job_suffix is malformed')
    suffixes = [c['job_suffix'] for c in sc['environments'].values()]
    if len(set(suffixes)) != len(suffixes):
        raise SystemExit('scheduler environments need distinct job names')


def scheduler_settings(data, env):
    sc = data['scheduler']
    cfg = sc['environments'].get(env)
    if cfg is None:
        raise SystemExit(f'Unknown environment: {env}')
    project = data['project']
    out = {
        'PROJECT': project,
        'LOCATION': sc['location'],
        'TIME_ZONE': sc['time_zone'],
        'CORE_SERVICE': data['environments'][env]['service'],
        'SCHEDULER_SA': f"{cfg['service_account']}@{project}.iam.gserviceaccount.com",
        'DEFAULT_ENABLED': 'true' if cfg.get('default_enabled') else 'false',
    }
    return out


AUDIENCE_RE = re.compile(r'^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?$')


def scheduler_audience(data, env, url):
    """The exact OIDC audience: the https origin of this environment's Core service, nothing else.

    No path, query, fragment, credentials or trailing slash, because Core compares the string exactly
    (SCHEDULER_OIDC_AUDIENCE). Empty or malformed input fails; nothing is guessed or defaulted."""
    if not isinstance(url, str) or url != url.strip() or not url:
        raise SystemExit('scheduler audience is empty or has surrounding whitespace')
    if not AUDIENCE_RE.match(url):
        raise SystemExit('scheduler audience must be an https origin without path, query or trailing slash')
    scheduler_settings(data, env)
    return url


def scheduler_core_vars(data, env, url):
    """The non-secret Core variables a scheduler-driven Core needs (same names env.scheduler.ts reads)."""
    return {
        'SCHEDULER_AUTH': 'oidc',
        'SCHEDULER_OIDC_AUDIENCE': scheduler_audience(data, env, url),
        'SCHEDULER_INVOKER_SA': scheduler_settings(data, env)['SCHEDULER_SA'],
    }


def scheduler_core_check(data, env, url, doc):
    """Problems (empty list = ok) between the Core service's deployed variables and what the scheduler
    jobs will send. `doc` is the JSON of the service's containers (gcloud run services describe).
    Only names and the three non-secret scheduler values are compared; nothing is printed from the doc."""
    want = scheduler_core_vars(data, env, url)
    have = {}
    try:
        containers = json.loads(doc)['spec']['template']['spec']['containers']
        for container in containers:
            for item in container.get('env') or []:
                if isinstance(item, dict) and 'value' in item:
                    have[item.get('name')] = str(item['value']).strip()
    except (ValueError, KeyError, TypeError, AttributeError):
        return ['the Core service configuration could not be read']
    problems = []
    if have.get('SCHEDULER_AUTH', '').lower() != want['SCHEDULER_AUTH']:
        problems.append('SCHEDULER_AUTH is not oidc on the Core service')
    for key in ('SCHEDULER_OIDC_AUDIENCE', 'SCHEDULER_INVOKER_SA'):
        if have.get(key) != want[key]:
            problems.append(f'{key} on the Core service is missing or differs from {want[key]}')
    return problems


def scheduler_jobs(data, env):
    """One pipe separated line per job:
    name|schedule|path|deadline|retries|min_backoff|max_backoff|max_retry_duration|max_doublings."""
    sc = data['scheduler']
    suffix = sc['environments'][env]['job_suffix']
    return ['|'.join([j['name'] + suffix, j['schedule'], j['path'], str(int(j['attempt_deadline_seconds'])),
                      str(int(j['max_retry_attempts'])), str(int(j['min_backoff_seconds'])),
                      str(int(j['max_backoff_seconds'])), str(int(j['max_retry_duration_seconds'])),
                      str(int(j['max_doublings']))]) for j in sc['jobs']]


def _seconds(value, absent=None):
    """A Cloud Scheduler Duration as gcloud prints it ("180s", "0.5s") in whole or fractional seconds.
    Proto JSON omits a zero value, so `absent` stands for the missing field. Anything else is unreadable."""
    if value is None:
        if absent is None:
            raise ValueError('missing duration')
        return absent
    if not isinstance(value, str) or not re.fullmatch(r'\d{1,9}(\.\d{1,9})?s', value):
        raise ValueError('malformed duration')
    return Fraction(value[:-1])


def _count(value):
    """An integer field; proto JSON omits zero, so a missing field is 0. Booleans and strings are unreadable."""
    if value is None:
        return 0
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError('malformed integer')
    return value


def scheduler_job_check(data, env, url, name, doc):
    """Problems (empty list = ok) between one deployed scheduler job (gcloud scheduler jobs describe
    --format=json) and the registry. Compared exactly: target URI, HTTP method, OIDC service account,
    OIDC audience, schedule, attempt deadline and the whole retry policy (count, min and max backoff,
    max retry duration, max doublings), with durations normalised to seconds. Only the job's own non-secret fields are read; nothing is printed from the doc."""
    audience = scheduler_audience(data, env, url)
    account = scheduler_settings(data, env)['SCHEDULER_SA']
    line = next((ln.split('|') for ln in scheduler_jobs(data, env) if ln.split('|')[0] == name), None)
    if line is None:
        return [f'{name} is not a registry job']
    try:
        job = json.loads(doc)
        target = job['httpTarget']
        oidc = target['oidcToken']
        have = {'uri': target['uri'], 'method': target.get('httpMethod', 'POST'),
                'account': oidc['serviceAccountEmail'], 'audience': oidc['audience'], 'schedule': job['schedule'],
                'attempt deadline': _seconds(job.get('attemptDeadline'))}
        retry = job.get('retryConfig')
        if not isinstance(retry, dict):
            raise ValueError('missing retry policy')
        have.update({'retry count': _count(retry.get('retryCount')),
                     'min backoff': _seconds(retry.get('minBackoffDuration')),
                     'max backoff': _seconds(retry.get('maxBackoffDuration')),
                     'max retry duration': _seconds(retry.get('maxRetryDuration'), absent=Fraction(0)),
                     'max doublings': _count(retry.get('maxDoublings'))})
    except (ValueError, KeyError, TypeError, AttributeError, ArithmeticError):
        return [f'{name}: the job target could not be read']
    want = {'uri': audience + line[2], 'method': 'POST', 'account': account, 'audience': audience, 'schedule': line[1],
            'attempt deadline': Fraction(line[3]), 'retry count': int(line[4]), 'min backoff': Fraction(line[5]),
            'max backoff': Fraction(line[6]), 'max retry duration': Fraction(line[7]), 'max doublings': int(line[8])}
    return [f'{name}: {key} differs from the registry' for key in want if have[key] != want[key]]


def environment(data, env):
    if env not in data['environments']:
        raise SystemExit(f'Unknown environment: {env}')
    return data['environments'][env]


def resource_id(env, name):
    return f"nasven-system-{env}-{name.lower().replace('_', '-')}"


def vars_resource_id(env):
    return f'nasven-system-{env}-core-api-vars'


def settings(data, env):
    cfg = environment(data, env)
    project, region = data['project'], data['region']
    issuer = cfg.get('expected_issuer', '')
    if issuer and not AUDIENCE_RE.match(issuer):
        raise SystemExit('expected_issuer must be a plain https origin')
    return {
        'PROJECT': project,
        'REGION': region,
        'SERVICE': cfg['service'],
        'IMAGE': f"{region}-docker.pkg.dev/{project}/{data['artifact_repository']}/{data['image']}",
        'RUNTIME_SA': f"{cfg['runtime_sa']}@{project}.iam.gserviceaccount.com",
        'DEPLOYER_SA': f"{cfg['deployer_sa']}@{project}.iam.gserviceaccount.com",
        'PUBLIC': 'true' if cfg['public'] else 'false',
        'MIN_INSTANCES': str(int(cfg['min_instances'])),
        'MAX_INSTANCES': str(int(cfg['max_instances'])),
        'CONCURRENCY': str(int(cfg['concurrency'])),
        'TIMEOUT': str(int(cfg['timeout_seconds'])),
        'VARS_RESOURCE': vars_resource_id(env),
        # Smoke test compares the discovery issuer with this; empty skips the check (no value registered).
        'ISSUER': issuer,
    }


def worker_vars_resource_id(env):
    return f'nasven-system-{env}-heavy-worker-vars'


def worker_settings(data, env):
    hw = data['heavy_worker']
    cfg = hw['environments'].get(env)
    if cfg is None:
        raise SystemExit(f'Unknown environment: {env}')
    project, region = data['project'], data['region']
    return {
        'PROJECT': project,
        'REGION': region,
        'SERVICE': cfg['service'],
        'IMAGE': f"{region}-docker.pkg.dev/{project}/{data['artifact_repository']}/{hw['image']}",
        'SOURCE_DIR': hw['source_dir'],
        'RUNTIME_SA': f"{cfg['runtime_sa']}@{project}.iam.gserviceaccount.com",
        'DEPLOYER_SA': f"{cfg['deployer_sa']}@{project}.iam.gserviceaccount.com",
        'CORE_RUNTIME_SA': f"{cfg['core_runtime_sa']}@{project}.iam.gserviceaccount.com",
        'QUEUE': cfg['queue'],
        'CPU': str(int(hw['cpu'])),
        'MEMORY': hw['memory'],
        'MIN_INSTANCES': str(int(cfg['min_instances'])),
        'MAX_INSTANCES': str(int(cfg['max_instances'])),
        'CONCURRENCY': str(int(cfg['concurrency'])),
        'TIMEOUT': str(int(cfg['timeout_seconds'])),
        'VARS_RESOURCE': worker_vars_resource_id(env),
    }


def validate_r2_buckets(values):
    """Two-bucket rule: the public bucket is never the private one, and a public
    domain without a public bucket would point at private data."""
    private, public = values.get('R2_BUCKET', ''), values.get('R2_PUBLIC_BUCKET', '')
    if public and public == private:
        raise SystemExit('R2_PUBLIC_BUCKET must differ from R2_BUCKET (private bucket has no public access)')
    base = values.get('R2_PUBLIC_BASE_URL', '')
    if base:
        if not public:
            raise SystemExit('R2_PUBLIC_BASE_URL requires R2_PUBLIC_BUCKET (the domain must belong to the public bucket)')
        url = urlsplit(base)
        if url.scheme != 'https' or not url.hostname or url.username or url.password:
            raise SystemExit('R2_PUBLIC_BASE_URL must be a plain https URL')


def validate_worker_vars(data, raw):
    hw = data['heavy_worker']
    try:
        values = json.loads(raw)
    except ValueError as exc:
        raise SystemExit('heavy-worker-vars is not valid JSON') from exc
    if not isinstance(values, dict):
        raise SystemExit('heavy-worker-vars must be a JSON object')
    allowed = set(hw['variables']['required'] + hw['variables']['optional'])
    unknown = sorted(set(values) - allowed)
    if unknown:
        raise SystemExit('heavy-worker-vars has names outside the registry: ' + ', '.join(unknown))
    if any(not isinstance(v, str) for v in values.values()):
        raise SystemExit('heavy-worker-vars values must be strings')
    values = {k: v.strip() for k, v in values.items() if v.strip()}
    missing = [k for k in hw['variables']['required'] if k not in values]
    if missing:
        raise SystemExit('heavy-worker-vars is missing required names: ' + ', '.join(missing))
    for name in ('CORE_API_URL', 'WORKER_OIDC_AUDIENCE'):
        if name in values:
            url = urlsplit(values[name])
            if url.scheme != 'https' or not url.hostname or url.username or url.password:
                raise SystemExit(f'{name} must be a plain https URL')
    validate_r2_buckets(values)
    return values


def worker_render(data, env, raw_vars, resolve=None):
    resolve = resolve or latest_version
    hw = data['heavy_worker']
    worker_settings(data, env)
    env_vars = dict(hw['fixed_env'])
    env_vars.update(validate_worker_vars(data, raw_vars))
    # iam mode: the only account whose Google ID token /internal/jobs/run accepts.
    # The audience (service URL) is WORKER_OIDC_AUDIENCE from the worker vars.
    env_vars['WORKER_EXPECTED_INVOKER_SA'] = f"{hw['environments'][env]['core_runtime_sa']}@{data['project']}.iam.gserviceaccount.com"
    refs, missing = [], []
    for name in hw['protected_env']:
        sid = resource_id(env, name)
        version = resolve(sid)
        if version:
            refs.append(f'{name}={sid}:{version}')
        else:
            missing.append(name)
    if missing:
        raise SystemExit('Secret Manager has no enabled version for worker secrets: ' + ', '.join(missing))
    return env_vars, ','.join(refs)


def validate_vars(data, raw):
    try:
        values = json.loads(raw)
    except ValueError as exc:
        raise SystemExit('core-api-vars is not valid JSON') from exc
    if not isinstance(values, dict):
        raise SystemExit('core-api-vars must be a JSON object')
    allowed = set(data['variables']['required'] + data['variables']['optional'])
    unknown = sorted(set(values) - allowed)
    if unknown:
        raise SystemExit('core-api-vars has names outside the registry: ' + ', '.join(unknown))
    bad = sorted(k for k, v in values.items() if not isinstance(v, str))
    if bad:
        raise SystemExit('core-api-vars values must be strings: ' + ', '.join(bad))
    values = {k: v.strip() for k, v in values.items() if v.strip()}
    missing = [k for k in data['variables']['required'] if k not in values]
    if missing:
        raise SystemExit('core-api-vars is missing required names: ' + ', '.join(missing))
    for key in ('API_PUBLIC_URL', 'OIDC_ISSUER'):
        url = urlsplit(values[key])
        if url.scheme != 'https' or not url.hostname or url.username or url.password:
            raise SystemExit(f'{key} must be a plain https URL')
    # Cloud Run never runs the in-process timer (Cloud Scheduler is the only clock); `on` would mislead.
    if values.get('IN_PROCESS_SCHEDULER', 'off').lower() != 'off':
        raise SystemExit('IN_PROCESS_SCHEDULER must be off (or unset) on Cloud Run; only the VPS uses on')
    validate_r2_buckets(values)
    return values


def latest_version(sid):
    out = subprocess.run(
        ['gcloud', 'secrets', 'versions', 'list', sid, '--filter=state:ENABLED',
         '--sort-by=~createTime', '--limit=1', '--format=value(name)'],
        capture_output=True, text=True, check=False)
    if out.returncode != 0:
        return None
    name = out.stdout.strip().rsplit('/', 1)[-1]
    return name if name.isdigit() else None


def callback_settings(data, env, values):
    """Worker callback identity for Core, only with Cloud Tasks dispatch (iam auth is the only mode allowed).

    JOB_CALLBACK_WORKER_SA is the registry worker runtime account of the same
    environment, so it cannot be mistyped or point at another identity; another
    value in core-api-vars is refused. JOB_CALLBACK_AUDIENCE is the Core URL the
    worker calls (its CORE_API_URL). Cloud Run fixes that URL only after the first
    deploy, so it stays an operator value, and it is required here.
    """
    if values.get('JOB_DISPATCH_MODE') != 'cloud-tasks':
        return {}
    if values.get('JOB_CALLBACK_AUTH', 'iam') != 'iam':
        raise SystemExit('JOB_CALLBACK_AUTH must be iam (or unset) when JOB_DISPATCH_MODE=cloud-tasks; secret mode drops the ID token check')
    worker = data.get('heavy_worker', {}).get('environments', {}).get(env)
    if not worker:
        raise SystemExit('cloud-tasks dispatch needs the heavy_worker registry section')
    sa = f"{worker['runtime_sa']}@{data['project']}.iam.gserviceaccount.com"
    if values.get('JOB_CALLBACK_WORKER_SA', sa) != sa:
        raise SystemExit('JOB_CALLBACK_WORKER_SA must be the registry worker runtime account; remove it from core-api-vars')
    audience = values.get('JOB_CALLBACK_AUDIENCE', '')
    url = urlsplit(audience)
    if url.scheme != 'https' or not url.hostname or url.username or url.password or url.path not in ('', '/'):
        raise SystemExit('JOB_CALLBACK_AUDIENCE must be the plain https Core service URL when JOB_DISPATCH_MODE=cloud-tasks')
    return {'JOB_CALLBACK_WORKER_SA': sa, 'JOB_CALLBACK_AUDIENCE': audience.rstrip('/')}


def render(data, env, raw_vars, resolve=latest_version):
    cfg = environment(data, env)
    values = validate_vars(data, raw_vars)
    env_vars = dict(data['fixed_env'])
    env_vars['DATABASE_POOL_MAX'] = str(int(cfg['pool_max']))
    env_vars.update(values)
    env_vars.update(callback_settings(data, env, values))
    refs, missing, skipped = [], [], []
    queue_required = CLOUD_TASKS_REQUIRED if values.get('JOB_DISPATCH_MODE') == 'cloud-tasks' else set()
    for item in data['protected_env']:
        sid = resource_id(env, item['name'])
        version = resolve(sid)
        if version:
            refs.append(f"{item['name']}={sid}:{version}")
        elif item.get('required') or item['name'] in queue_required:
            missing.append(item['name'])
        else:
            skipped.append(item['name'])
    if missing:
        raise SystemExit('Secret Manager has no enabled version for required: ' + ', '.join(missing))
    return env_vars, ','.join(refs), skipped


def write_env_file(path, env_vars):
    lines = [f'{k}: {json.dumps(v, ensure_ascii=False)}' for k, v in sorted(env_vars.items())]
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as out:
        out.write('\n'.join(lines) + '\n')


def normalize_database_url(value):
    """Cloud Run preflight requires exactly one sslmode=verify-full."""
    parts = urlsplit(value)
    if parts.scheme not in ('postgres', 'postgresql') or not parts.hostname:
        raise SystemExit('DATABASE_URL is not a postgres URL')
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
             if k not in ('sslmode', 'ssl', 'sslcert', 'sslkey', 'sslrootcert')]
    query.append(('sslmode', 'verify-full'))
    return urlunsplit(parts._replace(query=urlencode(query)))


def strict_network_entry(entry):
    """Mirror cloud-run-preflight.ts: literal IP, optional digits-only prefix > 0."""
    address, _, prefix = entry.partition('/')
    if '%' in address:
        return False
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return False
    if '/' not in entry:
        return True
    return prefix.isascii() and prefix.isdigit() and 0 < int(prefix) <= ip.max_prefixlen


def strict_networks(value):
    entries = [e.strip() for e in value.split(',') if e.strip()]
    return bool(entries) and all(strict_network_entry(e) for e in entries)


def access(sid):
    out = subprocess.run(['gcloud', 'secrets', 'versions', 'access', 'latest', f'--secret={sid}'],
                         capture_output=True, text=True, check=False)
    return out.stdout if out.returncode == 0 else None


def add_version(sid, value):
    subprocess.run(['gcloud', 'secrets', 'versions', 'add', sid, '--data-file=-'],
                   input=value, text=True, check=True, stdout=subprocess.DEVNULL)


def seed(data, env, overwrite, getenv=os.environ.get, resolve=latest_version, write=add_version):
    """GitHub secrets (exposed to this job as env) -> Secret Manager. Names only in logs."""
    environment(data, env)
    report = {'added': [], 'kept': [], 'absent': [], 'rejected': []}
    for item in data['protected_env']:
        source = item.get('github', item['name'])
        if source is None:
            continue
        value = (getenv(source) or '').strip()
        if not value:
            report['absent'].append(item['name'])
            continue
        if item['name'] == 'DATABASE_URL':
            value = normalize_database_url(value)
        if item['name'] == 'ADMIN_ALLOWED_IPS' and not strict_networks(value):
            report['rejected'].append(item['name'] + ' (needs literal IP/CIDR, no wildcard)')
            continue
        sid = resource_id(env, item['name'])
        if resolve(sid) and not overwrite:
            report['kept'].append(item['name'])
            continue
        write(sid, value)
        report['added'].append(item['name'])
    allowed = data['variables']['required'] + data['variables']['optional']
    found = {k: getenv(k).strip() for k in allowed if (getenv(k) or '').strip()}
    vid = vars_resource_id(env)
    if found and (overwrite or not resolve(vid)):
        write(vid, json.dumps(found, indent=2, sort_keys=True))
        report['added'].append(f'{vid} ({len(found)} names)')
    elif found:
        report['kept'].append(vid)
    return report


def sync_github(data, apply, fetch=access, run=subprocess.run):
    """Production Secret Manager -> GitHub secrets and variables for remaining workflows."""
    repo = data['github']['repository']
    token = (fetch(data['github_sync_token_resource']) or '').strip()
    if apply and not token:
        raise SystemExit(f"Secret {data['github_sync_token_resource']} has no enabled version")
    gh_env = {**os.environ, 'GH_TOKEN': token}
    report = {'protected': [], 'variables': [], 'absent': []}
    for item in data['protected_env']:
        target = item.get('github', item['name'])
        if target is None:
            continue
        value = fetch(resource_id('production', item['name']))
        if not value:
            report['absent'].append(item['name'])
            continue
        report['protected'].append(target)
        if apply:
            run(['gh', 'secret', 'set', target, '--repo', repo], input=value, text=True,
                env=gh_env, check=True, stdout=subprocess.DEVNULL)
    raw = fetch(vars_resource_id('production'))
    values = json.loads(raw) if raw else {}
    rename = data.get('github_variable_names', {})
    as_secret = set(data.get('github_secret_variables', []))
    allowed = set(data['variables']['required'] + data['variables']['optional'])
    for key in sorted(k for k in values if k in allowed and str(values[k]).strip()):
        target = rename.get(key, key)
        kind = 'secret' if key in as_secret else 'variable'
        report['protected' if kind == 'secret' else 'variables'].append(target)
        if apply:
            run(['gh', kind, 'set', target, '--repo', repo], input=str(values[key]),
                text=True, env=gh_env, check=True, stdout=subprocess.DEVNULL)
    return report


def print_report(report):
    for key, names in report.items():
        print(f'{key} ({len(names)}): ' + (', '.join(names) if names else '-'))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument('command', choices=['settings', 'resource-ids', 'render', 'seed', 'sync-github',
                                            'worker-settings', 'worker-render', 'scheduler-settings',
                                            'scheduler-audience', 'scheduler-core-check', 'scheduler-job-check'])
    parser.add_argument('--env', default='production', choices=['staging', 'production'])
    parser.add_argument('--vars-file')
    parser.add_argument('--url')
    parser.add_argument('--name')
    parser.add_argument('--env-file')
    parser.add_argument('--overwrite', action='store_true')
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args(argv)
    data = load()
    if args.command == 'settings':
        for key, value in settings(data, args.env).items():
            print(f'{key}={value}')
    elif args.command == 'resource-ids':
        for item in data['protected_env']:
            print(resource_id(args.env, item['name']))
        print(vars_resource_id(args.env))
    elif args.command == 'render':
        if not args.vars_file or not args.env_file:
            raise SystemExit('render needs --vars-file and --env-file')
        env_vars, refs, skipped = render(data, args.env, Path(args.vars_file).read_text(encoding='utf-8'))
        write_env_file(args.env_file, env_vars)
        print(f'optional secrets not set ({len(skipped)}): ' + (', '.join(skipped) or '-'), file=sys.stderr)
        print(refs)
    elif args.command == 'worker-settings':
        for key, value in worker_settings(data, args.env).items():
            print(f'{key}={value}')
    elif args.command == 'scheduler-settings':
        for key, value in scheduler_settings(data, args.env).items():
            print(f'{key}={value}')
        for line in scheduler_jobs(data, args.env):
            print(f'JOB={line}')
    elif args.command == 'scheduler-audience':
        print(json.dumps(scheduler_core_vars(data, args.env, args.url), indent=2))
    elif args.command == 'scheduler-core-check':
        problems = scheduler_core_check(data, args.env, args.url, sys.stdin.read())
        for problem in problems:
            print(problem, file=sys.stderr)
        if problems:
            raise SystemExit(1)
        print('core scheduler variables ok')
    elif args.command == 'scheduler-job-check':
        problems = scheduler_job_check(data, args.env, args.url, args.name or '', sys.stdin.read())
        for problem in problems:
            print(problem, file=sys.stderr)
        if problems:
            raise SystemExit(1)
        print('scheduler job target ok')
    elif args.command == 'worker-render':
        if not args.vars_file or not args.env_file:
            raise SystemExit('worker-render needs --vars-file and --env-file')
        env_vars, refs = worker_render(data, args.env, Path(args.vars_file).read_text(encoding='utf-8'))
        write_env_file(args.env_file, env_vars)
        print(refs)
    elif args.command == 'seed':
        print_report(seed(data, args.env, args.overwrite))
    else:
        print_report(sync_github(data, args.apply))
        if not args.apply:
            print('dry run: nothing written to GitHub')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
