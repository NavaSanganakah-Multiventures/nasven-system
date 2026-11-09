# NASVEN Sovereign Plivo Telephony & SMS Engine API Specification

**Designation:** Sovereign Extensible Telephony Engine  
**Rule Compliance:** Rule 12 (< 250 lines modularity) & Rule 13 (Real-Time Zero Guesswork API Documentation)  
**Base URL:** `https://api.nasven.com/api/v1/marketplace/plivo` & `https://api.nasven.com/api/v1/crm/contacts`

---

## 1. Overview
The NASVEN Plivo Telephony & SMS integration allows organizations to execute enterprise cloud telephony operations directly from CRM, LMS, Desk, and Admissions without third-party vendor lock-in.

### Capabilities:
- **Two-Legged Agent Bridge Call:** Calls the agent/counselor first; once answered, bridges to the contact/lead with optional automatic call recording.
- **Outbound Single-Leg Announcement Call:** Direct broadcast/notice call playing high-quality text-to-speech in Hindi or Indian English.
- **Carrier-Grade Outbound SMS:** 1-click transactional or promotional SMS with delivery receipts.
- **Inbound SMS Webhook:** Ingests customer replies in real time, matching them to CRM contacts and logging to the communication timeline.
- **Call Recording Vault:** Stores mp3 recording links in `extension_activity_logs` for playback in CRM contact history.

---

## 2. API Endpoints

### 2.1 Bridge Call (Two-Legged Agent to Contact)
Initiates a call to the counselor or agent's phone, which then dials the prospective client upon answer.

- **URL:** `POST https://api.nasven.com/api/v1/marketplace/plivo/bridge-call`
- **Headers:**
  - `Authorization: Bearer <ACCESS_TOKEN>`
  - `x-org-id: <ORG_ID>`
  - `Content-Type: application/json`
- **Request Body:**
```json
{
  "agentPhone": "+919876500001",
  "contactPhone": "+919876543210",
  "greeting": "Namaste! Connecting you to prospective Vedic Mathematics student.",
  "record": true,
  "leadId": "a93e5069-450b-46cb-8451-b0e27c191a32"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "callUuid": "plivo-call-71829da6b324",
    "status": "BRIDGED_INITIATED",
    "provider": "Plivo Telephony Engine",
    "startedAt": "2026-11-09T16:50:00.000Z"
  }
}
```

---

### 2.2 Send Outbound SMS
Dispatches a carrier-grade SMS to any phone number using the tenant's configured Plivo credentials.

- **URL:** `POST https://api.nasven.com/api/v1/marketplace/plivo/send-sms`
- **Headers:**
  - `Authorization: Bearer <ACCESS_TOKEN>`
  - `x-org-id: <ORG_ID>`
  - `Content-Type: application/json`
- **Request Body:**
```json
{
  "to": "+919876543210",
  "text": "Namaste Pandit Ji, your course admission has been confirmed. Portal: https://lms.nasven.com",
  "from": "NASVEN",
  "leadId": "a93e5069-450b-46cb-8451-b0e27c191a32"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "messageId": "plivo-msg-4f910a2bc8",
    "status": "QUEUED",
    "provider": "Plivo Carrier SMS Engine",
    "sentAt": "2026-11-09T16:50:00.000Z"
  }
}
```

---

### 2.3 CRM 1-Click Bridge Call Contact
1-click bridge calling for any CRM contact directly from the contact profile.

- **URL:** `POST https://api.nasven.com/api/v1/crm/contacts/:id/bridge-call`
- **Headers:**
  - `Authorization: Bearer <ACCESS_TOKEN>`
  - `x-org-id: <ORG_ID>`
  - `Content-Type: application/json`
- **Request Body:**
```json
{
  "agentPhone": "+919876500001",
  "greeting": "Connecting you to Pandit Dheerendra",
  "record": true
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Two-legged bridge call initiated between agent (+919876500001) and contact (+919876543210)",
  "data": {
    "callUuid": "plivo-call-71829da6b324",
    "status": "BRIDGED_INITIATED",
    "provider": "Plivo Telephony Engine",
    "startedAt": "2026-11-09T16:50:00.000Z"
  }
}
```

---

### 2.4 CRM 1-Click Send SMS Contact
1-click SMS dispatch to any CRM contact.

- **URL:** `POST https://api.nasven.com/api/v1/crm/contacts/:id/sms`
- **Headers:**
  - `Authorization: Bearer <ACCESS_TOKEN>`
  - `x-org-id: <ORG_ID>`
  - `Content-Type: application/json`
- **Request Body:**
```json
{
  "message": "Namaste! Your Vedic Astrology consultation is scheduled for tomorrow at 10:00 AM."
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "SMS message dispatched to Pandit Dheerendra (+919876543210)",
  "data": {
    "messageId": "plivo-msg-4f910a2bc8",
    "status": "QUEUED",
    "provider": "Plivo Carrier SMS Engine",
    "sentAt": "2026-11-09T16:50:00.000Z"
  }
}
```

---

### 2.5 Plivo Call History & Recordings
Retrieves call records, duration, status, and recording URLs for the organization.

- **URL:** `GET https://api.nasven.com/api/v1/marketplace/plivo/calls?limit=50`
- **Headers:**
  - `Authorization: Bearer <ACCESS_TOKEN>`
  - `x-org-id: <ORG_ID>`
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "calls": [
      {
        "id": "e4b6c310-82a1-43ef-b312-98319ad0f123",
        "channel": "VOICE_CALL",
        "direction": "OUTBOUND",
        "sender": "+919876500001",
        "recipient": "+919876543210",
        "status": "COMPLETED",
        "durationSeconds": 142,
        "externalRefId": "plivo-call-71829da6b324",
        "recordingUrl": "https://s3.amazonaws.com/recordings_2026/plivo-rec-9821.mp3",
        "payloadSummary": {
          "bridged": true,
          "hangupCause": "NORMAL_CLEARING"
        },
        "createdAt": "2026-11-09T16:50:00.000Z"
      }
    ]
  }
}
```

---

## 3. Webhook Integration Specifications

### 3.1 Answer Webhook (Dynamic XML Generator)
- **URL:** `GET https://api.nasven.com/api/v1/marketplace/plivo/webhooks/answer`
- **Query Parameters:**
  - `type`: `bridge` or `announcement`
  - `contact`: Destination phone number to dial
  - `callerId`: Caller ID number
  - `greeting`: Text to speak before dialing
  - `record`: `true` or `false`
- **Returned Content-Type:** `application/xml; charset=utf-8`
- **Generated XML Sample:**
```xml
<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Speak voice="WOMAN" language="en-IN">Namaste! Connecting you to prospective student.</Speak>
  <Record action="https://api.nasven.com/api/v1/marketplace/plivo/webhooks/recording" maxLength="3600" fileFormat="mp3" redirect="false" />
  <Dial callerId="+919999988888"><Number>+919876543210</Number></Dial>
</Response>
```

### 3.2 Hangup Webhook
- **URL:** `POST https://api.nasven.com/api/v1/marketplace/plivo/webhooks/hangup`
- **Payload:** Plivo standard Hangup HTTP parameters (`CallUUID`, `Duration`, `HangupCause`).
- **Effect:** Updates `extension_activity_logs` row to `status: 'COMPLETED'` with exact billable duration.

### 3.3 Recording Callback Webhook
- **URL:** `POST https://api.nasven.com/api/v1/marketplace/plivo/webhooks/recording`
- **Payload:** Plivo standard Recording HTTP parameters (`CallUUID`, `RecordUrl`, `RecordingDuration`).
- **Effect:** Attaches the `recording_url` to the call event for browser playback.

### 3.4 Inbound SMS Webhook
- **URL:** `POST https://api.nasven.com/api/v1/marketplace/plivo/webhooks/inbound-sms`
- **Payload:** `From`, `To`, `Text`, `MessageUUID`.
- **Effect:** Ingests inbound reply, matches contact, and records activity log.
