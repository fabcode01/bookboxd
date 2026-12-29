import { Bell, Heart, MessageCircle, UserPlus, X } from 'lucide-react';
import type { AppNotification } from '../../hooks/useNotifications';
import type { SocialUserRef } from '../../types/bookbox';

interface NotificationsPanelProps {
  isOpen: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onOpenUser: (target: SocialUserRef) => void;
  onOpenDiary: () => void;
}

function formatTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 0) return '';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `há ${Math.max(1, mins)}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `há ${days}d`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

export function NotificationsPanel({
  isOpen,
  notifications,
  onClose,
  onOpenUser,
  onOpenDiary,
}: NotificationsPanelProps) {
  if (!isOpen) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Fechar notificações"
        onClick={onClose}
        className="fixed inset-0 z-40 cursor-default bg-black/45 backdrop-blur-[1px]"
      />
      <div className="fixed right-3 top-16 z-50 w-[calc(100vw-1.5rem)] max-w-sm overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl sm:right-6 md:top-18">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="font-serif-editorial text-lg font-semibold text-ink">Notificações</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="cursor-pointer rounded-lg p-1.5 text-ink-faint hover:bg-surface-2 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] divide-y divide-line overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <Bell className="mx-auto h-7 w-7 text-ink-faint" />
              <p className="mt-2.5 text-sm font-medium text-ink">
                Nenhuma notificação ainda
              </p>
              <p className="mt-1 text-xs text-ink-faint">
                Curtidas, comentários nas suas reviews e novos seguidores aparecerão aqui.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const Icon =
                item.kind === 'like'
                  ? Heart
                  : item.kind === 'comment'
                    ? MessageCircle
                    : UserPlus;
              const badgeColor =
                item.kind === 'like'
                  ? 'text-danger bg-danger/15'
                  : item.kind === 'comment'
                    ? 'text-accent-ink bg-accent/15'
                    : 'text-gold bg-gold/15';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    if (item.kind === 'follow') {
                      onOpenUser({
                        uid: item.actorUid,
                        username: item.actorUsername,
                        displayName: item.actorName,
                        email: '',
                        ...(item.actorAvatarUrl ? { avatarUrl: item.actorAvatarUrl } : {}),
                        createdAt: item.createdAt,
                      });
                    } else {
                      onOpenDiary();
                    }
                  }}
                  className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-ink/5"
                >
                  <div className="relative shrink-0">
                    {item.actorAvatarUrl ? (
                      <img
                        src={item.actorAvatarUrl}
                        alt={item.actorName}
                        className="h-9 w-9 rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-xs font-bold text-accent-ink">
                        {item.actorName[0]?.toUpperCase() ?? 'L'}
                      </span>
                    )}
                    <span
                      className={`absolute -bottom-1 -right-1 inline-flex h-4.5 w-4.5 items-center justify-center rounded-full border border-surface ${badgeColor}`}
                    >
                      <Icon className="h-2.5 w-2.5" />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-snug text-ink-2">
                      <strong className="font-semibold text-ink">
                        {item.actorName}
                      </strong>{' '}
                      {item.kind === 'follow' && 'começou a seguir você.'}
                      {item.kind === 'like' && (
                        <>
                          curtiu sua review
                          {item.bookTitle ? (
                            <>
                              {' '}
                              de <strong className="text-ink">{item.bookTitle}</strong>
                            </>
                          ) : null}
                          .
                        </>
                      )}
                      {item.kind === 'comment' && (
                        <>
                          comentou na sua review
                          {item.bookTitle ? (
                            <>
                              {' '}
                              de <strong className="text-ink">{item.bookTitle}</strong>
                            </>
                          ) : null}
                          .
                        </>
                      )}
                    </p>
                    {item.commentText && (
                      <p className="mt-1 line-clamp-1 text-[11px] italic text-ink-faint">
                        “{item.commentText}”
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-ink-faint">
                      {formatTime(item.createdAt)}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
