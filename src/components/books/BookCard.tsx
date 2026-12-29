import { useState } from 'react';
import { Bookmark, BookOpen, Check, Heart, Star } from 'lucide-react';
import type { Book, UserBookState } from '../../types/bookbox';

interface BookCardProps {
  book: Book;
  userState?: UserBookState;
  onSelect: (book: Book) => void;
}

const STATUS_BADGE = {
  want_to_read: { label: 'Quero ler', icon: Bookmark, color: 'text-ink-soft' },
  reading: { label: 'Lendo', icon: BookOpen, color: 'text-gold' },
  read: { label: 'Lido', icon: Check, color: 'text-ok' },
} as const;

export function BookCard({ book, userState, onSelect }: BookCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const coverSrc = book.coverLarge ?? book.thumbnail;
  const hasCover = Boolean(coverSrc) && !imgFailed;
  const statusInfo = userState?.status ? STATUS_BADGE[userState.status] : null;
  const StatusIcon = statusInfo?.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(book)}
      className="group flex w-full cursor-pointer flex-col text-left transition-transform duration-150 active:scale-[0.98]"
      aria-label={`Abrir detalhes de ${book.title}`}
    >
      <div className="book-cover-frame aspect-[2/3] w-full">
        {hasCover ? (
          <img
            src={coverSrc}
            alt={`Capa do livro ${book.title}`}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-surface-2 via-surface-2 to-paper p-3.5">
            <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-accent-ink/80">
              {book.categories[0]?.slice(0, 18) ?? 'Livro'}
            </span>
            <div>
              <p className="font-serif-editorial line-clamp-3 text-[15px] font-semibold leading-snug text-ink">
                {book.title}
              </p>
              <p className="mt-1.5 line-clamp-1 text-[11px] text-ink-soft">{book.authors[0]}</p>
            </div>
            <span className="text-[10px] tabular-nums text-ink-faint">
              {book.publishedYear ?? 'Bookbox'}
            </span>
          </div>
        )}

        {/* Overlay no hover com metadados (apenas telas com mouse) */}
        <div className="pointer-events-none absolute inset-0 hidden flex-col justify-end bg-gradient-to-t from-paper via-paper/80 to-transparent p-3 pt-10 opacity-0 transition-opacity duration-200 sm:flex sm:group-hover:opacity-100">
          <p className="font-serif-editorial line-clamp-2 text-sm font-semibold leading-tight text-ink">
            {book.title}
          </p>
          <p className="mt-1 line-clamp-1 text-[11px] text-ink-2">{book.authors.join(', ')}</p>
          <div className="mt-2 flex items-center justify-between text-[11px] text-ink-soft">
            <span className="tabular-nums">{book.publishedYear ?? '—'}</span>
            {book.pageCount ? <span className="tabular-nums">{book.pageCount} págs</span> : null}
          </div>
        </div>

        {(userState?.isFavorite || userState?.status) && (
          <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
            {userState.isFavorite && (
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface/90 ring-1 ring-line"
                title="Favorito"
              >
                <Heart className="h-3.5 w-3.5 fill-gold text-gold" />
              </span>
            )}
            {StatusIcon && statusInfo && (
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface/90 ring-1 ring-line"
                title={statusInfo.label}
              >
                <StatusIcon className={`h-3.5 w-3.5 ${statusInfo.color}`} />
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-2.5 px-0.5">
        <h3 className="line-clamp-1 font-serif-editorial text-[14px] font-semibold leading-snug text-ink transition-colors group-hover:text-accent-ink">
          {book.title}
        </h3>
        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-ink-faint">
          <span className="line-clamp-1">{book.authors[0]}</span>
          {userState?.rating ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 font-medium tabular-nums text-ink-soft">
              <Star className="h-3 w-3 fill-gold text-gold" />
              {userState.rating.toFixed(1)}
            </span>
          ) : book.publishedYear ? (
            <span className="shrink-0 tabular-nums">{book.publishedYear}</span>
          ) : null}
        </div>
      </div>
    </button>
  );
}
