# NASVEN Jyotish — Offline (Android)

**Status: PLANNED.** No app code exists yet. This folder holds the risk spikes
that decide the design before any product code is written.

## Why this folder exists

The product is a fully offline, NASVEN-branded Android chart app sold to
astrologers as a one-time purchase. There is no login, no server and no network
call. Its one hard dependency is that Hindi prints correctly in the report PDF,
because the report is what the astrologer charges for.

## Spike 1 — Devanagari in the Dart `pdf` package — RESULT: FAILED

`spike/pdf_spike/bin/main.dart` generates a page of Devanagari with the `pdf`
package 3.13.1 and Noto Sans Devanagari. The output is committed as
`spike/pdf_spike/evidence-broken.png` and `evidence-broken.pdf`.

What the evidence shows:

| Case | Expected | Rendered |
| --- | --- | --- |
| Conjuncts | क्ष त्र ज्ञ श्र द्व द्ध क्त र्म | कष तर जञ शर दव दध कत रम |
| Repha | सूर्य धर्म कर्म श्री | सूयर् धरम करम शरी |
| Half forms | स्थिति प्रकृति | सथिति परकृति |
| Latin digits and degree sign | 98, 28°49' | filled boxes (glyph not in the face) |

The `pdf` package maps characters to glyphs one by one. It does not run a
shaping engine, so Devanagari conjuncts, repha and half forms never form, and
matra reordering is unreliable. `bidi` (a dependency of `pdf`) fixes logical
versus visual order, which is not the same problem.

**Conclusion:** the `pdf` package cannot produce a Hindi report. Any plan that
assumes it can is wrong.

## What must be decided next

Two viable routes, both Android-only:

1. **Android WebView → PDF.** Lay the report out as HTML/CSS with the Devanagari
   font embedded, and print it through the platform print adapter. Chrome's
   text engine shapes Devanagari correctly, and the output is a real vector PDF
   with selectable text. Cost: a WebView plugin, HTML templating, and the report
   layout lives in HTML rather than Flutter widgets.
2. **Flutter widget → high-DPI image → PDF page.** Render the report with
   Flutter's own text engine (which shapes correctly via Skia) into a 300 DPI
   image and place it on the PDF page. Cost: text is raster, not selectable,
   and each page is roughly 1–2 MB.

Route 1 is the better product. Route 2 is the smaller job. Neither has been
proven yet; that is the next spike.

## Rules that already apply

- `mobile/apps/<name>/` mirrors `frontend/apps/<name>/`; one app per folder.
- Calculation core is pure Dart. Astronomy comes from `astro_ephemeris` (MIT,
  pure-Dart port of Astronomy Engine 2.1.19). The Vedic layer is ported from the
  existing engine and proven by golden tests against it.
- No network calls in the app. Nothing leaves the device.
- File cap 250 lines, PR cap 400 lines and 8 files (Rule 12, Rule 14 §9.3).
