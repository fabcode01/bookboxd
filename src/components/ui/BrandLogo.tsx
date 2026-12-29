export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex select-none items-center gap-2.5 ${className}`}>
      <svg
        width="24"
        height="22"
        viewBox="0 0 24 22"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1.5" y="6" width="4.6" height="15" rx="1" className="fill-accent" />
        <rect x="7.7" y="2" width="5" height="19" rx="1" className="fill-ink" />
        <rect
          x="14.6"
          y="5.5"
          width="4.6"
          height="14"
          rx="1"
          className="fill-gold"
          transform="rotate(11 16.9 21)"
        />
      </svg>
      <span className="font-serif-editorial text-[1.3rem] font-semibold leading-none tracking-[-0.02em] text-ink">
        Book<span className="text-accent-ink">boxd</span>
      </span>
    </span>
  );
}
