/**
 * Stable per-browser device id for session device tagging (see #586).
 * Display/grouping only — never a credential: the server uses it to group
 * sessions in the logged-in devices list and to replace the previous
 * session when this browser signs in again.
 */
const DEVICE_ID_KEY = 'nasven_device_id';

export function getDeviceId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[A-Za-z0-9._:-]{8,128}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return null;
  }
}

export function deviceHeaders(): Record<string, string> {
  const deviceId = getDeviceId();
  return deviceId ? { 'X-Device-Id': deviceId, 'X-Client-Platform': 'web' } : {};
}
