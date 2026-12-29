import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { Book, UserBookState } from '../../types/bookbox';

type LibraryFilter = 'all' | 'read' | 'reading' | 'want_to_read';
type SortOrder = 'recent' | 'title' | 'rating';

interface LibraryViewProps {
  userBooks: Record<string, UserBookState>;
  onSelectBook: (book: Book) => void;
  onExplore: () => void;
  onOpenDiary: () => void;
}

function toBookObject(state: UserBookState): Book {
  return {
    id: state.bookId,
    title: state.bookSnapshot.title,
    authors: state.bookSnapshot.authors,
    publishedYear: state.bookSnapshot.publishedYear,
    pageCount: state.bookSnapshot.pageCount,
    categories: state.bookSnapshot.categories ?? [],
    description: '',
    thumbnail: state.bookSnapshot.coverUrl,
    coverLarge: state.bookSnapshot.coverUrl,
    source: state.bookId.startsWith('ol_') ? 'open_library' : 'google_books',
  };
}

const FILTER_TABS: Array<{ id: LibraryFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'read', label: 'Lidos' },
  { id: 'reading', label: 'Lendo' },
  { id: 'want_to_read', label: 'Quero ler' },
];

const SORT_OPTIONS: Array<{
  id: SortOrder;
  label: string;
  shortLabel: string;
  icon: typeof Clock;
}> = [
  { id: 'recent', label: 'Mais recentes', shortLabel: 'Recentes', icon: Clock },
  { id: 'title', label: 'Título (A–Z)', shortLabel: 'A–Z', icon: ArrowDownAZ },
  { id: 'rating', label: 'Maior nota', shortLabel: 'Nota', icon: Star },
];

export function LibraryView({
  userBooks,
  onSelectBook,
  onExplore,
  onOpenDiary,
}: LibraryViewProps) {
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recent');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const sortMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSortOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(event.target as Node)) {
        setIsSortOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsSortOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSortOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = Object.values(userBooks).filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false;
      if (!q) return true;
      return (
        item.bookSnapshot.title.toLowerCase().includes(q) ||
        item.bookSnapshot.authors.some((a) => a.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      if (sortOrder === 'title') {
        return a.bookSnapshot.title.localeCompare(b.bookSnapshot.title, 'pt-BR');
      }
      if (sortOrder === 'rating') {
        return (b.rating ?? 0) - (a.rating ?? 0);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [userBooks, filter, sortOrder, query]);

  const currentSort = SORT_OPTIONS.find((opt) => opt.id === sortOrder) ?? SORT_OPTIONS[0];

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Sua estante</p>
          <h1 className="mt-1 text-[2rem] font-semibold leading-none text-ink sm:text-[2.5rem]">
            Minha Biblioteca
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            {Object.keys(userBooks).length}{' '}
            {Object.keys(userBooks).length === 1 ? 'livro guardado' : 'livros guardados'} entre
            lidos, lendo e quero ler.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSearchOpen((v) => !v)}
            aria-label="Filtrar minha biblioteca"
            aria-pressed={isSearchOpen}
            className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
              isSearchOpen
                ? 'border-accent bg-accent/10 text-accent-ink'
                : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink'
            }`}
          >
            <Search className="h-4 w-4" />
          </button>

          <div ref={sortMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsSortOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={isSortOpen}
              aria-label={`Ordenar biblioteca: ${currentSort.label}`}
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors ${
                isSortOpen || sortOrder !== 'recent'
                  ? 'border-accent bg-accent/10 text-ink'
                  : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink'
              }`}
            >
              <ArrowUpDown
                className={`h-3.5 w-3.5 ${
                  sortOrder !== 'recent' || isSortOpen ? 'text-accent-ink' : 'text-ink-faint'
                }`}
              />
              <span>{currentSort.shortLabel}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-ink-faint transition-transform ${
                  isSortOpen ? 'rotate-180 text-accent-ink' : ''
                }`}
              />
            </button>

            {isSortOpen && (
              <div
                role="listbox"
                aria-label="Opções de ordenação"
                className="animate-dropdown-in absolute right-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-lg shadow-black/10"
              >
                <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                  Ordenar por
                </p>
                {SORT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const isSelected = sortOrder === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setSortOrder(opt.id);
                        setIsSortOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors ${
                        isSelected
                          ? 'bg-accent/10 text-ink'
                          : 'text-ink-soft hover:bg-surface-2 hover:text-ink'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon
                          className={`h-3.5 w-3.5 ${
                            isSelected ? 'text-accent-ink' : 'text-ink-faint'
                          }`}
                        />
                        {opt.label}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-accent-ink" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Campo de busca rápido */}
      {isSearchOpen && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por título ou autor..."
            autoFocus
            className="input-field h-11 rounded-xl pl-10 pr-10"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpar filtro"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-ink-faint hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Pílulas de filtro (Todos / Lidos / Lendo / Quero ler) */}
      <div className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0">
        {FILTER_TABS.map((tab) => {
          const isActive = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={isActive}
              className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                isActive
                  ? 'border-accent bg-accent text-accent-fg'
                  : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-14 text-center">
          <BookOpen className="h-6 w-6 text-ink-faint" />
          <p className="mt-3 font-serif-editorial text-xl font-semibold text-ink">
            {query.trim()
              ? 'Nada encontrado com esse filtro'
              : filter === 'read'
                ? 'Nenhum livro lido ainda'
                : filter === 'reading'
                  ? 'Nenhuma leitura em andamento'
                  : filter === 'want_to_read'
                    ? 'Sua lista de desejos está vazia'
                    : 'Sua estante está vazia'}
          </p>
          <p className="mt-1 max-w-sm text-sm text-ink-soft">
            {query.trim()
              ? 'Tente outro título ou autor.'
              : 'Descubra livros e adicione à sua estante para acompanhar suas leituras.'}
          </p>
          <button type="button" onClick={onExplore} className="btn btn-primary mt-5 h-10 px-4">
            <Plus className="h-4 w-4" />
            Explorar livros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-5 md:grid-cols-5 lg:grid-cols-6">
          {items.map((item) => (
            <button
              key={item.bookId}
              type="button"
              onClick={() => onSelectBook(toBookObject(item))}
              className="group relative flex flex-col text-left"
              aria-label={`Abrir ${item.bookSnapshot.title}`}
            >
              <div className="book-cover-frame relative aspect-[2/3] w-full">
                {item.bookSnapshot.coverUrl ? (
                  <img
                    src={item.bookSnapshot.coverUrl}
                    alt={item.bookSnapshot.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-2.5 text-center">
                    <span className="font-serif-editorial line-clamp-3 text-xs font-semibold text-ink-2">
                      {item.bookSnapshot.title}
                    </span>
                  </div>
                )}

                {item.rating ? (
                  <span className="absolute bottom-2 right-2 z-10 inline-flex items-center gap-1 rounded-md border border-line bg-surface/95 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-ink">
                    <Star className="h-2.5 w-2.5 fill-gold text-gold" />
                    {item.rating.toFixed(1)}
                  </span>
                ) : null}
              </div>
            </button>
          ))}

          <button
            type="button"
            onClick={onExplore}
            className="flex aspect-[2/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-[4px] border border-dashed border-line-strong bg-transparent p-3 text-center text-ink-soft transition-colors hover:border-accent hover:bg-surface hover:text-accent-ink"
          >
            <Plus className="h-5 w-5" />
            <span className="text-xs font-medium">Adicionar</span>
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={onOpenDiary}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-4 text-left transition-colors hover:border-line-strong hover:bg-surface-2"
      >
        <span className="flex items-center gap-3.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gold/10 text-gold">
            <BookOpen className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-ink">Organize sua estante</span>
            <span className="block text-xs text-ink-soft">
              Abra o diário e registre suas leituras
            </span>
          </span>
        </span>
        <ChevronRight className="h-4 w-4 text-ink-faint" />
      </button>
    </section>
  );
}
