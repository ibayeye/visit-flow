export function BrandMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        fill="#171715"
      />
      <path
        d="M7.5 8.5L11.2 15.5L16.5 8.5"
        stroke="#F7F7F5"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16.5" cy="15.2" r="1.4" fill="#34D399" />
    </svg>
  );
}
