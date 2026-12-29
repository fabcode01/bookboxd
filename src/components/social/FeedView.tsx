import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Eye,
  Heart,
  LogIn,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  Rss,
  Star,
  Users,
} from 'lucide-react';
import type {
  Book,
  ReadingLog,
  SocialUserRef,
  UserBookState,
  UserProfile,
} from '../../types/bookbox';
import { CommentsSection } from '../friends/CommentsSection';

type FeedTab = 'following' | 'popular';

interface FeedViewProps {
  user: User | null;
  profile: UserProfile | null;
  followingCount: number;
  feedLogs: ReadingLog[];
  communityLogs: ReadingLog[];
  userBooks: Record<string, UserBookState>;
  likedLogIds: Record<string, boolean>;
  likeCounts: Record<string, number>;
  isLoadingFeed: boolean;
  isLoadingCommunity: boolean;
  socialError: string | null;
  onToggleLike: (log: ReadingLog) => Promise<void>;
  onToggleSaveBook: (book: Book) => void;
  onSelectBook: (book: Book) => void;
  onOpenUserProfile: (target: SocialUserRef) => void;
  onFindPeople: () => void;
  onSignIn: () => void;
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'agora';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `há ${Math.max(1, mins)}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `há ${days}d`;
  return new Date(isoDate).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

function logToBook(log: ReadingLog): Book {
  return {
    id: log.bookId,
    title: log.bookSnapshot.title,
    authors: log.bookSnapshot.authors,
    publishedYear: log.bookSnapshot.publishedYear,
    pageCount: log.bookSnapshot.pageCount,
    categories: [],
    description: '',
    thumbnail: log.bookSnapshot.coverUrl,
    coverLarge: log.bookSnapshot.coverUrl,
    source: log.bookId.startsWith('ol_') ? 'open_library' : 'google_books',
  };
}

export function FeedView({
  user,
  profile,
  followingCount,
  feedLogs,
  communityLogs,
  userBooks,
  likedLogIds,
  likeCounts,
  isLoadingFeed,
  isLoadingCommunity,
  socialError,
  onToggleLike,
  onToggleSaveBook,
  onSelectBook,
  onOpenUserProfile,
  onFindPeople,
  onSignIn,
}: FeedViewProps) {
  const [activeTab, setActiveTab] = useState<FeedTab>('following');
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});

  if (!user) {
    return (
      <section className="mx-auto max-w-2xl">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-16 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent-ink">
            <Rss className="h-5.5 w-5.5" />
          </span>
          <p className="mt-4 eyebrow">Comunidade</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink sm:text-3xl">Seu feed de leituras</h1>
          <p className="mt-2 max-w-md text-sm text-ink-soft">
            Entre com sua conta Google para acompanhar as resenhas e avaliações de quem você segue e
            da comunidade.
          </p>
          <button type="button" onClick={onSignIn} className="btn btn-primary mt-6 h-10 px-4">
            <LogIn className="h-4 w-4" />
            Entrar com Google
          </button>
        </div>
      </section>
    );
  }

  const basePopular = communityLogs.length > 0 ? communityLogs : feedLogs;
  const displayedLogs =
    activeTab === 'following'
      ? feedLogs
      : [...basePopular].sort((a, b) => {
          const likesDiff =
            (likeCounts[b.id] ?? b.likesCount ?? 0) -
            (likeCounts[a.id] ?? a.likesCount ?? 0);
          if (likesDiff !== 0) return likesDiff;
          return (b.rating ?? 0) - (a.rating ?? 0);
        });

  const isLoadingCurrent =
    activeTab === 'following' ? isLoadingFeed : isLoadingCommunity && basePopular.length === 0;

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Comunidade</p>
            <h1 className="mt-1 text-[2rem] font-semibold leading-none text-ink sm:text-[2.5rem]">
              Feed
            </h1>
          </div>
          <button type="button" onClick={onFindPeople} className="btn btn-secondary h-9">
            <Users className="h-3.5 w-3.5" />
            Encontrar pessoas
          </button>
        </div>

        <div className="mt-3 flex items-center gap-6 border-b border-line">
          {(
            [
              { id: 'following', label: 'Seguindo' },
              { id: 'popular', label: 'Popular' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer border-b-2 pb-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'border-accent text-ink'
                    : 'border-transparent text-ink-faint hover:text-ink-soft'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {socialError && (
        <div className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          <span>{socialError}</span>
        </div>
      )}

      {isLoadingCurrent ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton-shimmer h-44 rounded-2xl border border-line" />
          ))}
        </div>
      ) : activeTab === 'following' && followingCount === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/70 px-6 py-16 text-center">
          <Users className="h-7 w-7 text-ink-faint" />
          <h2 className="mt-3 text-xl font-semibold text-ink">Você ainda não segue ninguém</h2>
          <p className="mt-1 max-w-sm text-sm text-ink-soft">
            Vá na aba Pessoas, pesquise leitores pelo @ ou e-mail e siga perfis para preencher seu
            feed.
          </p>
          <button type="button" onClick={onFindPeople} className="btn btn-primary mt-5 h-10 px-4">
            Ir para Pessoas
          </button>
        </div>
      ) : displayedLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/70 px-6 py-16 text-center">
          <BookOpen className="h-8 w-8 text-ink-faint" />
          <p className="mt-3 text-sm text-ink-soft">
            {activeTab === 'following'
              ? 'As pessoas que você segue ainda não publicaram reviews.'
              : 'Nenhuma review pública encontrada ainda.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {displayedLogs.map((log) => {
            const isSpoilerHidden = log.containsSpoilers && !revealedSpoilers[log.id];
            const isLiked = Boolean(likedLogIds[log.id]);
            const displayLikes = likeCounts[log.id] ?? log.likesCount ?? 0;
            const shelfStatus = userBooks[log.bookId]?.status;
            const isSaved = shelfStatus === 'want_to_read';
            const isCommentsOpen = Boolean(openComments[log.id]);
            const bookObj = logToBook(log);
            const authorRef: SocialUserRef = {
              uid: log.uid,
              username: log.authorUsername,
              displayName: log.authorDisplayName,
              email: '',
              ...(log.authorAvatarUrl ? { avatarUrl: log.authorAvatarUrl } : {}),
              createdAt: log.createdAt,
            };

            return (
              <article key={log.id} className="space-y-3 p-4 sm:p-5">
                {/* Cabeçalho do post: Avatar + nome + tempo + menu */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(authorRef)}
                    className="flex min-w-0 cursor-pointer items-center gap-3 text-left transition-opacity hover:opacity-85"
                  >
                    {log.authorAvatarUrl ? (
                      <img
                        src={log.authorAvatarUrl}
                        alt={log.authorDisplayName}
                        className="h-9 w-9 shrink-0 rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent-ink">
                        {log.authorDisplayName[0]?.toUpperCase() ?? 'L'}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {log.authorUsername || log.authorDisplayName}
                      </p>
                      <p className="text-[11px] text-ink-faint">
                        {formatRelativeTime(log.createdAt)}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(authorRef)}
                    aria-label="Ver perfil do leitor"
                    className="cursor-pointer rounded-full p-1.5 text-ink-faint transition-colors hover:bg-ink/5 hover:text-ink"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </div>

                {/* Texto da review acima do card do livro */}
                {log.reviewText && (
                  <div>
                    {isSpoilerHidden ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedSpoilers((prev) => ({ ...prev, [log.id]: true }))
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-medium text-gold"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Contém spoilers — clique para revelar
                      </button>
                    ) : (
                      <p className="whitespace-pre-line text-sm leading-relaxed text-ink-2">
                        {log.reviewText}
                      </p>
                    )}
                  </div>
                )}

                {/* Card embutido do livro (clicável para abrir detalhes) */}
                <button
                  type="button"
                  onClick={() => onSelectBook(bookObj)}
                  className="flex w-full cursor-pointer gap-4 rounded-xl border border-line bg-paper p-3 text-left transition-colors hover:border-line-strong"
                >
                  <div className="book-cover-frame h-24 w-16 shrink-0">
                    {log.bookSnapshot.coverUrl ? (
                      <img
                        src={log.bookSnapshot.coverUrl}
                        alt={log.bookSnapshot.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-1.5 text-center text-[10px] text-ink-soft">
                        {log.bookSnapshot.title}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 py-0.5">
                    {log.rating ? (
                      <div className="mb-1.5 inline-flex items-center gap-1 text-xs font-bold text-gold">
                        <Star className="h-3.5 w-3.5 fill-gold" />
                        {log.rating.toFixed(1)}
                      </div>
                    ) : null}

                    <h3 className="line-clamp-1 font-serif-editorial text-[15px] font-semibold text-ink">
                      {log.bookSnapshot.title}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-ink-soft">
                      {log.bookSnapshot.authors.join(', ')}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {log.bookSnapshot.publishedYear && (
                        <span className="rounded-md border border-line bg-paper px-2 py-0.5 text-[10px] font-medium tabular-nums text-ink-soft">
                          {log.bookSnapshot.publishedYear}
                        </span>
                      )}
                      {log.bookSnapshot.pageCount && (
                        <span className="rounded-md border border-line bg-paper px-2 py-0.5 text-[10px] font-medium tabular-nums text-ink-soft">
                          {log.bookSnapshot.pageCount} págs
                        </span>
                      )}
                      {log.isReread && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-line bg-paper px-2 py-0.5 text-[10px] font-medium text-accent-ink">
                          <Repeat2 className="h-3 w-3" />
                          Releitura
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {/* Barra de ações (Curtir, Comentar, Salvar em Quero ler) */}
                <div className="flex items-center justify-between pt-1 text-xs text-ink-faint">
                  <div className="flex items-center gap-6">
                    <button
                      type="button"
                      onClick={() => void onToggleLike(log)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 transition-colors ${
                        isLiked ? 'text-danger' : 'hover:text-ink'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isLiked ? 'fill-danger' : ''}`} />
                      {displayLikes > 0 && <span className="tabular-nums">{displayLikes}</span>}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenComments((prev) => ({ ...prev, [log.id]: !prev[log.id] }))
                      }
                      className={`inline-flex cursor-pointer items-center gap-1.5 transition-colors ${
                        isCommentsOpen ? 'text-accent-ink' : 'hover:text-ink'
                      }`}
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Comentar</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleSaveBook(bookObj)}
                    aria-label={isSaved ? 'Remover de Quero ler' : 'Salvar em Quero ler'}
                    title={isSaved ? 'Salvo em Quero ler' : 'Salvar em Quero ler'}
                    className={`cursor-pointer transition-colors ${
                      isSaved ? 'text-accent-ink' : 'hover:text-ink'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-accent' : ''}`} />
                  </button>
                </div>

                {isCommentsOpen && (
                  <div className="pt-1">
                    <CommentsSection logId={log.id} user={user} profile={profile} />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
