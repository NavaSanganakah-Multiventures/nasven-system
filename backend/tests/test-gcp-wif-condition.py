"""Offline WIF contract: the provider attribute condition and mapping are evaluated
against synthetic GitHub OIDC claims (no Google or GitHub call).

The evaluator below understands only the CEL subset that infrastructure/gcp/wif_policy.py
emits (&&, ==, in [list], +, .split(), [index], string literals, assertion.x and
attribute.x). Any other token raises, so the policy cannot silently grow past what is tested.
"""
import importlib.util
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('wif', ROOT / 'infrastructure/gcp/wif_policy.py')
wif = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wif)
FAILS = []


def check(name, cond):
    print(('PASS ' if cond else 'FAIL ') + name)
    if not cond:
        FAILS.append(name)


TOKEN = re.compile(r"\s*(?:(&&)|(==)|(\bin\b)|('(?:[^'\\]|\\.)*')|([A-Za-z_][A-Za-z0-9_]*)|(\d+)|(\[)|(\])|(\()|(\))|(,)|(\+)|(\.))")


def tokenize(src):
    out, pos = [], 0
    while pos < len(src):
        if not src[pos:].strip():
            break
        m = TOKEN.match(src, pos)
        if not m:
            raise ValueError('unsupported CEL at: ' + src[pos:pos + 20])
        kinds = ('and', 'eq', 'in', 'str', 'name', 'num', 'lb', 'rb', 'lp', 'rp', 'comma', 'plus', 'dot')
        kind = next(k for k, g in zip(kinds, m.groups()) if g is not None)
        out.append((kind, m.group(kinds.index(kind) + 1)))
        pos = m.end()
    return out


class Evaluator:
    def __init__(self, src, assertion, attribute):
        self.toks, self.i = tokenize(src), 0
        self.env = {'assertion': assertion, 'attribute': attribute}

    def peek(self):
        return self.toks[self.i][0] if self.i < len(self.toks) else None

    def take(self, kind):
        if self.peek() != kind:
            raise ValueError(f'expected {kind} got {self.peek()}')
        self.i += 1
        return self.toks[self.i - 1][1]

    def parse(self):
        value = self.conj()
        if self.i != len(self.toks):
            raise ValueError('trailing tokens')
        return value

    def conj(self):
        value = self.cmp()
        while self.peek() == 'and':
            self.take('and')
            rhs = self.cmp()  # always parsed, so syntax is validated even when short-circuited
            value = bool(value) and bool(rhs)
        return value

    def cmp(self):
        left = self.add()
        if self.peek() == 'eq':
            self.take('eq')
            return left == self.add()
        if self.peek() == 'in':
            self.take('in')
            return left in self.add()
        return left

    def add(self):
        value = self.post()
        while self.peek() == 'plus':
            self.take('plus')
            rhs = self.post()
            value = value + rhs
        return value

    def post(self):
        value = self.prim()
        while True:
            if self.peek() == 'lb':
                self.take('lb')
                idx = int(self.take('num'))
                self.take('rb')
                value = value[idx]
            elif self.peek() == 'dot':
                self.take('dot')
                member = self.take('name')
                if self.peek() == 'lp':
                    if member != 'split':
                        raise ValueError('unsupported method ' + member)
                    self.take('lp')
                    sep = self.add()
                    self.take('rp')
                    value = value.split(sep)
                else:
                    if member not in value:
                        raise KeyError(member)  # missing claim: the provider rejects (fail closed)
                    value = value[member]
            else:
                return value

    def prim(self):
        kind = self.peek()
        if kind == 'str':
            return bytes(self.take('str')[1:-1], 'utf-8').decode('unicode_escape')
        if kind == 'lb':
            self.take('lb')
            items = []
            while self.peek() != 'rb':
                items.append(self.add())
                if self.peek() == 'comma':
                    self.take('comma')
            self.take('rb')
            return items
        if kind == 'name':
            root = self.take('name')
            if root not in self.env:
                raise ValueError('unknown root ' + root)
            return self.env[root]
        raise ValueError(f'unexpected token {kind}')


def evaluate(src, assertion, attribute=None):
    """Evaluate, treating a missing claim as rejection like the provider does."""
    try:
        return Evaluator(src, assertion, attribute or {}).parse()
    except KeyError:
        return False


data = wif.load()
gh = data['github']
REPO = gh['repository']
cond = wif.condition(data)
table = wif.bindings(data)


def claims(**over):
    base = {
        'repository': REPO, 'repository_id': gh['repository_id'], 'repository_owner_id': gh['owner_id'],
        'ref': 'refs/heads/main', 'event_name': 'workflow_dispatch', 'environment': 'production',
        'workflow_ref': f'{REPO}/.github/workflows/deploy-core-cloud-run.yml@refs/heads/main',
        'sub': 'unused',
    }
    base.update(over)
    return base


def mapped(assertion):
    """Attribute map as Security Token Service builds it. Fails closed on a missing claim."""
    try:
        return {'deploy_scope': Evaluator(wif.SCOPE_MAPPING, assertion, {}).add()}
    except (KeyError, IndexError):
        return None


def accepted(assertion):
    attrs = mapped(assertion)
    return attrs is not None and evaluate(cond, assertion, attrs)


def who(assertion):
    attrs = mapped(assertion)
    if attrs is None or not accepted(assertion):
        return set()
    return {sa for sa, s in table.items() if s == attrs['deploy_scope']}


# The mapping string itself: the evaluator mirror must equal what bootstrap sends.
check('mapping sends the scope expression that is evaluated here',
      f'attribute.deploy_scope={wif.SCOPE_MAPPING}' in wif.MAPPING)
check('condition only uses supported CEL', accepted(claims()) is True)

core, worker = 'deploy-core-cloud-run.yml', 'deploy-heavy-worker-cloud-run.yml'
hw_env = data['heavy_worker']['environments']
core_env = data['environments']
for env in ('staging', 'production'):
    a = claims(environment=env, workflow_ref=f'{REPO}/.github/workflows/{core}@refs/heads/main')
    check(f'core workflow in {env} is accepted and maps to the {env} Core deployer only',
          who(a) == {core_env[env]['deployer_sa']})
    b = claims(environment=env, workflow_ref=f'{REPO}/.github/workflows/{worker}@refs/heads/main')
    check(f'worker workflow in {env} is accepted and maps to the {env} worker deployer only',
          who(b) == {hw_env[env]['deployer_sa']})

# The cross-impersonation the review found: same environment, other workflow.
core_prod = who(claims())
check('Core workflow token cannot become any worker deployer',
      not core_prod & {c['deployer_sa'] for c in hw_env.values()})
worker_prod = who(claims(workflow_ref=f'{REPO}/.github/workflows/{worker}@refs/heads/main'))
check('worker workflow token cannot become any Core deployer',
      not worker_prod & {c['deployer_sa'] for c in core_env.values()})
check('production token cannot become a staging deployer and the reverse',
      'nasven-core-staging-deploy' not in core_prod
      and 'nasven-core-prod-deploy' not in who(claims(environment='staging')))

# One scope per account; only the documented secrets pair may share a scope.
by_scope = {}
for sa, s in table.items():
    by_scope.setdefault(s, set()).add(sa)
shared = {s for s, sas in by_scope.items() if len(sas) > 1}
check('only the documented secrets-admin pair shares a scope', shared <= wif.KNOWN_SHARED_SCOPES)
check('Core and worker deployers never share a scope',
      all(len({sa for sa in sas if 'core' in sa or 'worker' in sa}) <= 1 for sas in by_scope.values()))
check('every binding scope is accepted by the provider condition',
      all(accepted(claims(environment=s.split(':')[1], workflow_ref=f"{REPO}/.github/workflows/{s.split(':')[0]}@refs/heads/main"))
          for s in table.values()))

# Denials.
deny = {
    'other repository id': claims(repository_id='1'),
    'other owner id': claims(repository_owner_id='1'),
    'renamed fork with same name but other ids': claims(repository_id='2', repository_owner_id='3'),
    'branch other than main': claims(ref='refs/heads/feature', workflow_ref=f'{REPO}/.github/workflows/{core}@refs/heads/feature'),
    'tag ref': claims(ref='refs/tags/v1'),
    'pull_request event': claims(event_name='pull_request'),
    'push event': claims(event_name='push'),
    'schedule event': claims(event_name='schedule'),
    'dependabot dynamic event': claims(event_name='dynamic'),
    'unknown workflow': claims(workflow_ref=f'{REPO}/.github/workflows/ci.yml@refs/heads/main'),
    'workflow of another repository': claims(workflow_ref=f'other/repo/.github/workflows/{core}@refs/heads/main'),
    'workflow at another ref': claims(workflow_ref=f'{REPO}/.github/workflows/{core}@refs/heads/dev'),
    'workflow at a tag': claims(workflow_ref=f'{REPO}/.github/workflows/{core}@refs/tags/v1'),
    'unknown environment': claims(environment='preview'),
    'environment for another workflow (core in secrets-admin)': claims(environment='secrets-admin'),
    'worker workflow in secrets-admin': claims(environment='secrets-admin',
                                                workflow_ref=f'{REPO}/.github/workflows/{worker}@refs/heads/main'),
    'secrets workflow in production': claims(workflow_ref=f'{REPO}/.github/workflows/gcp-secrets.yml@refs/heads/main'),
    'no environment claim': {k: v for k, v in claims().items() if k != 'environment'},
    'no workflow_ref claim': {k: v for k, v in claims().items() if k != 'workflow_ref'},
    'no ref claim': {k: v for k, v in claims().items() if k != 'ref'},
    'workflow path traversal': claims(workflow_ref=f'{REPO}/.github/workflows/../x/{core}@refs/heads/main'),
    'workflow name with suffix': claims(workflow_ref=f'{REPO}/.github/workflows/{core}x@refs/heads/main'),
}
for label, a in deny.items():
    check('deny: ' + label, not accepted(a))
check('the allow baseline is accepted', accepted(claims()))

# Exact clauses that carry the founder rules, so a weakened edit fails even if the evaluator is lenient.
for clause in (f"assertion.repository_id=='{gh['repository_id']}'", f"assertion.repository_owner_id=='{gh['owner_id']}'",
               "assertion.ref=='refs/heads/main'", "assertion.event_name=='workflow_dispatch'",
               'assertion.workflow_ref in [', 'assertion.environment in [', 'attribute.deploy_scope in ['):
    check('condition has clause ' + clause.split(' in ')[0], clause in cond)
check('condition has no wildcard or repository-name-only test',
      '*' not in cond and 'startsWith' not in cond and 'assertion.repository==' not in cond and '||' not in cond)
check('every allowed workflow_ref pins refs/heads/main',
      all(r.endswith('@refs/heads/main') for r in wif.workflow_refs(data)))

if FAILS:
    print(f'\n{len(FAILS)} failed')
    sys.exit(1)
print('\nall WIF condition checks passed')
