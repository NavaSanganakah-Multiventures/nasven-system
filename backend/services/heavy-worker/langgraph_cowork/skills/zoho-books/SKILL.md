---
name: zoho-books
description: Zoho Books से जुड़े कार्य — संगठन के इनवॉयस, संपर्क, मदें, अनुमान, खर्च, बिल, बिक्री/खरीद आदेश, ग्राहक भुगतान और बैंक खातों की जानकारी, सारांश व तुलना। तब उपयोग करें जब प्रश्न लेखांकन, GST/invoice, outstanding, payments या Zoho Books से जुड़ा हो।
---

# Zoho Books संचालन

## डेटा कहाँ से मिलेगा

Cowork में Zoho Books तीन रास्तों से जुड़ता है — जो उपलब्ध हो उसी का उपयोग करो, कभी डेटा गढ़ो (fabricate) मत:

1. **@Zoho Books (live) mention** — संदेश में आया live संदर्भ: इनवॉयस, संपर्क, मदें (items), अनुमान (estimates) और खर्च की नवीनतम पंक्तियाँ। यही सबसे ताज़ा read-only स्रोत है।
2. **Knowledge base document** — उपयोगकर्ता ने KB में Zoho module attach किया हो (इनवॉयस विवरण, या contacts/items/estimates/expenses/bills/salesorders/purchaseorders/customerpayments/bankaccounts की सूची snapshot)। Document में module का नाम और sourceRef (`zoho_books:<org_id>:<module>:...`) होता है।
3. **Zoho Books MCP server** — यदि MCP server जुड़ा है और उसका tool output context में है, तो वही आधार है। Books direct MCP: `https://books.zohomcp.in/mcp/message` (Cowork MCP panel से OAuth जोड़कर); या Zoho MCP console (`mcp.zoho.in`) से बना generated URL वाला server।

यदि तीनों में से कुछ उपलब्ध नहीं है, तो स्पष्ट कहो कि Zoho Books जुड़ा नहीं है और बाह्य संयोजन में Zoho Books **Connect** करने को कहो।

## Modules (जो पूछा जा सकता है)

| Module (API नाम) | क्या है |
|---|---|
| invoices | ग्राहक इनवॉयस — number, ग्राहक, कुल, शेष (balance), स्थिति, दिनांक |
| contacts | ग्राहक और विक्रेता — नाम, प्रकार, ईमेल, प्राप्य/देय शेष |
| items | उत्पाद/सेवाएँ — नाम, बिक्री दर, खरीद दर, स्थिति |
| estimates | कोटेशन/अनुमान — ग्राहक, कुल, स्थिति |
| expenses | दर्ज खर्च — खाता, राशि, दिनांक |
| bills | विक्रेता बिल — bill number, विक्रेता, कुल, शेष |
| customerpayments | प्राप्त भुगतान — ग्राहक, राशि, माध्यम, दिनांक |
| salesorders / purchaseorders | बिक्री/खरीद आदेश |
| bankaccounts | बैंक व कार्ड खाते — शेष (balance) |

## नियम

- हर प्रश्न का उत्तर उपलब्ध live/document/MCP डेटा से ही दो; invoice number, राशि या customer नाम कभी अनुमान से मत बनाओ। डेटा न मिले तो कारण साफ़ कहो (जैसे: "organization_id चाहिए", "पुराने कनेक्शन के scopes कम हैं — Disconnect करके फिर Connect करें")।
- राशि लिखते समय मुद्रा (currency) साथ दो यदि उपलब्ध हो (जैसे ₹ या currency_code); कुल और शेष (balance) अलग-अलग स्पष्ट लिखो।
- outstanding/overdue जैसे विश्लेषण में केवल वही invoices गिनो जो context में हैं, और यह स्पष्ट करो कि सूची नवीनतम कुछ रिकॉर्ड तक सीमित है — पूरी ledger का दावा मत करो।
- सारांश छोटा और संरचित रखो: module के अनुसार समूह, महत्वपूर्ण पंक्तियाँ bullet में।
- token, password, API key, MCP URL या client secret कभी print मत करो।

## सुरक्षा (अनिवार्य)

- Cowork का Zoho Books REST connector **read-only** है (सभी modules पर READ scopes) — invoice बनाना, payment रिकॉर्ड करना, expense जोड़ना जैसे write कार्य REST से संभव नहीं।
- यदि Zoho Books MCP जुड़ा है और write tool उपलब्ध है, तो भी **बिना उपयोगकर्ता की स्पष्ट पुष्टि के कोई write कभी नहीं** — पुष्टि माँगते समय ठीक-ठीक बताओ कि कौनसा record बनेगा/बदलेगा (ग्राहक, राशि, दिनांक)।
- संगठन (organization_id) हमेशा उपयोगकर्ता के जुड़े संगठन का ही उपयोग हो; दूसरे संगठन का डेटा माँगा जाए तो स्पष्ट मना करो।
