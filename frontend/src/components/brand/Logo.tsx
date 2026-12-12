/** The app mark: a squircle holding a day-progress ring with a check, like the planner's own task circle. */
export function LogoMark({ size = 64, className }: { size?: number | string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} role="img" aria-label="Tanish's Planner">
      <defs>
        <linearGradient id="lm-bg" x1="18" y1="0" x2="82" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffbe4d" />
          <stop offset="1" stopColor="#f2593b" />
        </linearGradient>
        <linearGradient id="lm-gloss" x1="0" y1="0" x2="0" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="23" fill="url(#lm-bg)" />
      <rect width="100" height="100" rx="23" fill="url(#lm-gloss)" />
      <circle cx="50" cy="50" r="25" fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="7" />
      <circle
        cx="50" cy="50" r="25" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round"
        strokeDasharray="113 157" transform="rotate(-90 50 50)"
      />
      <path d="M40 51.5l7.5 7.5L61.5 43" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
