/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Catalyst AI adapter. The provider name 'catalyst' is served by the
 * QuickML LLM client (default OFF, fail-closed, ledger-capped).
 */

import { QuickMlAdapter } from './quickml.adapter';

export { QUICKML_NOT_CONFIGURED as CATALYST_NOT_CONFIGURED } from './quickml.adapter';

export class CatalystAiAdapter extends QuickMlAdapter {}
