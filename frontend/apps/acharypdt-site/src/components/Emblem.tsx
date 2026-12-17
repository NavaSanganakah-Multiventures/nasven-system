import React from 'react';

export function Emblem({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="3" y="3" width="58" height="58" rx="8" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.65" />
      <path d="M3 3 61 61M61 3 3 61" stroke="currentColor" strokeWidth="0.9" opacity="0.35" />
      <path d="M32 3 61 32 32 61 3 32Z" fill="none" stroke="currentColor" strokeWidth="1.1" opacity="0.55" />
      <circle cx="32" cy="32" r="3.2" fill="currentColor" />
      <circle cx="32" cy="14" r="1.4" fill="currentColor" opacity="0.8" />
      <circle cx="50" cy="32" r="1.4" fill="currentColor" opacity="0.8" />
      <circle cx="32" cy="50" r="1.4" fill="currentColor" opacity="0.8" />
      <circle cx="14" cy="32" r="1.4" fill="currentColor" opacity="0.8" />
    </svg>
  );
}

const planets = [
  { x: 200, y: 82, label: 'ल' },
  { x: 112, y: 58, label: 'शु' },
  { x: 58, y: 112, label: 'बु' },
  { x: 78, y: 200, label: 'चं' },
  { x: 58, y: 288, label: 'मं' },
  { x: 112, y: 342, label: 'सू' },
  { x: 200, y: 322, label: 'गु' },
  { x: 288, y: 342, label: 'श' },
  { x: 342, y: 288, label: 'रा' },
  { x: 322, y: 200, label: 'के' },
  { x: 342, y: 112, label: 'म' },
  { x: 288, y: 58, label: 'च' },
];

export function KundliChart({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={className} role="img" aria-label="उदाहरण जन्म-कुंडली">
      <defs>
        <radialGradient id="kundli-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent-border)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--accent-border)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="200" cy="200" r="190" fill="url(#kundli-glow)" />

      <rect x="20" y="20" width="360" height="360" rx="6" fill="none" stroke="var(--accent-pressed)" strokeWidth="1.4" opacity="0.8" />
      <rect x="28" y="28" width="344" height="344" rx="4" fill="none" stroke="var(--accent)" strokeWidth="0.7" opacity="0.55" />
      <path d="M20 20 380 380M380 20 20 380" stroke="var(--accent-pressed)" strokeWidth="0.9" opacity="0.4" />
      <path d="M200 20 380 200 200 380 20 200Z" fill="none" stroke="var(--accent-pressed)" strokeWidth="1" opacity="0.55" />

      <circle cx="200" cy="200" r="34" fill="var(--background)" stroke="var(--accent)" strokeWidth="0.9" opacity="0.9" />
      <text x="200" y="212" textAnchor="middle" fontFamily="Tiro Devanagari Hindi, serif" fontSize="30" fill="var(--accent-pressed)">
        ॐ
      </text>

      {planets.map((planet) => (
        <g key={planet.label + planet.x}>
          <circle cx={planet.x} cy={planet.y} r="15" fill="var(--background)" stroke="var(--accent)" strokeWidth="0.6" opacity="0.95" />
          <text
            x={planet.x}
            y={planet.y + 4}
            textAnchor="middle"
            fontFamily="Mukta, sans-serif"
            fontSize="11"
            fontWeight="600"
            fill="var(--accent-pressed)"
          >
            {planet.label}
          </text>
        </g>
      ))}

      {[0, 90, 180, 270].map((angle) => (
        <circle
          key={angle}
          cx="200"
          cy="200"
          r="174"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="0.4"
          strokeDasharray="2 10"
          opacity="0.5"
          transform={`rotate(${angle} 200 200)`}
        />
      ))}
    </svg>
  );
}

export function OrbitMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeWidth="0.7" opacity="0.25" />
      <circle cx="100" cy="100" r="70" fill="none" stroke="currentColor" strokeWidth="0.7" opacity="0.3" strokeDasharray="3 7" />
      <circle cx="100" cy="100" r="48" fill="none" stroke="currentColor" strokeWidth="0.7" opacity="0.35" />
      <circle cx="100" cy="18" r="4" fill="currentColor" opacity="0.7" />
      <circle cx="170" cy="100" r="2.6" fill="currentColor" opacity="0.6" />
      <circle cx="100" cy="182" r="3.2" fill="currentColor" opacity="0.5" />
      <circle cx="30" cy="100" r="2" fill="currentColor" opacity="0.5" />
    </svg>
  );
}
