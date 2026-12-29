import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { COLLECTIONS, db } from '../services/firebase';
import type { Book, ReadingLog, ReadingStatus, UserBookState } from '../types/bookbox';

const STORAGE_KEY_BOOKS = 'bookbox:userBooks:v1';
const STORAGE_KEY_LOGS = 'bookbox:logs:v1';
const DEMO_UID = 'local-demo-user';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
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

function buildBookStateAfterLogRemoval(
  existing: UserBookState,
  remainingForBook: ReadingLog[],
  now: string
): { action: 'delete' } | { action: 'update'; value: UserBookState } {
  if (remainingForBook.length > 0) {
    const latest = remainingForBook[0];
    const latestRated = remainingForBook.find((l) => typeof l.rating === 'number');
    return {
      action: 'update',
      value: stripUndefined({
        ...existing,
        status: 'read',
        rating: latestRated?.rating,
        lastReadDate: latest.readDate,
        updatedAt: now,
      }),
    };
  }

  if (existing.isFavorite) {
    return {
      action: 'update',
      value: stripUndefined({
        ...existing,
        status: 'want_to_read',
        rating: undefined,
        lastReadDate: undefined,
        updatedAt: now,
      }),
    };
  }

  return { action: 'delete' };
}

export interface SaveLogInput {
  book: Book;
  rating?: number;
  readDate: string;
  reviewText: string;
  isReread: boolean;
  containsSpoilers: boolean;
  /** Se informado, atualiza o log existente em vez de criar um novo. */
  existingLogId?: string;
}

export interface UpdateLogInput {
  logId: string;
  rating?: number;
  readDate: string;
  reviewText: string;
  isReread: boolean;
  containsSpoilers: boolean;
}

export type SaveLogResult =
  | { ok: true; mode: 'created' | 'updated' }
  | { ok: false; reason: 'duplicate' | 'error'; message: string };

export function useLibrary(user: User | null) {
  const [localBooks, setLocalBooks] = useState<Record<string, UserBookState>>(() =>
    readStorage<Record<string, UserBookState>>(STORAGE_KEY_BOOKS, {})
  );
  const [localLogs, setLocalLogs] = useState<ReadingLog[]>(() =>
    readStorage<ReadingLog[]>(STORAGE_KEY_LOGS, [])
  );

  const [remoteBooks, setRemoteBooks] = useState<Record<string, UserBookState>>({});
  const [remoteLogs, setRemoteLogs] = useState<ReadingLog[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const isCloud = Boolean(user && db);

  // Persiste backup local quando deslogado
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_BOOKS, JSON.stringify(localBooks));
    } catch {
      // ignora quota exceeded
    }
  }, [localBooks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(localLogs));
    } catch {
      // ignora quota exceeded
    }
  }, [localLogs]);

  // Assinatura em tempo real do Firestore quando autenticado
  useEffect(() => {
    if (!user || !db) {
      setRemoteBooks({});
      setRemoteLogs([]);
      setSyncError(null);
      setIsSyncing(false);
      return;
    }

    setIsSyncing(true);
    setSyncError(null);

    const booksQuery = query(collection(db, COLLECTIONS.userBooks), where('uid', '==', user.uid));
    const logsQuery = query(collection(db, COLLECTIONS.logs), where('uid', '==', user.uid));

    const unsubBooks = onSnapshot(
      booksQuery,
      (snapshot) => {
        const next: Record<string, UserBookState> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as UserBookState;
          next[data.bookId] = { ...data, id: docSnap.id };
        });
        setRemoteBooks(next);
        setIsSyncing(false);
      },
      (err) => {
        console.error('Erro ao sincronizar userBooks:', err);
        const code = (err as { code?: string })?.code;
        setSyncError(
          code === 'permission-denied'
            ? 'Permissão negada em userBooks no Firestore. Atualize a regra allow list para usar resource.data.uid == request.auth.uid.'
            : 'Erro ao sincronizar sua estante com o Firestore.'
        );
        setIsSyncing(false);
      }
    );

    const unsubLogs = onSnapshot(
      logsQuery,
      (snapshot) => {
        const next: ReadingLog[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as ReadingLog;
          next.push({ ...data, id: docSnap.id });
        });
        next.sort((a, b) => {
          const byDate = b.readDate.localeCompare(a.readDate);
          return byDate !== 0 ? byDate : b.createdAt.localeCompare(a.createdAt);
        });
        setRemoteLogs(next);
      },
      (err) => {
        console.error('Erro ao sincronizar logs:', err);
        setSyncError('Erro ao sincronizar seu diário com o Firestore. Verifique as Regras.');
      }
    );

    return () => {
      unsubBooks();
      unsubLogs();
    };
  }, [user]);

  const userBooks = isCloud ? remoteBooks : localBooks;
  const logs = isCloud ? remoteLogs : localLogs;

  const toSnapshot = (book: Book) =>
    stripUndefined({
      title: book.title,
      authors: book.authors,
      coverUrl: book.coverLarge ?? book.thumbnail,
      pageCount: book.pageCount,
      publishedYear: book.publishedYear,
      categories: book.categories,
    });

  const persistUserBook = useCallback(
    async (book: Book, updater: (existing?: UserBookState) => UserBookState) => {
      if (user && db) {
        const previous = remoteBooks[book.id];
        const next = stripUndefined({
          ...updater(previous),
          id: `${user.uid}_${book.id}`,
          uid: user.uid,
          bookId: book.id,
        });

        // Atualização otimista para resposta imediata na interface
        setRemoteBooks((prev) => ({ ...prev, [book.id]: next }));
        setSyncError(null);

        try {
          await setDoc(doc(db, COLLECTIONS.userBooks, next.id), next);
        } catch (err) {
          console.error('Erro ao salvar livro no Firestore:', err);
          // Reverte se a gravação realmente falhar
          setRemoteBooks((prev) => {
            const copy = { ...prev };
            if (previous) copy[book.id] = previous;
            else delete copy[book.id];
            return copy;
          });
          setSyncError(
            'Não foi possível salvar esse status no Firestore. Verifique as Regras de userBooks.'
          );
          return;
        }

        // Cache compartilhado de metadados do livro (best effort isolado)
        try {
          await setDoc(
            doc(db, COLLECTIONS.books, book.id),
            stripUndefined({
              bookId: book.id,
              isbn13: book.isbn13,
              title: book.title,
              authors: book.authors,
              coverUrl: book.coverLarge ?? book.thumbnail,
              publishedYear: book.publishedYear,
              pageCount: book.pageCount,
              categories: book.categories,
              description: book.description,
              updatedAt: new Date().toISOString(),
            }),
            { merge: true }
          );
        } catch {
          // Falha no cache compartilhado não deve bloquear a ação do usuário
        }
        return;
      }

      setLocalBooks((prev) => ({
        ...prev,
        [book.id]: updater(prev[book.id]),
      }));
    },
    [user, remoteBooks]
  );

  const removeBookStatus = useCallback(
    async (book: Book) => {
      if (user && db) {
        const previous = remoteBooks[book.id];
        if (!previous) return;
        setRemoteBooks((prev) => {
          const copy = { ...prev };
          delete copy[book.id];
          return copy;
        });
        setSyncError(null);
        try {
          await deleteDoc(doc(db, COLLECTIONS.userBooks, `${user.uid}_${book.id}`));
        } catch (err) {
          console.error('Erro ao remover livro da estante:', err);
          setRemoteBooks((prev) => ({ ...prev, [book.id]: previous }));
          setSyncError('Não foi possível remover o status no Firestore.');
        }
        return;
      }

      setLocalBooks((prev) => {
        const copy = { ...prev };
        delete copy[book.id];
        return copy;
      });
    },
    [user, remoteBooks]
  );

  const setBookStatus = useCallback(
    (book: Book, status: ReadingStatus) => {
      const current = userBooks[book.id];
      // Clicar no mesmo status novamente remove o status da estante
      if (current?.status === status) {
        if (!current.isFavorite && !current.rating) {
          void removeBookStatus(book);
        } else {
          void persistUserBook(book, (existing) => ({
            id: `${user?.uid ?? DEMO_UID}_${book.id}`,
            uid: user?.uid ?? DEMO_UID,
            bookId: book.id,
            status: undefined,
            isFavorite: existing?.isFavorite ?? false,
            rating: existing?.rating,
            lastReadDate: existing?.lastReadDate,
            bookSnapshot: toSnapshot(book),
            updatedAt: new Date().toISOString(),
          }));
        }
        return;
      }
      void persistUserBook(book, (existing) => ({
        id: `${user?.uid ?? DEMO_UID}_${book.id}`,
        uid: user?.uid ?? DEMO_UID,
        bookId: book.id,
        status,
        isFavorite: existing?.isFavorite ?? false,
        rating: existing?.rating,
        lastReadDate:
          status === 'read' ? new Date().toISOString().slice(0, 10) : existing?.lastReadDate,
        bookSnapshot: toSnapshot(book),
        updatedAt: new Date().toISOString(),
      }));
    },
    [persistUserBook, removeBookStatus, user, userBooks]
  );

  const markBookRead = useCallback(
    (book: Book, readDate?: string) => {
      const dateStr = readDate ?? new Date().toISOString().slice(0, 10);
      void persistUserBook(book, (existing) => ({
        id: `${user?.uid ?? DEMO_UID}_${book.id}`,
        uid: user?.uid ?? DEMO_UID,
        bookId: book.id,
        status: 'read',
        isFavorite: existing?.isFavorite ?? false,
        rating: existing?.rating,
        lastReadDate: existing?.status === 'read' ? existing.lastReadDate ?? dateStr : dateStr,
        bookSnapshot: toSnapshot(book),
        updatedAt: new Date().toISOString(),
      }));
    },
    [persistUserBook, user]
  );

  const unmarkBookRead = useCallback(
    (bookId: string) => {
      const hasLogs = logs.some((l) => l.bookId === bookId);
      if (hasLogs) return; // Mantém como lido se ainda existe registro no diário

      const existing = userBooks[bookId];
      if (!existing || existing.status !== 'read') return;

      if (!existing.isFavorite && typeof existing.rating !== 'number') {
        if (user && db) {
          setRemoteBooks((prev) => {
            const copy = { ...prev };
            delete copy[bookId];
            return copy;
          });
          void deleteDoc(doc(db, COLLECTIONS.userBooks, existing.id)).catch((err) => {
            console.error('Erro ao remover livro da estante:', err);
            setRemoteBooks((prev) => ({ ...prev, [bookId]: existing }));
          });
        } else {
          setLocalBooks((prev) => {
            const copy = { ...prev };
            delete copy[bookId];
            return copy;
          });
        }
        return;
      }

      const next = stripUndefined({
        ...existing,
        status: 'want_to_read' as ReadingStatus,
        lastReadDate: undefined,
        updatedAt: new Date().toISOString(),
      });
      if (user && db) {
        setRemoteBooks((prev) => ({ ...prev, [bookId]: next }));
        void setDoc(doc(db, COLLECTIONS.userBooks, next.id), next).catch((err) => {
          console.error('Erro ao atualizar status no Firestore:', err);
          setRemoteBooks((prev) => ({ ...prev, [bookId]: existing }));
        });
      } else {
        setLocalBooks((prev) => ({ ...prev, [bookId]: next }));
      }
    },
    [logs, userBooks, user]
  );

  const removeBookFromRead = useCallback(
    async (bookId: string) => {
      const logsForBook = logs.filter((l) => l.bookId === bookId);
      const now = new Date().toISOString();

      if (user && db) {
        setSyncError(null);
        const existingUserBook = remoteBooks[bookId];
        try {
          if (logsForBook.length > 0) {
            await Promise.all(
              logsForBook.map((l) => deleteDoc(doc(db!, COLLECTIONS.logs, l.id)))
            );
          }

          if (existingUserBook) {
            const transition = buildBookStateAfterLogRemoval(existingUserBook, [], now);
            if (transition.action === 'delete') {
              setRemoteBooks((prev) => {
                const copy = { ...prev };
                delete copy[bookId];
                return copy;
              });
              await deleteDoc(doc(db!, COLLECTIONS.userBooks, existingUserBook.id));
            } else {
              setRemoteBooks((prev) => ({ ...prev, [bookId]: transition.value }));
              await setDoc(doc(db!, COLLECTIONS.userBooks, transition.value.id), transition.value);
            }
          }
        } catch (err) {
          console.error('Erro ao remover livro dos lidos:', err);
          if (existingUserBook) {
            setRemoteBooks((prev) => ({ ...prev, [bookId]: existingUserBook }));
          }
          setSyncError('Não foi possível remover o livro dos lidos no Firestore.');
        }
        return;
      }

      if (logsForBook.length > 0) {
        setLocalLogs((prev) => prev.filter((item) => item.bookId !== bookId));
      }
      const existingLocalBook = localBooks[bookId];
      if (existingLocalBook) {
        const transition = buildBookStateAfterLogRemoval(existingLocalBook, [], now);
        setLocalBooks((prev) => {
          if (transition.action === 'delete') {
            const copy = { ...prev };
            delete copy[bookId];
            return copy;
          }
          return { ...prev, [bookId]: transition.value };
        });
      }
    },
    [user, logs, remoteBooks, localBooks]
  );

  const removeFromShelf = useCallback(
    (bookId: string) => {
      const existing = userBooks[bookId];
      if (!existing) return;

      if (user && db) {
        setRemoteBooks((prev) => {
          const copy = { ...prev };
          delete copy[bookId];
          return copy;
        });
        void deleteDoc(doc(db, COLLECTIONS.userBooks, existing.id)).catch((err) => {
          console.error('Erro ao remover livro da estante:', err);
          setRemoteBooks((prev) => ({ ...prev, [bookId]: existing }));
          setSyncError('Não foi possível remover o livro da estante.');
        });
        return;
      }

      setLocalBooks((prev) => {
        const copy = { ...prev };
        delete copy[bookId];
        return copy;
      });
    },
    [userBooks, user]
  );

  const toggleFavorite = useCallback(
    (book: Book) => {
      void persistUserBook(book, (existing) => ({
        id: `${user?.uid ?? DEMO_UID}_${book.id}`,
        uid: user?.uid ?? DEMO_UID,
        bookId: book.id,
        status: existing?.status ?? 'want_to_read',
        isFavorite: !existing?.isFavorite,
        rating: existing?.rating,
        lastReadDate: existing?.lastReadDate,
        bookSnapshot: toSnapshot(book),
        updatedAt: new Date().toISOString(),
      }));
    },
    [persistUserBook, user]
  );

  const addLog = useCallback(
    async (input: SaveLogInput): Promise<SaveLogResult> => {
      const now = new Date().toISOString();
      const uid = user?.uid ?? DEMO_UID;
      const existingLogsForBook = logs.filter((l) => l.bookId === input.book.id);

      // Bloqueia duplicação acidental quando o livro já está no diário e não é releitura nem edição
      if (!input.existingLogId && existingLogsForBook.length > 0 && !input.isReread) {
        return {
          ok: false,
          reason: 'duplicate',
          message:
            'Este livro já está no seu diário. Edite o registro existente ou marque como "Releitura".',
        };
      }

      const logUpdates = stripUndefined({
        rating: input.rating,
        readDate: input.readDate,
        reviewText: input.reviewText.trim() || undefined,
        isReread: input.isReread,
        containsSpoilers: input.containsSpoilers,
        updatedAt: now,
      });

      // Atualização de log existente
      if (input.existingLogId) {
        if (user && db) {
          setSyncError(null);
          try {
            await updateDoc(doc(db, COLLECTIONS.logs, input.existingLogId), logUpdates);
          } catch (err) {
            console.error('Erro ao atualizar log no Firestore:', err);
            const msg = 'Não foi possível atualizar o registro no Firestore.';
            setSyncError(msg);
            return { ok: false, reason: 'error', message: msg };
          }
        } else {
          setLocalLogs((prev) =>
            prev.map((item) =>
              item.id === input.existingLogId ? { ...item, ...logUpdates } : item
            )
          );
        }

        await persistUserBook(input.book, (existing) => ({
          id: `${uid}_${input.book.id}`,
          uid,
          bookId: input.book.id,
          status: 'read',
          isFavorite: existing?.isFavorite ?? false,
          rating: input.rating ?? existing?.rating,
          lastReadDate: input.readDate,
          bookSnapshot: toSnapshot(input.book),
          updatedAt: now,
        }));

        return { ok: true, mode: 'updated' };
      }

      // Novo log
      const logPayload = stripUndefined({
        uid,
        authorUsername: user?.email?.split('@')[0] ?? 'voce',
        authorDisplayName: user?.displayName ?? 'Você',
        authorAvatarUrl: user?.photoURL ?? undefined,
        bookId: input.book.id,
        bookSnapshot: {
          title: input.book.title,
          authors: input.book.authors,
          coverUrl: input.book.coverLarge ?? input.book.thumbnail,
          pageCount: input.book.pageCount,
          publishedYear: input.book.publishedYear,
        },
        ...logUpdates,
        isLiked: false,
        likesCount: 0,
        commentsCount: 0,
        visibility: 'public' as const,
        createdAt: now,
      });

      if (user && db) {
        setSyncError(null);
        try {
          await addDoc(collection(db, COLLECTIONS.logs), logPayload);
        } catch (err) {
          console.error('Erro ao salvar log no Firestore:', err);
          const msg = 'Não foi possível registrar no diário (Firestore).';
          setSyncError(msg);
          return { ok: false, reason: 'error', message: msg };
        }
      } else {
        const localEntry: ReadingLog = { id: `log_${Date.now()}`, ...logPayload };
        setLocalLogs((prev) => [localEntry, ...prev]);
      }

      await persistUserBook(input.book, (existing) => ({
        id: `${uid}_${input.book.id}`,
        uid,
        bookId: input.book.id,
        status: 'read',
        isFavorite: existing?.isFavorite ?? false,
        rating: input.rating ?? existing?.rating,
        lastReadDate: input.readDate,
        bookSnapshot: toSnapshot(input.book),
        updatedAt: now,
      }));

      return { ok: true, mode: 'created' };
    },
    [user, logs, persistUserBook]
  );

  const updateLog = useCallback(
    async (input: UpdateLogInput): Promise<SaveLogResult> => {
      const now = new Date().toISOString();
      const target = logs.find((l) => l.id === input.logId);
      if (!target) {
        return { ok: false, reason: 'error', message: 'Registro não encontrado.' };
      }

      const trimmedReview = input.reviewText.trim();
      const logUpdates = {
        rating: input.rating,
        readDate: input.readDate,
        reviewText: trimmedReview || undefined,
        isReread: input.isReread,
        containsSpoilers: input.containsSpoilers,
        updatedAt: now,
      };

      if (user && db) {
        setSyncError(null);
        // Usa null para remover campos opcionais limpos no Firestore (updateDoc ignora undefined)
        const firestoreUpdates: Record<string, unknown> = {
          readDate: input.readDate,
          isReread: input.isReread,
          containsSpoilers: input.containsSpoilers,
          updatedAt: now,
          reviewText: trimmedReview || null,
          rating: input.rating ?? null,
        };
        try {
          await updateDoc(doc(db, COLLECTIONS.logs, input.logId), firestoreUpdates);
          // Sincroniza nota/data no resumo da estante se existir
          const existingUserBook = remoteBooks[target.bookId];
          const sameBookLogs = logs.filter((l) => l.bookId === target.bookId);
          const isLatest = sameBookLogs[0]?.id === input.logId;
          if (existingUserBook && isLatest) {
            const nextBookState = stripUndefined({
              ...existingUserBook,
              rating: input.rating,
              lastReadDate: input.readDate,
              updatedAt: now,
            });
            setRemoteBooks((prev) => ({ ...prev, [target.bookId]: nextBookState }));
            await setDoc(doc(db, COLLECTIONS.userBooks, nextBookState.id), nextBookState);
          }
        } catch (err) {
          console.error('Erro ao atualizar log no Firestore:', err);
          const msg = 'Não foi possível salvar as alterações no Firestore.';
          setSyncError(msg);
          return { ok: false, reason: 'error', message: msg };
        }
        return { ok: true, mode: 'updated' };
      }

      setLocalLogs((prev) =>
        prev.map((item) => (item.id === input.logId ? { ...item, ...logUpdates } : item))
      );

      const existingLocalBook = localBooks[target.bookId];
      const sameBookLogs = logs.filter((l) => l.bookId === target.bookId);
      const isLatest = sameBookLogs[0]?.id === input.logId;
      if (existingLocalBook && isLatest) {
        setLocalBooks((prev) => ({
          ...prev,
          [target.bookId]: {
            ...existingLocalBook,
            rating: input.rating,
            lastReadDate: input.readDate,
            updatedAt: now,
          },
        }));
      }

      return { ok: true, mode: 'updated' };
    },
    [user, logs, remoteBooks, localBooks]
  );

  const deleteLog = useCallback(
    async (logId: string) => {
      const target = logs.find((l) => l.id === logId);
      const remainingForBook = target
        ? logs.filter((l) => l.bookId === target.bookId && l.id !== logId)
        : [];
      const now = new Date().toISOString();

      if (user && db) {
        setSyncError(null);
        const existingUserBook = target ? remoteBooks[target.bookId] : undefined;
        try {
          await deleteDoc(doc(db, COLLECTIONS.logs, logId));

          if (target && existingUserBook) {
            const transition = buildBookStateAfterLogRemoval(
              existingUserBook,
              remainingForBook,
              now
            );
            if (transition.action === 'delete') {
              setRemoteBooks((prev) => {
                const copy = { ...prev };
                delete copy[target.bookId];
                return copy;
              });
              await deleteDoc(doc(db, COLLECTIONS.userBooks, existingUserBook.id));
            } else {
              setRemoteBooks((prev) => ({ ...prev, [target.bookId]: transition.value }));
              await setDoc(doc(db, COLLECTIONS.userBooks, transition.value.id), transition.value);
            }
          }
        } catch (err) {
          console.error('Erro ao excluir log no Firestore:', err);
          if (target && existingUserBook) {
            setRemoteBooks((prev) => ({ ...prev, [target.bookId]: existingUserBook }));
          }
          setSyncError('Não foi possível excluir esse registro.');
        }
        return;
      }

      setLocalLogs((prev) => prev.filter((item) => item.id !== logId));
      if (target) {
        const existingLocalBook = localBooks[target.bookId];
        if (existingLocalBook) {
          const transition = buildBookStateAfterLogRemoval(
            existingLocalBook,
            remainingForBook,
            now
          );
          setLocalBooks((prev) => {
            if (transition.action === 'delete') {
              const copy = { ...prev };
              delete copy[target.bookId];
              return copy;
            }
            return { ...prev, [target.bookId]: transition.value };
          });
        }
      }
    },
    [user, logs, remoteBooks, localBooks]
  );

  const setBookRating = useCallback(
    (book: Book, rating: number) => {
      const current = userBooks[book.id];
      const isClearing = rating <= 0 || current?.rating === rating;

      if (isClearing) {
        const logsForBook = logs.filter((l) => l.bookId === book.id);
        if (logsForBook.length > 0) {
          if (logsForBook.length === 1) {
            void deleteLog(logsForBook[0].id);
            return;
          }

          const now = new Date().toISOString();
          if (user && db) {
            setSyncError(null);
            const existingUserBook = remoteBooks[book.id];
            void (async () => {
              try {
                await Promise.all(
                  logsForBook.map((l) => deleteDoc(doc(db!, COLLECTIONS.logs, l.id)))
                );
                if (existingUserBook) {
                  const transition = buildBookStateAfterLogRemoval(existingUserBook, [], now);
                  if (transition.action === 'delete') {
                    setRemoteBooks((prev) => {
                      const copy = { ...prev };
                      delete copy[book.id];
                      return copy;
                    });
                    await deleteDoc(doc(db!, COLLECTIONS.userBooks, existingUserBook.id));
                  } else {
                    setRemoteBooks((prev) => ({ ...prev, [book.id]: transition.value }));
                    await setDoc(
                      doc(db!, COLLECTIONS.userBooks, transition.value.id),
                      transition.value
                    );
                  }
                }
              } catch (err) {
                console.error('Erro ao remover avaliação no Firestore:', err);
                setSyncError('Não foi possível remover a avaliação no Firestore.');
              }
            })();
            return;
          }

          setLocalLogs((prev) => prev.filter((l) => l.bookId !== book.id));
          if (current) {
            const transition = buildBookStateAfterLogRemoval(current, [], now);
            setLocalBooks((prev) => {
              if (transition.action === 'delete') {
                const copy = { ...prev };
                delete copy[book.id];
                return copy;
              }
              return { ...prev, [book.id]: transition.value };
            });
          }
          return;
        }

        if (current && !current.isFavorite && (!current.status || current.status === 'read')) {
          void removeBookStatus(book);
          return;
        }
      }

      void persistUserBook(book, (existing) => ({
        id: `${user?.uid ?? DEMO_UID}_${book.id}`,
        uid: user?.uid ?? DEMO_UID,
        bookId: book.id,
        status: existing?.status ?? 'read',
        isFavorite: existing?.isFavorite ?? false,
        rating: isClearing ? undefined : rating,
        lastReadDate: existing?.lastReadDate,
        bookSnapshot: toSnapshot(book),
        updatedAt: new Date().toISOString(),
      }));
    },
    [deleteLog, logs, persistUserBook, remoteBooks, removeBookStatus, user, userBooks]
  );

  const stats = useMemo(() => {
    const items = Object.values(userBooks);
    const readBooks = items.filter((b) => b.status === 'read');
    const favorites = items.filter((b) => b.isFavorite);
    const rated = items.filter((b) => typeof b.rating === 'number');
    const avg =
      rated.length > 0
        ? rated.reduce((sum, b) => sum + (b.rating ?? 0), 0) / rated.length
        : 0;
    const currentYear = String(new Date().getFullYear());
    const logsThisYear = logs.filter((l) => l.readDate.startsWith(currentYear));
    const loggedThisYearIds = new Set(logsThisYear.map((l) => l.bookId));
    const pagesFromLogs = logsThisYear.reduce(
      (sum, l) => sum + (l.bookSnapshot.pageCount ?? 0),
      0
    );
    const pagesFromReadBooks = readBooks
      .filter(
        (b) =>
          b.lastReadDate?.startsWith(currentYear) && !loggedThisYearIds.has(b.bookId)
      )
      .reduce((sum, b) => sum + (b.bookSnapshot.pageCount ?? 0), 0);
    const pagesReadThisYear = pagesFromLogs + pagesFromReadBooks;

    return {
      totalRead: readBooks.length,
      favoritesCount: favorites.length,
      logsCount: logs.length,
      averageRating: avg,
      pagesReadThisYear,
    };
  }, [userBooks, logs]);

  return {
    userBooks,
    logs,
    stats,
    isCloud,
    isSyncing,
    syncError,
    setBookStatus,
    markBookRead,
    unmarkBookRead,
    removeBookFromRead,
    removeFromShelf,
    toggleFavorite,
    setBookRating,
    addLog,
    updateLog,
    deleteLog,
  };
}
