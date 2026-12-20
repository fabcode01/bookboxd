export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="h-4.5 w-2 rounded-[2px] bg-[#10e072]" />
        <span className="h-4.5 w-2 rounded-[2px] bg-[#eef2f6]" />
        <span className="h-4.5 w-2 rounded-[2px] bg-[#f5b942] -rotate-6 origin-bottom" />
      </span>
      <span className="text-[1.15rem] font-extrabold tracking-[-0.03em] text-[#eef2f6]">
        Book<span className="text-[#10e072]">boxd</span>
      </span>
    </span>
  );
}
