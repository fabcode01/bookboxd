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
      {/* Cabeçalho estilo referência */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-[#eef2f6] sm:text-3xl">
          Minha Biblioteca
        </h1>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsSearchOpen((v) => !v)}
            aria-label="Filtrar minha biblioteca"
            className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors ${
              isSearchOpen
                ? 'border-[#6366f1]/50 bg-[#6366f1]/15 text-[#6366f1]'
                : 'border-white/[0.08] bg-[#121619] text-[#98a4b3] hover:text-[#eef2f6]'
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
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all ${
                isSortOpen || sortOrder !== 'recent'
                  ? 'border-[#6366f1]/50 bg-[#6366f1]/12 text-[#eef2f6]'
                  : 'border-white/[0.08] bg-[#121619] text-[#98a4b3] hover:border-white/15 hover:text-[#eef2f6]'
              }`}
            >
              <ArrowUpDown
                className={`h-3.5 w-3.5 ${
                  sortOrder !== 'recent' || isSortOpen ? 'text-[#6366f1]' : 'text-[#667384]'
                }`}
              />
              <span>{currentSort.shortLabel}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#667384] transition-transform ${
                  isSortOpen ? 'rotate-180 text-[#6366f1]' : ''
                }`}
              />
            </button>

            {isSortOpen && (
              <div
                role="listbox"
                aria-label="Opções de ordenação"
                className="animate-dropdown-in absolute right-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-2xl border border-white/10 bg-[#151a22]/95 p-1.5 shadow-xl shadow-black/20 backdrop-blur-xl"
              >
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#667384]">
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
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                        isSelected
                          ? 'bg-[#6366f1]/15 text-[#eef2f6]'
                          : 'text-[#98a4b3] hover:bg-white/[0.05] hover:text-[#eef2f6]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon
                          className={`h-3.5 w-3.5 ${
                            isSelected ? 'text-[#6366f1]' : 'text-[#667384]'
                          }`}
                        />
                        {opt.label}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-[#6366f1]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Campo de busca rápido */}
      {isSearchOpen && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667384]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por título ou autor..."
            autoFocus
            className="h-11 w-full rounded-2xl border border-white/[0.08] bg-[#121619] pl-10 pr-10 text-sm text-[#eef2f6] placeholder-[#667384] outline-none focus:border-[#6366f1]/60"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpar filtro"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#667384] hover:text-[#eef2f6]"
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
              className={`shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-[#6366f1] text-[#ffffff] shadow-[0_0_20px_-6px_rgba(99,102,241,0.6)]'
                  : 'border border-white/[0.08] bg-[#121619] text-[#98a4b3] hover:border-white/15 hover:text-[#eef2f6]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Grid de capas 3 colunas no mobile + slot "+ Adicionar" */}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 lg:grid-cols-6">
        {items.map((item) => (
          <button
            key={item.bookId}
            type="button"
            onClick={() => onSelectBook(toBookObject(item))}
            className="group relative flex flex-col text-left focus:outline-none"
          >
            <div className="book-cover-frame relative aspect-[2/3] w-full border border-white/[0.08] bg-[#121619]">
              {item.bookSnapshot.coverUrl ? (
                <img
                  src={item.bookSnapshot.coverUrl}
                  alt={item.bookSnapshot.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-2.5 text-center">
                  <span className="font-serif-editorial line-clamp-3 text-xs font-semibold text-[#c3cdd9]">
                    {item.bookSnapshot.title}
                  </span>
                </div>
              )}

              {item.rating ? (
                <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-[#f5b942] backdrop-blur-sm">
                  <Star className="h-2.5 w-2.5 fill-[#f5b942]" />
                  {item.rating.toFixed(1)}
                </span>
              ) : null}
            </div>
          </button>
        ))}

        {/* Card "+ Adicionar" exatamente como na referência */}
        <button
          type="button"
          onClick={onExplore}
          className="flex aspect-[2/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-[#121619]/70 p-3 text-center text-[#98a4b3] transition-colors hover:border-[#6366f1]/60 hover:bg-[#121619] hover:text-[#6366f1]"
        >
          <Plus className="h-6 w-6" />
          <span className="text-xs font-semibold">Adicionar</span>
        </button>
      </div>

      {/* Card inferior "Organize sua estante" */}
      <button
        type="button"
        onClick={onOpenDiary}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#121619] px-4 py-3.5 text-left transition-colors hover:border-white/15 hover:bg-[#171d22]"
      >
        <span className="flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f5b942]/15 text-[#f5b942]">
            <BookOpen className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold text-[#eef2f6]">Organize sua estante</span>
        </span>
        <ChevronRight className="h-4 w-4 text-[#667384]" />
      </button>
    </section>
  );
}
