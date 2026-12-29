import { CheckCircle2, Globe, Lock, Sparkles, Trophy, Users } from 'lucide-react';
import type { ChallengeStats } from '../../hooks/useChallenges';
import type { ReadingChallenge } from '../../types/bookbox';

interface ChallengeCardProps {
  challenge: ReadingChallenge;
  stats: ChallengeStats;
  onSelect: (challenge: ReadingChallenge) => void;
}

export function ChallengeCard({ challenge, stats, onSelect }: ChallengeCardProps) {
  const previewBooks = challenge.books.slice(0, 4);
  const accent = challenge.accentColor ?? 'var(--color-accent)';

  return (
    <button
      type="button"
      onClick={() => onSelect(challenge)}
      className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-surface text-left transition-colors hover:border-line-strong active:scale-[0.995] ${
        stats.isCompleted ? 'border-accent/60' : 'border-line'
      }`}
    >
      <div className="relative flex h-36 items-end gap-2 overflow-hidden border-b border-line bg-paper p-3.5 sm:h-40">
        {previewBooks.map((book, idx) => (
          <div
            key={book.bookId}
            className="book-cover-frame h-full flex-1 transition-transform duration-200 group-hover:-translate-y-1"
            style={{ transitionDelay: `${idx * 30}ms` }}
          >
            {book.coverUrl ? (
              <img
                src={book.coverUrl}
                alt={book.title}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-surface-2 to-paper p-2">
                <span className="text-[9px] font-bold tabular-nums text-ink-faint">
                  #{book.order}
                </span>
                <p className="font-serif-editorial line-clamp-3 text-[10px] font-semibold leading-tight text-ink-2">
                  {book.title}
                </p>
              </div>
            )}
          </div>
        ))}

        {Array.from({ length: Math.max(0, 4 - previewBooks.length) }).map((_, i) => (
          <div
            key={`empty_${i}`}
            className="h-full flex-1 rounded-[4px] border border-dashed border-line bg-transparent"
          />
        ))}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-accent-ink">
            {challenge.isPreset ? (
              <>
                <Sparkles className="h-3 w-3 text-gold" />
                Oficial
              </>
            ) : challenge.isPublic ? (
              <>
                <Globe className="h-3 w-3" />
                Comunidade
              </>
            ) : (
              <>
                <Lock className="h-3 w-3 text-ink-faint" />
                Privado
              </>
            )}
          </span>
          {stats.isCompleted ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent-ink">
              <Trophy className="h-3 w-3" />
              Concluído
            </span>
          ) : (
            <span className="text-[11px] font-medium tabular-nums text-ink-faint">
              {challenge.books.length} {challenge.books.length === 1 ? 'livro' : 'livros'}
            </span>
          )}
        </div>

        <h3 className="mt-1.5 line-clamp-1 text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-accent-ink">
          {challenge.title}
        </h3>
        <p className="text-xs font-medium text-ink-soft">{challenge.category}</p>

        {challenge.description && (
          <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-ink-soft">
            {challenge.description}
          </p>
        )}

        <div className="mt-auto pt-4">
          {stats.isJoined ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-ink-2">
                  {stats.isCompleted && <CheckCircle2 className="h-3.5 w-3.5 text-accent-ink" />}
                  <span className="tabular-nums">
                    {stats.completedCount} de {stats.totalBooks} lidos
                  </span>
                </span>
                <span
                  className={`font-semibold tabular-nums ${
                    stats.isCompleted ? 'text-accent-ink' : 'text-ink'
                  }`}
                >
                  {stats.percent}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${stats.percent}%`,
                    backgroundColor: stats.isCompleted ? 'var(--color-accent)' : accent,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between border-t border-line pt-3 text-[11px] text-ink-faint">
              <span className="inline-flex items-center gap-1 truncate">
                <Users className="h-3 w-3 shrink-0" />
                por{' '}
                <span className="truncate font-medium text-ink-soft">
                  {challenge.creatorDisplayName}
                </span>
              </span>
              <span className="shrink-0 font-medium text-accent-ink">Ver desafio</span>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}
