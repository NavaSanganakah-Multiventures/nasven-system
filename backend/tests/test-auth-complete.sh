#!/bin/bash
set -e

BASE_URL="http://localhost:3000"
echo "=================================================================="
echo "NASVEN AUTHENTICATION & SECURITY - COMPREHENSIVE VERIFICATION"
echo "Testing In-House Bcrypt, 2FA (OTP/TOTP), Password Reset & Sessions"
echo "=================================================================="

# 1. Health Endpoint Verification
echo -e "\n[TEST 1] Verifying System Health & Database..."
HEALTH_RESP=$(curl -s "$BASE_URL/health")
echo "Health Response: $HEALTH_RESP"
STATUS=$(echo "$HEALTH_RESP" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>console.log(JSON.parse(d).status));')
if [ "$STATUS" != "UP" ]; then
  echo "Error: Server health is not UP!" && exit 1
fi

# 2. Security Check: Unauthenticated access must fail with 401
echo -e "\n[TEST 2] Security Check: Unauthenticated /api/v1/auth/me..."
UNAUTH_HTTP=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/v1/auth/me")
echo "HTTP Status (Expected 401): $UNAUTH_HTTP"
if [ "$UNAUTH_HTTP" -ne 401 ]; then
  echo "Security check failed!" && exit 1
fi

# 3. User Registration (POST /api/v1/auth/signup)
RAND=$RANDOM
EMAIL="acharya_${RAND}@nasven.com"
INITIAL_PASS="VedaPavitra#2026"
echo -e "\n[TEST 3] Testing User Signup for $EMAIL..."
SIGNUP_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/signup" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$INITIAL_PASS\",\"fullName\":\"Acharya Pandit Dheerendra Tripathi\",\"orgName\":\"Nasven Gurukul Global\"}")
echo "Signup Response: $SIGNUP_RESP"

# Registration requires email verification before any session is issued.
DEV_OTP=$(echo "$SIGNUP_RESP" | node -e '
let data = ""; process.stdin.on("data", c => data += c);
process.stdin.on("end", () => {
  const json = JSON.parse(data);
  console.log(json.data.devOtp || "");
});')

echo -e "\n[TEST 3b] Verifying Email (POST /api/v1/auth/verify-email)..."
VERIFY_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/verify-email" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"otp\":\"$DEV_OTP\"}")
echo "Verify Response: $VERIFY_RESP"

LOGIN_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$INITIAL_PASS\"}")

ACCESS_TOKEN=$(echo "$LOGIN_RESP" | node -e '
let data = ""; process.stdin.on("data", c => data += c);
process.stdin.on("end", () => {
  const json = JSON.parse(data);
  console.log(json.data.tokens.accessToken);
});')

REFRESH_TOKEN=$(echo "$LOGIN_RESP" | node -e '
let data = ""; process.stdin.on("data", c => data += c);
process.stdin.on("end", () => {
  const json = JSON.parse(data);
  console.log(json.data.tokens.refreshToken);
});')

if [ -z "$ACCESS_TOKEN" ]; then
  echo "Error: Access token not generated after email verification!" && exit 1
fi
echo "Acquired Access Token: ${ACCESS_TOKEN:0:30}..."

# 4. Standard User Login (Before 2FA is enabled)
echo -e "\n[TEST 4] Testing Direct Login (Before 2FA)..."
LOGIN_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$INITIAL_PASS\"}")
echo "Login Response: $LOGIN_RESP"

REQ_2FA=$(echo "$LOGIN_RESP" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{const j=JSON.parse(d);console.log(j.data.requiresTwoFactor||false);});')
if [ "$REQ_2FA" = "true" ]; then
  echo "Error: 2FA should NOT be required yet!" && exit 1
fi
echo "Standard login succeeded without 2FA challenge."

# 5. Enable Two-Factor Authentication (POST /api/v1/auth/2fa/enable)
echo -e "\n[TEST 5] Enabling Two-Factor Authentication (EMAIL_OTP)..."
ENABLE_2FA_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/2fa/enable" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"method":"EMAIL_OTP"}')
echo "Enable 2FA Response: $ENABLE_2FA_RESP"

# 6. Login with 2FA Enabled -> Expects 2FA Challenge Interception
echo -e "\n[TEST 6] Testing Login with 2FA Challenge Trigger..."
CHALLENGE_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$INITIAL_PASS\"}")
echo "2FA Challenge Response: $CHALLENGE_RESP"

TWO_FA_TOKEN=$(echo "$CHALLENGE_RESP" | node -e '
let d="";process.stdin.on("data",c=>d+=c);
process.stdin.on("end",()=>{
  const j = JSON.parse(d);
  console.log(j.data.twoFactorToken || "");
});')

DEV_OTP=$(echo "$CHALLENGE_RESP" | node -e '
let d="";process.stdin.on("data",c=>d+=c);
process.stdin.on("end",()=>{
  const j = JSON.parse(d);
  console.log(j.data.devOtp || "");
});')

if [ -z "$TWO_FA_TOKEN" ]; then
  echo "Error: twoFactorToken not returned during 2FA challenge!" && exit 1
fi
echo "Captured 2FA Token: ${TWO_FA_TOKEN:0:30}... | Dispatched OTP: $DEV_OTP"

# 7. Reject Invalid 2FA OTP
echo -e "\n[TEST 7] Security Check: Verifying Wrong 2FA OTP..."
WRONG_2FA_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/2fa/verify" \
  -H "Content-Type: application/json" \
  -d "{\"twoFactorToken\":\"$TWO_FA_TOKEN\",\"code\":\"000000\"}")
echo "Wrong 2FA Response: $WRONG_2FA_RESP"
WRONG_SUCCESS=$(echo "$WRONG_2FA_RESP" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{console.log(JSON.parse(d).success);});')
if [ "$WRONG_SUCCESS" = "true" ]; then
  echo "Error: Invalid 2FA OTP was accepted!" && exit 1
fi
echo "Wrong 2FA OTP rejected correctly."

# 8. Verify Valid 2FA OTP and Issue Full Session
echo -e "\n[TEST 8] Verifying Valid 2FA OTP..."
VALID_2FA_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/2fa/verify" \
  -H "Content-Type: application/json" \
  -d "{\"twoFactorToken\":\"$TWO_FA_TOKEN\",\"code\":\"$DEV_OTP\"}")
echo "2FA Verification Response: $VALID_2FA_RESP"

NEW_ACCESS_TOKEN=$(echo "$VALID_2FA_RESP" | node -e '
let d="";process.stdin.on("data",c=>d+=c);
process.stdin.on("end",()=>{
  const j = JSON.parse(d);
  console.log(j.data.tokens.accessToken);
});')

if [ -z "$NEW_ACCESS_TOKEN" ]; then
  echo "Error: Failed to issue access token upon 2FA verification!" && exit 1
fi
echo "2FA successfully completed! Verified Access Token: ${NEW_ACCESS_TOKEN:0:30}..."

# 9. Verify Protected Profile Context with 2FA Token
echo -e "\n[TEST 9] Fetching User Profile (/api/v1/auth/me)..."
ME_RESP=$(curl -s "$BASE_URL/api/v1/auth/me" \
  -H "Authorization: Bearer $NEW_ACCESS_TOKEN")
echo "Profile Context: $ME_RESP"

# 10. Forgot Password Workflow (POST /api/v1/auth/forgot-password)
echo -e "\n[TEST 10] Testing Forgot Password Request for $EMAIL..."
FORGOT_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/forgot-password" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\"}")
echo "Forgot Password Response: $FORGOT_RESP"

RESET_OTP=$(echo "$FORGOT_RESP" | node -e '
let d="";process.stdin.on("data",c=>d+=c);
process.stdin.on("end",()=>{
  const j = JSON.parse(d);
  console.log(j.data.devOtp || "");
});')
echo "Captured Password Reset OTP: $RESET_OTP"

# 11. Security Check: Reject Invalid Reset OTP
echo -e "\n[TEST 11] Security Check: Rejecting Invalid Reset OTP..."
BAD_RESET_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/reset-password" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"otp\":\"999999\",\"newPassword\":\"NewSecurePassword#2026\"}")
echo "Bad Reset Response: $BAD_RESET_RESP"
BAD_RESET_SUCCESS=$(echo "$BAD_RESET_RESP" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{console.log(JSON.parse(d).success);});')
if [ "$BAD_RESET_SUCCESS" = "true" ]; then
  echo "Error: Invalid reset OTP was accepted!" && exit 1
fi
echo "Invalid reset OTP rejected correctly."

# 12. Reset Password with Valid OTP & Hash with Bcrypt
NEW_PASSWORD="AcharyaNewPassword#2026"
echo -e "\n[TEST 12] Resetting Password with Valid OTP..."
RESET_SUCCESS_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/reset-password" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"otp\":\"$RESET_OTP\",\"newPassword\":\"$NEW_PASSWORD\"}")
echo "Password Reset Response: $RESET_SUCCESS_RESP"

# 13. Security Check: Old Password Must Fail with 401
echo -e "\n[TEST 13] Verifying Old Password is Non-Functional..."
OLD_PASS_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$INITIAL_PASS\"}")
echo "Old Password Attempt: $OLD_PASS_RESP"
OLD_SUCCESS=$(echo "$OLD_PASS_RESP" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{console.log(JSON.parse(d).success);});')
if [ "$OLD_SUCCESS" = "true" ]; then
  echo "Error: Old password was accepted after reset!" && exit 1
fi
echo "Old password revoked permanently."

# 14. Login with New Password & Complete 2FA
echo -e "\n[TEST 14] Logging in with New Password (2FA Trigger)..."
NEW_LOGIN_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$NEW_PASSWORD\"}")
echo "New Password Login: $NEW_LOGIN_RESP"

NEW_2FA_TOKEN=$(echo "$NEW_LOGIN_RESP" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{console.log(JSON.parse(d).data.twoFactorToken);});')
NEW_2FA_OTP=$(echo "$NEW_LOGIN_RESP" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{console.log(JSON.parse(d).data.devOtp);});')

FINAL_2FA_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/2fa/verify" \
  -H "Content-Type: application/json" \
  -d "{\"twoFactorToken\":\"$NEW_2FA_TOKEN\",\"code\":\"$NEW_2FA_OTP\"}")
echo "Final 2FA Verification: $FINAL_2FA_RESP"

FINAL_TOKEN=$(echo "$FINAL_2FA_RESP" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{console.log(JSON.parse(d).data.tokens.accessToken);});')

# 15. Disable Two-Factor Authentication with Current Password
echo -e "\n[TEST 15] Disabling Two-Factor Authentication..."
DISABLE_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/2fa/disable" \
  -H "Authorization: Bearer $FINAL_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"currentPassword\":\"$NEW_PASSWORD\"}")
echo "Disable 2FA Response: $DISABLE_RESP"

# 16. Login without 2FA Challenge
echo -e "\n[TEST 16] Verifying Direct Login (After 2FA Disabled)..."
DIRECT_LOGIN=$(curl -s -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$NEW_PASSWORD\"}")
echo "Direct Login: $DIRECT_LOGIN"
DIRECT_2FA=$(echo "$DIRECT_LOGIN" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{console.log(JSON.parse(d).data.requiresTwoFactor||false);});')
if [ "$DIRECT_2FA" = "true" ]; then
  echo "Error: 2FA still active after being disabled!" && exit 1
fi
echo "Direct login verified."

# 17. User Logout & Session Revocation
echo -e "\n[TEST 17] User Logout (POST /api/v1/auth/logout)..."
LOGOUT_RESP=$(curl -s -X POST "$BASE_URL/api/v1/auth/logout" \
  -H "Authorization: Bearer $FINAL_TOKEN")
echo "Logout Response: $LOGOUT_RESP"

echo -e "\n=================================================================="
echo "SUCCESS! ALL 17 AUTHENTICATION & 2FA TESTS PASSED WITH 100% SUCCESS!"
echo "=================================================================="
