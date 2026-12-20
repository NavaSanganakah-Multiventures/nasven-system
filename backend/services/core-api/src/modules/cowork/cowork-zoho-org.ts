/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Books organization resolution for Cowork: saved org first, then
 * auto-detection via the `organizations` endpoint — only when the token
 * sees exactly one organization, so multi-org users still choose
 * explicitly in Connectors. Split out of cowork-zoho.ts (Rule 12 limit).
 */

import { getZohoConnection } from './cowork-connectors';
import { CoworkError } from './cowork.types';
import { pickArray, saveZohoOrgId, zohoBooksGetJson } from './cowork-zoho';

export interface ZohoOrgOption {
  id: string;
  name: string;
}

/** Pure parser: valid, de-duplicated organizations from a Zoho payload. */
export function parseZohoOrganizations(data: Record<string, unknown> | null): ZohoOrgOption[] {
  const orgs = pickArray(data ?? {}, ['organizations', 'organization']);
  const byId = new Map<string, ZohoOrgOption>();
  for (const o of orgs) {
    const id = String(o.organization_id ?? o.id ?? '').trim();
    if (!/^\d{6,32}$/.test(id) || byId.has(id)) continue;
    const name =
      String(o.organization_name ?? o.name ?? '').trim() || id;
    byId.set(id, { id, name });
    if (byId.size >= 50) break;
  }
  return Array.from(byId.values());
}

/** Pure picker: the single valid organization_id in a Zoho `organizations`
 *  payload, or null when there are zero / several / malformed entries. */
export function pickSingleZohoOrgId(data: Record<string, unknown> | null): string | null {
  const orgs = parseZohoOrganizations(data);
  return orgs.length === 1 ? orgs[0].id : null;
}

/** Saved org when present; otherwise auto-detects (and saves) a single-org
 *  token's organization. Never throws — callers fall back to guidance. */
export async function resolveZohoOrgId(userId: string): Promise<string | null> {
  try {
    const conn = await getZohoConnection(userId).catch(() => null);
    if (!conn || conn.status !== 'connected') return null;
    const saved = (conn.external_org_id || '').trim();
    if (/^\d{6,32}$/.test(saved)) return saved;
    const data = await zohoBooksGetJson(userId, 'organizations').catch(() => null);
    const orgId = pickSingleZohoOrgId(data);
    if (!orgId) return null;
    void saveZohoOrgId(userId, orgId, conn.id).catch(() => undefined);
    return orgId;
  } catch {
    return null;
  }
}

/** Organizations visible to the connected token (for the Connectors picker). */
export async function listZohoOrganizations(userId: string): Promise<ZohoOrgOption[]> {
  const conn = await getZohoConnection(userId).catch(() => null);
  if (!conn || conn.status !== 'connected' || !conn.access_token_encrypted) {
    throw new CoworkError(409, 'NOT_CONNECTED', 'ज़ोहो बुक्स जुड़ा नहीं है — पहले कनेक्ट करें');
  }
  const data = await zohoBooksGetJson(userId, 'organizations');
  return parseZohoOrganizations(data);
}
