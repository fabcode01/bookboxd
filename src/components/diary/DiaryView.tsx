import { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  Eye,
  EyeOff,
  PencilLine,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ReadingLog, UserProfile } from '../../types/bookbox';
import type { SaveLogResult, UpdateLogInput } from '../../hooks/useLibrary';
import { StarRating } from '../books/StarRating';
import { CommentsSection } from '../friends/CommentsSection';

interface DiaryViewProps {
  logs: ReadingLog[];
  user: User | null;
  profile: UserProfile | null;
  onExplore: () => void;
  onUpdateLog: (input: UpdateLogInput) => Promise<SaveLogResult>;
  onDeleteLog: (logId: string) => Promise<void>;
}

export function DiaryView({
  logs,
  user,
  profile,
  onExplore,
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

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-7 flex items-end justify-between gap-4 border-b border-[#263631] pb-5">
        <div>
          <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f2b84b]">
            <BookOpen className="h-3.5 w-3.5" />
            Histórico de leituras
          </p>
          <h1 className="font-serif-editorial text-2xl font-bold text-balance text-[#f5f2e9] sm:text-[2rem] sm:leading-tight">
            Diário de leitura
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#a8b6ae]">
            Histórico cronológico dos livros que você registrou, avaliou e resenhou.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-[#263631] bg-[#16211e] px-3 py-1 text-xs font-semibold tabular-nums text-[#cbd6cf]">
          {logs.length} {logs.length === 1 ? 'registro' : 'registros'}
        </span>
      </div>

      {logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#374c44] bg-[#16211e]/60 px-6 py-16 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#263631] bg-[#0f1715]/60 text-[#a8b6ae]">
            <BookOpen className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-[#f5f2e9]">
            Seu diário ainda está vazio
          </h2>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#a8b6ae]">
            Clique em qualquer capa na aba Descobrir e selecione “Registrar no diário”.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-5 cursor-pointer rounded-xl bg-[#f2b84b] px-4 py-2 text-xs font-bold text-[#1c1405] hover:bg-[#ffcd6d]"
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
                className={`flex gap-3 rounded-2xl border bg-[#16211e] p-4 shadow-[0_18px_40px_-32px_rgba(0,0,0,0.9)] transition-colors sm:gap-5 sm:p-5 ${
                  isEditing ? 'border-[#f2b84b]/60' : 'border-[#263631] hover:border-[#374c44]'
                }`}
              >
                {/* Capa */}
                <div className="h-24 w-16 shrink-0 overflow-hidden rounded-md border border-[#263631] bg-[#0f1715] sm:h-28 sm:w-20">
                  {log.bookSnapshot.coverUrl ? (
                    <img
                      src={log.bookSnapshot.coverUrl}
                      alt={log.bookSnapshot.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-2 text-center">
                      <span className="font-serif-editorial line-clamp-3 text-[11px] text-[#a8b6ae]">
                        {log.bookSnapshot.title}
                      </span>
                    </div>
                  )}
                </div>

                {/* Conteúdo */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-serif-editorial text-lg font-semibold leading-snug text-[#f5f2e9]">
                        {log.bookSnapshot.title}
                      </h2>
                      <p className="text-xs text-[#a8b6ae]">
                        {log.bookSnapshot.authors.join(', ')}
                      </p>
                    </div>

                    {/* Data + ações */}
                    <div className="flex items-center gap-1.5 text-xs tabular-nums text-[#7f8f87]">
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
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#f2b84b]/15 px-2 py-0.5 text-[11px] font-semibold text-[#f2b84b]">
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
                            className="cursor-pointer rounded p-1.5 text-[#a8b6ae] transition-colors hover:bg-[#1d2a26] hover:text-[#f2b84b]"
                          >
                            <PencilLine className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(log.id)}
                            title="Excluir registro"
                            aria-label={`Excluir registro de ${log.bookSnapshot.title}`}
                            className="cursor-pointer rounded p-1.5 text-[#7f8f87] transition-colors hover:bg-rose-500/10 hover:text-rose-400"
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
                            className="cursor-pointer rounded-md px-2 py-1 text-[11px] text-[#a8b6ae] hover:bg-[#1d2a26]"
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
                          <span className="inline-flex items-center gap-1 rounded bg-[#1d2a26] px-2 py-0.5 text-[11px] text-[#a8b6ae]">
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
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#ffc65c]/40 bg-[#ffc65c]/10 px-3 py-1.5 text-xs font-medium text-[#ffc65c]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Contém spoilers — clique para revelar
                            </button>
                          ) : (
                            <p className="font-serif-editorial whitespace-pre-line text-sm leading-relaxed text-[#cbd6cf]">
                              {log.reviewText}
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditing(log)}
                          className="mt-3 cursor-pointer text-xs text-[#7f8f87] underline-offset-2 transition-colors hover:text-[#f2b84b] hover:underline"
                        >
                          + Adicionar resenha
                        </button>
                      )}
                    </>
                  ) : (
                    /* Modo edição inline */
                    <form
                      onSubmit={(e) => void handleSave(e, log.id)}
                      className="mt-3 space-y-3 rounded-xl border border-[#2e403a] bg-[#0f1715]/80 p-3.5 sm:p-4"
                    >
                      {formError && (
                        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                          {formError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-xs text-[#a8b6ae]">
                          <Calendar className="h-3.5 w-3.5 text-[#7f8f87]" />
                          <span>Lido em</span>
                          <input
                            type="date"
                            value={readDate}
                            onChange={(e) => setReadDate(e.target.value)}
                            required
                            className="rounded-md border border-[#263631] bg-[#16211e] px-2.5 py-1.5 text-base text-[#f5f2e9] outline-none focus:border-[#f2b84b] sm:py-1 sm:text-xs"
                          />
                        </label>

                        <div className="flex items-center gap-2">
                          <StarRating value={rating} onChange={setRating} size="sm" showValue />
                          {rating > 0 && (
                            <button
                              type="button"
                              onClick={() => setRating(0)}
                              className="cursor-pointer text-[11px] text-[#7f8f87] hover:text-[#f5f2e9]"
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
                        className="font-serif-editorial w-full resize-y rounded-lg border border-[#263631] bg-[#16211e] p-3 text-base text-[#f5f2e9] placeholder-[#7f8f87] outline-none focus:border-[#f2b84b] sm:text-sm"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4 text-xs text-[#a8b6ae]">
                          <label className="inline-flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={isReread}
                              onChange={(e) => setIsReread(e.target.checked)}
                              className="accent-[#f2b84b]"
                            />
                            <RotateCcw className="h-3.5 w-3.5" />
                            Releitura
                          </label>
                          <label className="inline-flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={containsSpoilers}
                              onChange={(e) => setContainsSpoilers(e.target.checked)}
                              className="accent-[#ffc65c]"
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
                            className="cursor-pointer rounded-lg border border-[#263631] bg-[#1d2a26] px-3 py-1.5 text-xs font-medium text-[#cbd6cf] transition-colors hover:text-[#f5f2e9] disabled:opacity-60"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            disabled={isSaving}
                            className="cursor-pointer rounded-lg bg-[#f2b84b] px-4 py-1.5 text-xs font-bold text-[#1c1405] transition-colors hover:bg-[#ffcd6d] disabled:cursor-not-allowed disabled:opacity-60"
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
