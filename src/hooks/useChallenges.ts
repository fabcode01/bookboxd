import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { COLLECTIONS, db } from '../services/firebase';
import { searchBooks } from '../services/googleBooks';
import {
  PRESET_CHALLENGES,
  getPresetChallengeById,
  isPresetChallenge,
} from '../data/presetChallenges';
import type {
  ChallengeBook,
  ReadingChallenge,
  UserBookState,
  UserChallengeProgress,
  UserProfile,
} from '../types/bookbox';

const STORAGE_CUSTOM_CHALLENGES = 'bookbox:customChallenges:v1';
const STORAGE_USER_CHALLENGES = 'bookbox:userChallenges:v1';
const STORAGE_PRESET_COVERS = 'bookbox:presetCovers:v2';
const DEMO_UID = 'local-demo-user';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignora quota exceeded
  }
}

function stripUndefined<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (obj && typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        result[key] = stripUndefined(value);
      }
    }
    return result as T;
  }
  return obj;
}

function normalizeTitle(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export interface CreateChallengeInput {
  title: string;
  description: string;
  category: string;
  isPublic: boolean;
  books: ChallengeBook[];
}

export interface ChallengeStats {
  completedCount: number;
  totalBooks: number;
  percent: number;
  isCompleted: boolean;
  isJoined: boolean;
  progress?: UserChallengeProgress;
}

export function useChallenges(
  user: User | null,
  profile: UserProfile | null,
  userBooks: Record<string, UserBookState>
) {
  const [localChallenges, setLocalChallenges] = useState<ReadingChallenge[]>(() =>
    readStorage<ReadingChallenge[]>(STORAGE_CUSTOM_CHALLENGES, [])
  );
  const [localUserChallenges, setLocalUserChallenges] = useState<
    Record<string, UserChallengeProgress>
  >(() => readStorage<Record<string, UserChallengeProgress>>(STORAGE_USER_CHALLENGES, {}));

  const [publicChallenges, setPublicChallenges] = useState<ReadingChallenge[]>([]);
  const [myRemoteChallenges, setMyRemoteChallenges] = useState<ReadingChallenge[]>([]);
  const [remoteUserChallenges, setRemoteUserChallenges] = useState<
    Record<string, UserChallengeProgress>
  >({});

  const [presetCovers, setPresetCovers] = useState<Record<string, string>>(() =>
    readStorage<Record<string, string>>(STORAGE_PRESET_COVERS, {})
  );
  const resolvingRef = useRef<Set<string>>(new Set());

  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [isLoadingChallenges, setIsLoadingChallenges] = useState(false);

  const isCloud = Boolean(user && db);

  useEffect(() => {
    writeStorage(STORAGE_CUSTOM_CHALLENGES, localChallenges);
  }, [localChallenges]);

  useEffect(() => {
    writeStorage(STORAGE_USER_CHALLENGES, localUserChallenges);
  }, [localUserChallenges]);

  useEffect(() => {
    writeStorage(STORAGE_PRESET_COVERS, presetCovers);
  }, [presetCovers]);

  // 1) Carrega desafios públicos da comunidade (mesmo deslogado, se rules permitirem)
  useEffect(() => {
    if (!db) return;

    setIsLoadingChallenges(true);
    const pubQuery = query(
      collection(db, COLLECTIONS.challenges),
      where('isPublic', '==', true)
    );

    const unsubPublic = onSnapshot(
      pubQuery,
      (snap) => {
        const next: ReadingChallenge[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as ReadingChallenge;
          next.push({ ...data, id: docSnap.id });
        });
        next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setPublicChallenges(next);
        setIsLoadingChallenges(false);
      },
      (err) => {
        console.error('Erro ao carregar desafios públicos:', err);
        const code = (err as { code?: string })?.code;
        if (code === 'permission-denied') {
          setChallengeError(
            'Permissão negada em challenges no Firestore. Atualize as Regras com docs/firestore.rules.'
          );
        }
        setIsLoadingChallenges(false);
      }
    );

    return () => unsubPublic();
  }, []);

  // 2) Carrega os desafios criados por mim (inclui privados) e meu progresso
  useEffect(() => {
    if (!user || !db) {
      setMyRemoteChallenges([]);
      setRemoteUserChallenges({});
      return;
    }

    const mineQuery = query(
      collection(db, COLLECTIONS.challenges),
      where('creatorUid', '==', user.uid)
    );
    const progressQuery = query(
      collection(db, COLLECTIONS.userChallenges),
      where('uid', '==', user.uid)
    );

    const unsubMine = onSnapshot(
      mineQuery,
      (snap) => {
        const next: ReadingChallenge[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as ReadingChallenge;
          next.push({ ...data, id: docSnap.id });
        });
        next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setMyRemoteChallenges(next);
      },
      (err) => {
        console.error('Erro ao carregar meus desafios:', err);
      }
    );

    const unsubProgress = onSnapshot(
      progressQuery,
      (snap) => {
        const next: Record<string, UserChallengeProgress> = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data() as UserChallengeProgress;
          next[data.challengeId] = { ...data, id: docSnap.id };
        });
        setRemoteUserChallenges(next);
      },
      (err) => {
        console.error('Erro ao sincronizar userChallenges:', err);
        const code = (err as { code?: string })?.code;
        if (code === 'permission-denied') {
          setChallengeError(
            'Permissão negada em userChallenges no Firestore. Atualize as Regras com docs/firestore.rules.'
          );
        }
      }
    );

    return () => {
      unsubMine();
      unsubProgress();
    };
  }, [user]);

  // Aplica capas resolvidas nos desafios pré-prontos
  const hydratedPresets = useMemo<ReadingChallenge[]>(() => {
    return PRESET_CHALLENGES.map((preset) => ({
      ...preset,
      books: preset.books.map((book) => ({
        ...book,
        coverUrl: book.coverUrl ?? presetCovers[book.bookId],
      })),
    }));
  }, [presetCovers]);

  // Resolve capas reais dos livros pré-prontos via Google Books / Open Library (com cache)
  const resolvePresetCovers = useCallback(
    async (challenge: ReadingChallenge) => {
      if (!challenge.isPreset) return;
      const missing = challenge.books.filter(
        (b) => b.searchQuery && !b.coverUrl && !presetCovers[b.bookId] && !resolvingRef.current.has(b.bookId)
      );
      if (missing.length === 0) return;

      missing.forEach((b) => resolvingRef.current.add(b.bookId));

      await Promise.allSettled(
        missing.map(async (book) => {
          try {
            const res = await searchBooks(book.searchQuery!, {
              maxResults: 5,
              requireCover: true,
              preferPortuguese: true,
            });
            const found = res.books.find((item) => item.coverLarge ?? item.thumbnail);
            const url = found?.coverLarge ?? found?.thumbnail;
            if (url) {
              setPresetCovers((prev) =>
                prev[book.bookId] ? prev : { ...prev, [book.bookId]: url }
              );
            }
          } catch {
            // Mantém capa tipográfica de fallback
          }
        })
      );
    },
    [presetCovers]
  );

  // Resolve automaticamente as capas dos presets ao abrir o app (poucas chamadas, cacheadas)
  useEffect(() => {
    hydratedPresets.forEach((preset) => {
      void resolvePresetCovers(preset);
    });
  }, []);

  // Mescla presets + comunidade + meus desafios sem duplicar
  const customChallenges = useMemo<ReadingChallenge[]>(() => {
    const map = new Map<string, ReadingChallenge>();
    if (isCloud) {
      publicChallenges.forEach((c) => map.set(c.id, c));
      myRemoteChallenges.forEach((c) => map.set(c.id, c));
    } else {
      publicChallenges.forEach((c) => map.set(c.id, c));
      localChallenges.forEach((c) => map.set(c.id, c));
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [isCloud, publicChallenges, myRemoteChallenges, localChallenges]);

  const allChallenges = useMemo<ReadingChallenge[]>(
    () => [...hydratedPresets, ...customChallenges],
    [hydratedPresets, customChallenges]
  );

  const userChallenges = isCloud ? remoteUserChallenges : localUserChallenges;

  // Índice leve de livros já marcados como "read" na estante
  const readBookIds = useMemo(() => {
    const ids = new Set<string>();
    const titles = new Set<string>();
    for (const item of Object.values(userBooks)) {
      if (item.status === 'read') {
        ids.add(item.bookId);
        titles.add(normalizeTitle(item.bookSnapshot.title));
      }
    }
    return { ids, titles };
  }, [userBooks]);

  const getAutoCompletedBookIds = useCallback(
    (challenge: ReadingChallenge): string[] => {
      return challenge.books
        .filter((b) => readBookIds.ids.has(b.bookId) || readBookIds.titles.has(normalizeTitle(b.title)))
        .map((b) => b.bookId);
    },
    [readBookIds]
  );

  const isBookCompletedInChallenge = useCallback(
    (challenge: ReadingChallenge, book: ChallengeBook): boolean => {
      const progress = userChallenges[challenge.id];
      if (progress?.completedBookIds.includes(book.bookId)) return true;
      // Se o usuário ainda não interagiu com o desafio, mostra livros já lidos na estante como dica
      if (!progress) {
        return (
          readBookIds.ids.has(book.bookId) ||
          readBookIds.titles.has(normalizeTitle(book.title))
        );
      }
      return false;
    },
    [userChallenges, readBookIds]
  );

  const getChallengeStats = useCallback(
    (challenge: ReadingChallenge): ChallengeStats => {
      const progress = userChallenges[challenge.id];
      const totalBooks = challenge.books.length;
      const validBookIds = new Set(challenge.books.map((b) => b.bookId));
      const completedCount = progress
        ? progress.completedBookIds.filter((id) => validBookIds.has(id)).length
        : 0;
      const percent = totalBooks > 0 ? Math.round((completedCount / totalBooks) * 100) : 0;
      const isCompleted = Boolean(progress) && totalBooks > 0 && completedCount >= totalBooks;

      return {
        completedCount,
        totalBooks,
        percent,
        isCompleted,
        isJoined: Boolean(progress),
        progress,
      };
    },
    [userChallenges]
  );

  const buildSnapshot = useCallback(
    (challenge: ReadingChallenge): UserChallengeProgress['challengeSnapshot'] => ({
      title: challenge.title,
      category: challenge.category,
      totalBooks: challenge.books.length,
      isPreset: challenge.isPreset,
      coverUrls: challenge.books
        .map((b) => b.coverUrl ?? presetCovers[b.bookId])
        .filter((url): url is string => Boolean(url))
        .slice(0, 4),
      creatorDisplayName: challenge.creatorDisplayName,
    }),
    [presetCovers]
  );

  const persistProgress = useCallback(
    async (next: UserChallengeProgress) => {
      const clean = stripUndefined(next);
      if (user && db) {
        const previous = remoteUserChallenges[clean.challengeId];
        setRemoteUserChallenges((prev) => ({ ...prev, [clean.challengeId]: clean }));
        setChallengeError(null);
        try {
          await setDoc(doc(db, COLLECTIONS.userChallenges, clean.id), clean);
        } catch (err) {
          console.error('Erro ao salvar progresso do desafio:', err);
          setRemoteUserChallenges((prev) => {
            const copy = { ...prev };
            if (previous) copy[clean.challengeId] = previous;
            else delete copy[clean.challengeId];
            return copy;
          });
          setChallengeError('Não foi possível salvar seu progresso no Firestore.');
        }
        return;
      }

      setLocalUserChallenges((prev) => ({ ...prev, [clean.challengeId]: clean }));
    },
    [user, remoteUserChallenges]
  );

  const joinChallenge = useCallback(
    async (challenge: ReadingChallenge) => {
      const now = new Date().toISOString();
      const uid = user?.uid ?? DEMO_UID;
      const autoCompleted = getAutoCompletedBookIds(challenge);
      const isCompleted =
        challenge.books.length > 0 && autoCompleted.length >= challenge.books.length;

      const progress: UserChallengeProgress = {
        id: `${uid}_${challenge.id}`,
        uid,
        challengeId: challenge.id,
        status: isCompleted ? 'completed' : 'in_progress',
        completedBookIds: autoCompleted,
        startedAt: now,
        ...(isCompleted ? { completedAt: now } : {}),
        updatedAt: now,
        challengeSnapshot: buildSnapshot(challenge),
      };

      await persistProgress(progress);
    },
    [user, getAutoCompletedBookIds, buildSnapshot, persistProgress]
  );

  const leaveChallenge = useCallback(
    async (challengeId: string) => {
      if (user && db) {
        const previous = remoteUserChallenges[challengeId];
        setRemoteUserChallenges((prev) => {
          const copy = { ...prev };
          delete copy[challengeId];
          return copy;
        });
        setChallengeError(null);
        try {
          await deleteDoc(doc(db, COLLECTIONS.userChallenges, `${user.uid}_${challengeId}`));
        } catch (err) {
          console.error('Erro ao sair do desafio:', err);
          if (previous) {
            setRemoteUserChallenges((prev) => ({ ...prev, [challengeId]: previous }));
          }
          setChallengeError('Não foi possível remover o desafio do seu perfil.');
        }
        return;
      }

      setLocalUserChallenges((prev) => {
        const copy = { ...prev };
        delete copy[challengeId];
        return copy;
      });
    },
    [user, remoteUserChallenges]
  );

  const toggleChallengeBook = useCallback(
    async (challenge: ReadingChallenge, bookId: string) => {
      const now = new Date().toISOString();
      const uid = user?.uid ?? DEMO_UID;
      const existing = userChallenges[challenge.id];

      const baseCompleted = existing
        ? [...existing.completedBookIds]
        : getAutoCompletedBookIds(challenge);

      const exists = baseCompleted.includes(bookId);
      const validIds = new Set(challenge.books.map((b) => b.bookId));
      const nextCompleted = exists
        ? baseCompleted.filter((id) => id !== bookId)
        : Array.from(new Set([...baseCompleted, bookId]));

      const doneCount = nextCompleted.filter((id) => validIds.has(id)).length;
      const isCompleted = challenge.books.length > 0 && doneCount >= challenge.books.length;

      const progress: UserChallengeProgress = {
        id: `${uid}_${challenge.id}`,
        uid,
        challengeId: challenge.id,
        status: isCompleted ? 'completed' : 'in_progress',
        completedBookIds: nextCompleted.filter((id) => validIds.has(id)),
        startedAt: existing?.startedAt ?? now,
        ...(isCompleted ? { completedAt: existing?.completedAt ?? now } : {}),
        updatedAt: now,
        challengeSnapshot: buildSnapshot(challenge),
      };

      await persistProgress(progress);
    },
    [user, userChallenges, getAutoCompletedBookIds, buildSnapshot, persistProgress]
  );

  const createChallenge = useCallback(
    async (input: CreateChallengeInput): Promise<ReadingChallenge | null> => {
      const now = new Date().toISOString();
      const uid = user?.uid ?? DEMO_UID;
      const orderedBooks = input.books.map((b, idx) => ({ ...b, order: idx + 1 }));

      const baseDoc: Omit<ReadingChallenge, 'id'> = stripUndefined({
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category || 'Personalizado',
        isPreset: false,
        isPublic: input.isPublic,
        creatorUid: uid,
        creatorUsername:
          profile?.username ?? user?.email?.split('@')[0] ?? 'voce',
        creatorDisplayName:
          profile?.displayName ?? user?.displayName ?? 'Você',
        creatorAvatarUrl: user?.photoURL ?? undefined,
        books: orderedBooks,
        participantsCount: 1,
        accentColor: '#10e072',
        createdAt: now,
        updatedAt: now,
      });

      const id = `ch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const created: ReadingChallenge = { id, ...baseDoc };

      if (user && db) {
        setChallengeError(null);
        try {
          await setDoc(doc(db, COLLECTIONS.challenges, id), baseDoc);
        } catch (err) {
          console.error('Erro ao criar desafio no Firestore:', err);
          setChallengeError(
            'Não foi possível criar o desafio no Firestore. Verifique as Regras de challenges.'
          );
          return null;
        }
      } else {
        setLocalChallenges((prev) => [created, ...prev]);
      }

      // Automaticamente entra no desafio que acabou de criar
      await joinChallenge(created);
      return created;
    },
    [user, profile, joinChallenge]
  );

  const updateChallenge = useCallback(
    async (challengeId: string, input: CreateChallengeInput): Promise<boolean> => {
      const now = new Date().toISOString();
      const orderedBooks = input.books.map((b, idx) => ({ ...b, order: idx + 1 }));
      const updates = stripUndefined({
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category || 'Personalizado',
        isPublic: input.isPublic,
        books: orderedBooks,
        updatedAt: now,
      });

      if (user && db) {
        setChallengeError(null);
        try {
          await updateDoc(doc(db, COLLECTIONS.challenges, challengeId), updates);
        } catch (err) {
          console.error('Erro ao atualizar desafio:', err);
          setChallengeError('Não foi possível salvar as alterações do desafio.');
          return false;
        }
      } else {
        setLocalChallenges((prev) =>
          prev.map((c) => (c.id === challengeId ? { ...c, ...updates } : c))
        );
      }

      // Atualiza o snapshot e status do progresso do próprio criador, se estiver participando
      const existingProgress = userChallenges[challengeId];
      if (existingProgress) {
        const validIds = new Set(orderedBooks.map((b) => b.bookId));
        const keptCompleted = existingProgress.completedBookIds.filter((id) => validIds.has(id));
        const isCompleted = orderedBooks.length > 0 && keptCompleted.length >= orderedBooks.length;
        await persistProgress({
          ...existingProgress,
          completedBookIds: keptCompleted,
          status: isCompleted ? 'completed' : 'in_progress',
          ...(isCompleted ? { completedAt: existingProgress.completedAt ?? now } : { completedAt: undefined }),
          updatedAt: now,
          challengeSnapshot: {
            ...existingProgress.challengeSnapshot,
            title: updates.title,
            category: updates.category,
            totalBooks: orderedBooks.length,
            coverUrls: orderedBooks
              .map((b) => b.coverUrl)
              .filter((u): u is string => Boolean(u))
              .slice(0, 4),
          },
        });
      }

      return true;
    },
    [user, userChallenges, persistProgress]
  );

  const deleteChallenge = useCallback(
    async (challengeId: string) => {
      if (isPresetChallenge(challengeId)) return;
      if (user && db) {
        setChallengeError(null);
        try {
          await deleteDoc(doc(db, COLLECTIONS.challenges, challengeId));
          if (remoteUserChallenges[challengeId]) {
            await deleteDoc(doc(db, COLLECTIONS.userChallenges, `${user.uid}_${challengeId}`));
          }
        } catch (err) {
          console.error('Erro ao excluir desafio:', err);
          setChallengeError('Não foi possível excluir o desafio.');
        }
        return;
      }

      setLocalChallenges((prev) => prev.filter((c) => c.id !== challengeId));
      setLocalUserChallenges((prev) => {
        const copy = { ...prev };
        delete copy[challengeId];
        return copy;
      });
    },
    [user, remoteUserChallenges]
  );

  // Busca desafio por ID (usado ao abrir link compartilhado ?challenge=<id>)
  const fetchChallengeById = useCallback(
    async (challengeId: string): Promise<ReadingChallenge | null> => {
      const preset = getPresetChallengeById(challengeId);
      if (preset) {
        return {
          ...preset,
          books: preset.books.map((b) => ({
            ...b,
            coverUrl: b.coverUrl ?? presetCovers[b.bookId],
          })),
        };
      }

      const loaded = allChallenges.find((c) => c.id === challengeId);
      if (loaded) return loaded;

      if (!db) return null;
      try {
        const snap = await getDoc(doc(db, COLLECTIONS.challenges, challengeId));
        if (!snap.exists()) return null;
        return { ...(snap.data() as ReadingChallenge), id: snap.id };
      } catch (err) {
        console.error('Erro ao abrir desafio compartilhado:', err);
        return null;
      }
    },
    [allChallenges, presetCovers]
  );

  const { inProgressEntries, completedEntries } = useMemo(() => {
    const challengeById = new Map(allChallenges.map((c) => [c.id, c]));
    const inProgress: Array<{ progress: UserChallengeProgress; challenge?: ReadingChallenge }> = [];
    const completed: Array<{ progress: UserChallengeProgress; challenge?: ReadingChallenge }> = [];

    for (const progress of Object.values(userChallenges)) {
      const challenge = challengeById.get(progress.challengeId);
      if (progress.status === 'completed') {
        completed.push({ progress, challenge });
      } else {
        inProgress.push({ progress, challenge });
      }
    }

    inProgress.sort((a, b) => b.progress.updatedAt.localeCompare(a.progress.updatedAt));
    completed.sort((a, b) =>
      (b.progress.completedAt ?? b.progress.updatedAt).localeCompare(
        a.progress.completedAt ?? a.progress.updatedAt
      )
    );

    return { inProgressEntries: inProgress, completedEntries: completed };
  }, [allChallenges, userChallenges]);

  const currentUid = user?.uid ?? DEMO_UID;

  return {
    allChallenges,
    presetChallenges: hydratedPresets,
    customChallenges,
    userChallenges,
    inProgressEntries,
    completedEntries,
    isLoadingChallenges,
    challengeError,
    isCloud,
    currentUid,
    getChallengeStats,
    isBookCompletedInChallenge,
    joinChallenge,
    leaveChallenge,
    toggleChallengeBook,
    createChallenge,
    updateChallenge,
    deleteChallenge,
    fetchChallengeById,
    resolvePresetCovers,
    clearChallengeError: () => setChallengeError(null),
  };
}
