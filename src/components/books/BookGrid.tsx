import { AlertCircle, BookMarked, RefreshCw } from 'lucide-react';
import type { Book, UserBookState } from '../../types/bookbox';
import { BookCard } from './BookCard';

interface BookGridProps {
  books: Book[];
  userBooks: Record<string, UserBookState>;
  isLoading: boolean;
  error: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  onSelectBook: (book: Book) => void;
  onRetry?: () => void;
}

export function BookGrid({
  books,
  userBooks,
  isLoading,
  error,
  emptyTitle = 'Nenhum livro encontrado',
  emptyDescription = 'Tente buscar por outro título, autor ou código ISBN.',
  onSelectBook,
  onRetry,
}: BookGridProps) {
  if (isLoading) {
    return (
      <div
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
        aria-busy="true"
        aria-label="Carregando livros"
      >
        {Array.from({ length: 12 }).map((_, idx) => (
          <div key={idx} className="flex flex-col">
            <div className="skeleton-shimmer aspect-[2/3] w-full rounded-lg border border-[#262e3d]/50" />
            <div className="skeleton-shimmer mt-2.5 h-3.5 w-4/5 rounded" />
            <div className="skeleton-shimmer mt-1.5 h-3 w-1/2 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#262e3d] bg-[#151a22] px-6 py-16 text-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-400">
          <AlertCircle className="h-6 w-6" />
        </span>
        <h3 className="mt-4 text-base font-semibold text-[#eef2f6]">
          Ops, algo deu errado
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-[#9aa5b5]">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#10e072] px-4 py-2 text-sm font-semibold text-[#08120c] transition-colors hover:bg-[#2cf088]"
          >
            <RefreshCw className="h-4 w-4" />
            Tentar novamente
          </button>
        )}
      </div>
    );
  }

  if (books.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#262e3d] bg-[#151a22]/60 px-6 py-16 text-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#1c222d] text-[#697586]">
          <BookMarked className="h-6 w-6" />
        </span>
        <h3 className="mt-4 text-base font-semibold text-[#eef2f6]">{emptyTitle}</h3>
        <p className="mt-1.5 max-w-md text-sm text-[#9aa5b5]">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {books.map((book) => (
        <BookCard
          key={book.id}
          book={book}
          userState={userBooks[book.id]}
          onSelect={onSelectBook}
        />
      ))}
    </div>
  );
}
