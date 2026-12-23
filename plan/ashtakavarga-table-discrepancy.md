# Ashtakavarga table — bindus do not total 337

Date: 23-11-2026 · Owner: Director (decision) · Status: **FIXED in code 08-12-2026** —
see “Resolution” at the end. The drop-in decision this document was waiting for was
already made in the Flutter app's table, which is the BPHS table.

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

## Resolution (08-12-2026)

The Flutter app (`flutter/astrology-offline/lib/engine/ashtakavarga.dart`) already
carried the BPHS table and totals exactly 337, with
`test/ashtakavarga_test.dart` asserting it. Four rows in the backend differed
from it, and each one was a backend error against BPHS:

| Graha | From | Was | Now (BPHS, same as app) |
|---|---|---|---|
| Mars | Mars | 1,2,4,7,8,**9**,10,11 | 1,2,4,7,8,10,11 |
| Jupiter | Lagna | 1,2,4,5,6,9,10,11 | 1,2,4,5,6,**7**,9,10,11 |
| Venus | Mars | 3,**5**,6,9,11,12 | 3,**4**,6,9,11,12 |
| Saturn | Mars | 3,5,6,10,11 | 3,5,6,10,11,**12** |

Per-graha totals are now Sun 48, Moon 49, Mars 39, Mercury 54, Jupiter 56,
Venus 52, Saturn 39 — grand total 337.

The 337 total alone would not have caught this: Venus was wrong in one row and
right in the count, so a total-only assertion would have passed a wrong table.
That is why `backend/scripts/ci/verify-ashtakavarga-tables.ts` checks every row
against the app's table as well as the totals, and runs in the code-quality job
of `.github/workflows/ci.yml`.

## Update (22-12-2026 — Director Recension Decision)

Following explicit Director verification against *Brihat Parashara Hora Shastra*
(Pt. Ganesh Datta Pathak edition, Ashtakavarga Adhyaya v.7:
`कुजाद्धीभवापोक्लिमेषु`, धी=5, भव=11, आपोक्लिम=3,6,9,12; also R. Santhanam Ch. 66),
`venus.mars` has been updated in lockstep in both
`backend/services/core-api/src/modules/astrology/engine/bav-rules.ts` and
`flutter/astrology-offline/lib/engine/ashtakavarga.dart` from
`[3, 4, 6, 9, 11, 12]` to **`[3, 5, 6, 9, 11, 12]`**. Venus remains 52 bindus,
grand total remains 337 bindus, and CI row-by-row parity passes.
