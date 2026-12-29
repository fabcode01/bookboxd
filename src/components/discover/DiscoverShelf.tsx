import { useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Book, UserBookState } from '../../types/bookbox';
import { BookCard } from '../books/BookCard';

interface DiscoverShelfProps {
  title: string;
  subtitle?: string;
  books: Book[];
  userBooks: Record<string, UserBookState>;
  isLoading: boolean;
  onSelectBook: (book: Book) => void;
  onSeeAll?: () => void;
}

export function DiscoverShelf({
  title,
  subtitle,
  books,
  userBooks,
  isLoading,
  onSelectBook,
  onSeeAll,
}: DiscoverShelfProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.78, 320), behavior: 'smooth' });
  };

  if (!isLoading && books.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold leading-tight text-ink sm:text-[1.4rem]">{title}</h2>
          {subtitle && <p className="mt-1 text-[13px] text-ink-soft">{subtitle}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-accent-ink transition-colors hover:text-accent-2"
            >
              Ver todos
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollByAmount(-1)}
              aria-label={`Rolar ${title} para a esquerda`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(1)}
              aria-label={`Rolar ${title} para a direita`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="no-scrollbar touch-scroll-x -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0"
      >
        {isLoading
          ? Array.from({ length: 7 }).map((_, idx) => (
              <div
                key={idx}
                className="w-[37vw] min-w-[132px] max-w-[160px] shrink-0 sm:w-40 lg:w-[172px]"
              >
                <div className="skeleton-shimmer aspect-[2/3] w-full rounded-[4px]" />
                <div className="skeleton-shimmer mt-2.5 h-3.5 w-4/5 rounded" />
                <div className="skeleton-shimmer mt-2 h-3 w-1/2 rounded" />
              </div>
            ))
          : books.map((book) => (
              <div
                key={book.id}
                className="w-[37vw] min-w-[132px] max-w-[160px] shrink-0 snap-start sm:w-40 lg:w-[172px]"
              >
                <BookCard book={book} userState={userBooks[book.id]} onSelect={onSelectBook} />
              </div>
            ))}
      </div>
    </section>
  );
}
