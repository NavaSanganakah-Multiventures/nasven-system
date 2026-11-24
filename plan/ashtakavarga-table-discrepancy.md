# Ashtakavarga table — bindus do not total 337

Date: 23-11-2026 · Owner: Director (decision) · Status: **PLANNED** — no code changed

## What was found

Counting the bindus in `backend/services/core-api/src/modules/astrology/engine/bav-rules.ts`:

| Graha | Table | BPHS | Farq |
|---|---|---|---|
| Sun | 48 | 48 | ok |
| Moon | 49 | 49 | ok |
| **Mars** | **40** | 39 | **+1** |
| Mercury | 54 | 54 | ok |
| **Jupiter** | **55** | 56 | **−1** |
| Venus | 52 | 52 | ok |
| **Saturn** | **38** | 39 | **−1** |
| **Total** | **336** | **337** | **−1** |

## Why it matters

337 is the most basic check in ashtakavarga: the sum of all bindu across the twelve
rashis is fixed by the shastra. A total of 336 means three rows carry one bindu too
many or too few, so today's ashtakavarga does not match the classical table and has
been giving quietly wrong results — on the backend API, and later in the mobile app
if the same table is ported.

## Why this is not being fixed on guesswork

There is more than one recension of the bindu table, and choosing between them is a
shastra decision, not a coding one. Guessing here and being wrong doubles the error.

## What happens next

1. The Director names the authoritative entries for Mars, Jupiter and Saturn.
2. The backend table is corrected, with a test that asserts the 337 total.
3. The corrected table is then ported to `mobile/apps/astrology_offline` in Dart,
   carrying the same assertion.

## How to reproduce the count

```bash
python3 - <<'PY'
import re
s = open('backend/services/core-api/src/modules/astrology/engine/bav-rules.ts').read()
block = s[s.index('BAV_RULES'):s.index('export const BAV_PLANET_KEYS')]
for p in ['sun','moon','mars','mercury','jupiter','venus','saturn']:
    i = block.index(f'  {p}: {{'); j = block.index('  },', i)
    print(p, sum(len(re.findall(r'\d+', l)) for l in block[i:j].split('\n') if '[' in l))
PY
```
