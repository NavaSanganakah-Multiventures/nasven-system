/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Root Headless Backend Gateway Status
 * Strictly PURE BACKEND ONLY - Zero Frontend/UI Components.
 */

export const dynamic = 'force-dynamic';

export default function RootPage() {
  const metadata = {
    service: 'nasven-backend-core-api',
    brand: 'NASVEN',
    company: 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED',
    founder: 'Acharya Pandit Dheerendra Tripathi',
    cin: 'U62011MP2026OPC087708',
    status: 'OPERATIONAL',
    version: '1.0.0',
    databaseEngine: 'Pure PostgreSQL (Zero Vendor Lock-In)',
    migrationEngine: 'Enterprise Programmatic DDL Pipeline Active',
    suite: 'Nasven Suite (CRM, LMS/ERP, Books, Desk, Social, Calls, Marketing, AI, Jobs)',
    dpiit: {
      recognition: 'DPIIT STARTUP INDIA — RECOGNIZED',
      certificate: 'DIPP291795',
      issued: '2026-11-03',
      validUpto: '2036-10-15',
      industry: 'IT Services',
      sector: 'Product Development',
    },
    timestamp: new Date().toISOString(),
  };

  return (
    <pre style={{ margin: 0, padding: '24px', background: '#0a0a0a', color: '#00ff66', fontFamily: 'monospace', fontSize: '13px', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
      {JSON.stringify(metadata, null, 2)}
    </pre>
  );
}
