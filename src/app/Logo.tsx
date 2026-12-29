export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="7" fill="#c9f24d" />
      <path
        d="M10 10.5h4.5c5 0 2 11 7 11H22"
        fill="none"
        stroke="#1a2106"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="9.5" cy="10.5" r="3.3" fill="#1a2106" />
      <rect x="19.6" y="18.2" width="6.6" height="6.6" rx="1.8" fill="#1a2106" />
    </svg>
  );
}
