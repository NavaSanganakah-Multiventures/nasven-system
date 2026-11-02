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
* `q` (optional): Case-insensitive search on `customer_name` or `invoice_number`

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
        "customer_name": "Dheetantra Enterprise Solutions",
        "customer_gstin": "23AAMCN2157L1Z5",
        "customer_email": "billing@dheetantra.com",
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
    "customer_name": "Dheetantra Enterprise Solutions",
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
  "customerName": "Dheetantra Enterprise Solutions",
  "invoiceNumber": "INV-2026-0042",
  "customerGstin": "23AAMCN2157L1Z5",
  "customerEmail": "billing@dheetantra.com",
  "customerPhone": "+919876543210",
  "billingAddress": "Indore, MP",
  "dueDate": "2026-11-20",
  "status": "ISSUED",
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
    "customer_name": "Dheetantra Enterprise Solutions",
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
