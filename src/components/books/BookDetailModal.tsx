import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  EyeOff,
  Heart,
  NotebookPen,
  PencilLine,
  RotateCcw,
  Share2,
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
  onToggleFavorite,
  onSetRating,
  onSaveLog,
}: BookDetailModalProps) {
  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit' | 'reread'>('closed');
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
        className="absolute inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      {/* Container (bottom sheet no mobile, modal centralizado no desktop) */}
      <div className="animate-modal-in relative z-10 max-h-[92dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-t-3xl border border-b-0 border-[#2d3748] bg-[#151a22] shadow-2xl sm:max-h-[90vh] sm:rounded-2xl sm:border-b">
        {/* Barra superior fixa com handle (mobile) + botão fechar */}
        <div className="sticky top-0 z-20 flex items-center justify-center bg-[#151a22]/90 px-4 pb-1 pt-2.5 backdrop-blur-md sm:hidden">
          <span className="h-1 w-10 rounded-full bg-[#344054]" aria-hidden="true" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="absolute right-3 top-2 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#0e1116]/90 text-[#9aa5b5] transition-colors hover:bg-[#262e3d] hover:text-[#eef2f6]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-4 top-4 z-20 hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#0e1116]/80 text-[#9aa5b5] backdrop-blur transition-colors hover:bg-[#262e3d] hover:text-[#eef2f6] sm:inline-flex"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="grid gap-5 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 sm:grid-cols-[200px_1fr] sm:gap-8 sm:p-8">
          {/* Coluna da Capa (desktop) / Cabeçalho compacto lado a lado (mobile) */}
          <div className="flex items-start gap-4 sm:block sm:w-full">
            <div className="aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-xl border border-[#2d3748] bg-[#0e1116] shadow-xl sm:w-full">
              {coverUrl ? (
                <img
                  src={coverUrl}
                  alt={`Capa de ${book.title}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col justify-between p-2.5 sm:p-4">
                  <span className="text-[9px] font-semibold uppercase tracking-widest text-[#10e072] sm:text-[10px]">
                    Bookbox
                  </span>
                  <p className="font-serif-editorial line-clamp-3 text-xs font-semibold text-[#eef2f6] sm:text-lg">
                    {book.title}
                  </p>
                  <p className="line-clamp-1 text-[10px] text-[#9aa5b5] sm:text-xs">
                    {book.authors[0]}
                  </p>
                </div>
              )}
            </div>

            {/* Título/autor resumidos no mobile ao lado da capa */}
            <div className="min-w-0 flex-1 pr-6 sm:hidden">
              <h2 className="font-serif-editorial text-xl font-bold leading-snug text-[#eef2f6]">
                {book.title}
              </h2>
              <p className="mt-1 text-xs text-[#9aa5b5]">
                por <span className="font-medium text-[#eef2f6]">{book.authors.join(', ')}</span>
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#9aa5b5]">
                {book.publishedYear && (
                  <span className="rounded-md bg-[#1c222d] px-2 py-0.5 tabular-nums">
                    {book.publishedYear}
                  </span>
                )}
                {book.pageCount && (
                  <span className="rounded-md bg-[#1c222d] px-2 py-0.5 tabular-nums">
                    {book.pageCount} págs
                  </span>
                )}
                {book.categories.slice(0, 1).map((cat) => (
                  <span
                    key={cat}
                    className="rounded-md bg-[#10e072]/10 px-2 py-0.5 text-[#10e072]"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            {/* Avaliação rápida (desktop) */}
            <div className="mt-4 hidden flex-col items-center rounded-xl border border-[#262e3d] bg-[#0e1116]/70 px-3 py-3 sm:flex">
              <span className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#697586]">
                Sua nota
              </span>
              <StarRating
                value={userState?.rating ?? rating}
                onChange={(next) => {
                  setRating(next);
                  onSetRating(book, next);
                }}
                size="md"
              />
              <span className="mt-1 text-xs tabular-nums text-[#9aa5b5]">
                {(userState?.rating ?? rating) > 0
                  ? `${(userState?.rating ?? rating).toFixed(1)} / 5.0`
                  : 'Clique nas estrelas'}
              </span>
            </div>
          </div>

          {/* Coluna de Conteúdo */}
          <div className="flex min-w-0 flex-col">
            <div className="hidden sm:block">
              <h2
                id="book-modal-title"
                className="font-serif-editorial pr-8 text-2xl font-bold leading-tight text-[#eef2f6] sm:text-3xl"
              >
                {book.title}
              </h2>
              <p className="mt-1.5 text-sm text-[#9aa5b5]">
                por <span className="font-medium text-[#eef2f6]">{book.authors.join(', ')}</span>
              </p>

              {/* Metadados */}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#9aa5b5]">
                {book.publishedYear && (
                  <span className="rounded-md bg-[#1c222d] px-2.5 py-1 tabular-nums">
                    {book.publishedYear}
                  </span>
                )}
                {book.pageCount && (
                  <span className="rounded-md bg-[#1c222d] px-2.5 py-1 tabular-nums">
                    {book.pageCount} páginas
                  </span>
                )}
                {book.categories.slice(0, 2).map((cat) => (
                  <span
                    key={cat}
                    className="rounded-md bg-[#10e072]/10 px-2.5 py-1 text-[#10e072]"
                  >
                    {cat}
                  </span>
                ))}
                {book.isbn13 && (
                  <span className="rounded-md bg-[#1c222d] px-2.5 py-1 font-mono text-[11px] text-[#697586]">
                    ISBN {book.isbn13}
                  </span>
                )}
              </div>
            </div>

            {/* Avaliação rápida (mobile) */}
            <div className="flex items-center justify-between rounded-xl border border-[#262e3d] bg-[#0e1116]/70 px-3.5 py-2.5 sm:hidden">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#697586]">
                Sua nota
              </span>
              <div className="flex items-center gap-2.5">
                <StarRating
                  value={userState?.rating ?? rating}
                  onChange={(next) => {
                    setRating(next);
                    onSetRating(book, next);
                  }}
                  size="md"
                />
                <span className="min-w-8 text-right text-xs font-semibold tabular-nums text-[#eef2f6]">
                  {(userState?.rating ?? rating) > 0
                    ? (userState?.rating ?? rating).toFixed(1)
                    : '—'}
                </span>
              </div>
            </div>

            {/* Aviso de erro de sincronização visível dentro do modal */}
            {syncError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{syncError}</span>
              </div>
            )}

            {/* Botões rápidos */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {STATUS_ACTIONS.map(({ id, label, icon: Icon }) => {
                const isActive = userState?.status === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSetStatus(book, id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                      isActive
                        ? 'border-[#10e072] bg-[#10e072]/15 text-[#10e072]'
                        : 'border-[#262e3d] bg-[#1c222d] text-[#c3cdd9] hover:border-[#344054] hover:text-[#eef2f6]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}

              <button
                type="button"
                aria-pressed={Boolean(userState?.isFavorite)}
                onClick={() => onToggleFavorite(book)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                  userState?.isFavorite
                    ? 'border-[#f5b942] bg-[#f5b942]/15 text-[#f5b942]'
                    : 'border-[#262e3d] bg-[#1c222d] text-[#c3cdd9] hover:border-[#344054] hover:text-[#eef2f6]'
                }`}
              >
                <Heart
                  className={`h-3.5 w-3.5 ${userState?.isFavorite ? 'fill-[#f5b942]' : ''}`}
                />
                {userState?.isFavorite ? 'Favorito' : 'Favoritar'}
              </button>

              <button
                type="button"
                onClick={() => void handleShareBook()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#262e3d] bg-[#1c222d] px-3 py-2 text-xs font-semibold text-[#c3cdd9] transition-all hover:border-[#10e072] hover:text-[#10e072]"
              >
                <Share2 className="h-3.5 w-3.5" />
                {shareFeedback === 'copied'
                  ? 'Link copiado!'
                  : shareFeedback === 'error'
                    ? 'Erro ao copiar'
                    : 'Compartilhar'}
              </button>
            </div>

            {/* Ações do diário (evita duplicação acidental) */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {!isAlreadyLogged ? (
                <button
                  type="button"
                  onClick={() => (formMode === 'create' ? setFormMode('closed') : openCreateForm())}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#10e072] px-4 py-2 text-xs font-bold text-[#07120c] transition-colors hover:bg-[#2cf088]"
                >
                  <NotebookPen className="h-4 w-4" />
                  {formMode === 'create' ? 'Cancelar registro' : 'Registrar no diário'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      formMode === 'edit' ? setFormMode('closed') : openEditForm(latestLog)
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10e072] px-3.5 py-2 text-xs font-bold text-[#07120c] transition-colors hover:bg-[#2cf088]"
                  >
                    <PencilLine className="h-3.5 w-3.5" />
                    {formMode === 'edit' ? 'Cancelar edição' : 'Editar no diário'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      formMode === 'reread' ? setFormMode('closed') : openRereadForm()
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#262e3d] bg-[#1c222d] px-3.5 py-2 text-xs font-semibold text-[#c3cdd9] transition-colors hover:border-[#344054] hover:text-[#eef2f6]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {formMode === 'reread' ? 'Cancelar releitura' : 'Registrar releitura'}
                  </button>
                </>
              )}

              {savedMessage && (
                <span className="text-xs font-medium text-[#10e072]">{savedMessage}</span>
              )}
            </div>

            {isAlreadyLogged && formMode === 'closed' && (
              <p className="mt-2 text-[11px] text-[#697586]">
                Já está no seu diário ({existingLogs.length}{' '}
                {existingLogs.length === 1 ? 'entrada' : 'entradas'} · última em{' '}
                {new Date(`${latestLog.readDate}T12:00:00`).toLocaleDateString('pt-BR')}).
              </p>
            )}

            {/* Formulário de log / resenha */}
            {formMode !== 'closed' && (
              <form
                onSubmit={(e) => void handleSubmitLog(e)}
                className="mt-4 space-y-3 rounded-xl border border-[#2d3748] bg-[#0e1116]/80 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#eef2f6]">
                    {formMode === 'edit'
                      ? 'Editar entrada no diário'
                      : formMode === 'reread'
                        ? 'Registrar releitura'
                        : 'Nova entrada no diário'}
                  </span>
                </div>

                {formError && (
                  <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {formError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-[#9aa5b5]">
                    <Calendar className="h-3.5 w-3.5 text-[#697586]" />
                    <span>Lido em</span>
                    <input
                      type="date"
                      value={readDate}
                      onChange={(e) => setReadDate(e.target.value)}
                      required
                      className="rounded-md border border-[#262e3d] bg-[#151a22] px-2.5 py-1.5 text-base text-[#eef2f6] outline-none focus:border-[#10e072] sm:py-1 sm:text-xs"
                    />
                  </label>

                  <StarRating value={rating} onChange={setRating} size="sm" showValue />
                </div>

                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  rows={3}
                  placeholder="Escreva suas impressões sobre a leitura (opcional)..."
                  className="font-serif-editorial w-full resize-none rounded-lg border border-[#262e3d] bg-[#151a22] p-3 text-base text-[#eef2f6] placeholder-[#697586] outline-none focus:border-[#10e072] sm:text-sm"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#9aa5b5]">
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={formMode === 'reread' ? true : isReread}
                        disabled={formMode === 'reread'}
                        onChange={(e) => setIsReread(e.target.checked)}
                        className="accent-[#10e072] disabled:opacity-60"
                      />
                      <RotateCcw className="h-3.5 w-3.5" />
                      Releitura
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={containsSpoilers}
                        onChange={(e) => setContainsSpoilers(e.target.checked)}
                        className="accent-[#f5b942]"
                      />
                      <EyeOff className="h-3.5 w-3.5" />
                      Contém spoilers
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={isSaving}
                    className="cursor-pointer rounded-lg bg-[#10e072] px-4 py-1.5 text-xs font-bold text-[#07120c] transition-colors hover:bg-[#2cf088] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSaving
                      ? 'Salvando...'
                      : formMode === 'edit'
                        ? 'Salvar alterações'
                        : 'Salvar log'}
                  </button>
                </div>
              </form>
            )}

            {/* Sinopse */}
            <div className="mt-6 border-t border-[#262e3d] pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#697586]">
                Sinopse
              </h3>
              <p className="font-serif-editorial mt-2 text-sm leading-relaxed text-[#c3cdd9]">
                {isLoadingDescription
                  ? 'Carregando sinopse...'
                  : loadedDescription ||
                    'Sinopse não disponível para esta edição. Tente outra edição pela busca para mais detalhes.'}
              </p>
              <p className="mt-4 text-[11px] text-[#697586]">
                Fonte:{' '}
                {book.source === 'google_books' ? 'Google Books API' : 'Open Library'}
                {book.publisher ? ` · Editora ${book.publisher}` : ''}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
