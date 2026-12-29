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
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar
      </button>

      {/* Cabeçalho do perfil */}
      <div className="rounded-2xl border border-line bg-surface-2 p-4 sm:p-6">
        {/* Linha superior: Identidade + Seguidores/Seguindo separados */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-5">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-14 w-14 shrink-0 rounded-full border border-accent/40 object-cover sm:h-16 sm:w-16"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/10 text-xl font-bold text-accent-ink sm:h-16 sm:w-16">
                {displayName[0]?.toUpperCase() ?? 'L'}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="font-serif-editorial truncate text-xl font-bold text-ink sm:text-2xl">
                {displayName}
              </h1>
              <p className="truncate text-xs text-ink-soft">@{username}</p>
              {targetProfile?.bio && (
                <p className="mt-1 text-xs italic text-ink-soft">{targetProfile.bio}</p>
              )}

              {!isMe && currentUser && (
                <button
                  type="button"
                  disabled={isTogglingFollow}
                  onClick={() => void handleToggleFollow()}
                  className={`mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold transition-all disabled:opacity-60 ${
                    isFollowing
                      ? 'border border-accent/50 bg-accent/15 text-accent-ink hover:border-danger/50 hover:bg-danger/10 hover:text-danger'
                      : 'bg-accent text-white hover:bg-accent-2'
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
          <div className="flex w-full items-center justify-around gap-2 rounded-xl border border-line bg-surface/70 px-2 py-1.5 sm:w-auto sm:justify-start sm:self-start">
            <button
              type="button"
              onClick={() => setActiveTab('followers')}
              className="flex flex-1 cursor-pointer items-baseline justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors hover:bg-surface-2 sm:flex-initial"
            >
              <span className="text-sm font-bold tabular-nums text-ink">
                {followers.length}
              </span>
              <span className="text-xs text-ink-soft">Seguidores</span>
            </button>
            <span className="h-4 w-px bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setActiveTab('following')}
              className="flex flex-1 cursor-pointer items-baseline justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors hover:bg-surface-2 sm:flex-initial"
            >
              <span className="text-sm font-bold tabular-nums text-ink">
                {following.length}
              </span>
              <span className="text-xs text-ink-soft">Seguindo</span>
            </button>
          </div>
        </div>

        {/* Estatísticas de leitura separadas abaixo */}
        <div className="mt-5 grid grid-cols-3 gap-4 border-t border-line/80 pt-4 text-center sm:max-w-md sm:text-left">
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className="cursor-pointer rounded-lg p-1 transition-colors hover:bg-surface-2"
          >
            <p className="text-xl font-bold tabular-nums text-ink">{stats.reviews}</p>
            <p className="text-[11px] uppercase tracking-wider text-ink-faint">Reviews</p>
          </button>
          <div className="p-1">
            <p className="text-xl font-bold tabular-nums text-ink">
              {stats.pagesThisYear.toLocaleString('pt-BR')}
            </p>
            <p className="text-[11px] uppercase tracking-wider text-ink-faint">
              Págs {new Date().getFullYear()}
            </p>
          </div>
          <div className="p-1">
            <p className="inline-flex items-center gap-1 text-xl font-bold tabular-nums text-accent-ink">
              <Star className="h-4 w-4 fill-accent" />
              {stats.avg > 0 ? stats.avg.toFixed(1) : '—'}
            </p>
            <p className="text-[11px] uppercase tracking-wider text-ink-faint">Média</p>
          </div>
        </div>
      </div>

      {/* Abas */}
      <div className="flex items-center gap-2 border-b border-line">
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
                ? 'border-accent text-ink'
                : 'border-transparent text-ink-soft hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'reviews' && (
        <div className="space-y-4">
          {isLoadingLogs ? (
            <div className="skeleton-shimmer h-36 rounded-xl border border-line" />
          ) : publicLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-2/60 px-6 py-14 text-center">
              <BookOpen className="h-7 w-7 text-ink-faint" />
              <p className="mt-2.5 text-sm text-ink-soft">
                @{username} ainda não publicou nenhuma review.
              </p>
            </div>
          ) : (
            publicLogs.map((log) => {
              const isSpoilerHidden = log.containsSpoilers && !revealedSpoilers[log.id];
              return (
                <article
                  key={log.id}
                  className="rounded-xl border border-line bg-surface-2 p-3.5 sm:p-5"
                >
                  <div className="flex gap-3 sm:gap-4">
                    <div className="h-24 w-16 shrink-0 overflow-hidden rounded-md border border-line bg-surface sm:h-28 sm:w-20">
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
                        <h3 className="font-serif-editorial text-lg font-semibold text-ink">
                          {log.bookSnapshot.title}
                        </h3>
                        <span className="text-[11px] tabular-nums text-ink-faint">
                          {new Date(`${log.readDate}T12:00:00`).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-ink-soft">
                        {log.bookSnapshot.authors.join(', ')}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        {log.rating ? (
                          <StarRating value={log.rating} readOnly size="sm" showValue />
                        ) : null}
                        {log.isReread && (
                          <span className="inline-flex items-center gap-1 rounded bg-surface-2 px-2 py-0.5 text-[11px] text-ink-soft">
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
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-medium text-gold"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Contém spoilers — clique para revelar
                            </button>
                          ) : (
                            <p className="font-serif-editorial whitespace-pre-line text-sm leading-relaxed text-ink-2">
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
            <p className="col-span-full rounded-xl border border-dashed border-line bg-surface-2/50 py-10 text-center text-xs text-ink-faint">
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
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface-2 p-3 text-left transition-colors hover:border-accent/60"
              >
                {person.avatarUrl ? (
                  <img
                    src={person.avatarUrl}
                    alt={person.displayName}
                    className="h-10 w-10 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 text-sm font-bold text-accent-ink">
                    {person.displayName[0]?.toUpperCase() ?? 'L'}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {person.displayName}
                  </p>
                  <p className="truncate text-xs text-ink-faint">@{person.username}</p>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </section>
  );
}
