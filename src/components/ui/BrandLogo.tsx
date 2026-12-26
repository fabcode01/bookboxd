export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span className="inline-flex items-end gap-[3px]" aria-hidden="true">
        <span className="h-5 w-[7px] rounded-[2px] bg-[#f2b84b]" />
        <span className="h-5 w-[7px] rounded-[2px] bg-[#f5f2e9]" />
        <span className="h-5 w-[7px] origin-bottom -rotate-6 rounded-[2px] bg-[#f2b84b]/45" />
      </span>
      <span className="text-[1.15rem] font-extrabold tracking-[-0.03em] text-[#f5f2e9]">
        Book<span className="text-[#f2b84b]">boxd</span>
      </span>
    </span>
  );
}
