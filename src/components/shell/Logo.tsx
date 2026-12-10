export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id="kg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b7cff" />
          <stop offset="0.5" stopColor="#ec6bc9" />
          <stop offset="1" stopColor="#ff9e5e" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#kg)" />
      <path d="M13 10.5v19M13 20l10-9.5M17 16.5l9 13" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="29" cy="11.5" r="2.4" fill="#fff" />
    </svg>
  );
}
