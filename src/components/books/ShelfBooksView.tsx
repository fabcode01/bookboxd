import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  Heart,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Book, ReadingStatus, UserBookState } from '../../types/bookbox';

interface ShelfBooksViewProps {
  shelfStatus: 'reading' | 'want_to_read';
  userBooks: Record<string, UserBookState>;
  onBack: () => void;
  onExplore: () => void;
  onSelectBook: (book: Book) => void;
  onSetStatus: (book: Book, status: ReadingStatus) => void;
  onToggleFavorite: (book: Book) => void;
  onRemoveFromShelf: (bookId: string) => void;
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

export function ShelfBooksView({
  shelfStatus,
  userBooks,
  onBack,
  onExplore,
  onSelectBook,
  onSetStatus,
  onToggleFavorite,
  onRemoveFromShelf,
}: ShelfBooksViewProps) {
  const [filterQuery, setFilterQuery] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);

  const isReading = shelfStatus === 'reading';
  const title = isReading ? 'Lendo agora' : 'Quero ler';
  const subtitle = isReading
    ? 'Acompanhe os livros que estão abertos na sua cabeceira neste momento.'
    : 'Sua lista de próximas leituras salvas para começar quando quiser.';
  const HeaderIcon = isReading ? BookOpen : Bookmark;

  const items = useMemo(() => {
    return Object.values(userBooks)
      .filter((b) => b.status === shelfStatus)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [userBooks, shelfStatus]);

  const filteredItems = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.bookSnapshot.title.toLowerCase().includes(q) ||
        item.bookSnapshot.authors.some((a) => a.toLowerCase().includes(q))
    );
  }, [items, filterQuery]);

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#a8b6ae] transition-colors hover:text-[#f5f2e9]"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar ao perfil
      </button>

      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 border-b border-[#263631] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p
            className={`mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] ${
              isReading ? 'text-[#ffc65c]' : 'text-[#f2b84b]'
            }`}
          >
            <HeaderIcon className="h-3.5 w-3.5" />
            Sua estante
          </p>
          <h1 className="font-serif-editorial text-2xl font-bold text-balance text-[#f5f2e9] sm:text-[2rem] sm:leading-tight">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#a8b6ae]">{subtitle}</p>
        </div>

        <span className="w-fit shrink-0 rounded-full border border-[#263631] bg-[#16211e] px-3 py-1 text-xs font-semibold tabular-nums text-[#f5f2e9]">
          {items.length} {items.length === 1 ? 'livro' : 'livros'}
        </span>
      </div>

      {/* Filtro rápido */}
      {items.length > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            filterInputRef.current?.blur();
          }}
          className="relative"
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f8f87]" />
          <input
            ref={filterInputRef}
            type="search"
            enterKeyHint="search"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder={`Filtrar ${title.toLowerCase()} por título ou autor...`}
            className="h-10 w-full rounded-xl border border-[#263631] bg-[#16211e] pl-10 pr-10 text-base text-[#f5f2e9] placeholder-[#7f8f87] outline-none transition-colors focus:border-[#f2b84b] sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery('')}
              aria-label="Limpar filtro"
              className="absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#a8b6ae] hover:bg-[#263631] hover:text-[#f5f2e9]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </form>
      )}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#263631] bg-[#16211e]/60 px-6 py-16 text-center">
          <HeaderIcon className="h-8 w-8 text-[#7f8f87]" />
          <h2 className="mt-3 text-base font-semibold text-[#f5f2e9]">
            {isReading
              ? 'Nenhum livro em leitura no momento'
              : 'Sua lista de quero ler está vazia'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[#a8b6ae]">
            {isReading
              ? 'Clique em qualquer livro no catálogo e selecione “Lendo agora”.'
              : 'Salve livros interessantes para ler depois clicando em “Quero ler”.'}
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-5 cursor-pointer rounded-full bg-[#f2b84b] px-4 py-2 text-xs font-bold text-[#1c1405] hover:bg-[#ffcd6d]"
          >
            Explorar livros
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#263631] bg-[#16211e]/50 px-6 py-12 text-center text-sm text-[#a8b6ae]">
          Nenhum livro corresponde a “{filterQuery}”.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const bookObj = toBookObject(item);
            const isConfirming = confirmRemoveId === item.bookId;

            return (
              <article
                key={item.bookId}
                className="flex gap-3 rounded-xl border border-[#263631] bg-[#16211e] p-3.5 transition-colors hover:border-[#374c44] sm:gap-5 sm:p-4"
              >
                {/* Capa clicável */}
                <button
                  type="button"
                  onClick={() => onSelectBook(bookObj)}
                  className="h-24 w-16 shrink-0 cursor-pointer overflow-hidden rounded-md border border-[#263631] bg-[#0f1715] focus:outline-none focus:ring-2 focus:ring-[#f2b84b] sm:h-28 sm:w-20"
                  aria-label={`Abrir detalhes de ${item.bookSnapshot.title}`}
                >
                  {item.bookSnapshot.coverUrl ? (
                    <img
                      src={item.bookSnapshot.coverUrl}
                      alt={item.bookSnapshot.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-2 text-center">
                      <span className="font-serif-editorial line-clamp-3 text-[10px] text-[#a8b6ae]">
                        {item.bookSnapshot.title}
                      </span>
                    </div>
                  )}
                </button>

                {/* Info + ações */}
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectBook(bookObj)}
                      className="min-w-0 cursor-pointer text-left"
                    >
                      <h2 className="font-serif-editorial line-clamp-1 text-base font-semibold text-[#f5f2e9] hover:text-[#f2b84b] sm:text-lg">
                        {item.bookSnapshot.title}
                      </h2>
                      <p className="mt-0.5 line-clamp-1 text-xs text-[#a8b6ae]">
                        {item.bookSnapshot.authors.join(', ')}
                        {item.bookSnapshot.publishedYear
                          ? ` · ${item.bookSnapshot.publishedYear}`
                          : ''}
                        {item.bookSnapshot.pageCount
                          ? ` · ${item.bookSnapshot.pageCount} págs`
                          : ''}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(bookObj)}
                        title={item.isFavorite ? 'Remover favorito' : 'Favoritar'}
                        aria-label={item.isFavorite ? 'Remover favorito' : 'Favoritar'}
                        className={`cursor-pointer rounded p-1.5 transition-colors hover:bg-[#1d2a26] ${
                          item.isFavorite
                            ? 'text-[#ffc65c]'
                            : 'text-[#7f8f87] hover:text-[#ffc65c]'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${item.isFavorite ? 'fill-[#ffc65c]' : ''}`}
                        />
                      </button>
                      {!isConfirming ? (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(item.bookId)}
                          title="Remover da estante"
                          aria-label={`Remover ${item.bookSnapshot.title}`}
                          className="cursor-pointer rounded p-1.5 text-[#7f8f87] transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmRemoveId(null);
                              onRemoveFromShelf(item.bookId);
                            }}
                            className="cursor-pointer rounded-md bg-rose-500/20 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/30"
                          >
                            Remover
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="cursor-pointer rounded-md px-1.5 py-1 text-[11px] text-[#a8b6ae] hover:bg-[#1d2a26]"
                          >
                            Não
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Ações rápidas de mudança de status */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSetStatus(bookObj, 'read')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#f2b84b]/15 px-3 py-1.5 text-xs font-semibold text-[#f2b84b] transition-colors hover:bg-[#f2b84b] hover:text-[#1c1405]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Marcar como lido
                    </button>

                    {isReading ? (
                      <button
                        type="button"
                        onClick={() => onSetStatus(bookObj, 'want_to_read')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#263631] bg-[#1d2a26] px-3 py-1.5 text-xs font-medium text-[#cbd6cf] transition-colors hover:border-[#374c44] hover:text-[#f5f2e9]"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                        Mover p/ Quero ler
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSetStatus(bookObj, 'reading')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#ffc65c]/40 bg-[#ffc65c]/10 px-3 py-1.5 text-xs font-semibold text-[#ffc65c] transition-colors hover:bg-[#ffc65c]/20"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Começar a ler
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectBook(bookObj)}
                      className="cursor-pointer rounded-lg px-2 py-1.5 text-xs text-[#a8b6ae] transition-colors hover:text-[#f5f2e9]"
                    >
                      Detalhes
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
