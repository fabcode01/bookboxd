import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { collection, onSnapshot } from 'firebase/firestore';
import { COLLECTIONS, db } from '../services/firebase';
import type { LogComment, ReadingLog, SocialUserRef } from '../types/bookbox';

export type NotificationKind = 'follow' | 'like' | 'comment';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  actorUid: string;
  actorName: string;
  actorUsername: string;
  actorAvatarUrl?: string;
  bookTitle?: string;
  commentText?: string;
  createdAt: string;
}

const STORAGE_LAST_SEEN_PREFIX = 'bookbox:notifLastSeen:v1:';

function readLastSeen(uid: string): string {
  try {
    return localStorage.getItem(`${STORAGE_LAST_SEEN_PREFIX}${uid}`) ?? '';
  } catch {
    return '';
  }
}

function writeLastSeen(uid: string, iso: string) {
  try {
    localStorage.setItem(`${STORAGE_LAST_SEEN_PREFIX}${uid}`, iso);
  } catch {
    // ignore storage errors
  }
}

interface LikeDoc {
  uid?: string;
  displayName?: string;
  username?: string;
  avatarUrl?: string;
  createdAt?: string;
}

export function useNotifications(
  user: User | null,
  followers: SocialUserRef[],
  myLogs: ReadingLog[]
) {
  const [likeNotifs, setLikeNotifs] = useState<AppNotification[]>([]);
  const [commentNotifs, setCommentNotifs] = useState<AppNotification[]>([]);
  const [lastSeenAt, setLastSeenAt] = useState<string>(() =>
    user ? readLastSeen(user.uid) : ''
  );

  useEffect(() => {
    setLastSeenAt(user ? readLastSeen(user.uid) : '');
  }, [user]);

  const myLogIdsKey = useMemo(
    () =>
      myLogs
        .slice(0, 20)
        .map((l) => l.id)
        .sort()
        .join(','),
    [myLogs]
  );

  useEffect(() => {
    if (!user || !db || !myLogIdsKey) {
      setLikeNotifs([]);
      setCommentNotifs([]);
      return;
    }

    const logsMap = new Map(myLogs.map((l) => [l.id, l]));
    const ids = myLogIdsKey.split(',').filter(Boolean);
    const likesByLog = new Map<string, AppNotification[]>();
    const commentsByLog = new Map<string, AppNotification[]>();

    const rebuildLikes = () => {
      const merged: AppNotification[] = [];
      likesByLog.forEach((arr) => merged.push(...arr));
      setLikeNotifs(merged);
    };

    const rebuildComments = () => {
      const merged: AppNotification[] = [];
      commentsByLog.forEach((arr) => merged.push(...arr));
      setCommentNotifs(merged);
    };

    const unsubs: Array<() => void> = [];

    ids.forEach((logId) => {
      const log = logsMap.get(logId);
      const bookTitle = log?.bookSnapshot.title;

      unsubs.push(
        onSnapshot(
          collection(db!, COLLECTIONS.logs, logId, 'likes'),
          (snap) => {
            const list: AppNotification[] = [];
            snap.forEach((docSnap) => {
              if (docSnap.id === user.uid) return;
              const data = docSnap.data() as LikeDoc;
              list.push({
                id: `like-${logId}-${docSnap.id}`,
                kind: 'like',
                actorUid: data.uid ?? docSnap.id,
                actorName: data.displayName ?? 'Alguém',
                actorUsername: data.username ?? 'leitor',
                ...(data.avatarUrl ? { actorAvatarUrl: data.avatarUrl } : {}),
                bookTitle,
                createdAt: data.createdAt ?? new Date(0).toISOString(),
              });
            });
            likesByLog.set(logId, list);
            rebuildLikes();
          },
          () => {
            // ignore permission errors if rules are not yet updated
          }
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db!, COLLECTIONS.logs, logId, COLLECTIONS.comments),
          (snap) => {
            const list: AppNotification[] = [];
            snap.forEach((docSnap) => {
              const data = docSnap.data() as Omit<LogComment, 'id'>;
              if (data.uid === user.uid) return;
              list.push({
                id: `comment-${logId}-${docSnap.id}`,
                kind: 'comment',
                actorUid: data.uid,
                actorName: data.authorDisplayName,
                actorUsername: data.authorUsername,
                ...(data.authorAvatarUrl ? { actorAvatarUrl: data.authorAvatarUrl } : {}),
                bookTitle,
                commentText: data.text,
                createdAt: data.createdAt,
              });
            });
            commentsByLog.set(logId, list);
            rebuildComments();
          },
          () => {
            // ignore permission errors
          }
        )
      );
    });

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, myLogIdsKey]);

  const followNotifs = useMemo<AppNotification[]>(
    () =>
      followers.map((f) => ({
        id: `follow-${f.uid}`,
        kind: 'follow',
        actorUid: f.uid,
        actorName: f.displayName,
        actorUsername: f.username,
        ...(f.avatarUrl ? { actorAvatarUrl: f.avatarUrl } : {}),
        createdAt: f.createdAt ?? new Date(0).toISOString(),
      })),
    [followers]
  );

  const notifications = useMemo(() => {
    const all = [...followNotifs, ...likeNotifs, ...commentNotifs];
    all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return all.slice(0, 30);
  }, [followNotifs, likeNotifs, commentNotifs]);

  const unreadCount = useMemo(() => {
    if (!user) return 0;
    if (!lastSeenAt) return notifications.length;
    return notifications.filter((n) => n.createdAt > lastSeenAt).length;
  }, [user, notifications, lastSeenAt]);

  const markAllRead = () => {
    if (!user) return;
    const now = new Date().toISOString();
    setLastSeenAt(now);
    writeLastSeen(user.uid, now);
  };

  return {
    notifications,
    unreadCount,
    markAllRead,
  };
}
