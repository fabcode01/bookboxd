import { useCallback, useEffect, useState } from 'react';
import { Bookmark, Check, Info, NotebookPen, Sparkles } from 'lucide-react';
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
  userBooks: Record<string, UserBookState>;
  onSelectBook: (book: Book) => void;
  onSetStatus: (book: Book, status: ReadingStatus) => void;
}

const FILTER_CHIPS: Array<{ id: string; label: string; shelf?: DiscoverShelfSpec }> = [
  { id: 'featured', label: 'Destaques' },
  ...DISCOVER_SHELVES.map((shelf) => ({
    id: shelf.id,
    label: shelf.categoryLabel ?? shelf.title,
    shelf,
  })),
];

export function DiscoverView({
  searchQuery,
  userBooks,
  onSelectBook,
  onSetStatus,
}: DiscoverViewProps) {
  const [activeChipId, setActiveChipId] = useState<string>('featured');
  const [spotlightIndex, setSpotlightIndex] = useState(0);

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

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Chips de navegação */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0">
          {FILTER_CHIPS.map((chip) => {
            const isSelected = !isSearchMode && activeChipId === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setActiveChipId(chip.id)}
                aria-pressed={isSelected}
                className={`shrink-0 cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
                  isSelected
                    ? 'border-[#f2b84b]/70 bg-[#f2b84b]/12 text-[#f2b84b]'
                    : 'border-[#263631] bg-[#16211e]/70 text-[#a8b6ae] hover:border-[#374c44] hover:bg-[#1d2a26] hover:text-[#f5f2e9]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {(isSearchMode || activeShelf) && !gridLoading && !gridError && gridBooks.length > 0 && (
          <div className="flex shrink-0 items-center gap-2 text-xs text-[#7f8f87]">
            <span className="tabular-nums">
              {gridTotal > gridBooks.length
                ? `${gridBooks.length} de ${gridTotal.toLocaleString('pt-BR')} livros`
                : `${gridBooks.length} livros`}
            </span>
            <span>·</span>
            <span className="rounded-full border border-[#263631] bg-[#16211e] px-2.5 py-0.5 text-[11px] text-[#a8b6ae]">
              {gridProvider === 'google_books' ? 'Google Books' : 'Open Library'}
            </span>
          </div>
        )}
      </div>

      {/* Aviso discreto quando ainda não há chave do Google Books */}
      {!hasApiKey && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#263631] bg-[#16211e]/60 px-4 py-3 text-xs leading-relaxed text-[#a8b6ae]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#ffc65c]" />
          <p>
            Exibindo catálogo via <strong className="text-[#f5f2e9]">Open Library</strong> porque
            a Google Books API sem chave está com limite de requisições (429). Adicione{' '}
            <code className="rounded-md border border-[#263631] bg-[#0f1715] px-1.5 py-0.5 font-mono text-[11px] text-[#f2b84b]">
              VITE_GOOGLE_BOOKS_API_KEY
            </code>{' '}
            no <code className="text-[#f5f2e9]">.env</code> para ativar capas e sinopses em
            português pelo Google Books.
          </p>
        </div>
      )}

      {/* Modo Busca ou Categoria Expandida */}
      {isSearchMode || activeChipId !== 'featured' ? (
        <div className="space-y-5">
          <div>
            <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f2b84b]">
              <Sparkles className="h-3.5 w-3.5" />
              {isSearchMode ? 'Busca no catálogo' : 'Categoria'}
            </p>
            <h1 className="font-serif-editorial text-balance text-2xl font-bold text-[#f5f2e9] sm:text-[2.1rem] sm:leading-tight">
              {isSearchMode ? (
                <>
                  Resultados para <span className="text-[#f2b84b]">“{trimmedQuery}”</span>
                </>
              ) : (
                activeShelf?.title
              )}
            </h1>
            {!isSearchMode && activeShelf?.subtitle && (
              <p className="mt-1.5 max-w-2xl text-sm text-[#a8b6ae]">{activeShelf.subtitle}</p>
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
          {/* Hero Spotlight */}
          {spotlightBook ? (
            <section className="relative overflow-hidden rounded-3xl border border-[#263631] bg-[#16211e] shadow-[0_36px_80px_-44px_rgba(0,0,0,0.95)]">
              {/* Fundo borrado com a capa */}
              {(spotlightBook.coverLarge ?? spotlightBook.thumbnail) && (
                <img
                  src={spotlightBook.coverLarge ?? spotlightBook.thumbnail}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0f1715]/97 via-[#0f1715]/88 to-[#0f1715]/40" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0f1715]/70 to-transparent" />

              <div className="relative z-10 grid grid-cols-[1fr_100px] items-start gap-4 p-5 sm:grid-cols-[1fr_200px] sm:items-center sm:gap-10 sm:p-9 lg:grid-cols-[1fr_230px] lg:p-12">
                <div className="min-w-0 space-y-4 sm:space-y-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2b84b]/14 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f2b84b] sm:px-3 sm:text-[11px]">
                      <Sparkles className="h-3 w-3" />
                      Em destaque
                    </span>
                    <span className="hidden rounded-full border border-[#374c44]/70 bg-[#0f1715]/50 px-2.5 py-1 text-[11px] text-[#a8b6ae] sm:inline-flex">
                      {shelvesProvider === 'google_books' ? 'Google Books' : 'Open Library'}
                    </span>
                  </div>

                  <div>
                    <h1 className="font-serif-editorial line-clamp-2 text-balance text-xl font-bold leading-tight text-[#f5f2e9] sm:line-clamp-none sm:text-[2.75rem] sm:leading-[1.08]">
                      {spotlightBook.title}
                    </h1>
                    <p className="mt-2 line-clamp-1 text-xs text-[#cbd6cf] sm:line-clamp-none sm:text-sm">
                      {spotlightBook.authors.join(', ')}
                      {spotlightBook.publishedYear ? ` · ${spotlightBook.publishedYear}` : ''}
                      {spotlightBook.pageCount ? ` · ${spotlightBook.pageCount} págs` : ''}
                    </p>
                  </div>

                  {spotlightBook.description && (
                    <div className="hidden sm:block">
                      <p className="max-w-xl text-sm leading-relaxed text-[#a8b6ae] line-clamp-3">
                        {spotlightBook.description}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-1 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectBook(spotlightBook)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#f2b84b] px-4 py-2.5 text-xs font-bold text-[#1c1405] shadow-[0_12px_28px_-14px_rgba(242,184,75,0.9)] transition-colors hover:bg-[#ffcd6d] sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
                    >
                      <NotebookPen className="h-4 w-4" />
                      Ver detalhes
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetStatus(spotlightBook, 'want_to_read')}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold backdrop-blur-sm transition-colors sm:px-5 sm:py-3 sm:text-sm ${
                        spotlightState?.status === 'want_to_read'
                          ? 'border-[#f2b84b]/70 bg-[#f2b84b]/14 text-[#f2b84b]'
                          : 'border-[#374c44] bg-[#0f1715]/60 text-[#f5f2e9] hover:border-[#f2b84b]/70 hover:bg-[#1d2a26]/80'
                      }`}
                    >
                      {spotlightState?.status === 'want_to_read' ? (
                        <>
                          <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          Salvo
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          Quero ler
                        </>
                      )}
                    </button>
                  </div>

                  {/* Pontos de alternância do destaque */}
                  {spotlightPool.length > 1 && (
                    <div className="flex items-center gap-1.5 pt-0.5 sm:pt-1">
                      {spotlightPool.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSpotlightIndex(idx)}
                          aria-label={`Destacar ${item.title}`}
                          className={`h-1.5 cursor-pointer rounded-full transition-all ${
                            idx === spotlightIndex
                              ? 'w-6 bg-[#f2b84b]'
                              : 'w-2 bg-[#374c44] hover:bg-[#7f8f87]'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Capa do livro em destaque */}
                <button
                  type="button"
                  onClick={() => onSelectBook(spotlightBook)}
                  className="group w-full cursor-pointer self-center focus:outline-none"
                >
                  <div className="book-cover-frame aspect-[2/3] w-full border border-white/10 bg-[#0f1715]">
                    <img
                      src={spotlightBook.coverLarge ?? spotlightBook.thumbnail}
                      alt={`Capa de ${spotlightBook.title}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                </button>
              </div>
            </section>
          ) : (
            <div className="skeleton-shimmer h-64 rounded-2xl border border-[#263631]" />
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
