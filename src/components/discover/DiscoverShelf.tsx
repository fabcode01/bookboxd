import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
    <section className="space-y-3.5">
      <div className="flex items-end justify-between gap-4 border-b border-[#262e3d]/70 pb-2.5">
        <div>
          <h2 className="font-serif-editorial text-xl font-semibold text-[#eef2f6] sm:text-[1.35rem]">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs text-[#697586]">{subtitle}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium text-[#9aa5b5] transition-colors hover:bg-[#1c222d] hover:text-[#10e072]"
            >
              Ver todos
            </button>
          )}
          <div className="hidden items-center gap-1 sm:flex">
            <button
              type="button"
              onClick={() => scrollByAmount(-1)}
              aria-label={`Rolar ${title} para esquerda`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#262e3d] bg-[#151a22] text-[#9aa5b5] transition-colors hover:border-[#344054] hover:text-[#eef2f6]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(1)}
              aria-label={`Rolar ${title} para direita`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#262e3d] bg-[#151a22] text-[#9aa5b5] transition-colors hover:border-[#344054] hover:text-[#eef2f6]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="no-scrollbar touch-scroll-x -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-4 sm:px-0 sm:[scrollbar-width:thin]"
      >
        {isLoading
          ? Array.from({ length: 7 }).map((_, idx) => (
              <div
                key={idx}
                className="w-[37vw] min-w-[132px] max-w-[160px] shrink-0 sm:w-40 lg:w-44"
              >
                <div className="skeleton-shimmer aspect-[2/3] w-full rounded-lg border border-[#262e3d]/50" />
                <div className="skeleton-shimmer mt-2.5 h-3.5 w-4/5 rounded" />
                <div className="skeleton-shimmer mt-1.5 h-3 w-1/2 rounded" />
              </div>
            ))
          : books.map((book) => (
              <div
                key={book.id}
                className="w-[37vw] min-w-[132px] max-w-[160px] shrink-0 snap-start sm:w-40 lg:w-44"
              >
                <BookCard
                  book={book}
                  userState={userBooks[book.id]}
                  onSelect={onSelectBook}
                />
              </div>
            ))}
      </div>
    </section>
  );
}
