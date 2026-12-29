import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { COLLECTIONS, db } from '../services/firebase';
import type { ReadingLog, SocialUserRef, UserProfile } from '../types/bookbox';

const STORAGE_LIKED_PREFIX = 'bookbox:likedLogs:v1:';
const STORAGE_LIKE_COUNTS_PREFIX = 'bookbox:likeCounts:v1:';

function readLocalMap<T>(key: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function writeLocalMap<T>(key: string, value: Record<string, T>) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function useSocial(user: User | null, profile: UserProfile | null) {
  const [following, setFollowing] = useState<SocialUserRef[]>([]);
  const [followers, setFollowers] = useState<SocialUserRef[]>([]);
  const [feedLogs, setFeedLogs] = useState<ReadingLog[]>([]);
  const [communityLogs, setCommunityLogs] = useState<ReadingLog[]>([]);
  const [communityUsers, setCommunityUsers] = useState<
    Array<SocialUserRef & { booksReadCount: number }>
  >([]);
  const [likedLogIds, setLikedLogIds] = useState<Record<string, boolean>>(() =>
    user ? readLocalMap<boolean>(`${STORAGE_LIKED_PREFIX}${user.uid}`) : {}
  );
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>(() =>
    user ? readLocalMap<number>(`${STORAGE_LIKE_COUNTS_PREFIX}${user.uid}`) : {}
  );
  const [isLoadingSocial, setIsLoadingSocial] = useState(false);
  const [isLoadingFeed, setIsLoadingFeed] = useState(false);
  const [isLoadingCommunity, setIsLoadingCommunity] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);

  // 1) Assina quem EU sigo e quem ME segue em tempo real
  useEffect(() => {
    if (!user || !db) {
      setFollowing([]);
      setFollowers([]);
      setFeedLogs([]);
      setSocialError(null);
      setIsLoadingSocial(false);
      return;
    }

    setIsLoadingSocial(true);
    setSocialError(null);

    const followingRef = collection(db, COLLECTIONS.users, user.uid, COLLECTIONS.following);
    const followersRef = collection(db, COLLECTIONS.users, user.uid, COLLECTIONS.followers);

    const unsubFollowing = onSnapshot(
      followingRef,
      (snapshot) => {
        const next: SocialUserRef[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as SocialUserRef;
          next.push({ ...data, uid: docSnap.id });
        });
        next.sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR'));
        setFollowing(next);
        setIsLoadingSocial(false);
      },
      (err) => {
        console.error('Erro ao carregar seguindo:', err);
        const code = (err as { code?: string })?.code;
        setSocialError(
          code === 'permission-denied'
            ? 'Permissão negada em following/followers. Atualize as Regras do Firestore.'
            : 'Não foi possível carregar quem você segue.'
        );
        setIsLoadingSocial(false);
      }
    );

    const unsubFollowers = onSnapshot(
      followersRef,
      (snapshot) => {
        const next: SocialUserRef[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as SocialUserRef;
          next.push({ ...data, uid: docSnap.id });
        });
        next.sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR'));
        setFollowers(next);
      },
      (err) => {
        console.error('Erro ao carregar seguidores:', err);
      }
    );

    return () => {
      unsubFollowing();
      unsubFollowers();
    };
  }, [user]);

  const followingUidsKey = useMemo(
    () =>
      following
        .map((f) => f.uid)
        .sort()
        .join(','),
    [following]
  );

  const followingSet = useMemo(
    () => new Set(following.map((f) => f.uid)),
    [following]
  );

  // 2) Feed em tempo real das reviews públicas de quem EU sigo
  useEffect(() => {
    if (!user || !db || !followingUidsKey) {
      setFeedLogs([]);
      setIsLoadingFeed(false);
      return;
    }

    const uids = followingUidsKey.split(',').filter(Boolean);
    const batches = chunkArray(uids, 30);
    const batchResults = new Map<number, ReadingLog[]>();

    setIsLoadingFeed(true);

    const rebuildFeed = () => {
      const merged: ReadingLog[] = [];
      for (const list of batchResults.values()) {
        merged.push(...list);
      }
      merged.sort((a, b) => {
        const byDate = b.readDate.localeCompare(a.readDate);
        return byDate !== 0 ? byDate : b.createdAt.localeCompare(a.createdAt);
      });
      setFeedLogs(merged);
      setIsLoadingFeed(false);
    };

    const unsubs = batches.map((batch, batchIndex) => {
      const logsQuery = query(
        collection(db!, COLLECTIONS.logs),
        where('uid', 'in', batch),
        where('visibility', '==', 'public')
      );

      return onSnapshot(
        logsQuery,
        (snapshot) => {
          const items: ReadingLog[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as ReadingLog;
            items.push({ ...data, id: docSnap.id });
          });
          batchResults.set(batchIndex, items);
          rebuildFeed();
        },
        (err) => {
          console.error('Erro ao carregar feed:', err);
          setSocialError('Não foi possível carregar as reviews de quem você segue.');
          setIsLoadingFeed(false);
        }
      );
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [user, followingUidsKey]);

  // 2b) Feed público da comunidade ("Para você" e "Popular")
  useEffect(() => {
    if (!user || !db) {
      setCommunityLogs([]);
      setIsLoadingCommunity(false);
      return;
    }

    setIsLoadingCommunity(true);
    const communityQuery = query(
      collection(db, COLLECTIONS.logs),
      where('visibility', '==', 'public'),
      limit(40)
    );

    const unsub = onSnapshot(
      communityQuery,
      (snapshot) => {
        const items: ReadingLog[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as ReadingLog;
          items.push({ ...data, id: docSnap.id });
        });
        items.sort((a, b) => {
          const byDate = b.readDate.localeCompare(a.readDate);
          return byDate !== 0 ? byDate : b.createdAt.localeCompare(a.createdAt);
        });
        setCommunityLogs(items);
        setIsLoadingCommunity(false);
      },
      (err) => {
        console.error('Erro ao carregar feed da comunidade:', err);
        setIsLoadingCommunity(false);
      }
    );

    return () => unsub();
  }, [user]);

  // 2c) Sincroniza curtidas dos posts visíveis (logs/{logId}/likes/{uid})
  const visibleLogIdsKey = useMemo(() => {
    const ids = new Set<string>();
    feedLogs.forEach((l) => ids.add(l.id));
    communityLogs.forEach((l) => ids.add(l.id));
    return Array.from(ids).sort().join(',');
  }, [feedLogs, communityLogs]);

  useEffect(() => {
    if (!user) {
      setLikedLogIds({});
      setLikeCounts({});
      return;
    }

    const localLikes = readLocalMap<boolean>(`${STORAGE_LIKED_PREFIX}${user.uid}`);
    const localCounts = readLocalMap<number>(`${STORAGE_LIKE_COUNTS_PREFIX}${user.uid}`);
    setLikedLogIds(localLikes);
    setLikeCounts(localCounts);

    if (!db || !visibleLogIdsKey) return;

    const ids = visibleLogIdsKey.split(',').filter(Boolean).slice(0, 40);
    const unsubs = ids.map((logId) =>
      onSnapshot(
        collection(db!, COLLECTIONS.logs, logId, 'likes'),
        (snap) => {
          const hasMine = snap.docs.some((d) => d.id === user.uid);
          setLikeCounts((prev) => {
            const next = { ...prev, [logId]: snap.size };
            writeLocalMap(`${STORAGE_LIKE_COUNTS_PREFIX}${user.uid}`, next);
            return next;
          });
          setLikedLogIds((prev) => {
            const next = { ...prev, [logId]: hasMine };
            writeLocalMap(`${STORAGE_LIKED_PREFIX}${user.uid}`, next);
            return next;
          });
        },
        (err) => {
          const code = (err as { code?: string })?.code;
          if (code === 'permission-denied') {
            console.warn(
              'Permissão negada ao ler logs/{logId}/likes. Publique as regras atualizadas de docs/firestore.rules no Firebase Console.'
            );
          }
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, visibleLogIdsKey]);

  const toggleLikeLog = useCallback(
    async (log: ReadingLog) => {
      if (!user) return;
      const currentlyLiked = Boolean(likedLogIds[log.id]);
      const currentCount = likeCounts[log.id] ?? log.likesCount ?? 0;
      const nextLiked = !currentlyLiked;
      const nextCount = Math.max(0, currentCount + (currentlyLiked ? -1 : 1));

      // Atualização otimista + persistência local imediata
      setLikedLogIds((prev) => {
        const next = { ...prev, [log.id]: nextLiked };
        writeLocalMap(`${STORAGE_LIKED_PREFIX}${user.uid}`, next);
        return next;
      });
      setLikeCounts((prev) => {
        const next = { ...prev, [log.id]: nextCount };
        writeLocalMap(`${STORAGE_LIKE_COUNTS_PREFIX}${user.uid}`, next);
        return next;
      });

      if (!db) return;
      try {
        const likeRef = doc(db, COLLECTIONS.logs, log.id, 'likes', user.uid);
        if (currentlyLiked) {
          await deleteDoc(likeRef);
        } else {
          await setDoc(likeRef, {
            uid: user.uid,
            displayName: profile?.displayName ?? user.displayName ?? 'Leitor',
            username: profile?.username ?? user.email?.split('@')[0] ?? 'leitor',
            ...(user.photoURL ? { avatarUrl: user.photoURL } : {}),
            createdAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error('Erro ao curtir review:', err);
        // Reverte atualização otimista se a gravação no Firestore falhar
        setLikedLogIds((prev) => {
          const reverted = { ...prev, [log.id]: currentlyLiked };
          writeLocalMap(`${STORAGE_LIKED_PREFIX}${user.uid}`, reverted);
          return reverted;
        });
        setLikeCounts((prev) => {
          const reverted = { ...prev, [log.id]: currentCount };
          writeLocalMap(`${STORAGE_LIKE_COUNTS_PREFIX}${user.uid}`, reverted);
          return reverted;
        });
        const code = (err as { code?: string })?.code;
        setSocialError(
          code === 'permission-denied'
            ? 'Permissão negada ao salvar curtida. Publique as regras de docs/firestore.rules no Firebase Console.'
            : 'Não foi possível salvar sua curtida no servidor.'
        );
      }
    },
    [user, profile, likedLogIds, likeCounts]
  );

  // 3) Pesquisar pessoas por @usuario ou e-mail
  const searchUsers = useCallback(async (rawInput: string): Promise<SocialUserRef[]> => {
    if (!db) return [];
    const trimmed = rawInput.trim();
    if (!trimmed) return [];

    const usersRef = collection(db, COLLECTIONS.users);
    const looksLikeEmail =
      trimmed.includes('@') && trimmed.includes('.') && !trimmed.startsWith('@');

    const mapDoc = (data: UserProfile): SocialUserRef => ({
      uid: data.uid,
      username: data.username,
      displayName: data.displayName,
      email: data.email,
      ...(data.avatarUrl ? { avatarUrl: data.avatarUrl } : {}),
      createdAt: data.createdAt,
    });

    const results = new Map<string, SocialUserRef>();

    if (looksLikeEmail) {
      const lowerEmail = trimmed.toLowerCase();
      const byLower = await getDocs(query(usersRef, where('email', '==', lowerEmail), limit(10)));
      byLower.forEach((d) => {
        const ref = mapDoc(d.data() as UserProfile);
        results.set(ref.uid, ref);
      });
      if (trimmed !== lowerEmail && results.size === 0) {
        const byExact = await getDocs(query(usersRef, where('email', '==', trimmed), limit(10)));
        byExact.forEach((d) => {
          const ref = mapDoc(d.data() as UserProfile);
          results.set(ref.uid, ref);
        });
      }
    } else {
      const clean = trimmed.replace(/^@+/, '').toLowerCase();
      if (!clean) return [];
      const byPrefix = await getDocs(
        query(
          usersRef,
          where('username', '>=', clean),
          where('username', '<=', `${clean}\uf8ff`),
          limit(12)
        )
      );
      byPrefix.forEach((d) => {
        const ref = mapDoc(d.data() as UserProfile);
        results.set(ref.uid, ref);
      });
    }

    return Array.from(results.values());
  }, []);

  // 4) Seguir (grava em following do EU e followers do ALVO em um batch atômico)
  const followUser = useCallback(
    async (target: SocialUserRef) => {
      if (!user || !db || target.uid === user.uid) return;
      setSocialError(null);
      const now = new Date().toISOString();

      const targetRefDoc: SocialUserRef = {
        uid: target.uid,
        username: target.username,
        displayName: target.displayName,
        email: target.email,
        ...(target.avatarUrl ? { avatarUrl: target.avatarUrl } : {}),
        createdAt: now,
      };

      const meRefDoc: SocialUserRef = {
        uid: user.uid,
        username: profile?.username ?? user.email?.split('@')[0] ?? 'leitor',
        displayName: profile?.displayName ?? user.displayName ?? 'Leitor',
        email: user.email ?? '',
        ...(user.photoURL ? { avatarUrl: user.photoURL } : {}),
        createdAt: now,
      };

      try {
        const batch = writeBatch(db);
        batch.set(
          doc(db, COLLECTIONS.users, user.uid, COLLECTIONS.following, target.uid),
          targetRefDoc
        );
        batch.set(
          doc(db, COLLECTIONS.users, target.uid, COLLECTIONS.followers, user.uid),
          meRefDoc
        );
        await batch.commit();
      } catch (err) {
        console.error('Erro ao seguir usuário:', err);
        const code = (err as { code?: string })?.code;
        setSocialError(
          code === 'permission-denied'
            ? 'Permissão negada ao seguir. Atualize as Regras de following/followers no Firestore.'
            : 'Não foi possível seguir este usuário agora.'
        );
      }
    },
    [user, profile]
  );

  // 5) Deixar de seguir (remove dos dois lados atomicamente)
  const unfollowUser = useCallback(
    async (targetUid: string) => {
      if (!user || !db) return;
      setSocialError(null);
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, COLLECTIONS.users, user.uid, COLLECTIONS.following, targetUid));
        batch.delete(doc(db, COLLECTIONS.users, targetUid, COLLECTIONS.followers, user.uid));
        await batch.commit();
      } catch (err) {
        console.error('Erro ao deixar de seguir:', err);
        setSocialError('Não foi possível deixar de seguir este usuário agora.');
      }
    },
    [user]
  );

  const isFollowing = useCallback(
    (uid: string) => followingSet.has(uid),
    [followingSet]
  );

  // 2d) Carrega leitores da comunidade para Sugestões e Top Leitores
  useEffect(() => {
    if (!user || !db) {
      setCommunityUsers([]);
      return;
    }

    let cancelled = false;
    void getDocs(query(collection(db, COLLECTIONS.users), limit(25)))
      .then((snap) => {
        if (cancelled) return;
        const list: Array<SocialUserRef & { booksReadCount: number }> = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as UserProfile;
          list.push({
            uid: docSnap.id,
            username: data.username,
            displayName: data.displayName,
            email: data.email,
            ...(data.avatarUrl ? { avatarUrl: data.avatarUrl } : {}),
            createdAt: data.createdAt,
            booksReadCount: data.stats?.totalRead ?? 0,
          });
        });
        setCommunityUsers(list);
      })
      .catch((err) => {
        console.error('Erro ao carregar leitores da comunidade:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const suggestedReaders = useMemo<SocialUserRef[]>(
    () =>
      communityUsers
        .filter((u) => u.uid !== user?.uid && !followingSet.has(u.uid))
        .slice(0, 12),
    [communityUsers, user?.uid, followingSet]
  );

  const topReaders = useMemo(
    () =>
      [...communityUsers]
        .sort((a, b) => b.booksReadCount - a.booksReadCount)
        .slice(0, 10),
    [communityUsers]
  );

  return {
    following,
    followers,
    feedLogs,
    communityLogs,
    suggestedReaders,
    topReaders,
    likedLogIds,
    likeCounts,
    isLoadingSocial,
    isLoadingFeed,
    isLoadingCommunity,
    socialError,
    searchUsers,
    followUser,
    unfollowUser,
    isFollowing,
    toggleLikeLog,
  };
}
