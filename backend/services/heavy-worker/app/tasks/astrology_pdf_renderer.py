"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Vedic Astrology HTML & SVG Typography Renderer for WeasyPrint & Devanagari.
Renders authentic North Indian Kundli Chart and comprehensive Horoscope Report.
"""

import html
import time
from typing import Any, Dict

def _esc(val: Any) -> str:
    return html.escape(str(val if val is not None else ""), quote=True)

PLANET_ABBR_HI = {
    "lagna": "लग्न",
    "sun": "सू",
    "moon": "चं",
    "mars": "मं",
    "mercury": "बु",
    "jupiter": "गु",
    "venus": "शु",
    "saturn": "श",
    "rahu": "रा",
    "ketu": "के",
    "uranus": "अरु",
    "neptune": "वरु",
    "pluto": "यम",
}

def format_dms(deg_float: float) -> str:
    try:
        d = int(deg_float)
        m_float = (deg_float - d) * 60
        m = int(m_float)
        s = int((m_float - m) * 60)
        return f"{d}° {m:02d}' {s:02d}\""
    except Exception:
        return f"{deg_float:.2f}°"

def build_kundli_overlay(lagna_rashi: int, planet_dict: Dict[str, Any]) -> str:
    house_planets = {h: [] for h in range(1, 13)}
    house_planets[1].append("लग्न")

    for key, p in planet_dict.items():
        k_lower = key.lower()
        if k_lower == "lagna":
            continue
        abbr = _esc(PLANET_ABBR_HI.get(k_lower, str(p.get("name", k_lower[:2]))))
        if p.get("isRetrograde"):
            abbr += "(व)"
        try:
            bhav = int(p.get("bhav", 1))
        except (TypeError, ValueError):
            bhav = 1
        if 1 <= bhav <= 12:
            house_planets[bhav].append(abbr)

    hp = {
        1: {"top": 40, "left": 95, "w": 70, "align": "center"}, 2: {"top": 20, "left": 25, "w": 55, "align": "center"},
        3: {"top": 75, "left": 10, "w": 55, "align": "center"}, 4: {"top": 110, "left": 25, "w": 65, "align": "center"},
        5: {"top": 170, "left": 10, "w": 55, "align": "center"}, 6: {"top": 210, "left": 25, "w": 55, "align": "center"},
        7: {"top": 190, "left": 95, "w": 70, "align": "center"}, 8: {"top": 210, "left": 180, "w": 55, "align": "center"},
        9: {"top": 170, "left": 195, "w": 55, "align": "center"}, 10: {"top": 110, "left": 170, "w": 65, "align": "center"},
        11: {"top": 75, "left": 195, "w": 55, "align": "center"}, 12: {"top": 20, "left": 180, "w": 55, "align": "center"},
    }
    rp = {
        1: {"top": 16, "left": 128}, 2: {"top": 55, "left": 75}, 3: {"top": 95, "left": 40}, 4: {"top": 130, "left": 95},
        5: {"top": 160, "left": 40}, 6: {"top": 195, "left": 75}, 7: {"top": 226, "left": 128}, 8: {"top": 195, "left": 180},
        9: {"top": 160, "left": 215}, 10: {"top": 130, "left": 160}, 11: {"top": 95, "left": 215}, 12: {"top": 55, "left": 180},
    }

    svg_bg = """<svg width="260" height="260" viewBox="0 0 260 260" style="position: absolute; top: 0; left: 0;">
      <rect x="4" y="4" width="252" height="252" fill="#faf5ff" stroke="#7c3aed" stroke-width="1.8"/>
      <line x1="4" y1="4" x2="256" y2="256" stroke="#9333ea" stroke-width="1.2"/>
      <line x1="4" y1="256" x2="256" y2="4" stroke="#9333ea" stroke-width="1.2"/>
      <polygon points="130,4 4,130 130,256 256,130" fill="none" stroke="#9333ea" stroke-width="1.2"/>
    </svg>"""

    blocks = [svg_bg]
    for h in range(1, 13):
        r_num = (lagna_rashi + h - 2) % 12 + 1
        r_pos = rp[h]
        blocks.append(f'<div style="position: absolute; top: {r_pos["top"]}px; left: {r_pos["left"]}px; font-size: 8pt; font-weight: bold; color: #6d28d9; line-height: 1;">{r_num}</div>')
        
        h_pos = hp[h]
        pls = house_planets.get(h, [])
        if pls:
            pls_str = " ".join(pls)
            blocks.append(f'<div style="position: absolute; top: {h_pos["top"]}px; left: {h_pos["left"]}px; width: {h_pos["w"]}px; text-align: {h_pos["align"]}; font-size: 7.5pt; font-weight: bold; color: #b91c1c; line-height: 1.1;">{pls_str}</div>')

    return f'<div style="position: relative; width: 260px; height: 260px; margin: 0 auto;">{"".join(blocks)}</div>'

def render_horoscope_html(payload: Dict[str, Any]) -> str:
    native_name = _esc(payload.get("nativeName", "Seeker"))
    dob = _esc(payload.get("dob", "1990-01-01"))
    tob = _esc(payload.get("tob", "12:00"))
    place = _esc(payload.get("place", "India"))
    lat = float(payload.get("latitude", 23.2599))
    lon = float(payload.get("longitude", 77.4126))
    lagna_rashi = int(payload.get("lagnaRashi", 1))

    ayanamsa_info = payload.get("ayanamsa", {})
    if isinstance(ayanamsa_info, dict):
        ay_name = _esc(ayanamsa_info.get("name", "लाहिड़ी (चित्रपक्ष)"))
        ay_val = f"{float(ayanamsa_info.get('value', 24.0)):.2f}°"
    else:
        ay_name = _esc(ayanamsa_info or "लाहिड़ी (चित्रपक्ष)")
        ay_val = ""

    calc_mode = str(payload.get("calculationMode", "geocentric")).lower()
    calc_mode_str = "जियोसेंट्रिक (वैदिक भू-केन्द्र)" if calc_mode == "geocentric" else "टोपोसेंट्रिक (स्थानीय वेधशाला)"

    planets = payload.get("planets", {})
    planet_dict = planets if isinstance(planets, dict) else {p.get("name", f"p_{i}"): p for i, p in enumerate(planets)}

    lagna_info = planet_dict.get("lagna", {})
    lagna_rashi_name = _esc(lagna_info.get("rashiName", f"राशि {lagna_rashi}"))
    lagna_deg = _esc(format_dms(float(lagna_info.get("nirayana", 0))))
    lagna_nak = _esc(lagna_info.get("nakshatraName", "-"))

    kundli_html = build_kundli_overlay(lagna_rashi, planet_dict)

    table_rows = []
    order = ["lagna", "sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"]
    for k in order:
        p = planet_dict.get(k)
        if not p:
            continue
        p_name = _esc(p.get("name", k))
        r_name = _esc(p.get("rashiName", "-"))
        deg_str = _esc(format_dms(float(p.get("nirayana", 0))))
        nak = _esc(p.get("nakshatraName", "-"))
        bh = _esc(p.get("bhav", "-"))
        retro = "उदित" if k == "lagna" else ("वक्री" if p.get("isRetrograde") else "मार्गी")
        table_rows.append(
            f"<tr><td><strong>{p_name}</strong></td><td>{r_name}</td><td>{deg_str}</td>"
            f"<td>{nak}</td><td style=\"text-align: center;\">{bh}</td><td>{retro}</td></tr>"
        )

    yoga_rows = []
    yogas = payload.get("yogas", [])
    if isinstance(yogas, list) and yogas:
        for yg in yogas[:4]:
            if isinstance(yg, dict):
                y_name = _esc(yg.get("name", "वैदिक योग"))
                y_cat = _esc(yg.get("category", "शुभ"))
                y_desc = _esc(yg.get("description", ""))
                y_fruits = _esc(yg.get("fruits", ""))
                yoga_rows.append(f'<div style="margin-bottom: 4px;">• <span class="badge-yoga">{y_cat}: {y_name}</span> - {y_desc} {y_fruits}</div>')
            else:
                yoga_rows.append(f'<div style="margin-bottom: 4px;">• {_esc(yg)}</div>')
    else:
        yoga_rows.append('<div>• मानक पाराशरी शुभ ग्रह स्थितियाँ विद्यमान हैं।</div>')

    doshas = payload.get("doshas", {})
    manglik = doshas.get("manglik", {}) if isinstance(doshas, dict) else {}
    has_manglik = manglik.get("hasManglik", False)
    m_pariharas = _esc(" ".join(str(x) for x in manglik.get("pariharas", []))) if manglik.get("pariharas") else ""
    m_text = f"मांगलिक लक्षण (परिहार: {m_pariharas})" if (has_manglik and m_pariharas) else "मांगलिक प्रभाव दृष्टिगोचर" if has_manglik else "मांगलिक दोष मुक्त (दोषमुक्त)"

    kaalsarp = doshas.get("kaalSarp", {}) if isinstance(doshas, dict) else {}
    has_ks = kaalsarp.get("hasKaalSarp", False)
    ks_text = f"{_esc(kaalsarp.get('type', 'कालसर्प योग'))} (श्रेणी: {_esc(kaalsarp.get('category', 'सामान्य'))})" if has_ks else "कालसर्प दोष से पूर्णतः मुक्त"

    html = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page {{ size: A4; margin: 10mm 12mm; }}
  body {{ font-family: "Noto Sans Devanagari", "Lohit Devanagari", "DejaVu Sans", sans-serif; font-size: 9.5pt; color: #1e293b; line-height: 1.35; }}
  .header {{ display: flex; justify-content: space-between; border-bottom: 2px solid #7c3aed; padding-bottom: 4px; margin-bottom: 8px; }}
  .brand {{ font-size: 13.5pt; font-weight: bold; color: #6d28d9; }}
  .sub-brand {{ font-size: 8pt; color: #64748b; }}
  .box {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 7px 10px; margin-bottom: 8px; }}
  .grid {{ display: flex; gap: 12px; margin-bottom: 8px; }}
  .col-table {{ flex: 1; }}
  .col-chart {{ width: 260px; text-align: center; }}
  .title {{ font-size: 10pt; font-weight: bold; color: #0f172a; margin-bottom: 4px; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 8.2pt; }}
  th {{ background: #f1f5f9; color: #475569; font-weight: bold; padding: 3px 5px; text-align: left; border: 1px solid #cbd5e1; }}
  td {{ padding: 3px 5px; border: 1px solid #e2e8f0; }}
  tr:nth-child(even) {{ background: #f8fafc; }}
  .badge-yoga {{ background: #ede9fe; color: #5b21b6; padding: 1px 4px; border-radius: 3px; font-weight: bold; font-size: 8pt; }}
  .footer {{ text-align: center; font-size: 7.2pt; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 4px; margin-top: 6px; }}
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">नवासांगणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड | ब्राण्ड: NASVEN</div>
      <div class="sub-brand">आदित्य सार्वभौम वैदिक ज्योतिष एवं खगोल होरा विज्ञान संस्थान | वैदिक काल-विधान एवं खगोलीय गणना प्रणाली</div>
    </div>
  </div>

  <div class="box">
    <table style="border: none;">
      <tr style="background: none;"><td style="border: none; width: 50%;"><strong>जातक नाम:</strong> {native_name}</td><td style="border: none;"><strong>जन्म दिनांक व समय:</strong> {dob} ({tob})</td></tr>
      <tr style="background: none;"><td style="border: none;"><strong>जन्म स्थान:</strong> {place} ({lat:.2f}°N, {lon:.2f}°E)</td><td style="border: none;"><strong>लग्न:</strong> {lagna_rashi_name} ({lagna_deg}) - {lagna_nak}</td></tr>
      <tr style="background: none;"><td style="border: none;"><strong>अयनांश प्रणाली:</strong> {ay_name} {ay_val}</td><td style="border: none;"><strong>गणना पद्धति:</strong> {calc_mode_str}</td></tr>
    </table>
  </div>

  <div class="grid">
    <div class="col-table">
      <div class="title">ग्रह स्थिति स्पष्ट सारणी (Nirayana Longitudes)</div>
      <table>
        <thead>
          <tr><th>ग्रह</th><th>राशि</th><th>निरयण अंश</th><th>नक्षत्र</th><th>भाव</th><th>गति</th></tr>
        </thead>
        <tbody>
          {"".join(table_rows)}
        </tbody>
      </table>
    </div>
    <div class="col-chart">
      <div class="title">लग्न कुण्डली (D1 चक्र)</div>
      {kundli_html}
    </div>
  </div>

  <div class="box">
    <div class="title">शास्त्रीय पाराशरी योग एवं फलकथन</div>
    {"".join(yoga_rows)}
  </div>

  <div class="box">
    <div class="title">शास्त्रीय योग, दोष विश्लेषण एवं स्वाध्याय दृष्टिकोण</div>
    <div style="margin-bottom: 3px;">• <strong>मांगलिक दोष स्थिति:</strong> {m_text}</div>
    <div style="margin-bottom: 3px;">• <strong>कालसर्प योग स्थिति:</strong> {ks_text}</div>
    <div>• <strong>जीवन-अनुशासन एवं स्वाध्याय दृष्टिकोण:</strong> <em>सदाचार, नित्य स्वाध्याय, संयम एवं विवेक (केवल खगोलीय व सांस्कृतिक अध्ययन हेतु)</em></div>
  </div>

  <div class="footer">
    डिजिटली जनरेटेड जन्मपत्रिका (केवल शैक्षिक एवं सांख्यिकीय अध्ययन हेतु) | NASVEN Sovereign Ephemeris Engine | सर्वस्व सर्वाधिकार सुरक्षित © {time.strftime('%Y')} नवासांगणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड
  </div>
</body>
</html>
"""
    return html
