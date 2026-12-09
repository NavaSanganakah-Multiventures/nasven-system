# NASVEN Jyotish — Research & 3D Sky Map — PLAN

**Status: PHASE 1 + 2 + 3 IMPLEMENTED.** The Research screen, graha spashta
table, calculation tab, 3D sky map (planets, stars, horizon, lagna, drag/pinch,
time slider, city picker), **live 15-second mode**, **time-lapse**, **full-screen**,
**search**, **globe + dome modes**, constellation lines, zodiac belt,
tap-to-inspect and planet-centre chips are in the app. The globe is an
orthographic whole-sphere view (front bright, back dimmed) with **free 360°
trackball rotation and inertia**; the dome is the gnomonic limited-field view.
Deep-sky objects (curated Vedic/naked-eye catalog including M45 कृत्तिका,
M44 पुष्य, M42, M31, M7, M8, M13, NGC 5139, M6, NGC 869) are rendered on both
dome and 3D globe projections; live camera AR & full constellation figures remain in Phase 4.

---

## 1. Goal

Two things, in one Research section:

1. **Graha Spashta** — for every graha show true longitude (स्पष्ट), mean
   longitude (मध्यम), apogee (मंदोच्च), perigee (शीघ्रोच्च), daily motion,
   nakshatra/pada, distance and declination.
2. **3D Sky Map** — a location-aware sky dome oriented to the lagna, with the
   Sun, Moon, planets, Rahu/Ketu, bright stars, horizon, cardinal directions and
   the zodiac belt. Drag to look around, pinch to zoom, slide time. Like a sky
   map app, but offline and built on the app's own engine.

Everything stays on the phone. No network, no external map tiles.

---

## 2. What already exists

| Piece | File |
| --- | --- |
| True geocentric sidereal positions | `lib/engine/ephemeris.dart` |
| Lahiri ayanamsa | `lib/engine/ayanamsa.dart` |
| Ascendant (lagna) | `lib/engine/lagna.dart` |
| Panchang / gochar | `lib/engine/panchang.dart`, `gochar_*` |
| Astronomy Engine port | `astro_ephemeris` (VSOP87, Moon, Pluto) |

`astro_ephemeris` already gives us:

- `geoVector(body, time, aberration)` — geocentric EQJ vector.
- `rotationEqjEqd(time)` — J2000 equatorial → equatorial of date.
- `rotationEctEqd(time)` — ecliptic of date → equatorial of date.
- `siderealTime(time)` — Greenwich mean sidereal time.
- `sphereFromVector(vector)` — RA/Dec/distance.
- `Body.sun … Body.pluto` — every physical body we need.

So the 3D map does **not** need a new astronomy library.

---

## 3. Research data model

### 3.1 Graha Spashta table

One row per graha (Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu,
Ketu; optionally Uranus/Neptune in an "outer planets" group).

| Column | Meaning |
| --- | --- |
| ग्रह | graha name |
| राशि / अंश | sidereal sign and degree |
| नक्षत्र / पाद | nakshatra and pada |
| स्पष्ट | true geocentric sidereal longitude |
| मध्यम | mean geocentric sidereal longitude |
| मंदोच्च | aphelion (heliocentric orbital point) |
| शीघ्रोच्च | perihelion (heliocentric orbital point) |
| गति | daily motion (degrees/day) |
| स्थिति | मार्गी / वक्री / स्थिर |
| दूरी | geocentric distance (AU) |
| क्रान्ति | declination |
| ऊँचाई / दिगंश | altitude / azimuth for the chosen location and time |

Sun: mandoch = solar apogee, sheeghroch = perihelion.
Moon: mandoch = lunar apogee, sheeghroch = perigee.
Rahu/Ketu: mean node; mandoch/sheeghroch shown as `—`.

### 3.2 Mean-elements engine

New `lib/engine/mean_elements.dart`:

- JPL J2000 mean orbital elements for Mercury … Neptune
  (`a, e, i, L, ϖ, Ω` and their per-century rates).
- Kepler solver (Newton iteration) → mean heliocentric position.
- Mean geocentric longitude = angle of
  `(planet mean heliocentric − Earth mean heliocentric)`.
- Sun mean longitude = Earth's mean longitude + 180°.
- Moon mean longitude / mean perigee / mean node from Meeus.
- Lahiri ayanamsa applied to the sidereal columns.

This gives a real `मध्यम` column instead of a guess.

### 3.3 Accuracy note (must be shown in the UI)

- **स्पष्ट** is true geocentric sidereal — the same value the kundli uses.
- **मध्यम** is from J2000 mean elements; good for research, not a siddhantic
  panchang.
- **मंदोच्च / शीघ्रोच्च** are the heliocentric aphelion/perihelion of the
  orbital ellipse. Classical epicycle `mandoch` can differ; the UI will label
  this explicitly so an expert can see the model.

---

## 4. 3D Sky Map

### 4.1 Coordinates

For each body at the chosen UTC and location:

1. `geoVector` → EQJ.
2. `rotationEqjEqd` → equatorial of date.
3. `sphereFromVector` → RA, Dec, distance.
4. Local sidereal time = `siderealTime(time) + longitude/15`.
5. Hour angle `H = LST − RA`.
6. Altitude / azimuth from the standard spherical formulas.

Lagna: sidereal longitude + ayanamsa → ecliptic point → EQD → alt/az.
Rahu/Ketu: ecliptic longitude → EQD → alt/az.
Stars: J2000 RA/Dec → EQD → alt/az.

### 4.2 Rendering

- `CustomPainter` with a **gnomonic 3D projection**:
  - camera centre `c` from yaw (azimuth) and pitch (altitude),
  - right/up basis vectors,
  - project `p` to `(p·right / p·centre, p·up / p·centre)`,
  - hide points behind the camera.
- Gestures: drag rotates yaw/pitch; pinch changes focal length.
- Dark sky background with a subtle altitude/azimuth grid.
- Horizon circle + N/E/S/W labels.
- Zodiac belt (ecliptic) + rashi boundaries.
- Planets / Sun / Moon with a radial glow, label and magnitude-based size.
- Bright-star catalog (~50 stars) with labels for the brightest.
- Lagna crosshair and a "लग्न" label.
- Below-horizon toggle (dimmed markers).
- Time slider (−24h … +24h), "अभी" button, location picker.
- Initial camera centred on the lagna.

### 4.3 Performance

- Build the whole `SkyFrame` in an isolate with `compute`.
- Cache by `(minute, latitude, longitude)`.
- `RepaintBoundary` around the painter; repaint only on gesture/time change.
- Star catalog is a small bundled const list; no network, no tiles.

---

## 5. Screens & navigation

`ResearchScreen` with three tabs:

1. **ग्रह स्पष्ट** — the table.
2. **आकाश मानचित्र** — the 3D map.
3. **गणना** — ayanamsa, sidereal time, obliquity, location, UTC/local time,
   formulas and model notes.

Entry points:

- `ChartScreen` app bar: `Icons.science_outlined` (uses that client's birth
  place and time; a "Now" toggle switches to the live sky).
- Settings → **Research / आकाश मानचित्र** (defaults to Ujjain and now).
- Location picker reuses `showCityPicker`.

---

## 6. File map

```
lib/engine/mean_elements.dart       JPL elements + Kepler + lunar mean
lib/engine/graha_research.dart      table rows (true/mean/mandoch/sheeghroch)
lib/engine/sky_frame.dart           alt/az for bodies, lagna and stars
lib/engine/bright_stars.dart        compact bright-star catalog
lib/screens/research/research_screen.dart
lib/screens/research/graha_spashta_tab.dart
lib/screens/research/sky_map_tab.dart
lib/screens/research/calculation_tab.dart
lib/widgets/sky_map_painter.dart
lib/widgets/sky_map_view.dart
test/mean_elements_test.dart
test/graha_research_test.dart
test/sky_frame_test.dart
```

All new files stay inside the 250-line rule; the table/painter are split if
needed.

---

## 7. Phases

| Phase | Deliverable |
| --- | --- |
| **1** | Mean-elements engine, Research screen, Graha Spashta table, Calculation tab |
| **2** | Sky map core: alt/az, planets, horizon, cardinal directions, lagna orientation, drag/zoom, time slider |
| **3** | Bright stars, zodiac belt, labels, below-horizon toggle, polish |
| **4** | Optional: constellation lines, AR camera overlay, deep-sky objects |

Phase 1 and 2 together are the useful first release.

---

## 8. Test plan

- Mean elements vs known J2000 mean longitudes.
- True vs mean sanity: the difference is small for slow planets, larger for the
  Moon/Mercury.
- Alt/az against a reference for a known date/location.
- Lagna marker matches `LagnaEngine` + ayanamsa.
- Sky frame: every body has a finite alt/az; below-horizon flag is correct.
- Widget tests: table renders 9 rows; sky map paints without exceptions.

---

## 9. Risks & decisions

1. **Classical vs modern mandoch.** The table will label heliocentric
   aphelion/perihelion, not claim a siddhantic epicycle value. This keeps the
   research honest.
2. **3D on low-end phones.** A custom painter with an isolate-built frame is
   much lighter than a GL/3D engine and stays offline.
3. **Star catalog size.** Keep ~50 bright stars first; add constellations only
   if the first version feels thin.
4. **Location/time UX.** Default to the client's birth place/time, with a
   one-tap "Now" and the existing city picker.
5. **No network.** No map tiles, no online ephemeris, no external star service.
