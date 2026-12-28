import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Info,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { Book, ReadingStatus, UserBookState } from '../../types/bookbox';
import {
  DISCOVER_SHELVES,
  fetchDiscoverShelf,
  isGoogleBooksKeyConfigured,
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

export function DiscoverView({
  searchQuery,
  rawSearchInput,
  onSearchChange,
  onSearchSubmit,
  userBooks,
  onSelectBook,
}: DiscoverViewProps) {
  const [activeChipId, setActiveChipId] = useState<string>('featured');
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const mobileSearchRef = useRef<HTMLInputElement>(null);

  // Estado das prateleiras (modo Destaques)
  const [shelvesData, setShelvesData] = useState<Record<string, Book[]>>({});
  const [shelvesLoading, setShelvesLoading] = useState<Record<string, boolean>>({});
  const [shelvesProvider, setShelvesProvider] = useState<'google_books' | 'open_library'>(
    'open_library'
  );

  // Estado do grid (busca ou filtro de categoria)
  const [gridBooks, setGridBooks] = useState<Book[]>([]);
  const [gridTotal, setGridTotal] = useState(0);
  const [gridProvider, setGridProvider] = useState<'google_books' | 'open_library'>('google_books');
  const [gridLoading, setGridLoading] = useState(false);
  const [gridError, setGridError] = useState<string | null>(null);

  const trimmedQuery = searchQuery.trim();
  const isSearchMode = Boolean(trimmedQuery);
  const activeShelf = DISCOVER_SHELVES.find((s) => s.id === activeChipId);
  const hasApiKey = isGoogleBooksKeyConfigured();

  // Carrega as prateleiras editoriais na primeira abertura
  useEffect(() => {
    const controller = new AbortController();

    DISCOVER_SHELVES.forEach((shelf) => {
      if (shelvesData[shelf.id]?.length) return;
      setShelvesLoading((prev) => ({ ...prev, [shelf.id]: true }));
      void fetchDiscoverShelf(shelf, { limit: 14, signal: controller.signal })
        .then((res) => {
          setShelvesData((prev) => ({ ...prev, [shelf.id]: res.books }));
          setShelvesProvider(res.provider);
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
  }, []);

  // Busca livre ou expansão de uma categoria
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
        setGridProvider(result.provider);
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
    [isSearchMode, trimmedQuery, activeShelf, hasApiKey]
  );

  useEffect(() => {
    if (!isSearchMode && activeChipId === 'featured') return;
    const controller = new AbortController();
    void loadGrid(controller.signal);
    return () => controller.abort();
  }, [isSearchMode, activeChipId, loadGrid]);

  // Livro em destaque no Hero
  const trendingBooks = shelvesData.trending ?? [];
  const spotlightPool = trendingBooks.slice(0, 4);
  const spotlightBook = spotlightPool[spotlightIndex] ?? spotlightPool[0];
  const spotlightState = spotlightBook ? userBooks[spotlightBook.id] : undefined;

  const inputValue = rawSearchInput ?? searchQuery;

  const blurMobileSearch = () => {
    mobileSearchRef.current?.blur();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Cabeçalho editorial (mobile + desktop estilo referência) */}
      <div className="space-y-3.5 md:space-y-0">
        <div className="flex items-start justify-between gap-3 md:hidden">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#eef2f6]">
              Descobrir
            </h1>
            <p className="mt-0.5 text-sm text-[#98a4b3]">Explore novos mundos.</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveChipId((prev) => (prev === 'featured' ? DISCOVER_SHELVES[0]?.id ?? 'featured' : 'featured'))}
            aria-label="Alternar filtros"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/[0.08] bg-[#121619] text-[#98a4b3] transition-colors hover:text-[#eef2f6]"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>

        {/* Barra de busca integrada (mobile, exatamente como na referência) */}
        {onSearchChange && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit?.(inputValue);
              blurMobileSearch();
            }}
            action="."
            className="relative md:hidden"
            role="search"
          >
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#667384]"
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
              className="h-11.5 w-full rounded-2xl border border-white/[0.08] bg-[#11151a] pl-11 pr-11 text-base text-[#eef2f6] placeholder-[#667384] outline-none transition-all focus:border-[#6366f1]/70 focus:bg-[#161c23] focus:ring-2 focus:ring-[#6366f1]/15 [&::-webkit-search-cancel-button]:hidden"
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
                className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#98a4b3] hover:bg-white/10 hover:text-[#eef2f6]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </form>
        )}
      </div>

      {/* Chips de navegação (pílula verde sólida ativa como na referência) */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {FILTER_CHIPS.map((chip) => {
            const isSelected = !isSearchMode && activeChipId === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setActiveChipId(chip.id)}
                className={`shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  isSelected
                    ? 'bg-[#6366f1] text-[#ffffff] shadow-[0_0_20px_-6px_rgba(99,102,241,0.6)]'
                    : 'border border-white/[0.08] bg-[#11151a] text-[#98a4b3] hover:border-white/15 hover:text-[#eef2f6]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {(isSearchMode || activeShelf) && !gridLoading && !gridError && gridBooks.length > 0 && (
          <div className="flex shrink-0 items-center gap-2 text-xs text-[#667384]">
            <span className="tabular-nums">
              {gridTotal > gridBooks.length
                ? `${gridBooks.length} de ${gridTotal.toLocaleString('pt-BR')} livros`
                : `${gridBooks.length} livros`}
            </span>
            <span>·</span>
            <span className="rounded-full border border-white/[0.08] bg-[#11151a] px-2.5 py-0.5 text-[11px] text-[#98a4b3]">
              {gridProvider === 'google_books' ? 'Google Books' : 'Open Library'}
            </span>
          </div>
        )}
      </div>

      {/* Aviso discreto quando ainda não há chave do Google Books */}
      {!hasApiKey && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#262e3d] bg-[#151a22]/80 px-4 py-2.5 text-xs text-[#9aa5b5]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f5b942]" />
          <p>
            Exibindo catálogo via <strong className="text-[#eef2f6]">Open Library</strong> porque
            a Google Books API sem chave está com limite de requisições (429). Adicione{' '}
            <code className="rounded bg-[#0e1116] px-1.5 py-0.5 text-[11px] text-[#6366f1]">
              VITE_GOOGLE_BOOKS_API_KEY
            </code>{' '}
            no <code className="text-[#eef2f6]">.env</code> para ativar capas e sinopses em
            português pelo Google Books.
          </p>
        </div>
      )}

      {/* Modo Busca ou Categoria Expandida */}
      {isSearchMode || activeChipId !== 'featured' ? (
        <div className="space-y-5">
          <div>
            <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#6366f1]">
              <Sparkles className="h-3.5 w-3.5" />
              {isSearchMode ? 'Busca no catálogo' : 'Categoria'}
            </p>
            <h1 className="font-serif-editorial text-2xl font-bold text-[#eef2f6] sm:text-3xl">
              {isSearchMode ? (
                <>
                  Resultados para <span className="text-[#6366f1]">“{trimmedQuery}”</span>
                </>
              ) : (
                activeShelf?.title
              )}
            </h1>
            {!isSearchMode && activeShelf?.subtitle && (
              <p className="mt-1 text-sm text-[#9aa5b5]">{activeShelf.subtitle}</p>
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
        /* Modo Destaques (Hero Spotlight + Prateleiras horizontais) */
        <div className="space-y-10">
          {/* Hero Spotlight (cinematográfico estilo referência) */}
          {spotlightBook ? (
            <section
              onClick={() => onSelectBook(spotlightBook)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectBook(spotlightBook);
                }
              }}
              className="spotlight-hero-card group relative cursor-pointer overflow-hidden rounded-3xl border border-white/[0.08] bg-[#121619] shadow-[0_24px_50px_-24px_rgba(0,0,0,0.9)] focus:outline-none focus:ring-2 focus:ring-[#6366f1]/50"
            >
              {/* Fundo full-bleed com a capa */}
              {(spotlightBook.coverLarge ?? spotlightBook.thumbnail) && (
                <img
                  src={spotlightBook.coverLarge ?? spotlightBook.thumbnail}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover opacity-55 transition-transform duration-500 group-hover:scale-110 sm:opacity-40 sm:blur-md"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080a0c] via-[#080a0c]/65 to-transparent sm:bg-gradient-to-r sm:from-[#080a0c]/95 sm:via-[#080a0c]/80 sm:to-[#080a0c]/35" />

              <div className="relative z-10 flex min-h-[210px] flex-col justify-end p-5 sm:grid sm:min-h-[240px] sm:grid-cols-[1fr_180px] sm:items-center sm:gap-8 sm:p-8 lg:grid-cols-[1fr_200px] lg:p-10">
                <div className="min-w-0 space-y-2.5 sm:space-y-3.5">
                  <div className="hidden flex-wrap items-center gap-2 sm:flex">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6366f1]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#6366f1] ring-1 ring-[#6366f1]/30">
                      <Sparkles className="h-3 w-3" />
                      Em destaque
                    </span>
                    <span className="inline-flex rounded-full border border-white/10 bg-[#080a0c]/60 px-2.5 py-0.5 text-[11px] text-[#98a4b3]">
                      {shelvesProvider === 'google_books' ? 'Google Books' : 'Open Library'}
                    </span>
                  </div>

                  <div className="flex items-end justify-between gap-3 sm:block">
                    <div className="min-w-0">
                      <h2 className="font-serif-editorial line-clamp-2 text-2xl font-bold leading-tight text-[#eef2f6] sm:line-clamp-none sm:text-4xl">
                        {spotlightBook.title}
                      </h2>
                      <p className="mt-1 line-clamp-1 text-xs text-[#c3cdd9] sm:mt-1.5 sm:line-clamp-none sm:text-sm">
                        {spotlightBook.authors.join(', ')}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-[#f5b942]">
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-[#f5b942]" />
                          {spotlightState?.rating ? spotlightState.rating.toFixed(1) : '4.8'}
                        </span>
                        {spotlightBook.publishedYear && (
                          <span className="text-[#98a4b3] font-normal">
                            · {spotlightBook.publishedYear}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-[#080a0c]/60 text-[#eef2f6] backdrop-blur transition-colors group-hover:border-[#6366f1] group-hover:text-[#6366f1] sm:hidden"
                    >
                      <ArrowRight className="h-4.5 w-4.5" />
                    </span>
                  </div>

                  {spotlightBook.description && (
                    <div className="hidden sm:block">
                      <p className="font-serif-editorial line-clamp-2 max-w-xl text-sm leading-relaxed text-[#98a4b3]">
                        {spotlightBook.description}
                      </p>
                    </div>
                  )}

                  <div className="hidden flex-wrap items-center gap-2.5 pt-1 sm:flex">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6366f1] px-5 py-2 text-xs font-bold text-[#ffffff] transition-colors group-hover:bg-[#818cf8]">
                      Ver detalhes
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  {/* Pontos de alternância do destaque */}
                  {spotlightPool.length > 1 && (
                    <div
                      className="flex items-center gap-1.5 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {spotlightPool.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSpotlightIndex(idx)}
                          aria-label={`Destacar ${item.title}`}
                          className={`h-1.5 cursor-pointer rounded-full transition-all ${
                            idx === spotlightIndex
                              ? 'w-6 bg-[#6366f1]'
                              : 'w-2 bg-white/25 hover:bg-white/45'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Capa do livro em destaque (desktop) */}
                <div className="hidden w-full self-center sm:block">
                  <div className="book-cover-frame aspect-[2/3] w-full border border-white/15 bg-[#080a0c]">
                    <img
                      src={spotlightBook.coverLarge ?? spotlightBook.thumbnail}
                      alt={`Capa de ${spotlightBook.title}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <div className="skeleton-shimmer h-56 rounded-3xl border border-white/[0.06]" />
          )}

          {/* Prateleiras horizontais */}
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
