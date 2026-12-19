/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Books organization resolution for Cowork: saved org first, then
 * auto-detection via the `organizations` endpoint — only when the token
 * sees exactly one organization, so multi-org users still choose
 * explicitly in Connectors. Split out of cowork-zoho.ts (Rule 12 limit).
 */

import { getZohoConnection } from './cowork-connectors';
import { pickArray, saveZohoOrgId, zohoBooksGetJson } from './cowork-zoho';

/** Pure picker: the single valid organization_id in a Zoho `organizations`
 *  payload, or null when there are zero / several / malformed entries. */
export function pickSingleZohoOrgId(data: Record<string, unknown> | null): string | null {
  const orgs = pickArray(data ?? {}, ['organizations', 'organization']);
  const ids = Array.from(
    new Set(
      orgs
        .map((o) => String(o.organization_id ?? o.id ?? '').trim())
        .filter((id) => /^\d{6,32}$/.test(id))
    )
  );
  return ids.length === 1 ? ids[0] : null;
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
