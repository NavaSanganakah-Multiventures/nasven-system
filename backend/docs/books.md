# Books (Financials & GST Invoicing) Documentation

**Module:** `/api/v1/books`  
**Brand:** NASVEN  
**RBAC Permissions:** `books:read`, `books:write`, `books:admin`

---

## 1. Compliance & Soft-Delete Protocol
* **Strict Foreign Key Rule:** Enforces `ON DELETE RESTRICT` on all ledger records.
* **Audit Trail Safety:** Financial records are NEVER physically dropped. Deletion updates `is_deleted = TRUE` and `deleted_at = CURRENT_TIMESTAMP`.

---

## 2. API Endpoints

### 2.1 List Invoices (`GET /api/v1/books/invoices`)

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/books/invoices \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```

---

### 2.2 Create GST Invoice (`POST /api/v1/books/invoices`)

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/books/invoices \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "Dheetantra Enterprise Solutions",
    "invoiceNumber": "INV-2026-0042",
    "items": [
      { "description": "Nasven Suite ERP License", "qty": 1, "unitPrice": 45000.00 },
      { "description": "Cloud Hosting & Support", "qty": 12, "unitPrice": 2500.00 }
    ],
    "status": "ISSUED"
  }'
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "inv_1729780300_44f",
    "orgId": "org_48ae92fc01",
    "invoiceNumber": "INV-2026-0042",
    "customerName": "Dheetantra Enterprise Solutions",
    "totalAmount": 75000.00,
    "taxAmount": 13500.00,
    "grandTotal": 88500.00,
    "status": "ISSUED",
    "isDeleted": false,
    "createdAt": "2026-10-24T17:15:00.000Z"
  }
}
```

---

### 2.3 Soft Delete Invoice (`DELETE /api/v1/books/invoices/:id`)

**cURL Request:**
```bash
curl -X DELETE https://api.nasven.com/api/v1/books/invoices/inv_1729780300_44f \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```
