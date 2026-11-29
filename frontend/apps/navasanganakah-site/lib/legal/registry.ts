import { terms } from './terms';
import { privacy } from './privacy';
import { refund } from './refund';
import { shipping } from './shipping';
import { contact } from './contact';
import { appPrivacy } from './app-privacy';
import type { LegalDoc } from './types';

/** Every published legal document, in the order they are listed on a page. */
export const LEGAL_DOCS: LegalDoc[] = [terms, privacy, appPrivacy, refund, shipping, contact];

export const LEGAL_SLUGS: string[] = LEGAL_DOCS.map((doc) => doc.slug);

export function getLegalDoc(slug: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((doc) => doc.slug === slug);
}
