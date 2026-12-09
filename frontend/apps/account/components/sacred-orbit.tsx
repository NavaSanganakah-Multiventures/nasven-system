/** Decorative Vedic-astronomical orbital crest representing NASVEN unified OIDC SSO. */
export function SacredOrbit({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 220"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Outer calibrated ecliptic ring */}
      <circle
        cx="110"
        cy="110"
        r="98"
        stroke="currentColor"
        strokeOpacity="0.16"
        strokeWidth="1"
        strokeDasharray="4 6"
        className="orbit-spin"
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
      />
      {/* Middle Nakshatra orbit */}
      <circle
        cx="110"
        cy="110"
        r="74"
        stroke="url(#nasven-gold-ring)"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeDasharray="18 8 3 8"
        className="orbit-spin-reverse"
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
      />
      {/* Inner rotated squares — Astadal geometry */}
      <rect
        x="62"
        y="62"
        width="96"
        height="96"
        rx="4"
        stroke="#fbbf24"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
      <rect
        x="62"
        y="62"
        width="96"
        height="96"
        rx="4"
        transform="rotate(45 110 110)"
        stroke="#34d399"
        strokeOpacity="0.24"
        strokeWidth="1"
      />
      {/* Inner sanctuary core */}
      <circle
        cx="110"
        cy="110"
        r="34"
        fill="#060b16"
        fillOpacity="0.9"
        stroke="url(#nasven-core-ring)"
        strokeWidth="1.5"
      />
      {/* Central Bindu & radial spokes */}
      <circle cx="110" cy="110" r="6" fill="#fbbf24" />
      <circle cx="110" cy="110" r="14" stroke="#fbbf24" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="110" cy="36" r="3" fill="#34d399" />
      <circle cx="184" cy="110" r="3" fill="#fbbf24" />
      <circle cx="110" cy="184" r="3" fill="#34d399" />
      <circle cx="36" cy="110" r="3" fill="#fbbf24" />

      <defs>
        <linearGradient id="nasven-gold-ring" x1="36" y1="36" x2="184" y2="184" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fbbf24" />
          <stop offset="1" stopColor="#34d399" />
        </linearGradient>
        <linearGradient id="nasven-core-ring" x1="76" y1="76" x2="144" y2="144" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fbbf24" stopOpacity="0.8" />
          <stop offset="1" stopColor="#10b981" stopOpacity="0.8" />
        </linearGradient>
      </defs>
    </svg>
  );
}
