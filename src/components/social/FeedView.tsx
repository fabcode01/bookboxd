import { useState } from 'react';
import type { User } from 'firebase/auth';
import { AlertCircle, BookOpen, Eye, LogIn, RotateCcw, Rss, Users } from 'lucide-react';
import type { ReadingLog, SocialUserRef, UserProfile } from '../../types/bookbox';
import { StarRating } from '../books/StarRating';
import { CommentsSection } from '../friends/CommentsSection';

interface FeedViewProps {
  user: User | null;
  profile: UserProfile | null;
  followingCount: number;
  feedLogs: ReadingLog[];
  isLoadingFeed: boolean;
  socialError: string | null;
  onOpenUserProfile: (target: SocialUserRef) => void;
  onFindPeople: () => void;
  onSignIn: () => void;
}

export function FeedView({
  user,
  profile,
  followingCount,
  feedLogs,
  isLoadingFeed,
  socialError,
  onOpenUserProfile,
  onFindPeople,
  onSignIn,
}: FeedViewProps) {
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  if (!user) {
    return (
      <section className="mx-auto max-w-2xl">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#262e3d] bg-[#151a22] px-6 py-16 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#10e072]/10 text-[#10e072]">
            <Rss className="h-7 w-7" />
          </span>
          <h1 className="font-serif-editorial mt-4 text-2xl font-bold text-[#eef2f6]">
            Seu feed de leituras
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#9aa5b5]">
            Entre com sua conta Google para acompanhar as reviews e avaliações de quem você segue.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#10e072] px-5 py-2.5 text-sm font-bold text-[#07120c] transition-colors hover:bg-[#2cf088]"
          >
            <LogIn className="h-4 w-4" />
            Entrar com Google
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-2 border-b border-[#262e3d] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#eef2f6] sm:text-3xl">
            Feed
          </h1>
          <p className="mt-1 text-sm text-[#9aa5b5]">
            Reviews e avaliações recentes das pessoas que você segue.
          </p>
        </div>
        <button
          type="button"
          onClick={onFindPeople}
          className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full border border-[#262e3d] bg-[#151a22] px-3.5 py-1.5 text-xs font-medium text-[#c3cdd9] transition-colors hover:border-[#10e072] hover:text-[#10e072]"
        >
          <Users className="h-3.5 w-3.5" />
          Encontrar pessoas
        </button>
      </div>

      {socialError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{socialError}</span>
        </div>
      )}

      {isLoadingFeed ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton-shimmer h-36 rounded-xl border border-[#262e3d]" />
          ))}
        </div>
      ) : followingCount === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#262e3d] bg-[#151a22]/60 px-6 py-16 text-center">
          <Users className="h-8 w-8 text-[#697586]" />
          <h2 className="mt-3 text-base font-semibold text-[#eef2f6]">
            Você ainda não segue ninguém
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[#9aa5b5]">
            Vá na aba Pessoas, pesquise leitores pelo @ ou e-mail e siga perfis para preencher seu
            feed.
          </p>
          <button
            type="button"
            onClick={onFindPeople}
            className="mt-5 cursor-pointer rounded-full bg-[#10e072] px-4 py-2 text-xs font-bold text-[#07120c] hover:bg-[#2cf088]"
          >
            Ir para Pessoas
          </button>
        </div>
      ) : feedLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#262e3d] bg-[#151a22]/60 px-6 py-16 text-center">
          <BookOpen className="h-8 w-8 text-[#697586]" />
          <p className="mt-3 text-sm text-[#9aa5b5]">
            As pessoas que você segue ainda não publicaram reviews.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {feedLogs.map((log) => {
            const isSpoilerHidden = log.containsSpoilers && !revealedSpoilers[log.id];
            const authorRef: SocialUserRef = {
              uid: log.uid,
              username: log.authorUsername,
              displayName: log.authorDisplayName,
              email: '',
              ...(log.authorAvatarUrl ? { avatarUrl: log.authorAvatarUrl } : {}),
              createdAt: log.createdAt,
            };

            return (
              <article
                key={log.id}
                className="rounded-xl border border-[#262e3d] bg-[#151a22] p-3.5 sm:p-5"
              >
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#262e3d]/60 pb-3">
                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(authorRef)}
                    className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left transition-opacity hover:opacity-85"
                  >
                    {log.authorAvatarUrl ? (
                      <img
                        src={log.authorAvatarUrl}
                        alt={log.authorDisplayName}
                        className="h-7 w-7 rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#10e072]/15 text-xs font-bold text-[#10e072]">
                        {log.authorDisplayName[0]?.toUpperCase() ?? 'L'}
                      </span>
                    )}
                    <p className="truncate text-xs text-[#9aa5b5]">
                      <span className="font-semibold text-[#eef2f6] hover:text-[#10e072]">
                        {log.authorDisplayName}
                      </span>{' '}
                      <span className="text-[#697586]">@{log.authorUsername}</span> registrou
                    </p>
                  </button>
                  <span className="shrink-0 text-[11px] tabular-nums text-[#697586]">
                    {new Date(`${log.readDate}T12:00:00`).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex gap-3 sm:gap-4">
                  <div className="h-24 w-16 shrink-0 overflow-hidden rounded-md border border-[#262e3d] bg-[#0e1116] sm:h-28 sm:w-20">
                    {log.bookSnapshot.coverUrl && (
                      <img
                        src={log.bookSnapshot.coverUrl}
                        alt={log.bookSnapshot.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-serif-editorial text-lg font-semibold leading-snug text-[#eef2f6]">
                      {log.bookSnapshot.title}
                    </h3>
                    <p className="text-xs text-[#9aa5b5]">
                      {log.bookSnapshot.authors.join(', ')}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      {log.rating ? (
                        <StarRating value={log.rating} readOnly size="sm" showValue />
                      ) : null}
                      {log.isReread && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#1c222d] px-2 py-0.5 text-[11px] text-[#9aa5b5]">
                          <RotateCcw className="h-3 w-3" />
                          Releitura
                        </span>
                      )}
                    </div>

                    {log.reviewText ? (
                      <div className="mt-3">
                        {isSpoilerHidden ? (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedSpoilers((prev) => ({ ...prev, [log.id]: true }))
                            }
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f5b942]/40 bg-[#f5b942]/10 px-3 py-1.5 text-xs font-medium text-[#f5b942]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Contém spoilers — clique para revelar
                          </button>
                        ) : (
                          <p className="font-serif-editorial whitespace-pre-line text-sm leading-relaxed text-[#c3cdd9]">
                            {log.reviewText}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2.5 text-xs italic text-[#697586]">
                        Sem resenha escrita.
                      </p>
                    )}
                  </div>
                </div>

                <CommentsSection logId={log.id} user={user} profile={profile} />
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
