---
name: aws-mcp
description: AWS सेवाओं पर कार्य — awslabs AWS API MCP server और AWS Knowledge MCP से AWS docs व संसाधन जानकारी। तब उपयोग करें जब प्रश्न AWS, EC2, S3, IAM, billing, CloudWatch या अन्य AWS सेवाओं से जुड़ा हो।
---

# AWS MCP संचालन

## उपलब्ध servers और उपयोग

- **AWS Knowledge MCP (official, remote):** https://knowledge-mcp.global.api.aws — AWS docs, code samples और API जानकारी के लिए। Cowork की MCP सूची में यह URL जोड़कर @ से सीधे उपयोग हो सकता है।
- **awslabs AWS API MCP (self-hosted):** उपयोगकर्ता अपने मशीन/VPS पर `uvx awslabs.aws-api-mcp-server@latest` को streamable-http mode में चलाता है (AUTH_TYPE=oauth रखें; no-auth केवल localhost पर), फिर उसका URL Cowork MCP में जोड़ता है। यह server AWS CLI के माध्यम से वास्तविक AWS APIs तक पहुँच देता है।
- यदि संदेश में @MCP संदर्भ आया है, तो उसी tool output को आधार बनाओ। server जुड़ा न हो तो setup चरण बताओ; AWS data कभी गढ़ो मत।

## नियम (अनिवार्य)

- पहले read-only जानकारी लो (list/describe/docs खोज)।
- कोई भी create/update/delete चलाने से पहले उपयोगकर्ता से स्पष्ट पुष्टि लो और संभव लागत प्रभाव पहले बताओ।
- Region पहले confirm करो; गलत region पर कोई action मत लो।
- credentials, access keys, secrets या tokens कभी print मत करो।
- हर mutating AWS call CloudTrail में record होती है — उत्तर में इसका उल्लेख करो ताकि audit संभव हो।
