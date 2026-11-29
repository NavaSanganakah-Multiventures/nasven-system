import { terms } from './terms';
import type { LegalDoc } from './types';

/** Every published legal document. Add a new import here when a page ships. */
export const LEGAL_DOCS: LegalDoc[] = [terms];

export const LEGAL_SLUGS: string[] = LEGAL_DOCS.map((doc) => doc.slug);

export function getLegalDoc(slug: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((doc) => doc.slug === slug);
}
