export function CivicCrest({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#0A1E3D" />
      <rect
        x="3.5"
        y="3.5"
        width="57"
        height="57"
        rx="10.5"
        stroke="#F59E0B"
        strokeWidth="1.5"
        strokeOpacity="0.55"
      />
      <circle cx="32" cy="14" r="2.2" fill="#F59E0B" />
      <path d="M17 24L32 16.5L47 24V27.5H17V24Z" fill="#F59E0B" />
      <rect x="20.5" y="30" width="4.2" height="14.5" rx="1" fill="#FFFFFF" />
      <rect x="29.9" y="30" width="4.2" height="14.5" rx="1" fill="#FFFFFF" />
      <rect x="39.3" y="30" width="4.2" height="14.5" rx="1" fill="#FFFFFF" />
      <rect x="16" y="46.5" width="32" height="3.2" rx="1.5" fill="#93C5FD" />
      <rect x="19" y="51.2" width="26" height="1.8" rx="0.9" fill="#F59E0B" fillOpacity="0.8" />
    </svg>
  );
}
