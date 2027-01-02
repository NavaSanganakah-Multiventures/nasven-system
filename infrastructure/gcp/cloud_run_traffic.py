"""Read-only helpers over `gcloud run services describe --format=json` for the Core deploy workflow.

Usage: gcloud run services describe ... --format=json | python3 -IB cloud_run_traffic.py <command> [args]
  serving                   revision that holds most of the traffic ('' when none)
  tagged-url   <tag>        https URL of the revision carrying <tag> ('' when none)
  tagged-revision <tag>     revision name carrying <tag> ('' when none)
  percent <revision>        traffic percent held by <revision> (0 when none)
Nothing here changes any cloud state. Values printed are revision names and URLs only.
"""
import json
import sys


def _entries(doc):
    return [t for t in (doc.get('status') or {}).get('traffic') or [] if isinstance(t, dict)]


def serving(doc):
    """The revision taking the most traffic. Zero-percent (tagged-only) revisions never count."""
    live = [t for t in _entries(doc) if t.get('revisionName') and (t.get('percent') or 0) > 0]
    return max(live, key=lambda t: t['percent'])['revisionName'] if live else ''


def tagged(doc, tag):
    for t in _entries(doc):
        if t.get('tag') == tag:
            return t
    return {}


def tagged_url(doc, tag):
    url = tagged(doc, tag).get('url') or ''
    return url if url.startswith('https://') else ''


def tagged_revision(doc, tag):
    return tagged(doc, tag).get('revisionName') or ''


def percent(doc, revision):
    return sum(int(t.get('percent') or 0) for t in _entries(doc) if t.get('revisionName') == revision)


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    try:
        doc = json.load(sys.stdin)
    except ValueError:
        return 'input is not JSON'
    if argv[:1] == ['serving'] and len(argv) == 1:
        print(serving(doc))
    elif argv[:1] == ['tagged-url'] and len(argv) == 2:
        print(tagged_url(doc, argv[1]))
    elif argv[:1] == ['tagged-revision'] and len(argv) == 2:
        print(tagged_revision(doc, argv[1]))
    elif argv[:1] == ['percent'] and len(argv) == 2:
        print(percent(doc, argv[1]))
    else:
        return __doc__
    return 0


if __name__ == '__main__':
    sys.exit(main())
