import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  RotateCcw,
  Star,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { COLLECTIONS, db } from '../../services/firebase';
import type { ReadingLog, SocialUserRef, UserProfile } from '../../types/bookbox';
import { StarRating } from '../books/StarRating';
import { CommentsSection } from '../friends/CommentsSection';

interface UserProfileViewProps {
  target: SocialUserRef;
  currentUser: User | null;
  currentProfile: UserProfile | null;
  isFollowing: boolean;
  onBack: () => void;
  onFollow: (target: SocialUserRef) => Promise<void>;
  onUnfollow: (targetUid: string) => Promise<void>;
  onOpenUser: (target: SocialUserRef) => void;
}

export function UserProfileView({
  target,
  currentUser,
  currentProfile,
  isFollowing,
  onBack,
  onFollow,
  onUnfollow,
  onOpenUser,
}: UserProfileViewProps) {
  const [targetProfile, setTargetProfile] = useState<UserProfile | null>(null);
  const [followers, setFollowers] = useState<SocialUserRef[]>([]);
  const [following, setFollowing] = useState<SocialUserRef[]>([]);
  const [publicLogs, setPublicLogs] = useState<ReadingLog[]>([]);
  const [activeTab, setActiveTab] = useState<'reviews' | 'followers' | 'following'>('reviews');
  const [isTogglingFollow, setIsTogglingFollow] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(true);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActiveTab('reviews');
    if (!db) return;

    // Carrega bio/dados mais recentes do perfil
    void getDoc(doc(db, COLLECTIONS.users, target.uid)).then((snap) => {
      if (snap.exists()) setTargetProfile(snap.data() as UserProfile);
    });

    // Contadores e listas ao vivo
    const unsubFollowers = onSnapshot(
      collection(db, COLLECTIONS.users, target.uid, COLLECTIONS.followers),
      (snap) => {
        const items: SocialUserRef[] = [];
        snap.forEach((d) => items.push({ ...(d.data() as SocialUserRef), uid: d.id }));
        items.sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR'));
        setFollowers(items);
      }
    );

    const unsubFollowing = onSnapshot(
      collection(db, COLLECTIONS.users, target.uid, COLLECTIONS.following),
      (snap) => {
        const items: SocialUserRef[] = [];
        snap.forEach((d) => items.push({ ...(d.data() as SocialUserRef), uid: d.id }));
        items.sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR'));
        setFollowing(items);
      }
    );

    setIsLoadingLogs(true);
    const logsQuery = query(
      collection(db, COLLECTIONS.logs),
      where('uid', '==', target.uid),
      where('visibility', '==', 'public')
    );

    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const items: ReadingLog[] = [];
        snap.forEach((d) => items.push({ ...(d.data() as ReadingLog), id: d.id }));
        items.sort((a, b) => {
          const byDate = b.readDate.localeCompare(a.readDate);
          return byDate !== 0 ? byDate : b.createdAt.localeCompare(a.createdAt);
        });
        setPublicLogs(items);
        setIsLoadingLogs(false);
      },
      () => setIsLoadingLogs(false)
    );

    return () => {
      unsubFollowers();
      unsubFollowing();
      unsubLogs();
    };
  }, [target.uid]);

  const stats = useMemo(() => {
    const rated = publicLogs.filter((l) => typeof l.rating === 'number');
    const avg =
      rated.length > 0
        ? rated.reduce((sum, l) => sum + (l.rating ?? 0), 0) / rated.length
        : 0;
    const year = String(new Date().getFullYear());
    const pagesThisYear = publicLogs
      .filter((l) => l.readDate.startsWith(year))
      .reduce((sum, l) => sum + (l.bookSnapshot.pageCount ?? 0), 0);
    return { reviews: publicLogs.length, pagesThisYear, avg };
  }, [publicLogs]);

  const isMe = currentUser?.uid === target.uid;
  const displayName = targetProfile?.displayName ?? target.displayName;
  const username = targetProfile?.username ?? target.username;
  const avatarUrl = targetProfile?.avatarUrl ?? target.avatarUrl;

  const handleToggleFollow = async () => {
    if (isTogglingFollow || isMe) return;
    setIsTogglingFollow(true);
    try {
      if (isFollowing) {
        await onUnfollow(target.uid);
      } else {
        await onFollow({
          uid: target.uid,
          username,
          displayName,
          email: targetProfile?.email ?? target.email,
          ...(avatarUrl ? { avatarUrl } : {}),
          createdAt: target.createdAt,
        });
      }
    } finally {
      setIsTogglingFollow(false);
    }
  };

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#9aa5b5] transition-colors hover:text-[#eef2f6]"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar
      </button>

      {/* Cabeçalho do perfil */}
      <div className="rounded-2xl border border-[#262e3d] bg-[#151a22] p-4 sm:p-6">
        {/* Linha superior: Identidade + Seguidores/Seguindo separados */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-5">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-14 w-14 shrink-0 rounded-full border border-[#6366f1]/40 object-cover sm:h-16 sm:w-16"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#6366f1]/40 bg-[#6366f1]/10 text-xl font-bold text-[#6366f1] sm:h-16 sm:w-16">
                {displayName[0]?.toUpperCase() ?? 'L'}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="font-serif-editorial truncate text-xl font-bold text-[#eef2f6] sm:text-2xl">
                {displayName}
              </h1>
              <p className="truncate text-xs text-[#9aa5b5]">@{username}</p>
              {targetProfile?.bio && (
                <p className="mt-1 text-xs italic text-[#9aa5b5]">{targetProfile.bio}</p>
              )}

              {!isMe && currentUser && (
                <button
                  type="button"
                  disabled={isTogglingFollow}
                  onClick={() => void handleToggleFollow()}
                  className={`mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold transition-all disabled:opacity-60 ${
                    isFollowing
                      ? 'border border-[#6366f1]/50 bg-[#6366f1]/15 text-[#6366f1] hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300'
                      : 'bg-[#6366f1] text-[#ffffff] hover:bg-[#818cf8]'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <UserCheck className="h-3.5 w-3.5" />
                      Seguindo
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5" />
                      Seguir
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Seguidores e Seguindo separados no topo */}
          <div className="flex w-full items-center justify-around gap-2 rounded-xl border border-[#262e3d] bg-[#0e1116]/70 px-2 py-1.5 sm:w-auto sm:justify-start sm:self-start">
            <button
              type="button"
              onClick={() => setActiveTab('followers')}
              className="flex flex-1 cursor-pointer items-baseline justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors hover:bg-[#1c222d] sm:flex-initial"
            >
              <span className="text-sm font-bold tabular-nums text-[#eef2f6]">
                {followers.length}
              </span>
              <span className="text-xs text-[#9aa5b5]">Seguidores</span>
            </button>
            <span className="h-4 w-px bg-[#262e3d]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setActiveTab('following')}
              className="flex flex-1 cursor-pointer items-baseline justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors hover:bg-[#1c222d] sm:flex-initial"
            >
              <span className="text-sm font-bold tabular-nums text-[#eef2f6]">
                {following.length}
              </span>
              <span className="text-xs text-[#9aa5b5]">Seguindo</span>
            </button>
          </div>
        </div>

        {/* Estatísticas de leitura separadas abaixo */}
        <div className="mt-5 grid grid-cols-3 gap-4 border-t border-[#262e3d]/80 pt-4 text-center sm:max-w-md sm:text-left">
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className="cursor-pointer rounded-lg p-1 transition-colors hover:bg-[#1c222d]"
          >
            <p className="text-xl font-bold tabular-nums text-[#eef2f6]">{stats.reviews}</p>
            <p className="text-[11px] uppercase tracking-wider text-[#697586]">Reviews</p>
          </button>
          <div className="p-1">
            <p className="text-xl font-bold tabular-nums text-[#eef2f6]">
              {stats.pagesThisYear.toLocaleString('pt-BR')}
            </p>
            <p className="text-[11px] uppercase tracking-wider text-[#697586]">
              Págs {new Date().getFullYear()}
            </p>
          </div>
          <div className="p-1">
            <p className="inline-flex items-center gap-1 text-xl font-bold tabular-nums text-[#6366f1]">
              <Star className="h-4 w-4 fill-[#6366f1]" />
              {stats.avg > 0 ? stats.avg.toFixed(1) : '—'}
            </p>
            <p className="text-[11px] uppercase tracking-wider text-[#697586]">Média</p>
          </div>
        </div>
      </div>

      {/* Abas */}
      <div className="flex items-center gap-2 border-b border-[#262e3d]">
        {(
          [
            { id: 'reviews', label: `Reviews (${publicLogs.length})` },
            { id: 'followers', label: `Seguidores (${followers.length})` },
            { id: 'following', label: `Seguindo (${following.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`cursor-pointer border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'border-[#6366f1] text-[#eef2f6]'
                : 'border-transparent text-[#9aa5b5] hover:text-[#eef2f6]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'reviews' && (
        <div className="space-y-4">
          {isLoadingLogs ? (
            <div className="skeleton-shimmer h-36 rounded-xl border border-[#262e3d]" />
          ) : publicLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#262e3d] bg-[#151a22]/60 px-6 py-14 text-center">
              <BookOpen className="h-7 w-7 text-[#697586]" />
              <p className="mt-2.5 text-sm text-[#9aa5b5]">
                @{username} ainda não publicou nenhuma review.
              </p>
            </div>
          ) : (
            publicLogs.map((log) => {
              const isSpoilerHidden = log.containsSpoilers && !revealedSpoilers[log.id];
              return (
                <article
                  key={log.id}
                  className="rounded-xl border border-[#262e3d] bg-[#151a22] p-3.5 sm:p-5"
                >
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
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-serif-editorial text-lg font-semibold text-[#eef2f6]">
                          {log.bookSnapshot.title}
                        </h3>
                        <span className="text-[11px] tabular-nums text-[#697586]">
                          {new Date(`${log.readDate}T12:00:00`).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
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
                      {log.reviewText && (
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
                      )}
                    </div>
                  </div>
                  <CommentsSection
                    logId={log.id}
                    user={currentUser}
                    profile={currentProfile}
                  />
                </article>
              );
            })
          )}
        </div>
      )}

      {(activeTab === 'followers' || activeTab === 'following') && (
        <div className="grid gap-3 sm:grid-cols-2">
          {(activeTab === 'followers' ? followers : following).length === 0 ? (
            <p className="col-span-full rounded-xl border border-dashed border-[#262e3d] bg-[#151a22]/50 py-10 text-center text-xs text-[#697586]">
              {activeTab === 'followers'
                ? 'Nenhum seguidor ainda.'
                : 'Não está seguindo ninguém ainda.'}
            </p>
          ) : (
            (activeTab === 'followers' ? followers : following).map((person) => (
              <button
                key={person.uid}
                type="button"
                onClick={() => onOpenUser(person)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#262e3d] bg-[#151a22] p-3 text-left transition-colors hover:border-[#6366f1]/60"
              >
                {person.avatarUrl ? (
                  <img
                    src={person.avatarUrl}
                    alt={person.displayName}
                    className="h-10 w-10 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#6366f1]/15 text-sm font-bold text-[#6366f1]">
                    {person.displayName[0]?.toUpperCase() ?? 'L'}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#eef2f6]">
                    {person.displayName}
                  </p>
                  <p className="truncate text-xs text-[#697586]">@{person.username}</p>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </section>
  );
}
