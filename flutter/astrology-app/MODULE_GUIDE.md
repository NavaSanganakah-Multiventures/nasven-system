# NASVEN Jyotish — Online Astrology App (Flutter / Android)

वैदिक ज्योतिष का online Android ऐप — गणनाएँ `api.nasven.com` के live
backend से (offline `flutter/astrology-offline` से पूरी तरह अलग, उसका रिप्लेसमेंट नहीं)।

## Architecture
```
lib/
├── main.dart                  # ProviderScope + MaterialApp + AuthGate
├── theme/app_theme.dart       # NASVEN dark theme (amber/slate — website जैसा)
├── api/
│   ├── endpoints.dart         # सारे API paths (single source of truth)
│   ├── api_client.dart        # Dio + token header + 401→refresh→retry
│   ├── auth_api.dart          # register/login/2FA/email-verify
│   └── astrology_api.dart     # profile/quota + plans
├── providers/auth_provider.dart  # Riverpod session state (state-driven routing)
└── screens/                   # AuthGate, Login, Register, OTP, Home
```

## Auth flow (central SSO — वही जो website का है)
```
register → email OTP verify → login → (2FA OTP अगर on हो) → Home
401 पर चुपचाप refresh + retry; session secure storage में (encrypted)।
```

## Monetization (backend ready)
`GET /astrology/profile` → `{user.plan, limits.dashboard, usage.dashboard_calls}`
— यही quota meter Home पर दिखाता है। Plans/checkout Phase 3 में।

## Phases
- **1 (current)**: नींव + auth + home dashboard + tools grid — DONE
- **2**: कुंडली (backend SVG chart), पंचांग, मिलान, दशा
- **3**: Plans screen + Razorpay checkout + paywall
- **4**: ज्योतिषी marketplace + consultation booking
- **5**: गहरी रिपोर्ट PDF + Play Store release

## Run
```bash
flutter pub get
flutter run            # device/emulator पर
flutter analyze        # lint + static checks
```
