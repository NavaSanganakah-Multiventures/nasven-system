import { ImageResponse } from 'next/og';

export const alt = 'NASVEN Jyotish — Vedic Astrology, Kundli, Panchang and Muhurat';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Site-wide social preview. Latin text is deliberate: the default OG font has
 * no Devanagari glyphs and would render empty boxes.
 */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          padding: '72px',
          background: 'linear-gradient(135deg, #0d1527 0%, #1a1206 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '64px',
              height: '64px',
              borderRadius: '18px',
              border: '2px solid rgba(251,191,36,0.45)',
              background: 'rgba(251,191,36,0.12)',
              color: '#fbbf24',
              fontSize: '32px',
              fontWeight: 700,
            }}
          >
            N
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: '30px', fontWeight: 700, color: '#fbbf24' }}>NASVEN Jyotish</div>
            <div style={{ fontSize: '20px', color: '#94a3b8' }}>Vedic Astrology · Drik Ganita</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '76px', fontWeight: 800, color: '#ffffff', lineHeight: 1.05 }}>
            Kundli · Panchang · Muhurat
          </div>
          <div style={{ fontSize: '34px', color: '#fcd34d' }}>
            Birth chart · Dasha · Ashtakavarga · Matchmaking
          </div>
          <div style={{ fontSize: '24px', color: '#94a3b8' }}>
            Classical Vedic calculations, free guest access
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '22px', color: '#64748b' }}>
          <span>astrology.nasven.com</span>
          <span>No login needed to calculate</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
