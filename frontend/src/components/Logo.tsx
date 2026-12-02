/** The wordmark. An inline SVG so it is crisp and needs no asset request. */
export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="h-9 w-9" role="img" aria-label="BiteBasket">
        <rect width="32" height="32" rx="9" fill="#E8793E" />
        <path
          d="M7.5 12.5h17l-1.7 10.8a2.2 2.2 0 0 1-2.2 1.9h-9.2a2.2 2.2 0 0 1-2.2-1.9L7.5 12.5z"
          fill="#FFFDF8"
        />
        <path
          d="M11.6 12.5c0-3.2 2-5.4 4.4-5.4s4.4 2.2 4.4 5.4"
          stroke="#FFFDF8"
          strokeWidth="2.1"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="16" cy="18.4" r="2.6" fill="#507A58" />
      </svg>
      {!compact ? (
        <span className="font-display text-lg font-bold tracking-tight text-ink">
          Bite<span className="text-carrot">Basket</span>
        </span>
      ) : null}
    </span>
  )
}
