"""
Smoke test: render a real Vedic horoscope PDF inside the worker image.

Executed by .github/workflows/docker-build.yml after the image is built. It
protects against the regression where a pydyf/WeasyPrint version mismatch made
every render crash and the old ReportLab fallback wrote a nearly empty PDF while
the job still reported success.
"""

import json
from pathlib import Path

from app.tasks.pdf_tasks import generate_astrology_report_pdf


def build_payload() -> dict:
    """A representative ASTROLOGY_DEEP_REPORT payload (as sent by core-api)."""
    planets = {
        "lagna": {
            "name": "लग्न",
            "sayana": 149.32,
            "nirayana": 125.12,
            "rashi": 5,
            "rashiName": "सिंह",
            "nakshatra": 11,
            "nakshatraName": "पूर्वा फाल्गुनी",
            "nakshatra_swami": "शुक्र",
            "bhav": 1,
        },
        "sun": {
            "name": "सूर्य",
            "sayana": 280.45,
            "nirayana": 256.25,
            "latitude": 0.0,
            "rashi": 9,
            "rashiName": "धनु",
            "nakshatra": 19,
            "nakshatraName": "मूल",
            "nakshatra_swami": "केतु",
            "bhav": 5,
            "dailySpeed": 1.01,
            "isRetrograde": False,
        },
        "moon": {
            "name": "चंद्र",
            "sayana": 312.84,
            "nirayana": 288.64,
            "latitude": 1.2,
            "rashi": 10,
            "rashiName": "मकर",
            "nakshatra": 22,
            "nakshatraName": "श्रवण",
            "nakshatra_swami": "चंद्र",
            "bhav": 6,
            "dailySpeed": 13.2,
            "isRetrograde": False,
        },
        "mars": {
            "name": "मंगल",
            "sayana": 205.11,
            "nirayana": 180.91,
            "latitude": 1.4,
            "rashi": 7,
            "rashiName": "तुला",
            "nakshatra": 14,
            "nakshatraName": "स्वाती",
            "nakshatra_swami": "राहु",
            "bhav": 3,
            "dailySpeed": -0.21,
            "isRetrograde": True,
        },
        "mercury": {
            "name": "बुध",
            "sayana": 271.02,
            "nirayana": 246.82,
            "latitude": -1.1,
            "rashi": 9,
            "rashiName": "धनु",
            "nakshatra": 18,
            "nakshatraName": "ज्येष्ठा",
            "nakshatra_swami": "बुध",
            "bhav": 5,
            "dailySpeed": 1.32,
            "isRetrograde": False,
        },
        "jupiter": {
            "name": "गुरु",
            "sayana": 78.91,
            "nirayana": 54.71,
            "latitude": 0.6,
            "rashi": 2,
            "rashiName": "वृषभ",
            "nakshatra": 5,
            "nakshatraName": "मृगशिरा",
            "nakshatra_swami": "मंगल",
            "bhav": 10,
            "dailySpeed": 0.12,
            "isRetrograde": False,
        },
        "venus": {
            "name": "शुक्र",
            "sayana": 322.18,
            "nirayana": 297.98,
            "latitude": 0.3,
            "rashi": 10,
            "rashiName": "मकर",
            "nakshatra": 23,
            "nakshatraName": "धनिष्ठा",
            "nakshatra_swami": "मंगल",
            "bhav": 6,
            "dailySpeed": 1.18,
            "isRetrograde": False,
        },
        "saturn": {
            "name": "शनि",
            "sayana": 344.72,
            "nirayana": 320.52,
            "latitude": -0.9,
            "rashi": 11,
            "rashiName": "कुम्भ",
            "nakshatra": 25,
            "nakshatraName": "पूर्वा भाद्रपद",
            "nakshatra_swami": "गुरु",
            "bhav": 7,
            "dailySpeed": 0.05,
            "isRetrograde": False,
        },
        "rahu": {
            "name": "राहु",
            "sayana": 35.4,
            "nirayana": 11.2,
            "latitude": 0,
            "rashi": 1,
            "rashiName": "मेष",
            "nakshatra": 1,
            "nakshatraName": "अश्विनी",
            "nakshatra_swami": "केतु",
            "bhav": 9,
            "isRetrograde": True,
        },
        "ketu": {
            "name": "केतु",
            "sayana": 215.4,
            "nirayana": 191.2,
            "latitude": 0,
            "rashi": 7,
            "rashiName": "तुला",
            "nakshatra": 14,
            "nakshatraName": "स्वाती",
            "nakshatra_swami": "राहु",
            "bhav": 3,
            "isRetrograde": True,
        },
    }

    return {
        "nativeName": "स्मोक टेस्ट जातक",
        "dob": "1992-08-20",
        "tob": "14:15",
        "place": "ब्यावरा, मध्य प्रदेश",
        "latitude": 23.9167,
        "longitude": 76.9167,
        "lagnaRashi": 5,
        "ayanamsa": {"name": "लाहिड़ी (चित्रपक्ष)", "value": 24.2, "system": "LAHIRI"},
        "calculationMode": "geocentric",
        "planets": planets,
        "yogas": [
            {
                "name": "गजकेसरी योग",
                "category": "शुभ",
                "description": "गुरु-चंद्र केंद्र स्थिति से बुद्धि और यश में वृद्धि।",
                "fruits": "स्थायी प्रतिष्ठा एवं समाज में आदर।",
            },
            {
                "name": "धन योग",
                "category": "शुभ",
                "description": "धनेश की शुभ स्थिति से आर्थिक स्थिरता।",
                "fruits": "संचय एवं व्यवसाय में लाभ।",
            },
        ],
        "doshas": {
            "manglik": {"hasManglik": False, "pariharas": []},
            "kaalSarp": {"hasKaalSarp": False, "type": "", "category": ""},
        },
        "dashaTree": {},
    }


def main() -> int:
    result = generate_astrology_report_pdf("smoke-test", build_payload())
    pdf_path = Path(result["file_path"])
    pdf_bytes = pdf_path.read_bytes()

    report = {
        key: result.get(key)
        for key in ("file_name", "file_size", "engine", "storage_driver", "completed_at")
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))

    assert result.get("engine") == "weasyprint", f"Expected WeasyPrint, got {result.get('engine')!r}"
    assert pdf_bytes.startswith(b"%PDF-"), "Output is not a PDF"
    assert b"WeasyPrint" in pdf_bytes, "PDF metadata does not identify WeasyPrint"
    assert b"ReportLab" not in pdf_bytes, "PDF was produced by the removed ReportLab fallback"
    assert result["file_size"] >= 10 * 1024, f"PDF is suspiciously small: {result['file_size']} bytes"

    print(f"PDF_OK {pdf_path} {result['file_size']} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
