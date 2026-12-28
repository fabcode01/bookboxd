export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="h-4.5 w-2 rounded-[3px] bg-[#6366f1]" />
        <span className="h-4.5 w-2 rounded-[3px] bg-[#f5b942]" />
        <span className="h-4.5 w-2 rounded-[3px] bg-[#f97316]" />
      </span>
      <span className="text-[1.15rem] font-extrabold tracking-[-0.03em] text-[#eef2f6]">
        Book<span className="text-[#6366f1]">boxd</span>
      </span>
    </span>
  );
}
