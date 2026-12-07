// X-Press Feeders brand marks. The logo mark evokes the customer's globe-and-
// circulating-arrows emblem; it inherits the brand orange via currentColor.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="X-Press Feeders" fill="none">
      {/* Globe */}
      <circle cx="32" cy="32" r="12.5" stroke="currentColor" strokeWidth="2.4" />
      <ellipse cx="32" cy="32" rx="5.2" ry="12.5" stroke="currentColor" strokeWidth="1.8" />
      <line x1="19.5" y1="32" x2="44.5" y2="32" stroke="currentColor" strokeWidth="1.8" />
      <line x1="32" y1="19.5" x2="32" y2="44.5" stroke="currentColor" strokeWidth="1.8" />
      {/* Four circulating feeder arrows arranged as a pinwheel */}
      <g fill="currentColor">
        {[0, 90, 180, 270].map((deg) => (
          <path
            key={deg}
            transform={`rotate(${deg} 32 32)`}
            d="M44 12.5 c6 1.6 10.4 6 12 12 l3.2 -1.2 -3.4 9.2 -8.7 -4.3 3.2 -1.2 c-1.2 -4 -4.1 -6.9 -8.1 -8.1 z"
          />
        ))}
      </g>
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`font-extrabold italic tracking-tight leading-none ${className ?? ''}`}>
      <span className="text-primary">X-PRESS</span>{' '}
      <span className="text-foreground/80 font-semibold not-italic tracking-[0.2em]">FEEDERS</span>
    </span>
  );
}
