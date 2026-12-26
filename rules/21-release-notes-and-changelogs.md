# Rule 21 — Release Notes on Every Play Upload (रिलीज़ नोट्स)

Status: **enforced** · Applies to every Google Play upload of every app in this
repository: internal, closed testing (`alpha`/`beta`) and production.

## 1. The law

For changes to an app that require a Play upload, bump that app's
`pubspec.yaml` version name and build number before opening the PR. For
`flutter/astrology-offline`, keep both fields in `lib/app_info.dart` in sync.
Check the target app's distribution directory for both languages.

There is no silent release. Every upload through GitHub Actions carries
**user-facing release notes that describe what changed in this release**, in
simple Hindi and English, with emojis so they read warmly in the Play Store.

The notes are not a developer changelog. They answer one question for the
person who just updated the app: *"मेरे लिए क्या नया है?"*

## 2. Where the notes live

| File | Language |
| ---- | -------- |
| `flutter/astrology-offline/distribution/whatsnew/whatsnew-hi-IN` | हिंदी |
| `flutter/astrology-offline/distribution/whatsnew/whatsnew-en-US` | English |

1. One plain-text file per Play language, UTF-8, **no Markdown** — Play renders
   the text literally.
2. **Maximum 500 characters per file** (Google Play's hard limit; the deploy
   workflow fails above it).
3. The first line names the app, then 3–6 short bullets of this release's
   changes. One emoji at the start of each bullet is the house style.

Example shape (Hindi):

```
NASVEN ज्योतिष अपडेट:
✨ दशा अब सूक्ष्म और प्राण स्तर तक — पूरी श्रृंखला एक नज़र में
🌙 डैशबोर्ड पर "अभी" पट्टी: चल रही तिथि, नक्षत्र, चौघड़िया
📄 PDF रिपोर्ट में वर्तमान दशा-श्रृंखला
🛠️ पंचांग और गुण मिलान की गणना में सुधार
```

## 3. When the notes must be updated

1. **Before every `workflow_dispatch`** that uploads to `internal`, `alpha`,
   `beta` or `production` — closed testing included.
2. **Before merging** any PR that touches `flutter/astrology-offline/**` on
   `main`, because that merge auto-deploys to production.
3. Notes must describe **that build**, never the previous one. Stale notes are a
   failed release.

## 4. Tone and content rules

1. **Emojis, tastefully** — one per bullet, never a wall of them. They must
   render in Play (standard Unicode emoji, no custom images).
2. **User language, not internal language.** Say "दशा अब सूक्ष्म स्तर तक
   दिखती है", never "engine/dasha.dart refactor", "PR #452", "versionCode",
   "CI green" or file names.
3. **Only what the user can see.** New screens, corrected calculations, fixed
   defects, visible speed-ups. No secrets, client names, phone numbers or
   internal hostnames.
4. **Fix releases still say something.** "🛠️ स्थिरता और प्रदर्शन में सुधार" is
   acceptable only as the last bullet after the real user-visible changes.
5. Keep each bullet under ~80 characters so the Play listing stays readable.

## 5. Enforcement

1. `.github/workflows/deploy-astrology-play.yml` runs a **"Check the release
   notes"** step before building. It fails the upload when a `whatsnew-*` file
   is missing, empty, longer than 500 characters, has no emoji, or the Hindi
   file has no Devanagari text.
2. Reviewers check that the notes match the PR diff (§3.2).
3. Rule 05 (Deployment & Releases) points here; a Play upload without release
   notes violates both rules.
