import { useState } from 'react';
import { Star } from 'lucide-react';

interface StarRatingProps {
  value?: number;
  onChange?: (rating: number) => void;
  size?: 'sm' | 'md' | 'lg';
  readOnly?: boolean;
  showValue?: boolean;
}

const SIZE_MAP = {
  sm: 'h-3.5 w-3.5',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

export function StarRating({
  value = 0,
  onChange,
  size = 'md',
  readOnly = false,
  showValue = false,
}: StarRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const displayValue = hovered ?? value;
  const iconClass = SIZE_MAP[size];

  const renderStar = (starIndex: number) => {
    const fillRatio = Math.max(0, Math.min(1, displayValue - (starIndex - 1)));
    const isFull = fillRatio >= 1;
    const isHalf = fillRatio >= 0.5 && fillRatio < 1;

    return (
      <div key={starIndex} className="relative inline-flex items-center justify-center">
        {/* Base vazia */}
        <Star className={`${iconClass} text-[#2f394b]`} strokeWidth={1.75} />

        {/* Preenchimento (inteiro ou metade esquerda) */}
        {(isFull || isHalf) && (
          <span
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{ width: isFull ? '100%' : '50%' }}
          >
            <Star
              className={`${iconClass} fill-[#10e072] text-[#10e072]`}
              strokeWidth={1.75}
            />
          </span>
        )}

        {/* Zonas de clique/hover para 0.5 e 1.0 estrela */}
        {!readOnly && onChange && (
          <>
            <button
              type="button"
              aria-label={`Avaliar com ${starIndex - 0.5} estrelas`}
              onMouseEnter={() => setHovered(starIndex - 0.5)}
              onClick={() => onChange(starIndex - 0.5)}
              className="absolute -inset-y-1.5 left-0 w-1/2 cursor-pointer"
            />
            <button
              type="button"
              aria-label={`Avaliar com ${starIndex} estrelas`}
              onMouseEnter={() => setHovered(starIndex)}
              onClick={() => onChange(starIndex)}
              className="absolute -inset-y-1.5 right-0 w-1/2 cursor-pointer"
            />
          </>
        )}
      </div>
    );
  };

  return (
    <div
      className="inline-flex items-center gap-1"
      onMouseLeave={() => setHovered(null)}
    >
      {[1, 2, 3, 4, 5].map(renderStar)}
      {showValue && (
        <span className="ml-1.5 text-xs font-semibold tabular-nums text-[#9aa5b5]">
          {displayValue > 0 ? displayValue.toFixed(1) : 'Sem nota'}
        </span>
      )}
    </div>
  );
}
