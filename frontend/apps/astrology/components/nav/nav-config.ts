import { ASTROLOGY_TOOLS_CATALOG, type ToolCategory } from '@/lib/tools-catalog';

export const PRIMARY_LINKS = [
  { href: '/tools/astro', label: 'कुंडली' },
  { href: '/tools/panchang', label: 'पंचांग' },
  { href: '/tools/matchmaking', label: 'मिलान' },
  { href: '/tools/sadesati', label: 'साढ़े साती' },
  { href: '/consult', label: 'परामर्श' },
  { href: '/astrologers', label: 'ज्योतिषी' },
] as const;

export const NAV_GROUPS: ReadonlyArray<{ id: ToolCategory; title: string; blurb: string }> = [
  { id: 'kundli', title: 'कुंडली व वर्ग', blurb: 'जन्मपत्रिका, षोडशवर्ग, अष्टकवर्ग' },
  { id: 'dasha', title: 'दशा, योग व फलित', blurb: 'विम्शोत्तरी, योग, साढ़े साती' },
  { id: 'muhurat', title: 'पंचांग व मुहूर्त', blurb: 'तिथि, चौघड़िया, विवाह मुहूर्त' },
  { id: 'astro', title: 'खगोल, अंक व मिलान', blurb: 'गोचर, अंक ज्योतिष, मौसम' },
];

export const toolsByCategory = (id: ToolCategory) =>
  ASTROLOGY_TOOLS_CATALOG.filter((tool) => tool.category === id);
