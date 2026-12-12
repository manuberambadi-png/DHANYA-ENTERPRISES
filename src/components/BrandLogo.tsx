interface BrandLogoProps {
  className?: string;
  tagline?: string;
  compact?: boolean;
}

export function BrandLogo({
  className = 'h-14 w-auto',
  tagline = 'Your Trusted Online Service',
  compact = false,
}: BrandLogoProps) {
  return (
    <svg
      viewBox={compact ? '0 0 360 92' : '0 0 390 100'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Dhanya Enterprises"
    >
      <defs>
        <linearGradient id="de-globe-grad" x1="68" y1="16" x2="108" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="52%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0A2463" />
        </linearGradient>
        <linearGradient id="de-ring-grad" x1="48" y1="54" x2="128" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EA580C" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient id="de-swoosh-navy" x1="100" y1="84" x2="352" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B3C8C" />
          <stop offset="100%" stopColor="#072257" />
        </linearGradient>
        <linearGradient id="de-swoosh-orange" x1="64" y1="92" x2="364" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="45%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      {/* Digital Pixel Sparks (Left of Laptop) */}
      <rect x="6" y="26" width="8" height="8" rx="1.2" fill="#F59E0B" />
      <rect x="17" y="21" width="6" height="6" rx="1" fill="#FBBF24" />
      <rect x="10" y="37" width="6" height="6" rx="1" fill="#EA580C" />
      <rect x="19" y="34" width="5" height="5" rx="0.8" fill="#0B3C8C" />
      <rect x="15" y="45" width="7" height="7" rx="1" fill="#1D4ED8" />

      {/* Laptop Screen Frame */}
      <rect
        x="30"
        y="10"
        width="102"
        height="62"
        rx="7"
        fill="#FFFFFF"
        stroke="#0B3C8C"
        strokeWidth="5"
      />
      {/* Laptop Base */}
      <path d="M18 75H144L137 83C135.5 84.6 133.5 85.5 131.2 85.5H30.8C28.5 85.5 26.5 84.6 25 83L18 75Z" fill="#0B3C8C" />
      <rect x="68" y="77.5" width="26" height="3" rx="1.5" fill="#93C5FD" />

      {/* Globe Inside Laptop */}
      <circle cx="81" cy="41" r="24" fill="url(#de-globe-grad)" />
      {/* Stylized Continent Highlight */}
      <path
        d="M72 20C78 18 88 19 94 24C90 29 86 31 81 31C76 31 74 36 78 39C82 42 80 48 75 50C69 51 64 46 63 39C62 31 66 23 72 20Z"
        fill="#FFFFFF"
        fillOpacity="0.88"
      />
      <path
        d="M92 35C97 36 101 42 99 48C97 53 91 56 86 55C88 49 87 42 92 35Z"
        fill="#FFFFFF"
        fillOpacity="0.72"
      />

      {/* Signature Orange Orbit Swoosh */}
      <path
        d="M46 47C52 57 74 58 95 49C113 41 122 29 116 21C114 18 109 17 104 18C111 20 113 28 105 36C96 46 72 52 56 46C49 43 46 38 48 33C44 37 43 43 46 47Z"
        fill="url(#de-ring-grad)"
      />

      {/* Brand Wordmark */}
      <text
        x="148"
        y="37"
        fill="#0B3C8C"
        fontFamily="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
        fontWeight="800"
        fontSize="31"
        letterSpacing="0.5"
      >
        DHANYA
      </text>
      <text
        x="148"
        y="65"
        fill="#EA4B0E"
        fontFamily="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
        fontWeight="800"
        fontSize="27.5"
        letterSpacing="0.3"
      >
        ENTERPRISES
      </text>

      {/* Navy Tagline Ribbon */}
      <path
        d="M138 76C198 70 286 70 356 72C338 82 288 85 138 85L138 76Z"
        fill="url(#de-swoosh-navy)"
      />
      <text
        x="246"
        y="81.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
        fontWeight="600"
        fontSize="10.5"
        letterSpacing="0.35"
      >
        {tagline}
      </text>

      {/* Signature Lower Orange Curved Swoosh */}
      <path
        d="M72 95C168 85 288 89 374 71C322 93 206 94 72 95Z"
        fill="url(#de-swoosh-orange)"
      />
    </svg>
  );
}
