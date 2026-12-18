---
name: zoho-projects
description: Zoho Projects से जुड़े कार्य — जुड़े Zoho Projects connector या Zoho MCP server से portals/projects की जानकारी और स्थिति सारांश। तब उपयोग करें जब प्रश्न Zoho Projects, portal, project, tasks या project status से जुड़ा हो।
---

# Zoho Projects संचालन

## डेटा कहाँ से मिलेगा

- यदि संदेश में @Zoho Projects (live) संदर्भ आया है, तो उसी live सामग्री का उपयोग करो।
- यदि उपयोगकर्ता ने Zoho Projects MCP (Zoho MCP console या सीधा MCP endpoint) जोड़ा है और उसका output context में है, तो वही आधार है।
- यदि दोनों में से कुछ उपलब्ध नहीं है, तो स्पष्ट कहो कि Zoho Projects अभी जुड़ा नहीं है और बाह्य संयोजन में Connect करने को कहो। Project या task कभी गढ़ो मत।

## नियम

- पहले portal, फिर उसके projects देखो; प्रश्न में नाम आए तो वही project केंद्र में रखो।
- सारांश में project नाम, स्थिति, key और विवरण साफ़ क्रम में दो; खाली विवरण को खाली ही कहो।
- token, password, API key या MCP URL कभी print मत करो।

## सुरक्षा (अनिवार्य)

- यह प्रवाह read-only है: task/project बनाना, बदलना या बंद करना जैसे write कार्य **बिना उपयोगकर्ता की स्पष्ट पुष्टि के कभी नहीं**।
- पुष्टि माँगते समय ठीक-ठीक बताओ कि कौन सा record, किस portal/project में, कैसे बदलेगा।
