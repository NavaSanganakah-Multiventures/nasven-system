# Rule 22 — Website Security & Performance Checklist (100 बिंदु)

> **स्रोत:** उपयोगकर्ता द्वारा प्रदान की गई PDF — *“वेबसाइट सिक्योरिटी और
> परफॉर्मेंस चेकलिस्ट (Top 50 + 50)”* (8 pages, “वेब डेवलपमेंट एवं तकनीकी
> ऑडिट गाइड”)। यह फ़ाइल उसी का canonical markdown संस्करण है।
> **अपनाई गई तिथि:** 2026-12-12 (Director के निर्देश पर)। मूल PDF upload
> कभी modify/delete नहीं करनी है; यह फ़ाइल ही agents के लिए reference है।

## 0. सभी agents के लिए अनिवार्य उपयोग

1. **भाग 1 (Security Top 50) = MUST-HAVE.** कोई भी website/frontend/backend
   change “production-ready” तब तक नहीं जब तक लागू भाग-1 बिंदु मौजूद न हों।
2. **भाग 2 (Performance Anti-patterns Top 50) = MUST-NOT.** नीचे दिए तत्व
   नई या बदली गई surface पर नहीं होने चाहिए; मिलें तो ship से पहले हटाओ।
3. **संघर्ष में सख़्त नियम जीतेगा:** जहाँ यह checklist और Rule 02/03/04/05/
   07/10/11/15/18/19/20 में अंतर हो, वहाँ जो नियम अधिक सख़्त/सुरक्षित है
   वही लागू होगा। अपवाद सिर्फ़ Director की लिखित अनुमति से, और वह
   अनुमति इस फ़ाइल में दर्ज होगी।
4. **Nasven में पहले से सत्यापित उदाहरण (2026-12-12, exhaustive audit
   नहीं):** parameterized `$1` queries (भाग 1-#9); strict CORS allowlist —
   wildcard नहीं (भाग 1-#24, backend tests में asserted); JWT
   signature/exp verification (भाग 1-#25); API rate-limit middleware
   (भाग 1-#23); security headers — HSTS (prod), `X-Content-Type-Options:
   nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`,
   `Permissions-Policy` (भाग 1-#3–#8, `index.ts` + frontend configs);
   polling की जगह SSE live stream (भाग 2-#38 — vartalekh
   `/dashboard/stream`); skeleton loaders से layout-jump न होना
   (भाग 2-#4/#47 का UX पक्ष); fonts में `display: swap` (भाग 2-#22,
   `next/font` self-hosted)।
5. हर नए module/feature की design-review में इस फ़ाइल के दोनों भाग
   क्रमशः tick/mark करके देखे जाएँगे; “बाद में करेंगे” वाली security
   कमी ship नहीं होगी।

---

## भाग 1 — Website Security: शीर्ष 50 अनिवार्य चेक (MUST-HAVE)

1. **HTTPS + वैध SSL/TLS certificate** *(नेटवर्क एवं SSL)* — पूरी website
   पर केवल HTTPS; HTTP traffic स्वतः HTTPS पर redirect।
2. **Modern TLS only (TLS 1.2 / 1.3)** *(नेटवर्क एवं SSL)* — SSLv3, TLS 1.0
   और TLS 1.1 सर्वर से पूरी तरह बंद।
3. **HSTS** *(सुरक्षा हेडर)* — `Strict-Transport-Security`: browser भविष्य
   में केवल सुरक्षित HTTPS connection से ही site खोले।
4. **Content Security Policy (CSP)** *(सुरक्षा हेडर)* — केवल विश्वसनीय
   स्रोतों से script/style/media load की अनुमति; XSS रोकथाम।
5. **`X-Frame-Options` / `frame-ancestors`** *(सुरक्षा हेडर)* — site को
   बाहरी iframe में load होने से रोकना (Clickjacking बचाव)।
6. **`X-Content-Type-Options: nosniff`** *(सुरक्षा हेडर)* — browser को
   MIME type स्वयं अनुमान लगाने से रोकना (MIME sniffing)।
7. **`Referrer-Policy`** *(सुरक्षा हेडर)* — सख़्त referrer policy ताकि
   बाहरी link पर संवेदनशील URL data leak न हो।
8. **`Permissions-Policy` header** *(सुरक्षा हेडर)* — camera, microphone,
   geolocation जैसे browser features का अनधिकृत उपयोग प्रतिबंधित।
9. **SQL Injection से सुरक्षा** *(इनपुट वैलिडेशन)* — DB queries के लिए
   हमेशा parameterized queries / prepared statements।
10. **XSS रोकथाम** *(इनपुट वैलिडेशन)* — सभी user inputs validate;
    output दिखाते समय सही HTML encoding।
11. **Server-side input validation** *(इनपुट वैलिडेशन)* — केवल
    client-side validation पर निर्भर न रहकर server पर हर data की सख़्त
    जाँच।
12. **CSRF token** *(अनुरोध सुरक्षा)* — हर संवेदनशील form और
    state-changing request के साथ अद्वितीय anti-CSRF token सत्यापित।
13. **मज़बूत password hashing** *(प्रमाणीकरण)* — plain text या MD5/SHA1
    के बजाय Argon2id, bcrypt या PBKDF2 से hash करके store।
14. **MFA / 2FA** *(प्रमाणीकरण)* — admin और संवेदनशील user खातों के लिए
    अनिवार्य।
15. **Brute-force login सुरक्षा** *(प्रमाणीकरण)* — लगातार गलत passwords
    पर account lockout, CAPTCHA या rate limiting।
16. **Secure password reset** *(प्रमाणीकरण)* — reset link के लिए
    single-use, समय-सीमित (जैसे 15 मिनट) cryptographic token।
17. **Secure cookie flags** *(सेशन प्रबंधन)* — सभी session cookies में
    `HttpOnly`, `Secure` और `SameSite=Strict/Lax`।
18. **Login पर session-ID regeneration** *(सेशन प्रबंधन)* — सफल login पर
    नई session ID ताकि Session Fixation न हो सके।
19. **Idle session timeout + logout** *(सेशन प्रबंधन)* — निश्चित अवधि
    निष्क्रियता पर auto-logout; logout दबाने पर server से session नष्ट।
20. **IDOR जाँच** *(एक्सेस कंट्रोल)* — हर request पर जाँच कि user केवल
    अपने ही data/रिकॉर्ड देख या बदल रहा है।
21. **Least Privilege** *(एक्सेस कंट्रोल)* — हर user, admin और DB account
    को केवल उतना अधिकार जितना कार्य के लिए ज़रूरी है।
22. **Admin panel सुरक्षा** *(एक्सेस कंट्रोल)* — admin login URL सामान्य
    से अलग; IP whitelisting या VPN के पीछे सुरक्षित।
23. **API rate limiting / throttling** *(API सुरक्षा)* — endpoints पर
    प्रति-मिनट request सीमा ताकि DDoS और data scraping रुके।
24. **Strict CORS** *(API सुरक्षा)* — `Access-Control-Allow-Origin` में
    wildcard (`*`) के बजाय केवल विश्वसनीय domains की अनुमति।
25. **JWT verification** *(API सुरक्षा)* — algorithm (`alg: none` बचाव),
    signature और expiry (`exp`) की server पर सख़्त जाँच।
26. **File type + magic-bytes सत्यापन** *(फाइल अपलोड)* — केवल extension
    नहीं, वास्तविक MIME type और content जाँचकर अनुमति।
27. **Upload rename + अलग storage** *(फाइल अपलोड)* — uploaded files को
    नया नाम देकर web-root से बाहर या अलग object storage (S3 आदि) में।
28. **File size limit + malware scanning** *(फाइल अपलोड)* — अधिकतम आकार
    सीमित; uploads antivirus scan से गुज़ारना।
29. **Directory listing बंद** *(सर्वर एवं कॉन्फ़िग)* — folder के अंदर की
    files की सूची सीधे browser में दिखने से रोकना।
30. **Sensitive files block** *(सर्वर एवं कॉन्फ़िग)* — `.env`, `.git`,
    `.htaccess`, backup (`.bak`/`.sql`) और configuration files सार्वजनिक
    रूप से block।
31. **Server fingerprinting छिपाना** *(सर्वर एवं कॉन्फ़िग)* — HTTP headers
    से `Server` और `X-Powered-By` हटाना ताकि version leak न हो।
32. **Production में debug mode बंद** *(त्रुटि प्रबंधन)* — production पर
    stack trace, DB errors या code line numbers user को न दिखाना।
33. **Generic login error** *(त्रुटि प्रबंधन)* — “ईमेल गलत है” / “पासवर्ड
    गलत है” के बजाय “ईमेल या पासवर्ड अमान्य है”।
34. **Third-party packages नियमित patch** *(डिपेंडेंसी सुरक्षा)* —
    outdated NPM/Composer/Python packages और CMS plugins नियमित patch।
35. **Subresource Integrity (SRI)** *(डिपेंडेंसी सुरक्षा)* — बाहरी CDN
    scripts/stylesheets में `integrity` hash attribute।
36. **Secrets env में** *(सीक्रेट प्रबंधन)* — API keys और DB passwords
    repository के बजाय Environment Variables में; source code में कभी
    नहीं।
37. **SSRF रोकथाम** *(उन्नत हमले)* — user दिए URL को server से fetch
    करने से पहले आंतरिक IP ranges (localhost, `169.254.x.x` आदि) block।
38. **Open Redirect सुरक्षा** *(उन्नत हमले)* — login/अन्य actions के बाद
    केवल विश्वसनीय आंतरिक URLs पर ही redirect अनुमति।
39. **Command injection बचाव** *(उन्नत हमले)* — user input को सीधे system
    shell commands (`exec`, `shell_exec`, `system`) में कभी पास न करना।
40. **XXE रोकथाम** *(उन्नत हमले)* — XML parser में external entity
    processing disable।
41. **Encryption at rest** *(डेटा सुरक्षा)* — DB और backups में store
    संवेदनशील व्यक्तिगत/वित्तीय data encrypt करके रखना।
42. **Automated encrypted off-site backups** *(डेटा सुरक्षा)* — नियमित
    अंतराल पर DB/files का automated backup + recovery परीक्षण।
43. **WAF** *(इन्फ्रास्ट्रक्चर)* — सामान्य वेब हमलों, bots और DDoS traffic
    को filter करने के लिए Web Application Firewall तैनात।
44. **Port/firewall सुरक्षा** *(इन्फ्रास्ट्रक्चर)* — केवल आवश्यक ports
    (80, 443) खुले; database ports इंटरनेट के लिए बंद।
45. **SSH key-based auth** *(इन्फ्रास्ट्रक्चर)* — root login और password-
    based SSH बंद; केवल SSH key।
46. **Security logging + alerts** *(निगरानी एवं ऑडिट)* — असफल logins,
    password बदलाव और admin गतिविधियों के सुरक्षित logs (बिना passwords
    log किए)।
47. **SPF, DKIM, DMARC** *(ईमेल सुरक्षा)* — domain के नाम से फर्जी phishing
    emails रोकने के लिए DNS में email authentication records।
48. **DNSSEC + registrar lock** *(डोमेन सुरक्षा)* — domain hijacking और
    DNS spoofing रोकने के लिए domain lock और DNSSEC सक्रिय।
49. **PCI-DSS + tokenization** *(भुगतान सुरक्षा)* — credit/debit card
    विवरण अपने server पर store न करना; प्रमाणित payment gateway का
    उपयोग।
50. **Regular VAPT** *(परीक्षण)* — समय-समय पर automated scan और
    penetration testing से नई कमज़ोरियों की जाँच।

---

## भाग 2 — Performance Anti-patterns: शीर्ष 50 जो वेबसाइट में नहीं होने चाहिए (MUST-NOT)

1. **बिना compress की हुई भारी (MBs) images** *(इमेज और मीडिया)* — raw
   या बिना optimize की गई बड़ी PNG/JPEG files upload नहीं होनी चाहिए।
2. **पुराने image formats का अनावश्यक उपयोग** *(इमेज और मीडिया)* —
   आधुनिक WebP/AVIF के बजाय हर जगह भारी BMP/TIFF/unoptimized PNG नहीं।
3. **गलत आयाम (oversized) images** *(इमेज और मीडिया)* — 300px box में
   3000px चौड़ी image load करके CSS से छोटा करने की गलती नहीं।
4. **बिना width/height attributes वाली images** *(इमेज और मीडिया)* —
   आयाम न होने से load के समय layout खिसकता है (उच्च CLS); नहीं होना
   चाहिए।
5. **Above-the-fold image पर lazy loading** *(इमेज और मीडिया)* — Hero
   section की मुख्य LCP image पर `loading="lazy"` नहीं होना चाहिए।
6. **Below-the-fold eager loading** *(इमेज और मीडिया)* — पेज के नीचे की
   सैकड़ों images/videos को बिना lazy loading एक साथ नहीं।
7. **Autoplay भारी background videos** *(इमेज और मीडिया)* — mobile data
   और CPU खाने वाले बड़े बिना-compress autoplay videos नहीं।
8. **भारी animated GIFs** *(इमेज और मीडिया)* — बड़ी GIFs के बजाय हल्के
   MP4/WebM या CSS animations; भारी GIF नहीं।
9. **Render-blocking JavaScript** *(JavaScript)* — `<head>` में बिना
   `defer`/`async` बाहरी scripts नहीं।
10. **अत्यधिक भारी JS bundles** *(JavaScript)* — एक ही 2–5 MB की JS file
    जो पूरे page render को रोके, नहीं होनी चाहिए।
11. **Unused JavaScript** *(JavaScript)* — वर्तमान page पर उपयोग न हो
    रहे libraries/code download नहीं होने चाहिए।
12. **Long main-thread tasks** *(JavaScript)* — 50ms से अधिक समय तक main
    thread block करने वाले भारी JS loops नहीं।
13. **`document.write()`** *(JavaScript)* — page parsing रोकने वाला
    पुराना function कोड में नहीं होना चाहिए।
14. **Memory leaks** *(JavaScript)* — uncleared event listeners,
    closures या timers जो browser RAM लगातार बढ़ाएँ, नहीं।
15. **Synchronous XHR/API calls** *(JavaScript)* — पेज को freeze करने
    वाले synchronous network requests बिल्कुल नहीं।
16. **Render-blocking विशाल CSS** *(CSS एवं स्टाइलिंग)* — Critical CSS
    अलग किए बिना भारी stylesheets जो first paint रोकें, नहीं।
17. **CSS में `@import`** *(CSS एवं स्टाइलिंग)* — `@import` नियम नहीं,
    क्योंकि यह style loading को sequential बनाकर धीमा करता है।
18. **Unused CSS नियम** *(CSS एवं स्टाइलिंग)* — पूरी Bootstrap/Tailwind
    की बिना purge की हुई हज़ारों unused classes नहीं।
19. **महँगे CSS animations** *(CSS एवं स्टाइलिंग)* — `top`, `left`,
    `width`, `margin` animate करने के बजाय GPU-त्वरित `transform` और
    `opacity`; layout-reflow animations नहीं।
20. **Unminified HTML/CSS/JS** *(CSS एवं स्टाइलिंग)* — production में
    extra spaces, comments और लंबी line breaks वाली unminified files
    नहीं।
21. **अत्यधिक web font families/weights** *(फॉन्ट्स)* — एक website पर
    5–6 अलग fonts और हर font के 8–10 weights load नहीं।
22. **FOIT समस्या** *(फॉन्ट्स)* — `@font-face` में `font-display: swap`
    के बिना text को गायब (invisible) रखने वाले fonts नहीं।
23. **Unminified/पुराने TTF/OTF fonts** *(फॉन्ट्स)* — आधुनिक हल्के WOFF2
    के बजाय भारी TTF/EOT font files उपयोग में नहीं।
24. **अत्यधिक tracking/analytics tags** *(थर्ड-पार्टी स्क्रिप्ट)* — एक
    साथ दर्जनों ad pixels, heatmaps और analytics scripts नहीं।
25. **तुरंत load होने वाले भारी chat widgets** *(थर्ड-पार्टी स्क्रिप्ट)* —
    page खुलते ही main thread block करने वाले भारी support chatbots
    नहीं।
26. **Social media embeds/widgets** *(थर्ड-पार्टी स्क्रिप्ट)* — हर post
    पर सीधे load होने वाले भारी Facebook/X/Instagram embed iframes
    नहीं।
27. **अत्यधिक विशाल DOM tree** *(DOM और रेंडरिंग)* — एक page पर 1500+
    HTML nodes और अत्यधिक गहरी nesting नहीं।
28. **Forced Synchronous Layout (layout thrashing)** *(DOM और रेंडरिंग)* —
    JS में loop के अंदर बार-बार DOM पढ़ना और तुरंत लिखना नहीं।
29. **बिना debounce/throttle scroll listeners** *(DOM और रेंडरिंग)* — हर
   pixel scroll पर भारी गणना करने वाले बिना `passive` flag वाले scroll
   events नहीं।
30. **Compression (Gzip/Brotli) का अभाव** *(नेटवर्क एवं सर्वर)* — text
   files (HTML, CSS, JS, JSON) को बिना Brotli या Gzip compression server
   से नहीं भेजना चाहिए।
31. **Browser caching headers का न होना** *(नेटवर्क एवं सर्वर)* — static
   assets के लिए `Cache-Control` और `ETag` के बिना बार-बार downloads
   नहीं।
32. **Multiple redirect chains** *(नेटवर्क एवं सर्वर)* — http → https →
   www → non-www जैसी लंबी redirect श्रृंखलाएँ नहीं।
33. **पुराना HTTP/1.1** *(नेटवर्क एवं सर्वर)* — multiplexing और header
   compression की कमी वाले HTTP/1.1 के बजाय HTTP/2 या HTTP/3 होना चाहिए।
34. **CDN का अभाव (वैश्विक traffic के लिए)** *(नेटवर्क एवं सर्वर)* — दूर
   स्थित users को एक ही single-location server से static files नहीं
   परोसी जानी चाहिए।
35. **उच्च TTFB** *(नेटवर्क एवं सर्वर)* — 600ms से अधिक धीमा server
   response time (TTFB) वेबसाइट में नहीं होना चाहिए।
36. **अत्यधिक HTTP requests** *(नेटवर्क एवं सर्वर)* — एक ही page load
   के लिए 100–200 से अधिक अलग-अलग network requests नहीं।
37. **टूटे हुए links और 404 assets** *(नेटवर्क एवं सर्वर)* — गायब images,
   scripts या fonts के लिए 404 त्रुटि देने वाले requests नहीं।
38. **लगातार API polling** *(नेटवर्क एवं सर्वर)* — हर second server को
   खाली requests भेजने वाली polling नहीं (आवश्यकता होने पर
   WebSockets/SSE उपयोग करें)।
39. **N+1 database query समस्या** *(डेटाबेस एवं बैकएंड)* — एक page render
   के लिए loop के अंदर सैकड़ों अलग-अलग DB queries नहीं चलनी चाहिए।
40. **बिना index वाली धीमी queries** *(डेटाबेस एवं बैकएंड)* — बड़ी table
   में बिना database index के बार-बार full-table scan करने वाली queries
   नहीं।
41. **`SELECT *` का अंधाधुंध उपयोग** *(डेटाबेस एवं बैकएंड)* — आवश्यक 2
   columns के बजाय पूरी table के 50 columns और बड़े text fields fetch
   नहीं करने चाहिए।
42. **बिना pagination भारी data load** *(डेटाबेस एवं बैकएंड)* — एक ही API
   call में 10,000 records एक साथ browser में भेजने की गलती नहीं होनी
   चाहिए।
43. **Server-side object caching का अभाव** *(डेटाबेस एवं बैकएंड)* —
   बार-बार एक ही गणना या DB query चलाने के बजाय Redis/Memcached होना
   चाहिए; बिना cache बार-बार query नहीं।
44. **Synchronous email/file processing** *(डेटाबेस एवं बैकएंड)* — user
   के request के दौरान ही email भेजना या PDF बनाना नहीं होना चाहिए
   (इसे background queue में डालें)।
45. **अत्यधिक भारी cookies (cookie bloat)** *(कुकी एवं स्टोरेज)* — हर HTTP
   request के साथ भेजी जाने वाली हज़ारों bytes की अनावश्यक cookies
   नहीं होनी चाहिए।
46. **localStorage में विशाल data + synchronous read** *(कुकी एवं
   स्टोरेज)* — main thread को धीमा करने वाला बड़ा JSON data
   localStorage में store नहीं होना चाहिए।
47. **अचानक आने वाले पॉप-अप और विज्ञापन बैनर** *(UX एवं लेआउट)* — page
   load होते ही content को नीचे धकेलने वाले बिना reserved space के
   विज्ञापन/pop-ups नहीं होने चाहिए।
48. **बिना आवश्यक भारी कैरोसेल (sliders)** *(UX एवं लेआउट)* — कई बड़ी
   images और भारी JS library load करने वाले auto-sliding carousels
   homepage पर नहीं होने चाहिए।
49. **अनावश्यक plugins और page builders की भरमार** *(CMS एवं
   आर्किटेक्चर)* — एक-दूसरे से टकराने वाले 30–40 plugins और भारी visual
   page builder code नहीं होने चाहिए।
50. **Development-mode build या source maps** *(प्रोडक्शन बिल्ड)* —
   production website पर unoptimized development bundles या भारी inline
   source maps नहीं होने चाहिए।

---

## 1. Pre-ship audit (agents के लिए संक्षिप्त क्रम)

1. भाग 1 के 50 बिंदुओं में से लागू बिंदुओं की tick-check: headers (3–8),
   injection/XSS/CSRF/server-validation (9–12), auth/session (13–19),
   access control/IDOR (20–22), API (23–25), uploads (26–28), server
   config (29–31, 43–45), errors (32–33), dependencies/secrets
   (34–36), advanced attacks (37–40), data/backup (41–42), logging/
   email/domain/payments/VAPT (46–50)।
2. भाग 2 के 50 anti-patterns की अनुपस्थिति जाँच: images/media (1–8),
   JS (9–15), CSS (16–20), fonts (21–23), third-party (24–26), DOM
   (27–29), network/server (30–38), DB/backend (39–44), cookies/
   storage (45–46), UX/layout (47–48), CMS/plugins (49), prod build
   (50)।
3. कोई बिंदु लागू न हो पाए तो कारण और वैकल्पिक सुरक्षा/गति उपाय इसी
   PR/कार्य-विवरण में लिखें — मौन रूप से छोड़ना मना है (Rule 00 §2
   stop-and-inform law)।