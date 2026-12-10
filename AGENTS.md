# NASVEN एजेंट निर्देश (AGENTS.md)

## भाषा (Language)
- उपयोगकर्ता से हमेशा **देवनागरी हिंदी** में बात करें।
- तकनीकी शब्द, फ़ाइल पाथ, कमांड और कोड identifiers अंग्रेज़ी में ही रखें।
- जवाब सरल, स्पष्ट और संक्षिप्त रखें।

## प्रोजेक्ट स्कोप
- मुख्य काम: `frontend/apps/astrology` (frontend) और
  `backend/services/core-api/src/modules/astrology` (backend)।
- `flutter/astrology-offline` (ऑफ़लाइन ऐप) को तब तक न छुएँ जब तक
  उपयोगकर्ता स्पष्ट रूप से न कहे।

## Version Rules (Rule 22)
- **हर Play Store release से पहले** `flutter/astrology-app/pubspec.yaml`
  में `version` को **bump** करना **अनिवार्य** है:
  - **Major feature** → `X.0.0+X`
  - **नया feature/fix** → `0.X.0+X`
  - **छोटा fix** → `0.0.X+X`
- Example: `0.1.0+1` → `0.2.0+2` → `0.2.1+3`
- **PR खोलने से पहले** version bump commit ज़रूरी है।
- Workflow versionCode (100000+run) build number के लिए है;
  `pubspec.yaml` का version+number user-facing version है।
- **बिना version bump के Play deploy push न करें।**
