---
title: "Archived: Books & GST Invoicing"
description: "Historical Phase D3/D4 record. The legacy module was retired; this is not a current product or API contract."
---

> **STATUS: DEPRECATED / REMOVED IN PHASE D3** — The `/api/v1/books` backend module was decommissioned under Constitutional Rule 20 (`Vedic / IKS + Core Platform` focus). Billing invoice records migrated to the Core Platform `/api/v1/subscriptions/invoices` engine (`billing_invoices`). Retained strictly as historical schema/API reference after Phase D4 table retirement.
> **Phase D4:** all non-Vedic tables referenced here were dropped by migration `0060_retire_non_vedic_tables.sql`; this document is historical reference only.

# Books & GST Invoicing Module Specification

**Module:** `/api/v1/books`  
**Brand:** NASVEN  
**Parent Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**RBAC Permissions:** `OWNER`, `ADMIN`, `MANAGER`, `STAFF`  
**Database Table:** `books_invoices` (Multi-Tenant with `org_id UUID`)

---

## 1. Architectural & Compliance Protocol
* **Strict Foreign Key Isolation:** Enforces `ON DELETE RESTRICT` on all ledger records.
* **Audit Trail Protection:** Financial records are NEVER physically dropped. Deletion updates `is_deleted = TRUE` and `deleted_at = CURRENT_TIMESTAMP`.
* **Automated GST Computation:** Core API computes 18% GST (`tax_amount = total_amount * 0.18`).
* **Settlement Tracking:** Marking an invoice as `PAID` records `paid_at = CURRENT_TIMESTAMP` and optional `payment_method`.

---

## 2. API Endpoints

### 2.1 List Invoices
`GET https://api.nasven.com/api/v1/books/invoices`

**Query Parameters:**
* `status` (optional): `DRAFT`, `ISSUED`, `PAID`, `CANCELLED`
* `source_module` (optional): Filter by origin module (`CRM`, `LMS`, `SUBSCRIPTIONS`, `ASTROLOGY`, `YAGYA`, `MANUAL`)
* `q` (optional): Case-insensitive search on `customer_name` or `invoice_number`
* `limit` (optional, default: 50, max: 100): Bounded pagination limit
* `offset` (optional, default: 0): Pagination offset

**Headers:**
```http
Authorization: Bearer <ACCESS_TOKEN>
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "invoices": [
      {
        "id": "b71a8a80-1a2c-473d-8e4a-9ef5d72f1021",
        "org_id": "00000000-0000-0000-0000-000000000001",
        "invoice_number": "INV-2026-0042",
        "customer_name": "Example Enterprise Solutions",
        "customer_gstin": "23AAMCN2157L1Z5",
        "customer_email": "billing@example.com",
        "customer_phone": "+919876543210",
        "billing_address": "Indore, Madhya Pradesh, India",
        "due_date": "2026-11-20",
        "subtotal_amount": 75000.00,
        "total_amount": 75000.00,
        "tax_amount": 13500.00,
        "status": "ISSUED",
        "line_items": [
          { "description": "Nasven Suite ERP License", "qty": 1, "unitPrice": 45000.00 },
          { "description": "Cloud Hosting & Support", "qty": 12, "unitPrice": 2500.00 }
        ],
        "is_deleted": false,
        "deleted_at": null,
        "paid_at": null,
        "payment_method": null,
        "created_at": "2026-11-02T10:00:00.000Z",
        "updated_at": "2026-11-02T10:00:00.000Z"
      }
    ]
  }
}
```

---

### 2.2 Get Single Invoice
`GET https://api.nasven.com/api/v1/books/invoices/:id`

**Path Parameters:**
* `id`: Invoice UUID or `invoice_number`

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "b71a8a80-1a2c-473d-8e4a-9ef5d72f1021",
    "invoice_number": "INV-2026-0042",
    "customer_name": "Example Enterprise Solutions",
    "status": "ISSUED"
  }
}
```

---

### 2.3 Create GST Invoice
`POST https://api.nasven.com/api/v1/books/invoices`

**Request Body:**
```json
{
  "customerName": "Example Enterprise Solutions",
  "invoiceNumber": "INV-2026-0042",
  "customerGstin": "23AAMCN2157L1Z5",
  "customerEmail": "billing@example.com",
  "customerPhone": "+919876543210",
  "billingAddress": "Indore, MP",
  "dueDate": "2026-11-20",
  "status": "ISSUED",
  "sourceModule": "CRM",
  "sourceRefId": "c8a14bc0-1a2c-473d-8e4a-9ef5d72f1055",
  "items": [
    { "description": "Nasven Suite ERP License", "qty": 1, "unitPrice": 45000.00 },
    { "description": "Cloud Hosting & Support", "qty": 12, "unitPrice": 2500.00 }
  ],
  "notes": "Payment due within 15 days."
}
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "b71a8a80-1a2c-473d-8e4a-9ef5d72f1021",
    "invoice_number": "INV-2026-0042",
    "customer_name": "Example Enterprise Solutions",
    "subtotal_amount": 75000.00,
    "tax_amount": 13500.00,
    "status": "ISSUED"
  }
}
```

---

### 2.4 Update Invoice Status (Settlement & Workflow)
`PATCH https://api.nasven.com/api/v1/books/invoices/:id/status`

**Request Body:**
```json
{
  "status": "PAID",
  "paymentMethod": "UPI / NEFT",
  "notes": "Settled via Axis Bank UTR 4291882"
}
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Invoice status updated to PAID",
  "data": {
    "id": "b71a8a80-1a2c-473d-8e4a-9ef5d72f1021",
    "status": "PAID",
    "paid_at": "2026-11-02T11:45:00.000Z",
    "payment_method": "UPI / NEFT"
  }
}
```

---

### 2.5 Soft-Delete Invoice
`DELETE https://api.nasven.com/api/v1/books/invoices/:id`

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Invoice soft-deleted safely. Ledger historical integrity preserved."
}
```

---

### 2.6 Render / Download GST Tax Invoice PDF / HTML
`GET https://api.nasven.com/api/v1/books/invoices/:id/pdf`

**Query Parameters:**
* `print` (optional): Set to `true` to trigger automatic browser print window on load.

**Response:**
* Content-Type: `text/html; charset=utf-8`
* Official sovereign A4 printable GST tax invoice with company details, SAC/HSN codes, CGST/SGST breakdown, and authorized signature.

---

### 2.7 Record Payment Receipt on Invoice
`POST https://api.nasven.com/api/v1/books/invoices/:id/payments`

**Request Body:**
```json
{
  "amount": 25000.00,
  "paymentMethod": "UPI",
  "transactionReference": "UPI-IND-88492019",
  "receiptNumber": "RCP-2026-0010",
  "notes": "Advance settlement received via PhonePe"
}
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "Payment recorded and invoice balance updated successfully",
  "data": {
    "payment": {
      "id": "e98e4c70-1a2c-473d-8e4a-9ef5d72f2044",
      "invoice_id": "b71a8a80-1a2c-473d-8e4a-9ef5d72f1021",
      "amount": 25000.00,
      "payment_method": "UPI",
      "transaction_reference": "UPI-IND-88492019",
      "receipt_number": "RCP-2026-0010",
      "status": "COMPLETED",
      "created_at": "2026-11-06T07:30:00.000Z"
    },
    "invoice": {
      "id": "b71a8a80-1a2c-473d-8e4a-9ef5d72f1021",
      "invoice_number": "INV-2026-0042",
      "paid_amount": 25000.00,
      "status": "PARTIALLY_PAID"
    }
  }
}
```

---

### 2.8 List Payment Receipts
`GET https://api.nasven.com/api/v1/books/payments`

**Query Parameters:**
* `invoiceId` (optional): Filter payments for a specific invoice UUID or number.

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "payments": [
      {
        "id": "e98e4c70-1a2c-473d-8e4a-9ef5d72f2044",
        "invoice_number": "INV-2026-0042",
        "customer_name": "Example Enterprise Solutions",
        "amount": 25000.00,
        "payment_method": "UPI",
        "transaction_reference": "UPI-IND-88492019",
        "receipt_number": "RCP-2026-0010",
        "created_at": "2026-11-06T07:30:00.000Z"
      }
    ]
  }
}
```

---

### 2.9 Customer Ledger Directory (Unified with CRM - Rule 09)
`GET https://api.nasven.com/api/v1/books/customers`

**Query Parameters:**
* `q` (optional): Case-insensitive filter on customer name, email, or phone.

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "customers": [
      {
        "id": "e30e1276-880c-4ad1-9134-8c6504a75051",
        "name": "Acharya Pandit Dheerendra Tripathi",
        "customerName": "Acharya Pandit Dheerendra Tripathi",
        "customerGstin": "23AAMCN2157L1Z5",
        "customerEmail": "dheerendra@navasanganakah.com",
        "customerPhone": "+919876543210",
        "leadStatus": "QUALIFIED",
        "invoicesCount": 3,
        "totalBilled": 150000.00,
        "totalPaid": 100000.00,
        "outstandingBalance": 50000.00,
        "createdAt": "2026-11-09T12:00:00.000Z"
      }
    ]
  }
}
```

---

### 2.10 Register / Upsert Customer (Unified CRM Contact - Rule 09)
`POST https://api.nasven.com/api/v1/books/customers`

Dedupe key: `email` (case-insensitive) first, then `phone`. A repeat POST for an existing customer updates that `crm_contacts` row (fills blank email/phone, merges `custom_fields`) and returns HTTP 201 with the same `id` — it never creates a second contact.

**Request Body:**
```json
{
  "name": "Vedic Research Foundation",
  "email": "accounts@vedicresearch.org",
  "phone": "+919876543210",
  "gstin": "23AAMCN2157L1Z5",
  "address": "Biaora, Rajgarh, MP",
  "institutionName": "Vedic Research Academy"
}
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "e30e1276-880c-4ad1-9134-8c6504a75051",
    "org_id": "00000000-0000-0000-0000-000000000001",
    "first_name": "Vedic",
    "last_name": "Research Foundation",
    "email": "accounts@vedicresearch.org",
    "phone": "+919876543210",
    "lead_status": "CONVERTED",
    "custom_fields": {
      "source": "BOOKS_DIRECT",
      "gstin": "23AAMCN2157L1Z5",
      "address": "Biaora, Rajgarh, MP",
      "institutionName": "Vedic Research Academy"
    }
  }
}
```

---

### 2.11 Plivo Payment Recovery: Send Reminder SMS
`POST https://api.nasven.com/api/v1/books/invoices/:id/send-reminder-sms`

**Request Body (Optional):**
```json
{
  "message": "Namaste Sir! Your pending dues of Rs. 50,000 for invoice INV-2026-0042 are ready for settlement. - NASVEN Books"
}
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Payment reminder SMS dispatched successfully via Plivo extension",
  "smsResult": {
    "messageId": "msg-plivo-89721",
    "status": "SENT"
  }
}
```

---

### 2.11 Plivo Payment Recovery: Two-Legged Bridge Call
`POST https://api.nasven.com/api/v1/books/invoices/:id/call-customer`

**Request Body (Optional):**
```json
{
  "agentPhone": "+919876543210",
  "greeting": "Connecting counselor with customer regarding invoice settlement."
}
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Two-legged bridge call initiated via Plivo extension",
  "callResult": {
    "callUuid": "call-uuid-8812739",
    "status": "INITIATED"
  }
}
```

---

### 2.12 GST GSTR-1 Summary Report
`GET https://api.nasven.com/api/v1/books/reports/gst?period=2026-11`

**Query Parameters:**
* `period` (optional): `YYYY-MM` (defaults to current month)

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "period": "2026-11",
    "totalInvoices": 12,
    "taxableTurnover": 450000.00,
    "totalCgst": 40500.00,
    "totalSgst": 40500.00,
    "totalIgst": 0.00,
    "totalTax": 81000.00,
    "grossTurnover": 531000.00
  }
}
```
