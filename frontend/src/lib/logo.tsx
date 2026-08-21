interface CalendarMarkProps {
  size?: number;
  className?: string;
}

/** Shared brand mark — a rounded gradient badge with a minimal calendar glyph.
 * Used both as the in-app logo (Sidebar, AuthShell) and, via app/icon.tsx /
 * app/apple-icon.tsx, rasterized as the browser favicon / touch icon. */
export function CalendarMark({ size = 32, className }: CalendarMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id="calMarkGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#calMarkGrad)" />
      <rect x="10.8" y="3.6" width="2.6" height="5.4" rx="1.3" fill="#ffffff" fillOpacity="0.95" />
      <rect x="18.6" y="3.6" width="2.6" height="5.4" rx="1.3" fill="#ffffff" fillOpacity="0.95" />
      <rect x="6.5" y="7.5" width="19" height="18" rx="3.5" fill="#ffffff" />
      <path d="M6.5 11 a3.5 3.5 0 0 1 3.5 -3.5 h12 a3.5 3.5 0 0 1 3.5 3.5 v2.2 H6.5 Z" fill="#4338ca" />
      <circle cx="16" cy="19.3" r="2.9" fill="#f43f5e" />
    </svg>
  );
}
