#!/usr/bin/env python3
"""Workload Identity Federation policy for the GitHub deploy identities.

One place defines which GitHub workflow in which environment may become which
service account. bootstrap.sh prints these values into gcloud commands and the
offline test evaluates the very same strings, so they cannot drift apart.

GitHub OIDC claims used (GitHub "OpenID Connect reference"): repository_id,
repository_owner_id, ref, event_name, environment, workflow_ref. The default
`sub` claim carries the environment but not the workflow, so a binding on `sub`
alone lets every workflow that runs in that environment impersonate every
service account bound to it. The provider therefore maps one custom attribute,
`deploy_scope` = "<workflow file>:<environment>", and each service account is
bound to exactly one scope with a principalSet.

Subcommands (read-only, print to stdout)
  condition                      provider attribute condition
  mapping                        provider attribute mapping
  scope --sa NAME                the one deploy_scope allowed to impersonate NAME
  bindings                       NAME<TAB>scope for every deploy identity
"""
import argparse
import json
import sys
from pathlib import Path

MANIFEST = Path(__file__).with_name('core-api-runtime.json')
CORE_WORKFLOW = 'deploy-core-cloud-run.yml'
WORKER_WORKFLOW = 'deploy-heavy-worker-cloud-run.yml'
SECRETS_WORKFLOW = 'gcp-secrets.yml'
SECRETS_ENVIRONMENT = 'secrets-admin'
WORKFLOW_DIR = '.github/workflows/'
# Seeder and GitHub sync are two jobs of one workflow in one environment. GitHub
# OIDC has no job claim, so they cannot be told apart until gcp-secrets.yml is
# split into two environments (audit F-03, Batch 4). Recorded, not hidden.
KNOWN_SHARED_SCOPES = {f'{SECRETS_WORKFLOW}:{SECRETS_ENVIRONMENT}'}

# CEL, evaluated by Google Security Token Service. Result looks like
# "deploy-core-cloud-run.yml:production". A missing claim fails the mapping,
# so the token is rejected (fail closed).
SCOPE_MAPPING = ("assertion.workflow_ref.split('/.github/workflows/')[1].split('@')[0]"
                 " + ':' + assertion.environment")
MAPPING = ('google.subject=assertion.sub,attribute.repository=assertion.repository,'
           'attribute.repository_id=assertion.repository_id,attribute.environment=assertion.environment,'
           'attribute.ref=assertion.ref,attribute.deploy_scope=' + SCOPE_MAPPING)


def load(path=MANIFEST):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def scope(workflow, environment):
    return f'{workflow}:{environment}'


def bindings(data):
    """Return {service account name: deploy_scope}. Each account gets exactly one."""
    out = {}
    for env, cfg in data['environments'].items():
        out[cfg['deployer_sa']] = scope(CORE_WORKFLOW, env)
    for env, cfg in data.get('heavy_worker', {}).get('environments', {}).items():
        out[cfg['deployer_sa']] = scope(WORKER_WORKFLOW, env)
    for name in data['service_accounts'].values():
        out[name] = scope(SECRETS_WORKFLOW, SECRETS_ENVIRONMENT)
    return out


def workflow_refs(data):
    repo = data['github']['repository']
    files = sorted({s.split(':')[0] for s in bindings(data).values()})
    return [f'{repo}/{WORKFLOW_DIR}{f}@refs/heads/main' for f in files]


def condition(data):
    gh = data['github']
    refs = ', '.join(f"'{r}'" for r in workflow_refs(data))
    envs = ', '.join(f"'{e}'" for e in sorted({s.split(':')[1] for s in bindings(data).values()}))
    scopes = ', '.join(f"'{s}'" for s in sorted(set(bindings(data).values())))
    return (f"assertion.repository_id=='{gh['repository_id']}'"
            f" && assertion.repository_owner_id=='{gh['owner_id']}'"
            " && assertion.ref=='refs/heads/main'"
            " && assertion.event_name=='workflow_dispatch'"
            f" && assertion.workflow_ref in [{refs}]"
            f" && assertion.environment in [{envs}]"
            f" && attribute.deploy_scope in [{scopes}]")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument('command', choices=['condition', 'mapping', 'scope', 'bindings'])
    parser.add_argument('--sa')
    args = parser.parse_args(argv)
    data = load()
    if args.command == 'condition':
        print(condition(data))
    elif args.command == 'mapping':
        print(MAPPING)
    elif args.command == 'scope':
        table = bindings(data)
        if args.sa not in table:
            raise SystemExit(f'No WIF scope for {args.sa}')
        print(table[args.sa])
    else:
        for name, value in sorted(bindings(data).items()):
            print(f'{name}\t{value}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
