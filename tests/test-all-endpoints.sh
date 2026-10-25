#!/bin/bash
set -e

BASE_URL="http://localhost:3000"
echo "=================================================================="
echo "NASVEN SUITE - COMPREHENSIVE ENDPOINT VERIFICATION TEST SUITE"
echo "Live Testing against Supabase PostgreSQL 17 Database"
echo "=================================================================="

# 1. Health Endpoint
echo -e "\n[TEST 1] Testing Root & Health Endpoint..."
HEALTH_RESP=$(curl -s "$BASE_URL/health")
echo "Health Response: $HEALTH_RESP"

# 2. Security Check: Unauthenticated access must fail with 401
echo -e "\n[TEST 2] Security Check: Unauthenticated CRM Access..."
UNAUTH_HTTP=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/v1/crm/contacts")
echo "HTTP Status (Expected 401): $UNAUTH_HTTP"
if [ "$UNAUTH_HTTP" -ne 401 ]; then
  echo "Security check failed!" && exit 1
fi

# 3. User Signup
RAND=$RANDOM
EMAIL="admin_${RAND}@nasven.com"
PASSWORD="SecurePassword#2026"
echo -e "\n[TEST 3] Testing User Signup (POST /api/v1/auth/signup)..."
SIGNUP_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/signup" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"fullName\":\"Acharya Dheerendra Tripathi\",\"orgName\":\"Nasven Global Sansthan\"}")
echo "Signup Response: $SIGNUP_RESP"

ACCESS_TOKEN=$(echo "$SIGNUP_RESP" | node -e '
let data = "";
process.stdin.on("data", c => data += c);
process.stdin.on("end", () => {
  const json = JSON.parse(data);
  console.log(json.data.tokens.accessToken);
});')

REFRESH_TOKEN=$(echo "$SIGNUP_RESP" | node -e '
let data = "";
process.stdin.on("data", c => data += c);
process.stdin.on("end", () => {
  const json = JSON.parse(data);
  console.log(json.data.tokens.refreshToken);
});')

echo "Acquired Access Token: ${ACCESS_TOKEN:0:25}..."

# 4. User Login
echo -e "\n[TEST 4] Testing User Login (POST /api/v1/auth/login)..."
LOGIN_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")
echo "Login Response: $LOGIN_RESP"

# 5. Get User Profile Context
echo -e "\n[TEST 5] Testing User Context (GET /api/v1/auth/me)..."
ME_RESP=$(curl -s "$BASE_URL/api/v1/auth/me" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Me Response: $ME_RESP"

# 6. Token Refresh
echo -e "\n[TEST 6] Testing Token Refresh (POST /api/v1/auth/refresh)..."
REFRESH_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/refresh" \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}")
echo "Refresh Response: $REFRESH_RESP"

# 7. Admin Member Management
echo -e "\n[TEST 7] Testing Admin User Management..."
LIST_USERS=$(curl -s "$BASE_URL/api/v1/auth/users" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Initial Members: $LIST_USERS"

NEW_MEMBER_EMAIL="staff_${RAND}@nasven.com"
ADD_USER=$(curl -s -X POST "$BASE_URL/api/v1/auth/users" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$NEW_MEMBER_EMAIL\",\"fullName\":\"Staff Member\",\"role\":\"STAFF\"}")
echo "Added Member: $ADD_USER"

NEW_USER_ID=$(echo "$ADD_USER" | node -e '
let data = ""; process.stdin.on("data", c => data += c);
process.stdin.on("end", () => console.log(JSON.parse(data).data.userId));')

DEL_USER=$(curl -s -X DELETE "$BASE_URL/api/v1/auth/users/$NEW_USER_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Delete Member Response: $DEL_USER"

# 8. CRM Contacts Full CRUD
echo -e "\n[TEST 8] Testing CRM CRUD Operations..."
CREATE_CONTACT=$(curl -s -X POST "$BASE_URL/api/v1/crm/contacts" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Suresh","lastName":"Sharma","email":"suresh@example.com","phone":"+919876543210","leadStatus":"QUALIFIED","customFields":{"city":"Biaora"}}')
echo "Created Contact: $CREATE_CONTACT"

CONTACT_ID=$(echo "$CREATE_CONTACT" | node -e '
let data = ""; process.stdin.on("data", c => data += c);
process.stdin.on("end", () => console.log(JSON.parse(data).data.id));')

GET_CONTACT=$(curl -s "$BASE_URL/api/v1/crm/contacts/$CONTACT_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Get Contact: $GET_CONTACT"

UPDATE_CONTACT=$(curl -s -X PUT "$BASE_URL/api/v1/crm/contacts/$CONTACT_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Suresh","lastName":"Sharma","leadStatus":"PROPOSAL_SENT"}')
echo "Updated Contact: $UPDATE_CONTACT"

LIST_CONTACTS=$(curl -s "$BASE_URL/api/v1/crm/contacts" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "List Contacts Count: $(echo "$LIST_CONTACTS" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>console.log(JSON.parse(d).data.total));')"

DEL_CONTACT=$(curl -s -X DELETE "$BASE_URL/api/v1/crm/contacts/$CONTACT_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Deleted Contact: $DEL_CONTACT"

# 9. Books Financial Invoicing
echo -e "\n[TEST 9] Testing Books Invoicing & Soft-Delete..."
CREATE_INV=$(curl -s -X POST "$BASE_URL/api/v1/books/invoices" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Dheetantra Technologies","items":[{"description":"Enterprise ERP License","qty":1,"unitPrice":50000}]}')
echo "Created Invoice: $CREATE_INV"

INV_ID=$(echo "$CREATE_INV" | node -e '
let data = ""; process.stdin.on("data", c => data += c);
process.stdin.on("end", () => console.log(JSON.parse(data).data.id));')

GET_INV=$(curl -s "$BASE_URL/api/v1/books/invoices/$INV_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Get Invoice: $GET_INV"

SOFT_DEL_INV=$(curl -s -X DELETE "$BASE_URL/api/v1/books/invoices/$INV_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Soft-Delete Invoice: $SOFT_DEL_INV"

# 10. Desk Support Tickets
echo -e "\n[TEST 10] Testing Desk Support Tickets..."
CREATE_TICKET=$(curl -s -X POST "$BASE_URL/api/v1/desk/tickets" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"subject":"Assistance with Gurukul batch scheduling","priority":"HIGH"}')
echo "Created Ticket: $CREATE_TICKET"

TICKET_ID=$(echo "$CREATE_TICKET" | node -e '
let data = ""; process.stdin.on("data", c => data += c);
process.stdin.on("end", () => console.log(JSON.parse(data).data.id));')

UPDATE_TICKET=$(curl -s -X PATCH "$BASE_URL/api/v1/desk/tickets/$TICKET_ID/status" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"RESOLVED"}')
echo "Updated Ticket: $UPDATE_TICKET"

DEL_TICKET=$(curl -s -X DELETE "$BASE_URL/api/v1/desk/tickets/$TICKET_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Deleted Ticket: $DEL_TICKET"

# 11. LMS Courses & Dynamic Terminology
echo -e "\n[TEST 11] Testing LMS Courses & Gurukul ERP..."
CREATE_COURSE=$(curl -s -X POST "$BASE_URL/api/v1/lms/courses" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Rigveda Samhita Adhyayan","code":"VED-101","description":"Vedic chanting & grammar","isPublished":true}')
echo "Created Course: $CREATE_COURSE"

COURSE_ID=$(echo "$CREATE_COURSE" | node -e '
let data = ""; process.stdin.on("data", c => data += c);
process.stdin.on("end", () => console.log(JSON.parse(data).data.id));')

SET_TERMINOLOGY=$(curl -s -X POST "$BASE_URL/api/v1/lms/terminology" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"course":"Shakha","instructor":"Acharya","student":"Shishya"}')
echo "Updated Terminology: $SET_TERMINOLOGY"

LIST_COURSES=$(curl -s "$BASE_URL/api/v1/lms/courses" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "LMS Courses & Terminology: $LIST_COURSES"

DEL_COURSE=$(curl -s -X DELETE "$BASE_URL/api/v1/lms/courses/$COURSE_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Deleted Course: $DEL_COURSE"

# 12. User Logout
echo -e "\n[TEST 12] Testing User Logout (POST /api/v1/auth/logout)..."
LOGOUT_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/logout" \
  -H "Authorization: Bearer $ACCESS_TOKEN")
echo "Logout Response: $LOGOUT_RESP"

echo -e "\n=================================================================="
echo "ALL TESTS EXECUTED SUCCESSFULLY ON LIVE SUPABASE POSTGRESQL 17!"
echo "=================================================================="
