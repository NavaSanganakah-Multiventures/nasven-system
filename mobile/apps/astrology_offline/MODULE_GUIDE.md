# NASVEN Jyotish — Offline (Android)

**Status: PLANNED.** No product code exists yet. This folder holds the risk
spikes that decide the design before any product code is written.

Product: a fully offline, NASVEN-branded Android chart app sold to astrologers
as a one-time purchase. No login, no server, no network call. The report PDF is
the thing the astrologer charges for, so Hindi must print correctly.

## Spike 1 — Devanagari in the Dart `pdf` package — FAILED

`pdf` 3.13.1 with Noto Sans Devanagari breaks Hindi: conjuncts never form
(क्ष → कष), the repha does not sit above the syllable (सूर्य → सूयर्), half forms
fail (स्थिति → सथिति), and Latin digits fall back to boxes. The package maps
characters to glyphs one at a time and runs no shaping engine.

Evidence: PR `spike/devanagari-pdf`.

## Spike 2 — Android WebView print pipeline — PASSED

Report laid out as HTML/CSS, Devanagari font embedded as base64, printed through
the platform print adapter.

`spike/webview_print/evidence-chromium.pdf` and `.png` were produced by headless
Chromium from `assets/report/report_template.html` — the same Blink/Skia text
stack Android WebView uses. Result:

| Case | Rendered |
| --- | --- |
| Conjuncts | क्ष त्र ज्ञ श्र द्व द्ध क्त र्म — correct |
| Repha | सूर्य धर्म कर्म श्री — correct |
| Half forms | स्थिति दृष्टि प्रकृति — correct |
| Matras | कि की कु कू के कै को कौ कं कः — correct |
| Digits and degree | 98765 43210, 28°49' — correct |
| Devanagari numerals | ०१२३४५६७८९ — correct |

`pdftotext` extracts the Hindi as clean text, so the PDF carries real text, not
an image: selectable, searchable, sharp at any zoom.

**Decision: route 1.** The report is HTML/CSS; printing goes through Android's
print adapter via `printCurrentPage()`. Still to be confirmed on a physical
device, which is the next step.

## Non-negotiables that came out of the spikes

1. The font travels **inside** the document as base64. A `file://` reference does
   not survive printing on every Android version.
2. **One font is not enough, and a platform fallback is not a plan.** Noto Sans
   Devanagari has no Latin digits and no degree sign. The template now embeds a
   second face (Noto Sans) and declares it explicitly. Verified: `pdffonts`
   reports both `AAAAAA+NotoSansDevanagari-Regular` and
   `BAAAAA+NotoSans-Regular` embedded and subset in the output PDF, so the
   digits no longer depend on whatever font the device happens to have.
3. Report layout lives in HTML, not Flutter widgets. Branding per astrologer is
   a token substitution in the template, not a code path.

## Rules that apply

- `mobile/apps/<name>/` mirrors `frontend/apps/<name>/`; one app per folder.
- Calculation core is pure Dart. Astronomy from `astro_ephemeris` (MIT, pure-Dart
  port of Astronomy Engine 2.1.19). The Vedic layer is ported from the existing
  engine and proven by golden tests.
- No network calls. Nothing leaves the device.
- File cap 250 lines, PR cap 400 lines and 8 files (Rule 12, Rule 14 §9.3).
