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
        className="absolute inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      {/* Container (bottom sheet cinematográfico no mobile, modal no desktop) */}
      <div className="animate-modal-in relative z-10 max-h-[94dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl border border-b-0 border-white/10 bg-[#0b0f13] shadow-2xl sm:max-h-[90vh] sm:rounded-3xl sm:border-b">
        {/* Hero atmosférico com capa de fundo */}
        <div className="relative overflow-hidden">
          {coverUrl && (
            <img
              src={coverUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#080a0c]/50 via-[#080a0c]/75 to-[#0b0f13]" />

          {/* Barra superior dentro do hero (Voltar à esquerda, Share + Favorito à direita) */}
          <div className="relative z-10 flex items-center justify-between px-4 pt-3.5 sm:px-6 sm:pt-5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Voltar"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/45 text-[#eef2f6] backdrop-blur-md transition-colors hover:bg-black/70"
            >
              <ArrowLeft className="h-4.5 w-4.5 sm:hidden" />
              <X className="hidden h-4.5 w-4.5 sm:block" />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleShareBook()}
                aria-label="Compartilhar livro"
                title={shareFeedback === 'copied' ? 'Link copiado!' : 'Compartilhar'}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-black/45 px-3 text-xs font-medium text-[#eef2f6] backdrop-blur-md transition-colors hover:bg-black/70"
              >
                <Share2 className="h-4 w-4" />
                {shareFeedback === 'copied' && <span>Copiado!</span>}
                {shareFeedback === 'error' && <span>Erro</span>}
              </button>
              <button
                type="button"
                aria-pressed={Boolean(userState?.isFavorite)}
                onClick={() => onToggleFavorite(book)}
                aria-label={userState?.isFavorite ? 'Remover favorito' : 'Favoritar'}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/45 backdrop-blur-md transition-colors hover:bg-black/70 ${
                  userState?.isFavorite ? 'text-[#f5b942]' : 'text-[#eef2f6]'
                }`}
              >
                <Heart
                  className={`h-4.5 w-4.5 ${userState?.isFavorite ? 'fill-[#f5b942]' : ''}`}
                />
              </button>
            </div>
          </div>

          {/* Capa + Título dentro do hero */}
          <div className="relative z-10 flex items-end gap-4 px-5 pb-5 pt-5 sm:gap-6 sm:px-7 sm:pb-6">
            <div className="aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#080a0c] shadow-2xl sm:w-32">
              {coverUrl ? (
                <img
                  src={coverUrl}
                  alt={`Capa de ${book.title}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col justify-between p-2.5 sm:p-3.5">
                  <span className="text-[9px] font-semibold uppercase tracking-widest text-[#6366f1]">
                    Bookboxd
                  </span>
                  <p className="font-serif-editorial line-clamp-3 text-xs font-semibold text-[#eef2f6]">
                    {book.title}
                  </p>
                  <p className="line-clamp-1 text-[10px] text-[#98a4b3]">{book.authors[0]}</p>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h2
                id="book-modal-title"
                className="font-serif-editorial text-2xl font-bold leading-tight text-[#eef2f6] sm:text-3xl"
              >
                {book.title}
              </h2>
              <p className="mt-1 text-sm text-[#c3cdd9]">{book.authors.join(', ')}</p>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#c3cdd9]">
                {book.publishedYear && (
                  <span className="rounded-full bg-black/45 px-2.5 py-0.5 tabular-nums ring-1 ring-white/10">
                    {book.publishedYear}
                  </span>
                )}
                {book.pageCount && (
                  <span className="rounded-full bg-black/45 px-2.5 py-0.5 tabular-nums ring-1 ring-white/10">
                    {book.pageCount} págs
                  </span>
                )}
                {book.categories.slice(0, 1).map((cat) => (
                  <span
                    key={cat}
                    className="rounded-full bg-[#6366f1]/15 px-2.5 py-0.5 text-[#6366f1] ring-1 ring-[#6366f1]/25"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Corpo do modal */}
        <div className="space-y-4 px-5 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-2 sm:px-7 sm:pb-7">
          {/* Meta linha estilo referência: ★ nota + páginas/status */}
          <div className="flex items-center justify-between gap-3 border-y border-white/[0.06] py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <StarRating
                value={userState?.rating ?? rating}
                onChange={(next) => {
                  setRating(next);
                  onSetRating(book, next);
                }}
                size="sm"
              />
              <span className="font-bold tabular-nums text-[#eef2f6]">
                {(userState?.rating ?? rating) > 0
                  ? (userState?.rating ?? rating).toFixed(1)
                  : 'Sem nota'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[#98a4b3]">
              <BookOpen className="h-3.5 w-3.5 text-[#667384]" />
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
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{syncError}</span>
            </div>
          )}

          {/* Botões empilhados estilo referência: Ler agora / Quero ler / Avaliar */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onSetStatus(book, 'reading')}
              className={`flex h-11.5 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition-colors ${
                userState?.status === 'reading'
                  ? 'bg-[#6366f1]/20 text-[#6366f1] ring-1 ring-[#6366f1]/50'
                  : 'bg-[#6366f1] text-[#ffffff] hover:bg-[#818cf8]'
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
              className={`flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors ${
                userState?.status === 'want_to_read'
                  ? 'border-[#6366f1]/60 bg-[#6366f1]/15 text-[#6366f1]'
                  : 'border-white/10 bg-[#121619] text-[#eef2f6] hover:border-white/20 hover:bg-[#171d22]'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${userState?.status === 'want_to_read' ? 'fill-[#6366f1]' : 'text-[#6366f1]'}`}
              />
              {userState?.status === 'want_to_read'
                ? 'Salvo em Quero ler (toque para remover)'
                : 'Quero ler'}
            </button>

            {(userState?.rating ?? 0) > 0 && formMode === 'closed' ? (
              <button
                type="button"
                onClick={() => {
                  setRating(0);
                  onSetRating(book, 0);
                }}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-rose-500/35 bg-rose-500/10 px-5 text-sm font-semibold text-rose-400 transition-colors hover:bg-rose-500/20"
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
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/10 bg-[#121619] px-5 text-sm font-semibold text-[#eef2f6] transition-colors hover:border-white/20 hover:bg-[#171d22]"
              >
                <Star className="h-4 w-4 fill-[#f5b942] text-[#f5b942]" />
                {formMode !== 'closed'
                  ? 'Fechar avaliação'
                  : isAlreadyLogged
                    ? 'Editar avaliação e diário'
                    : 'Avaliar'}
              </button>
            )}

            {savedMessage && (
              <p className="text-center text-xs font-medium text-[#6366f1]">{savedMessage}</p>
            )}
          </div>

          {/* Formulário de log / resenha */}
          {formMode !== 'closed' && (
            <form
              onSubmit={(e) => void handleSubmitLog(e)}
              className="space-y-3 rounded-2xl border border-white/10 bg-[#11151a] p-4"
            >
              <span className="block text-xs font-semibold text-[#eef2f6]">
                {formMode === 'edit'
                  ? 'Editar entrada no diário'
                  : formMode === 'reread'
                    ? 'Registrar releitura'
                    : 'Nova entrada no diário'}
              </span>

              {formError && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[#98a4b3]">
                  <Calendar className="h-3.5 w-3.5 text-[#667384]" />
                  <span>Lido em</span>
                  <input
                    type="date"
                    value={readDate}
                    onChange={(e) => setReadDate(e.target.value)}
                    required
                    className="rounded-lg border border-white/10 bg-[#080a0c] px-2.5 py-1.5 text-base text-[#eef2f6] outline-none focus:border-[#6366f1] sm:py-1 sm:text-xs"
                  />
                </label>

                <StarRating value={rating} onChange={setRating} size="sm" showValue />
              </div>

              <textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                rows={3}
                placeholder="Escreva suas impressões sobre a leitura (opcional)..."
                className="font-serif-editorial w-full resize-none rounded-xl border border-white/10 bg-[#080a0c] p-3 text-base text-[#eef2f6] placeholder-[#667384] outline-none focus:border-[#6366f1] sm:text-sm"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#98a4b3]">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={formMode === 'reread' ? true : isReread}
                      disabled={formMode === 'reread'}
                      onChange={(e) => setIsReread(e.target.checked)}
                      className="accent-[#6366f1] disabled:opacity-60"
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
                  className="cursor-pointer rounded-full bg-[#6366f1] px-5 py-2 text-xs font-bold text-[#ffffff] transition-colors hover:bg-[#818cf8] disabled:cursor-not-allowed disabled:opacity-60"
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

          {/* Abas Sobre / Resenhas / Estatísticas */}
          <div className="pt-1">
            <div className="flex items-center gap-6 border-b border-white/[0.08]">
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
                  className={`cursor-pointer border-b-2 pb-2 text-xs font-semibold transition-colors ${
                    detailTab === tab.id
                      ? 'border-[#6366f1] text-[#eef2f6]'
                      : 'border-transparent text-[#667384] hover:text-[#98a4b3]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {detailTab === 'about' && (
              <div className="pt-3">
                <p className="font-serif-editorial text-sm leading-relaxed text-[#c3cdd9]">
                  {isLoadingDescription
                    ? 'Carregando sinopse...'
                    : loadedDescription ||
                      'Sinopse não disponível para esta edição. Tente outra edição pela busca para mais detalhes.'}
                </p>
                <p className="mt-4 text-[11px] text-[#667384]">
                  Fonte: {book.source === 'google_books' ? 'Google Books API' : 'Open Library'}
                  {book.publisher ? ` · Editora ${book.publisher}` : ''}
                  {book.isbn13 ? ` · ISBN ${book.isbn13}` : ''}
                </p>
              </div>
            )}

            {detailTab === 'reviews' && (
              <div className="space-y-3 pt-3">
                {existingLogs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-[#121619] p-5 text-center">
                    <p className="text-xs text-[#98a4b3]">
                      Você ainda não escreveu uma resenha para este livro.
                    </p>
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="mt-3 cursor-pointer rounded-full bg-[#6366f1] px-4 py-1.5 text-xs font-bold text-[#ffffff] hover:bg-[#818cf8]"
                    >
                      Escrever resenha
                    </button>
                  </div>
                ) : (
                  existingLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-2xl border border-white/[0.07] bg-[#121619] p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs text-[#667384]">
                        <span>
                          {new Date(`${log.readDate}T12:00:00`).toLocaleDateString('pt-BR')}
                        </span>
                        <div className="flex items-center gap-2">
                          {log.rating ? (
                            <span className="inline-flex items-center gap-1 font-bold text-[#f5b942]">
                              <Star className="h-3 w-3 fill-[#f5b942]" />
                              {log.rating.toFixed(1)}
                            </span>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openEditForm(log)}
                            className="cursor-pointer text-[#98a4b3] hover:text-[#6366f1]"
                            aria-label="Editar"
                          >
                            <PencilLine className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm text-[#dbe3ec]">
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
                  <div className="rounded-2xl border border-white/[0.07] bg-[#121619] p-3">
                    <p className="text-[11px] text-[#667384]">Páginas</p>
                    <p className="mt-0.5 text-base font-bold tabular-nums text-[#eef2f6]">
                      {book.pageCount ?? '—'}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/[0.07] bg-[#121619] p-3">
                    <p className="text-[11px] text-[#667384]">Publicação</p>
                    <p className="mt-0.5 text-base font-bold tabular-nums text-[#eef2f6]">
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
                        onClick={() => onSetStatus(book, id)}
                        className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all ${
                          isActive
                            ? 'border-[#6366f1]/60 bg-[#6366f1]/15 text-[#6366f1]'
                            : 'border-white/[0.08] bg-[#121619] text-[#c3cdd9] hover:border-white/20'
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
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/[0.08] bg-[#121619] px-3 text-xs font-semibold text-[#c3cdd9] transition-colors hover:border-white/20 hover:text-[#eef2f6]"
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
