/**
 * Regression test: transient/config FCM failures must never deactivate valid push tokens.
 */
import assert from 'node:assert/strict';
import { isPermanentFcmError } from '../services/core-api/src/modules/astrology/notifications.service';

// Permanent invalid/unregistered token responses -> deactivate.
assert.equal(
  isPermanentFcmError(
    404,
    JSON.stringify({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } })
  ),
  true,
  'UNREGISTERED detail deactivates'
);
assert.equal(
  isPermanentFcmError(
    404,
    JSON.stringify({ error: { status: 'NOT_FOUND', message: 'Requested entity was not found.' } })
  ),
  true,
  'NOT_FOUND entity deactivates'
);
assert.equal(
  isPermanentFcmError(
    400,
    JSON.stringify({ error: { status: 'INVALID_ARGUMENT', message: 'The registration token is not a valid FCM registration token' } })
  ),
  true,
  '400 invalid registration token deactivates'
);

// Transient / config / payload / auth errors -> keep token active.
assert.equal(
  isPermanentFcmError(404, '{"error":{"status":"NOT_FOUND"}}'),
  false,
  'bare NOT_FOUND without message or UNREGISTERED detail keeps token'
);
assert.equal(
  isPermanentFcmError(
    404,
    JSON.stringify({ error: { status: 'NOT_FOUND', message: 'Project nasven-typo not found' } })
  ),
  false,
  '404 wrong project must not deactivate tokens'
);
assert.equal(isPermanentFcmError(404, ''), false, 'empty 404 proxy error keeps token');
assert.equal(isPermanentFcmError(404, '<html>Not Found</html>'), false, 'HTML 404 keeps token');
assert.equal(
  isPermanentFcmError(
    400,
    JSON.stringify({ error: { status: 'INVALID_ARGUMENT', message: 'Invalid field in message.data' } })
  ),
  false,
  '400 payload bug must not deactivate'
);
assert.equal(isPermanentFcmError(401, '{"error":{"status":"UNAUTHENTICATED"}}'), false, '401 keeps token');
assert.equal(isPermanentFcmError(429, '{"error":{"status":"RESOURCE_EXHAUSTED"}}'), false, '429 keeps token');
assert.equal(isPermanentFcmError(500, '{"error":{"status":"INTERNAL"}}'), false, '500 keeps token');
assert.equal(isPermanentFcmError(503, '{"error":{"status":"UNAVAILABLE"}}'), false, '503 keeps token');
assert.equal(isPermanentFcmError(502, '<html>Bad Gateway</html>'), false, 'HTML 502 keeps token');
assert.equal(isPermanentFcmError(0, ''), false, 'network error keeps token');

console.log('FCM permanent-error classification: 14 passed, 0 failed');
