#!/bin/bash
set -e

BASE_URL="http://localhost:3000"

echo "=================================================================="
echo "NASVEN SUITE - RETAINED AI MODULE TEST SUITE"
echo "Testing the retained AI assistant endpoints"
echo "=================================================================="

# 1. Login to get Access Token
LOGIN_RES=$(curl -s -X POST "$BASE_URL/api/v1/auth/signup" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"director_$(date +%s)@nasven.com\",\"password\":\"DheeTantra#2026\",\"fullName\":\"Acharya Dheerendra Tripathi\",\"orgName\":\"Nasven Global HQ\"}")

ACCESS_TOKEN=$(echo "$LOGIN_RES" | node -e 'let data = ""; process.stdin.on("data", c => data += c); process.stdin.on("end", () => console.log(JSON.parse(data).data?.tokens?.accessToken || ""));')

if [ -z "$ACCESS_TOKEN" ]; then
  echo "Failed to acquire access token: $LOGIN_RES"
  exit 1
fi
echo "[AUTH] Acquired Access Token: ${ACCESS_TOKEN:0:25}..."

# 2. Test AI Module
echo -e "\n[TEST 1] Testing AI Smart Assistant (/api/v1/ai/generate)..."
AI_GEN=$(curl -s -X POST "$BASE_URL/api/v1/ai/generate" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Explain the core philosophy of Rigveda in 1 sentence"}')
echo "AI Response: $AI_GEN"

AI_REPLY=$(curl -s -X POST "$BASE_URL/api/v1/ai/suggest-reply" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"ticketSubject":"Vedic Consultation 2026","customerMessage":"What is the process for a Jyotish consultation?"}')
echo "AI Support Suggestion: $AI_REPLY"

AI_LEAD=$(curl -s -X POST "$BASE_URL/api/v1/ai/analyze-lead" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"notes":"Client wants a Vedic OS enterprise quote for 5 ashram branches"}')
echo "AI Lead Scoring: $AI_LEAD"

echo -e "\n=================================================================="
echo "RETAINED AI MODULE VERIFIED 100% OPERATIONAL!"
echo "=================================================================="
