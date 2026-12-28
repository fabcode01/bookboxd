import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Eye,
  EyeOff,
  PencilLine,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Book, ReadingLog, UserBookState, UserProfile } from '../../types/bookbox';
import type { SaveLogResult, UpdateLogInput } from '../../hooks/useLibrary';
import { StarRating } from '../books/StarRating';
import { CommentsSection } from '../friends/CommentsSection';

interface DiaryViewProps {
  logs: ReadingLog[];
  user: User | null;
  profile: UserProfile | null;
  readingBooks?: UserBookState[];
  readBooks?: UserBookState[];
  totalPagesRead?: number;
  onExplore: () => void;
  onSelectBook?: (book: Book) => void;
  onOpenLibrary?: () => void;
  onOpenReadingShelf?: () => void;
  onUpdateLog: (input: UpdateLogInput) => Promise<SaveLogResult>;
  onDeleteLog: (logId: string) => Promise<void>;
}

function toBookObject(state: UserBookState): Book {
  return {
    id: state.bookId,
    title: state.bookSnapshot.title,
    authors: state.bookSnapshot.authors,
    publishedYear: state.bookSnapshot.publishedYear,
    pageCount: state.bookSnapshot.pageCount,
    categories: state.bookSnapshot.categories ?? [],
    description: '',
    thumbnail: state.bookSnapshot.coverUrl,
    coverLarge: state.bookSnapshot.coverUrl,
    source: state.bookId.startsWith('ol_') ? 'open_library' : 'google_books',
  };
}

export function DiaryView({
  logs,
  user,
  profile,
  readingBooks = [],
  readBooks = [],
  totalPagesRead = 0,
  onExplore,
  onSelectBook,
  onOpenLibrary,
  onOpenReadingShelf,
  onUpdateLog,
  onDeleteLog,
}: DiaryViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [readDate, setReadDate] = useState('');
  const [rating, setRating] = useState<number>(0);
  const [reviewText, setReviewText] = useState('');
  const [isReread, setIsReread] = useState(false);
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedLogId, setSavedLogId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  const startEditing = (log: ReadingLog) => {
    setEditingId(log.id);
    setReadDate(log.readDate);
    setRating(log.rating ?? 0);
    setReviewText(log.reviewText ?? '');
    setIsReread(log.isReread);
    setContainsSpoilers(log.containsSpoilers);
    setFormError(null);
    setSavedLogId(null);
    setConfirmDeleteId(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setFormError(null);
  };

  const handleSave = async (e: React.FormEvent, logId: string) => {
    e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    setFormError(null);
    try {
      const result = await onUpdateLog({
        logId,
        rating: rating > 0 ? rating : undefined,
        readDate,
        reviewText,
        isReread,
        containsSpoilers,
      });

      if (!result.ok) {
        setFormError(result.message);
        return;
      }

      setEditingId(null);
      setSavedLogId(logId);
      window.setTimeout(() => {
        setSavedLogId((current) => (current === logId ? null : current));
      }, 2800);
    } finally {
      setIsSaving(false);
    }
  };

  const currentReading = readingBooks[0];

  // Combina registros do diário + livros marcados como lidos (sem duplicar)
  const loggedBookIds = useMemo(() => new Set(logs.map((l) => l.bookId)), [logs]);
  const readOnlyBooks = useMemo(
    () => readBooks.filter((b) => !loggedBookIds.has(b.bookId)),
    [readBooks, loggedBookIds]
  );

  const historyCovers = useMemo(() => {
    const items: Array<{ id: string; title: string; coverUrl?: string; onClick: () => void }> = [];
    const seen = new Set<string>();

    for (const log of logs) {
      if (seen.has(log.bookId)) continue;
      seen.add(log.bookId);
      items.push({
        id: `log-${log.id}`,
        title: log.bookSnapshot.title,
        coverUrl: log.bookSnapshot.coverUrl,
        onClick: () => startEditing(log),
      });
    }

    for (const book of readBooks) {
      if (seen.has(book.bookId)) continue;
      seen.add(book.bookId);
      items.push({
        id: `read-${book.bookId}`,
        title: book.bookSnapshot.title,
        coverUrl: book.bookSnapshot.coverUrl,
        onClick: () => onSelectBook?.(toBookObject(book)),
      });
    }

    return items.slice(0, 6);
  }, [logs, readBooks, onSelectBook]);

  const computedPages = useMemo(() => {
    if (totalPagesRead > 0) return totalPagesRead;
    const seen = new Set<string>();
    let sum = 0;
    for (const b of readBooks) {
      seen.add(b.bookId);
      sum += b.bookSnapshot.pageCount ?? 0;
    }
    for (const l of logs) {
      if (!seen.has(l.bookId)) {
        seen.add(l.bookId);
        sum += l.bookSnapshot.pageCount ?? 0;
      }
    }
    return sum;
  }, [totalPagesRead, readBooks, logs]);

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      {/* Cabeçalho estilo referência */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#eef2f6] sm:text-3xl">
            Diário
          </h1>
          <p className="mt-0.5 text-sm text-[#98a4b3]">Acompanhe sua jornada literária.</p>
        </div>
        <button
          type="button"
          onClick={onOpenLibrary ?? onExplore}
          aria-label="Calendário e biblioteca"
          className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/[0.08] bg-[#121619] text-[#98a4b3] transition-colors hover:text-[#eef2f6]"
        >
          <Calendar className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Card Leitura atual (sem porcentagem) */}
      <div className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-[#121619] p-4 sm:gap-5 sm:p-5">
        {currentReading?.bookSnapshot.coverUrl ? (
          <button
            type="button"
            onClick={() => onSelectBook?.(toBookObject(currentReading))}
            className="h-24 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-[#0e1116]"
          >
            <img
              src={currentReading.bookSnapshot.coverUrl}
              alt={currentReading.bookSnapshot.title}
              className="h-full w-full object-cover"
            />
          </button>
        ) : (
          <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#6366f1]/12 text-[#6366f1]">
            <BookOpen className="h-7 w-7" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium text-[#667384]">Leitura atual</p>
          {currentReading ? (
            <>
              <h2 className="truncate text-base font-bold text-[#eef2f6] sm:text-lg">
                {currentReading.bookSnapshot.title}
              </h2>
              <p className="truncate text-xs text-[#98a4b3]">
                {currentReading.bookSnapshot.authors.join(', ')}
              </p>
              <button
                type="button"
                onClick={onOpenReadingShelf ?? onExplore}
                className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#6366f1]/35 bg-[#6366f1]/12 px-3.5 py-1 text-xs font-semibold text-[#6366f1] transition-colors hover:bg-[#6366f1]/20"
              >
                Continuar leitura
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <h2 className="text-base font-bold text-[#eef2f6]">Nenhuma leitura ativa</h2>
              <p className="text-xs text-[#98a4b3]">
                Escolha um livro e marque como “Lendo agora”.
              </p>
              <button
                type="button"
                onClick={onExplore}
                className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#6366f1]/35 bg-[#6366f1]/12 px-3.5 py-1 text-xs font-semibold text-[#6366f1] transition-colors hover:bg-[#6366f1]/20"
              >
                Explorar livros
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Histórico de leituras (capas de logs + livros lidos) */}
      {historyCovers.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#eef2f6]">Histórico de leituras</h2>
            <button
              type="button"
              onClick={onOpenLibrary ?? onExplore}
              className="cursor-pointer text-xs font-semibold text-[#6366f1] hover:underline"
            >
              Ver todos →
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {historyCovers.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="group focus:outline-none"
              >
                <div className="book-cover-frame aspect-[2/3] w-full border border-white/[0.08] bg-[#121619]">
                  {item.coverUrl ? (
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-2 text-center text-[11px] text-[#98a4b3]">
                      {item.title}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Card Páginas lidas com mini gráfico de barras */}
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#121619] px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#f5b942]/15 text-[#f5b942]">
            <BookOpen className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-[11px] text-[#667384]">Páginas lidas</p>
            <p className="text-base font-bold tabular-nums text-[#eef2f6]">
              {computedPages.toLocaleString('pt-BR')} páginas
            </p>
          </div>
        </div>

        <div className="flex h-8 items-end gap-1.5" aria-hidden="true">
          {[35, 55, 42, 70, 88, 100].map((pct, idx) => (
            <span
              key={idx}
              style={{ height: `${pct}%` }}
              className="w-1.5 rounded-t-sm bg-[#6366f1]"
            />
          ))}
        </div>
      </div>

      {/* Livros marcados como lidos (sem entrada escrita no diário ainda) */}
      {readOnlyBooks.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-[#eef2f6]">
            Livros lidos ({readOnlyBooks.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {readOnlyBooks.map((item) => (
              <button
                key={`read-item-${item.bookId}`}
                type="button"
                onClick={() => onSelectBook?.(toBookObject(item))}
                className="flex cursor-pointer items-center gap-3.5 rounded-xl border border-white/[0.07] bg-[#121619] p-3 text-left transition-colors hover:border-[#6366f1]/40"
              >
                <div className="h-18 w-12 shrink-0 overflow-hidden rounded-lg border border-white/[0.08] bg-[#0e1116]">
                  {item.bookSnapshot.coverUrl ? (
                    <img
                      src={item.bookSnapshot.coverUrl}
                      alt={item.bookSnapshot.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-1 text-center text-[9px] text-[#98a4b3]">
                      {item.bookSnapshot.title}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-[#eef2f6]">
                    {item.bookSnapshot.title}
                  </h3>
                  <p className="truncate text-xs text-[#98a4b3]">
                    {item.bookSnapshot.authors.join(', ')}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#6366f1]/15 px-2 py-0.5 font-semibold text-[#6366f1]">
                      <Check className="h-3 w-3" />
                      Lido
                    </span>
                    {item.rating ? (
                      <span className="inline-flex items-center gap-0.5 font-bold text-[#f5b942]">
                        <Star className="h-3 w-3 fill-[#f5b942]" />
                        {item.rating.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {logs.length === 0 && readOnlyBooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#262e3d] bg-[#151a22]/60 px-6 py-16 text-center">
          <BookOpen className="h-8 w-8 text-[#697586]" />
          <h2 className="mt-3 text-base font-semibold text-[#eef2f6]">
            Seu diário ainda está vazio
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[#9aa5b5]">
            Clique em qualquer capa na aba Descobrir e selecione “Registrar no diário”.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-5 cursor-pointer rounded-full bg-[#6366f1] px-4 py-2 text-xs font-bold text-[#ffffff] hover:bg-[#818cf8]"
          >
            Explorar livros
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {logs.map((log) => {
            const isEditing = editingId === log.id;
            const isSpoilerHidden = log.containsSpoilers && !revealedSpoilers[log.id];
            const isConfirmingDelete = confirmDeleteId === log.id;

            return (
              <article
                key={log.id}
                className={`flex gap-3 rounded-xl border bg-[#151a22] p-3.5 transition-colors sm:gap-5 sm:p-5 ${
                  isEditing ? 'border-[#6366f1]/60' : 'border-[#262e3d]'
                }`}
              >
                {/* Capa */}
                <div className="h-24 w-16 shrink-0 overflow-hidden rounded-md border border-[#262e3d] bg-[#0e1116] sm:h-28 sm:w-20">
                  {log.bookSnapshot.coverUrl ? (
                    <img
                      src={log.bookSnapshot.coverUrl}
                      alt={log.bookSnapshot.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-2 text-center">
                      <span className="font-serif-editorial line-clamp-3 text-[11px] text-[#9aa5b5]">
                        {log.bookSnapshot.title}
                      </span>
                    </div>
                  )}
                </div>

                {/* Conteúdo */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-serif-editorial text-lg font-semibold leading-snug text-[#eef2f6]">
                        {log.bookSnapshot.title}
                      </h2>
                      <p className="text-xs text-[#9aa5b5]">
                        {log.bookSnapshot.authors.join(', ')}
                      </p>
                    </div>

                    {/* Data + ações */}
                    <div className="flex items-center gap-1.5 text-xs tabular-nums text-[#697586]">
                      {!isEditing && (
                        <span>
                          {new Date(`${log.readDate}T12:00:00`).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      )}

                      {savedLogId === log.id && !isEditing && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#6366f1]/15 px-2 py-0.5 text-[11px] font-semibold text-[#6366f1]">
                          <Check className="h-3 w-3" />
                          Salvo
                        </span>
                      )}

                      {!isEditing && !isConfirmingDelete && (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditing(log)}
                            title="Editar registro"
                            aria-label={`Editar registro de ${log.bookSnapshot.title}`}
                            className="cursor-pointer rounded p-1.5 text-[#9aa5b5] transition-colors hover:bg-[#1c222d] hover:text-[#6366f1]"
                          >
                            <PencilLine className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(log.id)}
                            title="Excluir registro"
                            aria-label={`Excluir registro de ${log.bookSnapshot.title}`}
                            className="cursor-pointer rounded p-1.5 text-[#697586] transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}

                      {isConfirmingDelete && !isEditing && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              void onDeleteLog(log.id);
                            }}
                            className="cursor-pointer rounded-md bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-300 transition-colors hover:bg-rose-500/30"
                          >
                            Excluir
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="cursor-pointer rounded-md px-2 py-1 text-[11px] text-[#9aa5b5] hover:bg-[#1c222d]"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Modo visualização */}
                  {!isEditing ? (
                    <>
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        {log.rating ? (
                          <StarRating value={log.rating} readOnly size="sm" showValue />
                        ) : null}
                        {log.isReread && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#1c222d] px-2 py-0.5 text-[11px] text-[#9aa5b5]">
                            <RotateCcw className="h-3 w-3" />
                            Releitura
                          </span>
                        )}
                      </div>

                      {log.reviewText ? (
                        <div className="mt-3">
                          {isSpoilerHidden ? (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedSpoilers((prev) => ({ ...prev, [log.id]: true }))
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f5b942]/40 bg-[#f5b942]/10 px-3 py-1.5 text-xs font-medium text-[#f5b942]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Contém spoilers — clique para revelar
                            </button>
                          ) : (
                            <p className="font-serif-editorial whitespace-pre-line text-sm leading-relaxed text-[#c3cdd9]">
                              {log.reviewText}
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditing(log)}
                          className="mt-3 cursor-pointer text-xs text-[#697586] underline-offset-2 transition-colors hover:text-[#6366f1] hover:underline"
                        >
                          + Adicionar resenha
                        </button>
                      )}
                    </>
                  ) : (
                    /* Modo edição inline */
                    <form
                      onSubmit={(e) => void handleSave(e, log.id)}
                      className="mt-3 space-y-3 rounded-xl border border-[#2d3748] bg-[#0e1116]/80 p-3.5 sm:p-4"
                    >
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
                            className="rounded-md border border-[#262e3d] bg-[#151a22] px-2.5 py-1.5 text-base text-[#eef2f6] outline-none focus:border-[#6366f1] sm:py-1 sm:text-xs"
                          />
                        </label>

                        <div className="flex items-center gap-2">
                          <StarRating value={rating} onChange={setRating} size="sm" showValue />
                          {rating > 0 && (
                            <button
                              type="button"
                              onClick={() => setRating(0)}
                              className="cursor-pointer text-[11px] text-[#697586] hover:text-[#eef2f6]"
                            >
                              Limpar
                            </button>
                          )}
                        </div>
                      </div>

                      <textarea
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                        rows={3}
                        placeholder="Escreva ou edite suas impressões sobre o livro..."
                        className="font-serif-editorial w-full resize-y rounded-lg border border-[#262e3d] bg-[#151a22] p-3 text-base text-[#eef2f6] placeholder-[#697586] outline-none focus:border-[#6366f1] sm:text-sm"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4 text-xs text-[#9aa5b5]">
                          <label className="inline-flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={isReread}
                              onChange={(e) => setIsReread(e.target.checked)}
                              className="accent-[#6366f1]"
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

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={cancelEditing}
                            disabled={isSaving}
                            className="cursor-pointer rounded-lg border border-[#262e3d] bg-[#1c222d] px-3 py-1.5 text-xs font-medium text-[#c3cdd9] transition-colors hover:text-[#eef2f6] disabled:opacity-60"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            disabled={isSaving}
                            className="cursor-pointer rounded-lg bg-[#6366f1] px-4 py-1.5 text-xs font-bold text-[#ffffff] transition-colors hover:bg-[#818cf8] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isSaving ? 'Salvando...' : 'Salvar alterações'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {!isEditing && <CommentsSection logId={log.id} user={user} profile={profile} />}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
