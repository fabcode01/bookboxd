import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  EyeOff,
  Heart,
  PencilLine,
  Play,
  RotateCcw,
  Share2,
  Star,
  X,
} from 'lucide-react';
import type { Book, ReadingLog, ReadingStatus, UserBookState } from '../../types/bookbox';
import type { SaveLogInput, SaveLogResult } from '../../hooks/useLibrary';
import { fetchBookDescription } from '../../services/googleBooks';
import { StarRating } from './StarRating';

interface BookDetailModalProps {
  book: Book | null;
  userState?: UserBookState;
  existingLogs: ReadingLog[];
  syncError?: string | null;
  onClose: () => void;
  onSetStatus: (book: Book, status: ReadingStatus) => void;
  onRemoveFromRead?: (book: Book) => void;
  onToggleFavorite: (book: Book) => void;
  onSetRating: (book: Book, rating: number) => void;
  onSaveLog: (input: SaveLogInput) => Promise<SaveLogResult>;
}

const STATUS_ACTIONS: Array<{ id: ReadingStatus; label: string; icon: typeof Bookmark }> = [
  { id: 'want_to_read', label: 'Quero ler', icon: Bookmark },
  { id: 'reading', label: 'Lendo agora', icon: BookOpen },
  { id: 'read', label: 'Lido', icon: Check },
];

export function BookDetailModal({
  book,
  userState,
  existingLogs,
  syncError,
  onClose,
  onSetStatus,
  onRemoveFromRead,
  onToggleFavorite,
  onSetRating,
  onSaveLog,
}: BookDetailModalProps) {
  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit' | 'reread'>('closed');
  const [detailTab, setDetailTab] = useState<'about' | 'reviews' | 'stats'>('about');
  const [readDate, setReadDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rating, setRating] = useState<number>(userState?.rating ?? 0);
  const [reviewText, setReviewText] = useState('');
  const [isReread, setIsReread] = useState(false);
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [loadedDescription, setLoadedDescription] = useState<string>('');
  const [isLoadingDescription, setIsLoadingDescription] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<'idle' | 'copied' | 'error'>('idle');

  const latestLog = existingLogs[0];

  useEffect(() => {
    setRating(userState?.rating ?? 0);
    setFormMode('closed');
    setDetailTab('about');
    setReviewText('');
    setIsReread(false);
    setContainsSpoilers(false);
    setFormError(null);
    setSavedMessage(null);
    setShareFeedback('idle');

    if (!book) {
      setLoadedDescription('');
      setIsLoadingDescription(false);
      return;
    }

    if (book.description) {
      setLoadedDescription(book.description);
      setIsLoadingDescription(false);
      return;
    }

    let cancelled = false;
    setLoadedDescription('');
    setIsLoadingDescription(true);
    void fetchBookDescription(book).then((desc) => {
      if (!cancelled) {
        setLoadedDescription(desc);
        setIsLoadingDescription(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [book?.id]);

  useEffect(() => {
    if (!book) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [book, onClose]);

  if (!book) return null;

  const coverUrl = book.coverLarge ?? book.thumbnail;
  const isAlreadyLogged = existingLogs.length > 0;

  const handleShareBook = async () => {
    const url = `${window.location.origin}${window.location.pathname}?book=${encodeURIComponent(book.id)}`;
    const shareTitle = `Bookboxd - ${book.title}`;
    const snippet = (loadedDescription || book.description || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);
    const shareText = snippet
      ? `${shareTitle}\n${snippet}${snippet.length >= 120 ? '…' : ''}`
      : shareTitle;

    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, text: shareText, url });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setShareFeedback('copied');
      window.setTimeout(() => setShareFeedback('idle'), 2600);
    } catch {
      setShareFeedback('error');
      window.setTimeout(() => setShareFeedback('idle'), 2600);
    }
  };

  const openCreateForm = () => {
    setFormError(null);
    setSavedMessage(null);
    setShareFeedback('idle');
    setReadDate(new Date().toISOString().slice(0, 10));
    setRating(userState?.rating ?? 0);
    setReviewText('');
    setIsReread(false);
    setContainsSpoilers(false);
    setFormMode('create');
  };

  const openEditForm = (log: ReadingLog) => {
    setFormError(null);
    setSavedMessage(null);
    setShareFeedback('idle');
    setReadDate(log.readDate);
    setRating(log.rating ?? userState?.rating ?? 0);
    setReviewText(log.reviewText ?? '');
    setIsReread(log.isReread);
    setContainsSpoilers(log.containsSpoilers);
    setFormMode('edit');
  };

  const openRereadForm = () => {
    setFormError(null);
    setSavedMessage(null);
    setShareFeedback('idle');
    setReadDate(new Date().toISOString().slice(0, 10));
    setRating(userState?.rating ?? 0);
    setReviewText('');
    setIsReread(true);
    setContainsSpoilers(false);
    setFormMode('reread');
  };

  const handleSubmitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    setFormError(null);
    setSavedMessage(null);
    setShareFeedback('idle');

    try {
      const result = await onSaveLog({
        book,
        rating: rating > 0 ? rating : undefined,
        readDate,
        reviewText,
        isReread: formMode === 'reread' ? true : isReread,
        containsSpoilers,
        existingLogId: formMode === 'edit' ? latestLog?.id : undefined,
      });

      if (!result.ok) {
        setFormError(result.message);
        return;
      }

      setSavedMessage(
        result.mode === 'updated'
          ? 'Registro atualizado no seu diário!'
          : 'Leitura registrada no seu diário!'
      );
      setFormMode('closed');
      setReviewText('');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Fechar detalhes do livro"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
      />

      {/* Container (bottom sheet no mobile, modal no desktop) */}
      <div className="animate-modal-in relative z-10 max-h-[94dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-2xl border border-b-0 border-line bg-paper shadow-2xl sm:max-h-[90vh] sm:rounded-2xl sm:border-b">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-paper/95 px-3 py-2.5 backdrop-blur-md sm:px-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do livro"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeft className="h-4.5 w-4.5 sm:hidden" />
            <X className="hidden h-4.5 w-4.5 sm:block" />
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleShareBook()}
              aria-label="Compartilhar livro"
              title={shareFeedback === 'copied' ? 'Link copiado!' : 'Compartilhar'}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <Share2 className="h-4 w-4" />
              {shareFeedback === 'copied' && <span>Link copiado!</span>}
              {shareFeedback === 'error' && <span>Erro ao copiar</span>}
            </button>
            <button
              type="button"
              aria-pressed={Boolean(userState?.isFavorite)}
              onClick={() => onToggleFavorite(book)}
              aria-label={userState?.isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              title={userState?.isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                userState?.isFavorite
                  ? 'border-gold/50 bg-gold/10 text-gold'
                  : 'border-line text-ink-soft hover:border-line-strong hover:text-ink'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${userState?.isFavorite ? 'fill-gold' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* Capa + título */}
        <div className="flex items-start gap-4 px-5 pb-3 pt-5 sm:gap-7 sm:px-7 sm:pt-6">
          <div className="book-cover-frame aspect-[2/3] w-24 shrink-0 sm:w-36">
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={`Capa de ${book.title}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-surface-2 to-paper p-2.5 sm:p-3.5">
                <span className="text-[9px] font-semibold uppercase tracking-widest text-accent-ink">
                  Bookboxd
                </span>
                <p className="font-serif-editorial line-clamp-3 text-xs font-semibold text-ink">
                  {book.title}
                </p>
                <p className="line-clamp-1 text-[10px] text-ink-soft">{book.authors[0]}</p>
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2
              id="book-modal-title"
              className="text-[1.5rem] font-semibold leading-[1.1] text-ink sm:text-[2rem]"
            >
              {book.title}
            </h2>
            <p className="mt-1.5 text-sm text-ink-2">{book.authors.join(', ')}</p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
              {book.publishedYear && (
                <span className="rounded-md border border-line bg-surface px-2 py-1 tabular-nums">
                  {book.publishedYear}
                </span>
              )}
              {book.pageCount && (
                <span className="rounded-md border border-line bg-surface px-2 py-1 tabular-nums">
                  {book.pageCount} págs
                </span>
              )}
              {book.categories.slice(0, 1).map((cat) => (
                <span
                  key={cat}
                  className="rounded-md bg-accent/10 px-2 py-1 font-medium text-accent-ink"
                >
                  {cat}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Corpo do modal */}
        <div className="space-y-4 px-5 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-2 sm:px-7 sm:pb-7">
          {/* Meta linha estilo referência: ★ nota + páginas/status */}
          <div className="flex items-center justify-between gap-3 border-y border-line py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <StarRating
                value={userState?.rating ?? rating}
                onChange={(next) => {
                  setRating(next);
                  onSetRating(book, next);
                }}
                size="sm"
              />
              <span className="font-bold tabular-nums text-ink">
                {(userState?.rating ?? rating) > 0
                  ? (userState?.rating ?? rating).toFixed(1)
                  : 'Sem nota'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-ink-soft">
              <BookOpen className="h-3.5 w-3.5 text-ink-faint" />
              <span>
                {userState?.status === 'read'
                  ? 'Lido por você'
                  : userState?.status === 'reading'
                    ? 'Lendo agora'
                    : userState?.status === 'want_to_read'
                      ? 'Na sua lista'
                      : book.pageCount
                        ? `${book.pageCount} páginas`
                        : 'Catálogo'}
              </span>
            </div>
          </div>

          {/* Aviso de erro de sincronização */}
          {syncError && (
            <div className="flex items-start gap-2 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              <span>{syncError}</span>
            </div>
          )}

          {/* Botões empilhados estilo referência: Ler agora / Quero ler / Avaliar */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onSetStatus(book, 'reading')}
              className={`btn h-11 w-full text-sm ${
                userState?.status === 'reading'
                  ? 'border border-accent/50 bg-accent/10 text-accent-ink'
                  : 'btn-primary'
              }`}
            >
              {userState?.status === 'reading' ? (
                <>
                  <Check className="h-4 w-4" />
                  Lendo agora (toque para remover)
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  Ler agora
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSetStatus(book, 'want_to_read')}
              className={`btn h-11 w-full text-sm ${
                userState?.status === 'want_to_read'
                  ? 'border border-accent/50 bg-accent/10 text-accent-ink'
                  : 'btn-secondary'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${userState?.status === 'want_to_read' ? 'fill-accent' : 'text-accent-ink'}`}
              />
              {userState?.status === 'want_to_read'
                ? 'Salvo em Quero ler (toque para remover)'
                : 'Quero ler'}
            </button>

            {userState?.status === 'read' && (
              <button
                type="button"
                onClick={() =>
                  onRemoveFromRead ? onRemoveFromRead(book) : onSetStatus(book, 'read')
                }
                className="btn h-11 w-full border border-accent/50 bg-accent/10 text-sm text-accent-ink hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
              >
                <Check className="h-4 w-4" />
                Lido (toque para remover)
              </button>
            )}

            {(userState?.rating ?? 0) > 0 && formMode === 'closed' ? (
              <button
                type="button"
                onClick={() => {
                  setRating(0);
                  onSetRating(book, 0);
                }}
                className="btn h-11 w-full border-danger/35 bg-danger/5 text-sm text-danger hover:bg-danger/10"
              >
                <X className="h-4 w-4" />
                Remover avaliação
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (formMode !== 'closed') {
                    setFormMode('closed');
                  } else if (isAlreadyLogged) {
                    openEditForm(latestLog);
                  } else {
                    openCreateForm();
                  }
                }}
                className="btn btn-secondary h-11 w-full text-sm"
              >
                <Star className="h-4 w-4 fill-gold text-gold" />
                {formMode !== 'closed'
                  ? 'Fechar avaliação'
                  : isAlreadyLogged
                    ? 'Editar avaliação e diário'
                    : 'Avaliar'}
              </button>
            )}

            {savedMessage && (
              <p className="text-center text-xs font-medium text-accent-ink">{savedMessage}</p>
            )}
          </div>

          {/* Formulário de log / resenha */}
          {formMode !== 'closed' && (
            <form
              onSubmit={(e) => void handleSubmitLog(e)}
              className="space-y-3 rounded-2xl border border-line bg-surface p-4"
            >
              <span className="block text-xs font-semibold text-ink">
                {formMode === 'edit'
                  ? 'Editar entrada no diário'
                  : formMode === 'reread'
                    ? 'Registrar releitura'
                    : 'Nova entrada no diário'}
              </span>

              {formError && (
                <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-ink-soft">
                  <Calendar className="h-3.5 w-3.5 text-ink-faint" />
                  <span>Lido em</span>
                  <input
                    type="date"
                    value={readDate}
                    onChange={(e) => setReadDate(e.target.value)}
                    required
                    className="rounded-lg border border-line bg-paper px-2.5 py-1.5 text-base text-ink outline-none focus:border-accent sm:py-1 sm:text-xs"
                  />
                </label>

                <StarRating value={rating} onChange={setRating} size="sm" showValue />
              </div>

              <textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                rows={3}
                placeholder="Escreva suas impressões sobre a leitura (opcional)..."
                className="font-serif-editorial w-full resize-none rounded-xl border border-line bg-paper p-3 text-base text-ink placeholder-ink-faint outline-none focus:border-accent sm:text-sm"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs text-ink-soft">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={formMode === 'reread' ? true : isReread}
                      disabled={formMode === 'reread'}
                      onChange={(e) => setIsReread(e.target.checked)}
                      className="accent-accent disabled:opacity-60"
                    />
                    <RotateCcw className="h-3.5 w-3.5" />
                    Releitura
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={containsSpoilers}
                      onChange={(e) => setContainsSpoilers(e.target.checked)}
                      className="accent-gold"
                    />
                    <EyeOff className="h-3.5 w-3.5" />
                    Contém spoilers
                  </label>
                </div>

                <button type="submit" disabled={isSaving} className="btn btn-primary h-9 px-4">
                  {isSaving
                    ? 'Salvando...'
                    : formMode === 'edit'
                      ? 'Salvar alterações'
                      : 'Salvar log'}
                </button>
              </div>
            </form>
          )}

          {/* Abas Sobre / Resenhas / Estatísticas */}
          <div className="pt-1">
            <div className="flex items-center gap-6 border-b border-line">
              {(
                [
                  { id: 'about', label: 'Sobre' },
                  { id: 'reviews', label: `Resenhas${existingLogs.length ? ` (${existingLogs.length})` : ''}` },
                  { id: 'stats', label: 'Estatísticas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id)}
                  className={`cursor-pointer border-b-2 pb-2 text-[13px] font-medium transition-colors ${
                    detailTab === tab.id
                      ? 'border-accent text-ink'
                      : 'border-transparent text-ink-faint hover:text-ink-soft'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {detailTab === 'about' && (
              <div className="pt-3">
                <p className="font-serif-editorial text-sm leading-relaxed text-ink-2">
                  {isLoadingDescription
                    ? 'Carregando sinopse...'
                    : loadedDescription ||
                      'Sinopse não disponível para esta edição. Tente outra edição pela busca para mais detalhes.'}
                </p>
                <p className="mt-4 text-[11px] text-ink-faint">
                  Fonte: {book.source === 'google_books' ? 'Google Books API' : 'Open Library'}
                  {book.publisher ? ` · Editora ${book.publisher}` : ''}
                  {book.isbn13 ? ` · ISBN ${book.isbn13}` : ''}
                </p>
              </div>
            )}

            {detailTab === 'reviews' && (
              <div className="space-y-3 pt-3">
                {existingLogs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line bg-surface p-5 text-center">
                    <p className="text-sm text-ink-soft">
                      Você ainda não escreveu uma resenha para este livro.
                    </p>
                    <button type="button" onClick={openCreateForm} className="btn btn-primary mt-3 h-9">
                      Escrever resenha
                    </button>
                  </div>
                ) : (
                  existingLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-2xl border border-line bg-surface p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs text-ink-faint">
                        <span>
                          {new Date(`${log.readDate}T12:00:00`).toLocaleDateString('pt-BR')}
                        </span>
                        <div className="flex items-center gap-2">
                          {log.rating ? (
                            <span className="inline-flex items-center gap-1 font-bold text-gold">
                              <Star className="h-3 w-3 fill-gold" />
                              {log.rating.toFixed(1)}
                            </span>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openEditForm(log)}
                            className="cursor-pointer text-ink-soft hover:text-accent-ink"
                            aria-label="Editar"
                          >
                            <PencilLine className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm text-ink-2">
                        {log.reviewText || 'Sem texto de resenha.'}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'stats' && (
              <div className="space-y-3 pt-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-line bg-surface p-3.5">
                    <p className="eyebrow">Páginas</p>
                    <p className="mt-1.5 font-serif-editorial text-2xl font-semibold tabular-nums leading-none text-ink">
                      {book.pageCount ?? '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-surface p-3.5">
                    <p className="eyebrow">Publicação</p>
                    <p className="mt-1.5 font-serif-editorial text-2xl font-semibold tabular-nums leading-none text-ink">
                      {book.publishedYear ?? '—'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {STATUS_ACTIONS.filter((a) => a.id === 'read').map(({ id, label, icon: Icon }) => {
                    const isActive = userState?.status === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          if (isActive && onRemoveFromRead) {
                            onRemoveFromRead(book);
                          } else {
                            onSetStatus(book, id);
                          }
                        }}
                        className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors ${
                          isActive
                            ? 'border-accent bg-accent/10 text-accent-ink'
                            : 'border-line bg-surface text-ink-2 hover:border-line-strong'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {isActive ? 'Marcado como lido' : `Marcar ${label}`}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={openRereadForm}
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Registrar releitura
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
