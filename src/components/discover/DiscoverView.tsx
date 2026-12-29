import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Bookmark, BookOpen, Check, Search, Star, X } from 'lucide-react';
import type { Book, ReadingStatus, UserBookState } from '../../types/bookbox';
import {
  DISCOVER_SHELVES,
  fetchDiscoverShelf,
  searchBooks,
  type DiscoverShelfSpec,
} from '../../services/googleBooks';
import { BookGrid } from '../books/BookGrid';
import { DiscoverShelf } from './DiscoverShelf';

interface DiscoverViewProps {
  searchQuery: string;
  rawSearchInput?: string;
  onSearchChange?: (val: string) => void;
  onSearchSubmit?: (val: string) => void;
  userBooks: Record<string, UserBookState>;
  onSelectBook: (book: Book) => void;
  onSetStatus: (book: Book, status: ReadingStatus) => void;
}

const FILTER_CHIPS: Array<{ id: string; label: string; shelf?: DiscoverShelfSpec }> = [
  { id: 'featured', label: 'Todos' },
  ...DISCOVER_SHELVES.map((shelf) => ({
    id: shelf.id,
    label: shelf.categoryLabel ?? shelf.title,
    shelf,
  })),
];

const STATUS_LABEL: Record<ReadingStatus, string> = {
  want_to_read: 'Na lista Quero ler',
  reading: 'Lendo agora',
  read: 'Lido',
};

const STATUS_ICON = {
  want_to_read: Bookmark,
  reading: BookOpen,
  read: Check,
} as const;

export function DiscoverView({
  searchQuery,
  rawSearchInput,
  onSearchChange,
  onSearchSubmit,
  userBooks,
  onSelectBook,
  onSetStatus,
}: DiscoverViewProps) {
  const [activeChipId, setActiveChipId] = useState<string>('featured');
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const mobileSearchRef = useRef<HTMLInputElement>(null);

  // Estado das prateleiras (modo Destaques)
  const [shelvesData, setShelvesData] = useState<Record<string, Book[]>>({});
  const [shelvesLoading, setShelvesLoading] = useState<Record<string, boolean>>({});

  // Estado do grid (busca ou filtro de categoria)
  const [gridBooks, setGridBooks] = useState<Book[]>([]);
  const [gridTotal, setGridTotal] = useState(0);
  const [gridLoading, setGridLoading] = useState(false);
  const [gridError, setGridError] = useState<string | null>(null);

  const trimmedQuery = searchQuery.trim();
  const isSearchMode = Boolean(trimmedQuery);
  const activeShelf = DISCOVER_SHELVES.find((s) => s.id === activeChipId);

  useEffect(() => {
    const controller = new AbortController();

    DISCOVER_SHELVES.forEach((shelf) => {
      if (shelvesData[shelf.id]?.length) return;
      setShelvesLoading((prev) => ({ ...prev, [shelf.id]: true }));
      void fetchDiscoverShelf(shelf, { limit: 14, signal: controller.signal })
        .then((res) => {
          setShelvesData((prev) => ({ ...prev, [shelf.id]: res.books }));
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setShelvesData((prev) => ({ ...prev, [shelf.id]: [] }));
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setShelvesLoading((prev) => ({ ...prev, [shelf.id]: false }));
          }
        });
    });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadGrid = useCallback(
    async (signal?: AbortSignal) => {
      if (!isSearchMode && !activeShelf) return;
      setGridLoading(true);
      setGridError(null);
      try {
        const result = isSearchMode
          ? await searchBooks(trimmedQuery, {
              maxResults: 24,
              signal,
              preferPortuguese: true,
            })
          : await fetchDiscoverShelf(activeShelf!, { limit: 24, signal });
        setGridBooks(result.books);
        setGridTotal(result.totalItems);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setGridError(
          err instanceof Error
            ? err.message
            : 'Erro ao buscar livros. Tente novamente em instantes.'
        );
        setGridBooks([]);
      } finally {
        if (!signal?.aborted) {
          setGridLoading(false);
        }
      }
    },
    [isSearchMode, trimmedQuery, activeShelf]
  );

  useEffect(() => {
    if (!isSearchMode && activeChipId === 'featured') return;
    const controller = new AbortController();
    void loadGrid(controller.signal);
    return () => controller.abort();
  }, [isSearchMode, activeChipId, loadGrid]);

  const trendingBooks = shelvesData.trending ?? [];
  const spotlightPool = trendingBooks.slice(0, 4);
  const spotlightBook = spotlightPool[spotlightIndex] ?? spotlightPool[0];
  const spotlightState = spotlightBook ? userBooks[spotlightBook.id] : undefined;
  const spotlightRating = spotlightState?.rating ?? spotlightBook?.averageRating;
  const spotlightStatus = spotlightState?.status;
  const SpotlightStatusIcon = spotlightStatus ? STATUS_ICON[spotlightStatus] : null;

  const inputValue = rawSearchInput ?? searchQuery;

  const blurMobileSearch = () => {
    mobileSearchRef.current?.blur();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="space-y-4">
        <div>
          <p className="eyebrow">Catálogo</p>
          <h1 className="mt-1 text-[2rem] font-semibold leading-none text-ink sm:text-[2.5rem]">
            Descobrir
          </h1>
          <p className="mt-2 text-sm text-ink-soft">Explore novos mundos.</p>
        </div>

        {onSearchChange && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit?.(inputValue);
              blurMobileSearch();
            }}
            action="."
            className="relative lg:hidden"
            role="search"
          >
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-ink-faint"
              aria-hidden="true"
            />
            <input
              ref={mobileSearchRef}
              type="search"
              enterKeyHint="search"
              inputMode="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={inputValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar livros, autores..."
              aria-label="Buscar livros, autores ou ISBN"
              className="input-field h-11 rounded-xl pl-10 pr-11 text-[15px] [&::-webkit-search-cancel-button]:hidden"
            />
            <button type="submit" className="sr-only" tabIndex={-1}>
              Buscar
            </button>
            {inputValue && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onSearchSubmit?.('');
                  blurMobileSearch();
                }}
                aria-label="Limpar busca"
                className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-soft hover:bg-surface-2 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </form>
        )}
      </header>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div
          className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
          role="group"
          aria-label="Filtrar por categoria"
        >
          {FILTER_CHIPS.map((chip) => {
            const isSelected = !isSearchMode && activeChipId === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveChipId(chip.id)}
                className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  isSelected
                    ? 'border-accent bg-accent text-accent-fg'
                    : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {(isSearchMode || activeShelf) && !gridLoading && !gridError && gridBooks.length > 0 && (
          <p className="shrink-0 text-xs tabular-nums text-ink-faint">
            {gridTotal > gridBooks.length
              ? `${gridBooks.length} de ${gridTotal.toLocaleString('pt-BR')} livros`
              : `${gridBooks.length} livros`}
          </p>
        )}
      </div>

      {isSearchMode || activeChipId !== 'featured' ? (
        <div className="space-y-5">
          <div>
            <p className="eyebrow">{isSearchMode ? 'Busca no catálogo' : 'Categoria'}</p>
            <h2 className="mt-1 text-2xl font-semibold text-ink sm:text-[1.75rem]">
              {isSearchMode ? (
                <>
                  Resultados para <span className="text-accent-ink">“{trimmedQuery}”</span>
                </>
              ) : (
                activeShelf?.title
              )}
            </h2>
            {!isSearchMode && activeShelf?.subtitle && (
              <p className="mt-1 text-sm text-ink-soft">{activeShelf.subtitle}</p>
            )}
          </div>

          <BookGrid
            books={gridBooks}
            userBooks={userBooks}
            isLoading={gridLoading}
            error={gridError}
            onSelectBook={onSelectBook}
            onRetry={() => void loadGrid()}
          />
        </div>
      ) : (
        <div className="space-y-11">
          {spotlightBook ? (
            <section
              aria-label="Destaque do dia"
              className="overflow-hidden rounded-2xl border border-line bg-surface"
            >
              <div className="grid gap-6 p-5 sm:grid-cols-[180px_1fr] sm:items-center sm:gap-9 sm:p-8 lg:grid-cols-[210px_1fr] lg:p-10">
                <button
                  type="button"
                  onClick={() => onSelectBook(spotlightBook)}
                  aria-label={`Abrir detalhes de ${spotlightBook.title}`}
                  className="group mx-auto w-32 cursor-pointer sm:mx-0 sm:w-full"
                >
                  <div className="book-cover-frame aspect-[2/3] w-full">
                    {(spotlightBook.coverLarge ?? spotlightBook.thumbnail) && (
                      <img
                        src={spotlightBook.coverLarge ?? spotlightBook.thumbnail}
                        alt={`Capa de ${spotlightBook.title}`}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span aria-hidden="true" className="h-px w-5 bg-accent" />
                    <span className="eyebrow text-accent-ink">Destaque do dia</span>
                  </div>

                  <h2 className="mt-2.5 text-[1.65rem] font-semibold leading-[1.08] text-ink sm:text-4xl lg:text-[2.6rem]">
                    <button
                      type="button"
                      onClick={() => onSelectBook(spotlightBook)}
                      className="cursor-pointer text-left transition-colors hover:text-accent-ink"
                    >
                      {spotlightBook.title}
                    </button>
                  </h2>

                  <p className="mt-2 text-sm text-ink-soft">
                    {spotlightBook.authors.join(', ')}
                    {spotlightBook.publishedYear ? ` · ${spotlightBook.publishedYear}` : ''}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-soft">
                    {spotlightRating ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-ink">
                        <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                        <span className="tabular-nums">{spotlightRating.toFixed(1)}</span>
                        {spotlightState?.rating && <span className="font-normal text-ink-faint">sua nota</span>}
                      </span>
                    ) : null}
                    {spotlightBook.pageCount ? (
                      <span className="tabular-nums">{spotlightBook.pageCount} páginas</span>
                    ) : null}
                  </div>

                  {spotlightBook.description && (
                    <p className="mt-4 hidden max-w-2xl font-serif text-[15px] leading-relaxed text-ink-2 sm:line-clamp-3">
                      {spotlightBook.description}
                    </p>
                  )}

                  <div className="mt-6 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectBook(spotlightBook)}
                      className="btn btn-primary h-10 px-4"
                    >
                      Ver detalhes
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    {spotlightStatus && SpotlightStatusIcon ? (
                      <span className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line px-3.5 text-[13px] font-medium text-ink-2">
                        <SpotlightStatusIcon className="h-4 w-4 text-accent-ink" />
                        {STATUS_LABEL[spotlightStatus]}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSetStatus(spotlightBook, 'want_to_read')}
                        className="btn btn-secondary h-10 px-4"
                      >
                        <Bookmark className="h-4 w-4" />
                        Quero ler
                      </button>
                    )}
                  </div>

                  {spotlightPool.length > 1 && (
                    <div className="mt-6 flex items-center gap-1.5" role="tablist" aria-label="Outros destaques">
                      {spotlightPool.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={idx === spotlightIndex}
                          onClick={() => setSpotlightIndex(idx)}
                          aria-label={`Destacar ${item.title}`}
                          className={`h-1.5 cursor-pointer rounded-full transition-all ${
                            idx === spotlightIndex
                              ? 'w-6 bg-accent'
                              : 'w-2 bg-line-strong hover:bg-ink-faint'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <div className="skeleton-shimmer h-64 rounded-2xl border border-line" />
          )}

          {DISCOVER_SHELVES.map((shelf) => (
            <DiscoverShelf
              key={shelf.id}
              title={shelf.title}
              subtitle={shelf.subtitle}
              books={shelvesData[shelf.id] ?? []}
              userBooks={userBooks}
              isLoading={Boolean(shelvesLoading[shelf.id])}
              onSelectBook={onSelectBook}
              onSeeAll={() => setActiveChipId(shelf.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
