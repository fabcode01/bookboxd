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
      <div className="mb-6 flex items-end justify-between border-b border-[#262e3d] pb-4">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#eef2f6] sm:text-3xl">
            Diário de leitura
          </h1>
          <p className="mt-1 text-sm text-[#9aa5b5]">
            Histórico cronológico dos livros que você registrou, avaliou e resenhou.
          </p>
        </div>
        <span className="text-xs font-medium tabular-nums text-[#697586]">
          {logs.length} {logs.length === 1 ? 'registro' : 'registros'}
        </span>
      </div>

      {logs.length === 0 ? (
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
            className="mt-5 cursor-pointer rounded-full bg-[#10e072] px-4 py-2 text-xs font-bold text-[#07120c] hover:bg-[#2cf088]"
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
                  isEditing ? 'border-[#10e072]/60' : 'border-[#262e3d]'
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
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#10e072]/15 px-2 py-0.5 text-[11px] font-semibold text-[#10e072]">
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
                            className="cursor-pointer rounded p-1.5 text-[#9aa5b5] transition-colors hover:bg-[#1c222d] hover:text-[#10e072]"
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
                          className="mt-3 cursor-pointer text-xs text-[#697586] underline-offset-2 transition-colors hover:text-[#10e072] hover:underline"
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
                            className="rounded-md border border-[#262e3d] bg-[#151a22] px-2.5 py-1.5 text-base text-[#eef2f6] outline-none focus:border-[#10e072] sm:py-1 sm:text-xs"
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
                        className="font-serif-editorial w-full resize-y rounded-lg border border-[#262e3d] bg-[#151a22] p-3 text-base text-[#eef2f6] placeholder-[#697586] outline-none focus:border-[#10e072] sm:text-sm"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4 text-xs text-[#9aa5b5]">
                          <label className="inline-flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={isReread}
                              onChange={(e) => setIsReread(e.target.checked)}
                              className="accent-[#10e072]"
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
                            className="cursor-pointer rounded-lg bg-[#10e072] px-4 py-1.5 text-xs font-bold text-[#07120c] transition-colors hover:bg-[#2cf088] disabled:cursor-not-allowed disabled:opacity-60"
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
