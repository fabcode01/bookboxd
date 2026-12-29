import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
} from 'firebase/firestore';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import { COLLECTIONS, db } from '../../services/firebase';
import type { LogComment, UserProfile } from '../../types/bookbox';

interface CommentsSectionProps {
  logId: string;
  user: User | null;
  profile: UserProfile | null;
  defaultOpen?: boolean;
}

export function CommentsSection({
  logId,
  user,
  profile,
  defaultOpen = false,
}: CommentsSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [comments, setComments] = useState<LogComment[]>([]);
  const [text, setText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!db || !user) {
      setComments([]);
      return;
    }

    const commentsQuery = query(
      collection(db, COLLECTIONS.logs, logId, COLLECTIONS.comments)
    );

    const unsub = onSnapshot(
      commentsQuery,
      (snapshot) => {
        const next: LogComment[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<LogComment, 'id'>;
          next.push({ ...data, id: docSnap.id });
        });
        next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        setComments(next);
        setError(null);
      },
      (err) => {
        console.error('Erro ao carregar comentários:', err);
        const code = (err as { code?: string })?.code;
        if (isOpen) {
          setError(
            code === 'permission-denied'
              ? 'Permissão negada em comments. Atualize as Regras do Firestore.'
              : 'Não foi possível carregar os comentários.'
          );
        }
      }
    );

    return () => unsub();
  }, [logId, user, isOpen]);

  if (!user || !db) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned || isSubmitting || !db) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const payload = {
        logId,
        uid: user.uid,
        authorUsername: profile?.username ?? user.email?.split('@')[0] ?? 'leitor',
        authorDisplayName: profile?.displayName ?? user.displayName ?? 'Leitor',
        ...(user.photoURL ? { authorAvatarUrl: user.photoURL } : {}),
        text: cleaned,
        createdAt: new Date().toISOString(),
      };

      await addDoc(collection(db, COLLECTIONS.logs, logId, COLLECTIONS.comments), payload);
      setText('');
      setIsOpen(true);
      inputRef.current?.blur();
    } catch (err) {
      console.error('Erro ao enviar comentário:', err);
      const code = (err as { code?: string })?.code;
      setError(
        code === 'permission-denied'
          ? 'Permissão negada ao comentar. Atualize as Regras de logs/{logId}/comments.'
          : 'Não foi possível publicar o comentário.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!db) return;
    try {
      await deleteDoc(doc(db, COLLECTIONS.logs, logId, COLLECTIONS.comments, commentId));
    } catch (err) {
      console.error('Erro ao excluir comentário:', err);
      setError('Não foi possível excluir o comentário.');
    }
  };

  return (
    <div className="mt-3 border-t border-line/70 pt-3">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-soft transition-colors hover:text-accent-ink"
      >
        <MessageSquare className="h-3.5 w-3.5" />
        <span>
          {comments.length === 0
            ? 'Comentar'
            : `${comments.length} ${comments.length === 1 ? 'comentário' : 'comentários'}`}
        </span>
      </button>

      {isOpen && (
        <div className="mt-3 space-y-2.5">
          {error && (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs text-danger">
              {error}
            </p>
          )}

          {comments.length > 0 && (
            <ul className="space-y-2">
              {comments.map((comment) => {
                const isMine = comment.uid === user.uid;
                return (
                  <li
                    key={comment.id}
                    className="flex items-start gap-2.5 rounded-lg bg-surface/75 px-3 py-2"
                  >
                    {comment.authorAvatarUrl ? (
                      <img
                        src={comment.authorAvatarUrl}
                        alt={comment.authorDisplayName}
                        className="mt-0.5 h-6 w-6 shrink-0 rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[10px] font-bold text-accent-ink">
                        {comment.authorDisplayName[0]?.toUpperCase() ?? 'L'}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-xs">
                          <span className="font-semibold text-ink">
                            {comment.authorDisplayName}
                          </span>{' '}
                          <span className="text-ink-faint">@{comment.authorUsername}</span>
                        </p>
                        <div className="flex items-center gap-1.5 text-[10px] tabular-nums text-ink-faint">
                          <span>
                            {new Date(comment.createdAt).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                          {isMine && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(comment.id)}
                              aria-label="Excluir comentário"
                              title="Excluir comentário"
                              className="cursor-pointer rounded p-0.5 text-ink-faint transition-colors hover:text-danger"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-ink-2">
                        {comment.text}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Novo comentário */}
          <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              enterKeyHint="send"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Escreva um comentário..."
              maxLength={600}
              className="h-10 flex-1 rounded-lg border border-line bg-surface px-3 text-base text-ink placeholder-ink-faint outline-none transition-colors focus:border-accent sm:h-9 sm:text-xs"
            />
            <button
              type="submit"
              disabled={!text.trim() || isSubmitting}
              aria-label="Enviar comentário"
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-bold text-white transition-colors hover:bg-accent-2 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:px-3"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
