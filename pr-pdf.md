## PDF में पूरे पेज, सही क्रम में

आपकी शिकायत: "PDF डाउनलोड करने पर पूरे पेज नहीं आते, केवल एक-दो पेज आते हैं और वे भी आगे-पीछे।"

### जड़ (root cause) — native print पथ में तीन गड़बड़ियाँ
1. **रिपोर्ट WebView कभी window से जुड़ा ही नहीं था और उसकी माप 0 थी।** Chromium का print adapter ऐसे WebView को अधूरा ले-आउट करता है — इसीलिए 1–2 पेज ही बनते थे। अब WebView Flutter सतह के पीछे A4 नाप (794×1123 CSS px) पर जुड़ता है और print से पहले measure/layout होता है।
2. **~1.6 MB base64 फ़ॉन्ट के साथ `loadDataWithBaseURL`** — WebView की data-URL सीमा के बहुत पास। अब HTML cache फ़ाइल में लिखकर `file://` से खुलता है, और फ़ॉन्ट `file:///android_asset/...` URL से आते हैं (HTML छोटा, टाइपोग्राफ़ी वही)।
3. **`PageRange.ALL_PAGES`** सीधे exporter तक अनबाउंड रेंज पहुँचाता है; अब adapter से उसका असली `pageCount` पूछकर `PageRange(0, count-1)` लिखा जाता है, और हर स्थिति में `onFinish()`।

साथ में: print से पहले 400 ms settle (फ़ॉन्ट/फ़्रेम तैयार), print-CSS में `thead` हर पेज दोहराए, पंक्तियाँ/ब्लॉक आधे न टूटें, शीर्षक अपनी सामग्री के साथ रहे। Logcat में `NasvenPdf` टैग पर laid-out पेज-संख्या व लिखे बाइट्स दिखेंगे।

### संरचना
- नया `ReportPdfBridge.kt` (attach/measure/file-load/शेयर), `MainActivity` पतला, `PdfPrintHelper` pageCount-आधारित।

### जाँचना ज़रूरी (डिवाइस पर)
- "प्रिंट करें / PDF सहेजें" → Save as PDF: सभी पेज, क्रम में
- "PDF शेयर करें (WhatsApp)": सभी पेज, अक्षुण्ण देवनागरी

CI: Dart analyze + test; Android कोड का संकलन alpha dispatch से होगा (इस ब्रांच पर), फिर आपको Play closed testing में बिल्ड मिलेगा।
