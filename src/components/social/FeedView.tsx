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
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#121619] px-6 py-16 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#6366f1]/10 text-[#6366f1]">
            <Rss className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-[#eef2f6]">Seu feed de leituras</h1>
          <p className="mt-2 max-w-md text-sm text-[#98a4b3]">
            Entre com sua conta Google para acompanhar as reviews e avaliações de quem você segue e
            da comunidade.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#6366f1] px-5 py-2.5 text-sm font-bold text-[#ffffff] transition-colors hover:bg-[#818cf8]"
          >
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
      {/* Cabeçalho + Abas estilo referência */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[#eef2f6] sm:text-3xl">Feed</h1>
          <button
            type="button"
            onClick={onFindPeople}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#121619] px-3 py-1.5 text-xs font-medium text-[#c3cdd9] transition-colors hover:border-[#6366f1]/60 hover:text-[#6366f1]"
          >
            <Users className="h-3.5 w-3.5" />
            Encontrar pessoas
          </button>
        </div>

        <div className="mt-3 flex items-center gap-6 border-b border-white/[0.08]">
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
                    ? 'border-[#6366f1] text-[#eef2f6]'
                    : 'border-transparent text-[#667384] hover:text-[#98a4b3]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {socialError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{socialError}</span>
        </div>
      )}

      {isLoadingCurrent ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton-shimmer h-44 rounded-2xl border border-white/[0.06]" />
          ))}
        </div>
      ) : activeTab === 'following' && followingCount === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-[#121619]/70 px-6 py-16 text-center">
          <Users className="h-8 w-8 text-[#667384]" />
          <h2 className="mt-3 text-base font-semibold text-[#eef2f6]">
            Você ainda não segue ninguém
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[#98a4b3]">
            Vá na aba Pessoas, pesquise leitores pelo @ ou e-mail e siga perfis para preencher seu
            feed.
          </p>
          <button
            type="button"
            onClick={onFindPeople}
            className="mt-5 cursor-pointer rounded-full bg-[#6366f1] px-4 py-2 text-xs font-bold text-[#ffffff] hover:bg-[#818cf8]"
          >
            Ir para Pessoas
          </button>
        </div>
      ) : displayedLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-[#121619]/70 px-6 py-16 text-center">
          <BookOpen className="h-8 w-8 text-[#667384]" />
          <p className="mt-3 text-sm text-[#98a4b3]">
            {activeTab === 'following'
              ? 'As pessoas que você segue ainda não publicaram reviews.'
              : 'Nenhuma review pública encontrada ainda.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.06] bg-[#101417]">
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
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6366f1]/15 text-xs font-bold text-[#6366f1]">
                        {log.authorDisplayName[0]?.toUpperCase() ?? 'L'}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#eef2f6]">
                        {log.authorUsername || log.authorDisplayName}
                      </p>
                      <p className="text-[11px] text-[#667384]">
                        {formatRelativeTime(log.createdAt)}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(authorRef)}
                    aria-label="Ver perfil do leitor"
                    className="cursor-pointer rounded-full p-1.5 text-[#667384] transition-colors hover:bg-white/[0.05] hover:text-[#eef2f6]"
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
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f5b942]/40 bg-[#f5b942]/10 px-3 py-1.5 text-xs font-medium text-[#f5b942]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Contém spoilers — clique para revelar
                      </button>
                    ) : (
                      <p className="whitespace-pre-line text-sm leading-relaxed text-[#dbe3ec]">
                        {log.reviewText}
                      </p>
                    )}
                  </div>
                )}

                {/* Card embutido do livro (clicável para abrir detalhes) */}
                <button
                  type="button"
                  onClick={() => onSelectBook(bookObj)}
                  className="flex w-full cursor-pointer gap-3.5 rounded-xl border border-white/[0.06] bg-[#161b20] p-3 text-left transition-colors hover:border-white/15"
                >
                  <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-white/[0.08] bg-[#0a0d10]">
                    {log.bookSnapshot.coverUrl ? (
                      <img
                        src={log.bookSnapshot.coverUrl}
                        alt={log.bookSnapshot.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-1.5 text-center text-[10px] text-[#98a4b3]">
                        {log.bookSnapshot.title}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 py-0.5">
                    {log.rating ? (
                      <div className="mb-1.5 inline-flex items-center gap-1 text-xs font-bold text-[#f5b942]">
                        <Star className="h-3.5 w-3.5 fill-[#f5b942]" />
                        {log.rating.toFixed(1)}
                      </div>
                    ) : null}

                    <h3 className="line-clamp-1 text-sm font-bold text-[#eef2f6]">
                      {log.bookSnapshot.title}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[#98a4b3]">
                      {log.bookSnapshot.authors.join(', ')}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {log.bookSnapshot.publishedYear && (
                        <span className="rounded-md border border-white/[0.06] bg-[#0e1215] px-2 py-0.5 text-[10px] font-medium tabular-nums text-[#98a4b3]">
                          {log.bookSnapshot.publishedYear}
                        </span>
                      )}
                      {log.bookSnapshot.pageCount && (
                        <span className="rounded-md border border-white/[0.06] bg-[#0e1215] px-2 py-0.5 text-[10px] font-medium tabular-nums text-[#98a4b3]">
                          {log.bookSnapshot.pageCount} págs
                        </span>
                      )}
                      {log.isReread && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-[#0e1215] px-2 py-0.5 text-[10px] font-medium text-[#6366f1]">
                          <Repeat2 className="h-3 w-3" />
                          Releitura
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {/* Barra de ações (Curtir, Comentar, Salvar em Quero ler) */}
                <div className="flex items-center justify-between pt-1 text-xs text-[#667384]">
                  <div className="flex items-center gap-6">
                    <button
                      type="button"
                      onClick={() => void onToggleLike(log)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 transition-colors ${
                        isLiked ? 'text-rose-400' : 'hover:text-[#eef2f6]'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isLiked ? 'fill-rose-400' : ''}`} />
                      {displayLikes > 0 && <span className="tabular-nums">{displayLikes}</span>}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenComments((prev) => ({ ...prev, [log.id]: !prev[log.id] }))
                      }
                      className={`inline-flex cursor-pointer items-center gap-1.5 transition-colors ${
                        isCommentsOpen ? 'text-[#6366f1]' : 'hover:text-[#eef2f6]'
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
                      isSaved ? 'text-[#6366f1]' : 'hover:text-[#eef2f6]'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-[#6366f1]' : ''}`} />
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
