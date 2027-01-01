"""Compare workflow findings without running any code from the base tree."""
from collections import Counter
import json
import os
from pathlib import Path
import subprocess
import tempfile


def findings(root):
    result = subprocess.run([
        'zizmor', '--offline', '--no-config', '--no-ignores', '--collect', 'all',
        '--min-severity', 'high', '--format', 'json', '--no-exit-codes',
        '.github/workflows',
    ], cwd=root, capture_output=True, check=True, text=True)
    return json.loads(result.stdout)


def identify(finding):
    try:
        return _identify(finding)
    except (StopIteration, KeyError, TypeError, ValueError) as exc:
        raise ValueError('Unexpected zizmor JSON. Verify primary location and pinned version.') from exc


def _identify(finding):
    primary = next(loc for loc in finding['locations'] if loc['symbolic']['kind'] == 'Primary')
    path = primary['symbolic']['key']['Local']['verbatim_path']
    concrete = primary['concrete']
    # Match repeated violations separately, independent of unrelated line edits.
    key = (finding['ident'], path, concrete['feature'])
    return key, concrete['location']['start_point']['row'] + 1


def compare(base, candidate):
    remaining = Counter(identify(item)[0] for item in base)
    for item in candidate:
        key, line = identify(item)
        if remaining[key]:
            remaining[key] -= 1
        else:
            yield key[0], key[1], line


def main():
    files = sorted(p for p in Path('.github/workflows').iterdir() if p.suffix in ('.yaml', '.yml'))
    if not files or any(p.is_symlink() for p in files):
        raise SystemExit('Expected regular workflow files')
    lint = subprocess.run(['actionlint', '-shellcheck=', '-pyflakes=', *files], check=False)
    with tempfile.TemporaryDirectory() as tmp:
        archive = subprocess.check_output(['git', 'archive', os.environ['BASE_SHA'], '.github/workflows'])
        subprocess.run(['tar', '-x', '-C', tmp], input=archive, check=True)
        base = findings(tmp)
    current = findings('.')
    new = list(compare(base, current))
    report = [f'High workflow findings: {len(current)} total, {len(new)} new.']
    for rule, count in sorted(Counter(item['ident'] for item in current).items()):
        report.append(f'- {rule}: {count}')
    summary = '\n'.join(report)
    print(summary)
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as out:
            print(summary, file=out)
    for rule, path, line in new:
        path = path.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A').replace(',', '%2C').replace(':', '%3A')
        print(f'::error file={path},line={line}::New high workflow finding ({rule})')
    return int(bool(lint.returncode or new))


if __name__ == '__main__':
    raise SystemExit(main())
