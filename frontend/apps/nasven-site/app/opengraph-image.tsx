import { ImageResponse } from 'next/og';

/**
 * Social-card image (startup-readiness audit 2026-12-13): the site declares
 * summary_large_image cards, so a real 1200x630 image is generated at the
 * edge instead of shipping a binary asset.
 */
// No explicit runtime: OpenNext rejects `runtime = 'edge'` on metadata
// routes ("app/opengraph-image/route cannot use the edge runtime").
export const alt = 'Nasven — Sovereign Vedic & Computational Systems';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #070b14 0%, #0a1628 60%, #111b33 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
          padding: '60px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: '-2px' }}>Nasven</div>
        <div style={{ marginTop: 24, fontSize: 36, color: '#67e8f9' }}>
          Sovereign Vedic & Computational Systems
        </div>
        <div style={{ marginTop: 28, fontSize: 24, color: '#94a3b8' }}>
          NavaSanganakah Multiventures (OPC) Private Limited · DPIIT { 'DIPP291795' }
        </div>
      </div>
    ),
    size
  );
}
