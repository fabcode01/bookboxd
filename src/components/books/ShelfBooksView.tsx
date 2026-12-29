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
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar ao perfil
      </button>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p
            className={`eyebrow mb-1 inline-flex items-center gap-1.5 ${
              isReading ? 'text-gold' : 'text-accent-ink'
            }`}
          >
            <HeaderIcon className="h-3.5 w-3.5" />
            Sua estante
          </p>
          <h1 className="text-[2rem] font-semibold leading-none text-ink sm:text-[2.5rem]">
            {title}
          </h1>
          <p className="mt-2 text-sm text-ink-soft">{subtitle}</p>
        </div>

        <span className="w-fit shrink-0 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium tabular-nums text-ink-soft">
          {items.length} {items.length === 1 ? 'livro' : 'livros'}
        </span>
      </header>

      {/* Filtro rápido */}
      {items.length > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            filterInputRef.current?.blur();
          }}
          className="relative"
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            ref={filterInputRef}
            type="search"
            enterKeyHint="search"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder={`Filtrar ${title.toLowerCase()} por título ou autor...`}
            className="input-field h-10 rounded-xl pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery('')}
              aria-label="Limpar filtro"
              className="absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-soft hover:bg-surface-2 hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </form>
      )}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-16 text-center">
          <HeaderIcon className="h-7 w-7 text-ink-faint" />
          <h2 className="mt-3 text-xl font-semibold text-ink">
            {isReading
              ? 'Nenhum livro em leitura no momento'
              : 'Sua lista de quero ler está vazia'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-ink-soft">
            {isReading
              ? 'Clique em qualquer livro no catálogo e selecione “Lendo agora”.'
              : 'Salve livros interessantes para ler depois clicando em “Quero ler”.'}
          </p>
          <button type="button" onClick={onExplore} className="btn btn-primary mt-5 h-10 px-4">
            Explorar livros
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-surface-2/50 px-6 py-12 text-center text-sm text-ink-soft">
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
                className="flex gap-3.5 rounded-xl border border-line bg-surface p-3.5 transition-colors hover:border-line-strong sm:gap-6 sm:p-5"
              >
                {/* Capa clicável */}
                <button
                  type="button"
                  onClick={() => onSelectBook(bookObj)}
                  className="book-cover-frame group h-24 w-16 shrink-0 cursor-pointer sm:h-28 sm:w-20"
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
                      <span className="font-serif-editorial line-clamp-3 text-[10px] text-ink-soft">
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
                      <h2 className="font-serif-editorial line-clamp-1 text-base font-semibold text-ink hover:text-accent-ink sm:text-lg">
                        {item.bookSnapshot.title}
                      </h2>
                      <p className="mt-0.5 line-clamp-1 text-xs text-ink-soft">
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
                        className={`cursor-pointer rounded p-1.5 transition-colors hover:bg-surface-2 ${
                          item.isFavorite
                            ? 'text-gold'
                            : 'text-ink-faint hover:text-gold'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${item.isFavorite ? 'fill-gold' : ''}`}
                        />
                      </button>
                      {!isConfirming ? (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(item.bookId)}
                          title="Remover da estante"
                          aria-label={`Remover ${item.bookSnapshot.title}`}
                          className="cursor-pointer rounded p-1.5 text-ink-faint transition-colors hover:bg-danger/10 hover:text-danger"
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
                            className="cursor-pointer rounded-md bg-danger/20 px-2 py-1 text-[11px] font-semibold text-danger hover:bg-danger/30"
                          >
                            Remover
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="cursor-pointer rounded-md px-1.5 py-1 text-[11px] text-ink-soft hover:bg-surface-2"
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
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent hover:text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Marcar como lido
                    </button>

                    {isReading ? (
                      <button
                        type="button"
                        onClick={() => onSetStatus(bookObj, 'want_to_read')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                        Mover p/ Quero ler
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSetStatus(bookObj, 'reading')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold transition-colors hover:bg-gold/20"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Começar a ler
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectBook(bookObj)}
                      className="cursor-pointer rounded-lg px-2 py-1.5 text-xs text-ink-soft transition-colors hover:text-ink"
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
