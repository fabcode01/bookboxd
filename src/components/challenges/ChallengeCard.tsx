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
  const accent = challenge.accentColor ?? '#10e072';

  return (
    <button
      type="button"
      onClick={() => onSelect(challenge)}
      className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-[#151a22] text-left transition-all hover:border-[#344054] active:scale-[0.99] ${
        stats.isCompleted
          ? 'border-[#10e072]/50'
          : stats.isJoined
            ? 'border-[#344054]'
            : 'border-[#262e3d]'
      }`}
    >
      {/* Mosaico de capas */}
      <div className="relative flex h-36 items-end gap-1.5 overflow-hidden border-b border-[#262e3d]/70 bg-[#0e1116] p-3 sm:h-40">
        {/* Glow sutil */}
        <div
          className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-20 blur-2xl"
          style={{ backgroundColor: accent }}
        />

        {previewBooks.map((book, idx) => (
          <div
            key={book.bookId}
            className="relative h-full flex-1 overflow-hidden rounded-md border border-white/10 bg-[#1c222d] shadow-lg transition-transform duration-200 sm:group-hover:-translate-y-1"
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
              <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#212938] to-[#11161d] p-2">
                <span className="text-[9px] font-bold tabular-nums text-[#697586]">
                  #{book.order}
                </span>
                <p className="font-serif-editorial line-clamp-3 text-[10px] font-semibold leading-tight text-[#c3cdd9]">
                  {book.title}
                </p>
              </div>
            )}
          </div>
        ))}

        {/* Preenchimento visual se tiver menos de 4 livros */}
        {Array.from({ length: Math.max(0, 4 - previewBooks.length) }).map((_, i) => (
          <div
            key={`empty_${i}`}
            className="h-full flex-1 rounded-md border border-dashed border-[#262e3d]/60 bg-[#12171f]/50"
          />
        ))}

        {/* Badge superior */}
        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
          {challenge.isPreset ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0e1116]/90 px-2.5 py-0.5 text-[10px] font-semibold text-[#f5b942] ring-1 ring-[#f5b942]/30 backdrop-blur-sm">
              <Sparkles className="h-2.5 w-2.5" />
              Oficial
            </span>
          ) : challenge.isPublic ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0e1116]/90 px-2.5 py-0.5 text-[10px] font-medium text-[#c3cdd9] ring-1 ring-white/10 backdrop-blur-sm">
              <Globe className="h-2.5 w-2.5 text-[#10e072]" />
              Comunidade
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0e1116]/90 px-2.5 py-0.5 text-[10px] font-medium text-[#9aa5b5] ring-1 ring-white/10 backdrop-blur-sm">
              <Lock className="h-2.5 w-2.5" />
              Privado
            </span>
          )}
        </div>

        {stats.isCompleted && (
          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#10e072] px-2.5 py-0.5 text-[10px] font-bold text-[#07120c] shadow">
            <Trophy className="h-3 w-3" />
            Concluído
          </span>
        )}
      </div>

      {/* Conteúdo */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#10e072]">
              {challenge.category}
            </span>
            <h3 className="font-serif-editorial mt-0.5 line-clamp-1 text-lg font-bold text-[#eef2f6] transition-colors group-hover:text-[#10e072]">
              {challenge.title}
            </h3>
          </div>
          <span className="shrink-0 rounded-md bg-[#1c222d] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#c3cdd9]">
            {challenge.books.length} {challenge.books.length === 1 ? 'livro' : 'livros'}
          </span>
        </div>

        {challenge.description && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#9aa5b5]">
            {challenge.description}
          </p>
        )}

        <div className="mt-auto pt-4">
          {stats.isJoined ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-[#c3cdd9]">
                  {stats.isCompleted && <CheckCircle2 className="h-3.5 w-3.5 text-[#10e072]" />}
                  <span className="tabular-nums">
                    {stats.completedCount} de {stats.totalBooks} lidos
                  </span>
                </span>
                <span
                  className={`font-bold tabular-nums ${
                    stats.isCompleted ? 'text-[#10e072]' : 'text-[#eef2f6]'
                  }`}
                >
                  {stats.percent}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#0e1116]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${stats.percent}%`,
                    backgroundColor: stats.isCompleted ? '#10e072' : accent,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between border-t border-[#262e3d]/60 pt-2.5 text-[11px] text-[#697586]">
              <span className="inline-flex items-center gap-1 truncate">
                <Users className="h-3 w-3 shrink-0" />
                por <span className="truncate font-medium text-[#9aa5b5]">{challenge.creatorDisplayName}</span>
              </span>
              <span className="shrink-0 font-semibold text-[#10e072]">Ver desafio →</span>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}
