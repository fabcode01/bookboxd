import { useState } from 'react';
import { Bookmark, BookOpen, Check, Heart, Star } from 'lucide-react';
import type { Book, UserBookState } from '../../types/bookbox';

interface BookCardProps {
  book: Book;
  userState?: UserBookState;
  onSelect: (book: Book) => void;
}

const STATUS_BADGE = {
  want_to_read: { label: 'Quero ler', icon: Bookmark, color: 'text-[#9aa5b5]' },
  reading: { label: 'Lendo', icon: BookOpen, color: 'text-[#f5b942]' },
  read: { label: 'Lido', icon: Check, color: 'text-[#6366f1]' },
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
      className="group flex w-full cursor-pointer flex-col text-left transition-transform duration-150 active:scale-[0.97] focus:outline-none"
      aria-label={`Abrir detalhes de ${book.title}`}
    >
      {/* Frame da capa (foco visual principal, proporção 2:3) */}
      <div className="book-cover-frame relative aspect-[2/3] w-full border border-[#262e3d]/80 bg-[#151a22]">
        {hasCover ? (
          <img
            src={coverSrc}
            alt={`Capa do livro ${book.title}`}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#1c2432] via-[#151a22] to-[#0f131a] p-4">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6366f1]/80">
              {book.categories[0]?.slice(0, 18) ?? 'Livro'}
            </span>
            <div>
              <p className="font-serif-editorial line-clamp-3 text-base font-semibold leading-snug text-[#eef2f6]">
                {book.title}
              </p>
              <p className="mt-1.5 line-clamp-1 text-xs text-[#9aa5b5]">
                {book.authors[0]}
              </p>
            </div>
            <span className="text-[10px] tabular-nums text-[#697586]">
              {book.publishedYear ?? 'Bookbox'}
            </span>
          </div>
        )}

        {/* Overlay sutil no hover com metadados (apenas telas com mouse) */}
        <div className="pointer-events-none absolute inset-0 hidden flex-col justify-end bg-gradient-to-t from-[#0b0e13]/95 via-[#0b0e13]/40 to-transparent p-3 opacity-0 transition-opacity duration-200 sm:flex sm:group-hover:opacity-100">
          <p className="font-serif-editorial line-clamp-2 text-sm font-semibold leading-tight text-[#eef2f6]">
            {book.title}
          </p>
          <p className="mt-0.5 line-clamp-1 text-xs text-[#c3cdd9]">
            {book.authors.join(', ')}
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px] text-[#9aa5b5]">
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
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0e1116]/85 backdrop-blur-sm ring-1 ring-white/10"
                title="Favorito"
              >
                <Heart className="h-3.5 w-3.5 fill-[#f5b942] text-[#f5b942]" />
              </span>
            )}
            {StatusIcon && statusInfo && (
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0e1116]/85 backdrop-blur-sm ring-1 ring-white/10"
                title={statusInfo.label}
              >
                <StatusIcon className={`h-3.5 w-3.5 ${statusInfo.color}`} />
              </span>
            )}
          </div>
        )}
      </div>

      {/* Rodapé minimalista fora da capa */}
      <div className="mt-2.5 px-0.5">
        <h3 className="line-clamp-1 text-[13px] font-medium text-[#eef2f6] transition-colors group-hover:text-[#6366f1]">
          {book.title}
        </h3>
        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-[#697586]">
          <span className="line-clamp-1">{book.authors[0]}</span>
          {userState?.rating ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 font-medium tabular-nums text-[#6366f1]">
              <Star className="h-3 w-3 fill-[#6366f1] text-[#6366f1]" />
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
