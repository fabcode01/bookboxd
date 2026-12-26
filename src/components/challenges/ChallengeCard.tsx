import { CheckCircle2, Globe, Lock, Sparkles, Trophy, Users } from 'lucide-react';
import type { ChallengeStats } from '../../hooks/useChallenges';
import type { ReadingChallenge } from '../../types/bookbox';
import { resolveAccentColor } from '../../utils/accent';

interface ChallengeCardProps {
  challenge: ReadingChallenge;
  stats: ChallengeStats;
  onSelect: (challenge: ReadingChallenge) => void;
}

export function ChallengeCard({ challenge, stats, onSelect }: ChallengeCardProps) {
  const previewBooks = challenge.books.slice(0, 4);
  const accent = resolveAccentColor(challenge.accentColor);

  return (
    <button
      type="button"
      onClick={() => onSelect(challenge)}
      className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-[#16211e] text-left transition-all hover:border-[#374c44] active:scale-[0.99] ${
        stats.isCompleted
          ? 'border-[#f2b84b]/50'
          : stats.isJoined
            ? 'border-[#374c44]'
            : 'border-[#263631]'
      }`}
    >
      {/* Mosaico de capas */}
      <div className="relative flex h-36 items-end gap-1.5 overflow-hidden border-b border-[#263631]/70 bg-[#0f1715] p-3 sm:h-40">
        {/* Glow sutil */}
        <div
          className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-20 blur-2xl"
          style={{ backgroundColor: accent }}
        />

        {previewBooks.map((book, idx) => (
          <div
            key={book.bookId}
            className="relative h-full flex-1 overflow-hidden rounded-md border border-white/10 bg-[#1d2a26] shadow-lg transition-transform duration-200 sm:group-hover:-translate-y-1"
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
              <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#22302b] to-[#111a17] p-2">
                <span className="text-[9px] font-bold tabular-nums text-[#7f8f87]">
                  #{book.order}
                </span>
                <p className="font-serif-editorial line-clamp-3 text-[10px] font-semibold leading-tight text-[#cbd6cf]">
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
            className="h-full flex-1 rounded-md border border-dashed border-[#263631]/60 bg-[#131d1a]/50"
          />
        ))}

        {/* Badge superior */}
        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
          {challenge.isPreset ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0f1715]/90 px-2.5 py-0.5 text-[10px] font-semibold text-[#ffc65c] ring-1 ring-[#ffc65c]/30 backdrop-blur-sm">
              <Sparkles className="h-2.5 w-2.5" />
              Oficial
            </span>
          ) : challenge.isPublic ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0f1715]/90 px-2.5 py-0.5 text-[10px] font-medium text-[#cbd6cf] ring-1 ring-white/10 backdrop-blur-sm">
              <Globe className="h-2.5 w-2.5 text-[#f2b84b]" />
              Comunidade
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0f1715]/90 px-2.5 py-0.5 text-[10px] font-medium text-[#a8b6ae] ring-1 ring-white/10 backdrop-blur-sm">
              <Lock className="h-2.5 w-2.5" />
              Privado
            </span>
          )}
        </div>

        {stats.isCompleted && (
          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#f2b84b] px-2.5 py-0.5 text-[10px] font-bold text-[#1c1405] shadow">
            <Trophy className="h-3 w-3" />
            Concluído
          </span>
        )}
      </div>

      {/* Conteúdo */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#f2b84b]">
              {challenge.category}
            </span>
            <h3 className="font-serif-editorial mt-0.5 line-clamp-1 text-lg font-bold text-[#f5f2e9] transition-colors group-hover:text-[#f2b84b]">
              {challenge.title}
            </h3>
          </div>
          <span className="shrink-0 rounded-md bg-[#1d2a26] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#cbd6cf]">
            {challenge.books.length} {challenge.books.length === 1 ? 'livro' : 'livros'}
          </span>
        </div>

        {challenge.description && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#a8b6ae]">
            {challenge.description}
          </p>
        )}

        <div className="mt-auto pt-4">
          {stats.isJoined ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-[#cbd6cf]">
                  {stats.isCompleted && <CheckCircle2 className="h-3.5 w-3.5 text-[#f2b84b]" />}
                  <span className="tabular-nums">
                    {stats.completedCount} de {stats.totalBooks} lidos
                  </span>
                </span>
                <span
                  className={`font-bold tabular-nums ${
                    stats.isCompleted ? 'text-[#f2b84b]' : 'text-[#f5f2e9]'
                  }`}
                >
                  {stats.percent}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f1715]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${stats.percent}%`,
                    backgroundColor: stats.isCompleted ? '#f2b84b' : accent,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between border-t border-[#263631]/60 pt-2.5 text-[11px] text-[#7f8f87]">
              <span className="inline-flex items-center gap-1 truncate">
                <Users className="h-3 w-3 shrink-0" />
                por <span className="truncate font-medium text-[#a8b6ae]">{challenge.creatorDisplayName}</span>
              </span>
              <span className="shrink-0 font-semibold text-[#f2b84b]">Ver desafio →</span>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}
