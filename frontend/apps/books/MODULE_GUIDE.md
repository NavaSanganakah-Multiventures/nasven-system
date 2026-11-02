# Books & Invoicing — AI Module Guide

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Scope:** `frontend/apps/books`  
**Package:** `@nasven/books`  
**Backend API Specification:** `backend/docs/books.md` (`/api/v1/books/*`)  
**Local port:** `3103`

---

## 1. Module Overview

NASVEN Books is the organization-isolated GST invoicing and receivables ledger.
The interface is built against the live Core API and never renders mock, demo or
fallback invoice data. Empty, loading and error states are driven by real API
responses.

Screens:

- `/login` — real NASVEN sign-in with two-factor challenge support.
- `/` — financial overview: receivable position, KPIs, monthly billing chart,
  ageing panel, recent invoices and customer concentration.
- `/invoices` — searchable, filterable, sortable invoice register with paginated
  results and CSV export of the loaded records.
- `/invoices/new` — create invoice with dynamic line items and server-computed GST.
- `/invoices/[id]` — live record detail, printable A4 GST document, metadata and
  soft-delete confirmation.
- `/receivables` — outstanding ledger with ageing buckets, customer exposure and
  oldest-first open invoice table.

Derived values (ageing, monthly series, collection rate, customer totals) are
computed in the browser from the invoice list returned by the API. No analytics
endpoint is invented.

---

## 2. API Contract Actually Consumed

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Email/password sign-in or 2FA challenge |
| `POST` | `/api/v1/auth/2fa/verify` | Verify the 2FA code and receive tokens |
| `POST` | `/api/v1/auth/refresh` | Refresh the access token |
| `GET` | `/api/v1/auth/me` | Restore and validate the browser session |
| `POST` | `/api/v1/auth/logout` | Server-side logout, local cleanup always follows |
| `GET` | `/health` | Core API status indicator |
| `GET` | `/api/v1/books/invoices` | List invoices for the active organization |
| `GET` | `/api/v1/books/invoices/:id` | Fetch a single invoice |
| `POST` | `/api/v1/books/invoices` | Create an invoice (`201 Created`) |
| `DELETE` | `/api/v1/books/invoices/:id` | Soft-delete an invoice |

Contract rules:

- `POST /books/invoices` accepts `customerName`, optional `invoiceNumber`,
  `status` and `items[]` (`description`, `qty`, `unitPrice`).
- The backend computes `tax_amount = total_amount * 0.18`; the UI never treats
  client-side totals as authoritative.
- `total_amount` and `tax_amount` may arrive as strings; always read them through
  `toNumber()` / `grandTotal()`.
- `line_items` may be a parsed array or a JSON string; use `parseLineItems()`.
  It also normalizes historical `item` / `rate` keys to `description` / `unitPrice`.
- Statuses are `DRAFT`, `ISSUED`, `PAID`, `CANCELLED`.
- Delete is soft: the row is retained with `is_deleted = true` and `deleted_at`.
  There is no physical-delete endpoint.
- The list response is `{ success: true, data: { total, invoices } }`; single-record
  responses return the invoice object in `data`.

---

## 3. Authentication & Session

- Access and refresh tokens are stored under
  `nasven_books_access_token` and `nasven_books_refresh_token` in `localStorage`.
- A `401` from the Core API triggers a single refresh attempt, then the original
  request is replayed. If refresh fails, the local session is cleared.
- `GET /auth/me` restores the profile on page load. The UI never trusts decoded
  token contents for authorization decisions.
- The 2FA challenge response (`requiresTwoFactor`, `twoFactorToken`, `method`,
  `expiresIn`, optional `devOtp`) is handled by the login screen.
- Invoice creation requires `OWNER`, `ADMIN` or `MANAGER`; deletion requires
  `OWNER` or `ADMIN`. The API remains the enforcement point.

---

## 4. Structure

```text
app/                  routes, root layout, global design tokens
components/ui/        buttons, cards, fields, modal, badges, skeletons
components/dashboard/ overview widgets
components/invoices/  register, creation, printable document, delete flow
components/receivables/ ageing, exposure and open-invoice views
lib/api.ts            typed Core API client, refresh and session storage
lib/auth-context.tsx  session restore, login, 2FA, logout
lib/invoices-context.tsx live invoice state, create/delete/refresh
lib/analytics.ts      derived metrics, ageing and customer summaries
lib/format.ts         INR/date formatting, amount-in-words, CSV helper
lib/constants.ts      corporate details, status metadata, GST rate
```

---

## 5. Design System

- Direction: **Midnight Ledger** — dark ink navy surfaces, brass accents, emerald
  paid status, serif display headings and hairline glass cards.
- Tailwind CSS v4 tokens live in `app/globals.css`; do not introduce raw brand
  colors elsewhere without adding a token.
- `.surface`, `.print-sheet`, `.ledger-lines`, `.tabular` and the animation
  utilities are the shared primitives.
- The invoice document uses `.print-sheet` and the `@media print` A4 rules. The
  app chrome is marked `print-hide`, so printing yields the invoice only.

---

## 6. Environment & Commands

`NEXT_PUBLIC_CORE_API_URL` is the only public configuration. When unset, the
client resolves `http://localhost:3000` on localhost and
`https://api.nasven.com` everywhere else.

```bash
npm install
npm run dev        # http://localhost:3103
npm run typecheck
npm run lint
npm run build
npm run start
```

The app uses Next.js standalone output. Deploy behind the NASVEN edge with the
public API URL injected at build time.

---

## 7. AI Guardrails (Strict Isolation)

1. Operate strictly inside `frontend/apps/books/`. Never modify adjacent apps,
   shared packages, backend code or infrastructure from this module.
2. Never add mock, sample, demo or fallback invoice records. Missing data must
   render an honest empty or error state.
3. Do not invent endpoints, fields, GST rates or corporate identifiers. Mirror
   `backend/docs/books.md` and the Books controller before changing the client.
4. Keep TypeScript strict, ESLint clean and source files under 250 lines.
5. Use a feature branch and pull request; never commit directly to `main`.
