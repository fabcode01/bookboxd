import { useState } from 'react';
import { Bookmark, BookOpen, Check, Heart, Star } from 'lucide-react';
import type { Book, UserBookState } from '../../types/bookbox';

interface BookCardProps {
  book: Book;
  userState?: UserBookState;
  onSelect: (book: Book) => void;
}

const STATUS_BADGE = {
  want_to_read: { label: 'Quero ler', icon: Bookmark, color: 'text-[#a8b6ae]' },
  reading: { label: 'Lendo', icon: BookOpen, color: 'text-[#ffc65c]' },
  read: { label: 'Lido', icon: Check, color: 'text-[#f2b84b]' },
} as const;

export function BookCard({ book, userState, onSelect }: BookCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const coverSrc = book.coverLarge ?? book.thumbnail;
  const hasCover = Boolean(coverSrc) && !imgFailed;
  const statusInfo = userState ? STATUS_BADGE[userState.status] : null;
  const StatusIcon = statusInfo?.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(book)}
      className="group flex w-full cursor-pointer flex-col text-left focus:outline-none"
      aria-label={`Abrir detalhes de ${book.title}`}
    >
      {/* Frame da capa (foco visual principal, proporção 2:3) */}
      <div className="book-cover-frame relative aspect-[2/3] w-full border border-[#263631]/80 bg-[#16211e]">
        {hasCover ? (
          <img
            src={coverSrc}
            alt={`Capa do livro ${book.title}`}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#1e2c27] via-[#16211e] to-[#101a17] p-4">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f2b84b]/80">
              {book.categories[0]?.slice(0, 18) ?? 'Livro'}
            </span>
            <div>
              <p className="font-serif-editorial line-clamp-3 text-base font-semibold leading-snug text-[#f5f2e9]">
                {book.title}
              </p>
              <p className="mt-1.5 line-clamp-1 text-xs text-[#a8b6ae]">
                {book.authors[0]}
              </p>
            </div>
            <span className="text-[10px] tabular-nums text-[#7f8f87]">
              {book.publishedYear ?? 'Bookbox'}
            </span>
          </div>
        )}

        {/* Overlay sutil no hover com metadados (apenas telas com mouse) */}
        <div className="pointer-events-none absolute inset-0 hidden flex-col justify-end bg-gradient-to-t from-[#0a110f]/95 via-[#0a110f]/40 to-transparent p-3 opacity-0 transition-opacity duration-200 sm:flex sm:group-hover:opacity-100">
          <p className="font-serif-editorial line-clamp-2 text-sm font-semibold leading-tight text-[#f5f2e9]">
            {book.title}
          </p>
          <p className="mt-0.5 line-clamp-1 text-xs text-[#cbd6cf]">
            {book.authors.join(', ')}
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px] text-[#a8b6ae]">
            <span className="tabular-nums">{book.publishedYear ?? '—'}</span>
            {book.pageCount ? (
              <span className="tabular-nums">{book.pageCount} págs</span>
            ) : null}
          </div>
        </div>

        {/* Selos discretos do usuário (canto superior direito) */}
        {(userState?.isFavorite || userState?.status) && (
          <div className="absolute right-2 top-2 flex items-center gap-1">
            {userState.isFavorite && (
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0f1715]/85 backdrop-blur-sm ring-1 ring-white/10"
                title="Favorito"
              >
                <Heart className="h-3.5 w-3.5 fill-[#ffc65c] text-[#ffc65c]" />
              </span>
            )}
            {StatusIcon && statusInfo && (
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0f1715]/85 backdrop-blur-sm ring-1 ring-white/10"
                title={statusInfo.label}
              >
                <StatusIcon className={`h-3.5 w-3.5 ${statusInfo.color}`} />
              </span>
            )}
          </div>
        )}
      </div>

      {/* Rodapé minimalista fora da capa */}
      <div className="mt-3 px-0.5">
        <h3 className="line-clamp-1 text-sm font-semibold leading-snug text-[#f5f2e9] transition-colors group-hover:text-[#f2b84b]">
          {book.title}
        </h3>
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-[#7f8f87]">
          <span className="line-clamp-1">{book.authors[0]}</span>
          {userState?.rating ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold tabular-nums text-[#ffc65c]">
              <Star className="h-3 w-3 fill-[#ffc65c] text-[#ffc65c]" />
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
