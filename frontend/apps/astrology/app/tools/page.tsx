import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';
import ToolsCatalogClient from '@/components/ToolsCatalogClient';

export const metadata: Metadata = buildPageMetadata({
  title: 'सम्पूर्ण वैदिक ज्योतिष उपकरण संग्रह (21+ Tools)',
  description:
    'जन्म कुंडली, षोडशवर्ग (D1-D60), अष्टकवर्ग, विम्शोत्तरी दशा, साढ़े साती, पंचांग, चौघड़िया, विवाह मुहूर्त व गुण मिलान उपकरण।',
  path: '/tools',
});

export default function ToolsPage() {
  return <ToolsCatalogClient />;
}
