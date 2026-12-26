import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Globe,
  Lock,
  PencilLine,
  Play,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { ChallengeStats } from '../../hooks/useChallenges';
import type { ChallengeBook, ReadingChallenge } from '../../types/bookbox';
import { resolveAccentColor } from '../../utils/accent';

interface ChallengeDetailModalProps {
  challenge: ReadingChallenge | null;
  stats?: ChallengeStats;
  currentUid: string;
  isAdmin?: boolean;
  isBookCompleted: (challenge: ReadingChallenge, book: ChallengeBook) => boolean;
  onClose: () => void;
  onJoin: (challenge: ReadingChallenge) => Promise<void>;
  onLeave: (challengeId: string) => Promise<void>;
  onToggleBook: (challenge: ReadingChallenge, bookId: string) => Promise<void>;
  onEdit: (challenge: ReadingChallenge) => void;
  onDelete: (challengeId: string) => Promise<void>;
}

export function ChallengeDetailModal({
  challenge,
  stats,
  currentUid,
  isAdmin = false,
  isBookCompleted,
  onClose,
  onJoin,
  onLeave,
  onToggleBook,
  onEdit,
  onDelete,
}: ChallengeDetailModalProps) {
  const [shareFeedback, setShareFeedback] = useState<'idle' | 'copied' | 'error'>('idle');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    setShareFeedback('idle');
    setConfirmDelete(false);
  }, [challenge?.id]);

  useEffect(() => {
    if (!challenge) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [challenge, onClose]);

  if (!challenge || !stats) return null;

  const isCreator = !challenge.isPreset && challenge.creatorUid === currentUid;
  const canDelete = !challenge.isPreset && (isCreator || isAdmin);
  const accent = resolveAccentColor(challenge.accentColor);
  const totalPages = challenge.books.reduce((sum, b) => sum + (b.pageCount ?? 0), 0);

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}?challenge=${encodeURIComponent(challenge.id)}`;
    const shareData = {
      title: `Bookboxd - ${challenge.title}`,
      text: `Bora encarar o desafio "${challenge.title}" (${challenge.books.length} ${challenge.books.length === 1 ? 'livro' : 'livros'}) no Bookboxd!`,
      url,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch (err) {
      // Usuário cancelou o menu nativo de compartilhar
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

  const handleJoinToggle = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      if (stats.isJoined) {
        await onLeave(challenge.id);
      } else {
        await onJoin(challenge);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await onDelete(challenge.id);
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-modal-title"
    >
      <button
        type="button"
        aria-label="Fechar desafio"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      <div className="animate-modal-in relative z-10 max-h-[92dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl border border-b-0 border-[#2e403a] bg-[#16211e] shadow-2xl sm:max-h-[90vh] sm:rounded-2xl sm:border-b">
        {/* Handle + fechar fixo no mobile */}
        <div className="sticky top-0 z-20 flex items-center justify-center bg-[#16211e]/95 px-4 pb-1 pt-2.5 backdrop-blur-md sm:hidden">
          <span className="h-1 w-10 rounded-full bg-[#374c44]" aria-hidden="true" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="absolute right-3 top-2 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#0f1715]/90 text-[#a8b6ae] transition-colors hover:text-[#f5f2e9]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-4 top-4 z-20 hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#0f1715]/80 text-[#a8b6ae] backdrop-blur transition-colors hover:bg-[#263631] hover:text-[#f5f2e9] sm:inline-flex"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="space-y-5 px-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-3 sm:p-7">
          {/* Cabeçalho */}
          <div className="pr-0 sm:pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#f2b84b]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#f2b84b]">
                {challenge.category}
              </span>
              {challenge.isPreset ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ffc65c]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#ffc65c]">
                  <Sparkles className="h-3 w-3" />
                  Oficial
                </span>
              ) : challenge.isPublic ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#263631] bg-[#0f1715] px-2.5 py-0.5 text-[10px] font-medium text-[#cbd6cf]">
                  <Globe className="h-3 w-3 text-[#f2b84b]" />
                  Público
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#263631] bg-[#0f1715] px-2.5 py-0.5 text-[10px] font-medium text-[#a8b6ae]">
                  <Lock className="h-3 w-3" />
                  Privado
                </span>
              )}
              {stats.isCompleted && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#f2b84b] px-2.5 py-0.5 text-[10px] font-bold text-[#1c1405]">
                  <Trophy className="h-3 w-3" />
                  Concluído!
                </span>
              )}
            </div>

            <h2
              id="challenge-modal-title"
              className="font-serif-editorial mt-2.5 text-2xl font-bold leading-tight text-[#f5f2e9] sm:text-3xl"
            >
              {challenge.title}
            </h2>

            {challenge.description && (
              <p className="mt-2 text-sm leading-relaxed text-[#a8b6ae]">
                {challenge.description}
              </p>
            )}

            <p className="mt-2 text-xs text-[#7f8f87]">
              Criado por{' '}
              <span className="font-medium text-[#cbd6cf]">{challenge.creatorDisplayName}</span>
              {' · '}
              <span className="tabular-nums">
                {challenge.books.length} {challenge.books.length === 1 ? 'livro' : 'livros'}
              </span>
              {totalPages > 0 && (
                <>
                  {' · '}
                  <span className="tabular-nums">~{totalPages.toLocaleString('pt-BR')} págs</span>
                </>
              )}
            </p>
          </div>

          {/* Barra de progresso */}
          <div
            className={`rounded-xl border p-4 ${
              stats.isCompleted
                ? 'border-[#f2b84b]/40 bg-[#f2b84b]/10'
                : 'border-[#263631] bg-[#0f1715]/80'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#f5f2e9]">
                {stats.isCompleted ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#f2b84b]" />
                    Desafio concluído!
                  </>
                ) : stats.isJoined ? (
                  `${stats.completedCount} de ${stats.totalBooks} livros concluídos`
                ) : (
                  'Aceite o desafio ou marque livros abaixo para começar'
                )}
              </span>
              <span
                className="text-sm font-bold tabular-nums"
                style={{ color: stats.isCompleted ? '#f2b84b' : accent }}
              >
                {stats.percent}%
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#16211e]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${stats.percent}%`,
                  backgroundColor: stats.isCompleted ? '#f2b84b' : accent,
                }}
              />
            </div>
          </div>

          {/* Ações */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleJoinToggle()}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                stats.isJoined
                  ? 'border border-[#263631] bg-[#1d2a26] text-[#cbd6cf] hover:border-rose-500/40 hover:text-rose-300'
                  : 'bg-[#f2b84b] text-[#1c1405] hover:bg-[#ffcd6d]'
              }`}
            >
              {stats.isJoined ? (
                <>
                  <Check className="h-4 w-4 text-[#f2b84b]" />
                  No meu perfil · Sair
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Aceitar desafio
                </>
              )}
            </button>

            {challenge.isPublic && (
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#263631] bg-[#1d2a26] px-3.5 py-2 text-xs font-semibold text-[#f5f2e9] transition-colors hover:border-[#f2b84b] hover:text-[#f2b84b]"
              >
                <Share2 className="h-3.5 w-3.5" />
                {shareFeedback === 'copied'
                  ? 'Link copiado!'
                  : shareFeedback === 'error'
                    ? 'Erro ao copiar'
                    : 'Compartilhar'}
              </button>
            )}

            {isCreator && !confirmDelete && (
              <button
                type="button"
                onClick={() => onEdit(challenge)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#263631] bg-[#1d2a26] px-3.5 py-2 text-xs font-semibold text-[#cbd6cf] transition-colors hover:border-[#374c44] hover:text-[#f5f2e9]"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Editar
              </button>
            )}

            {canDelete && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title={isAdmin && !isCreator ? 'Excluir desafio (Admin)' : 'Excluir desafio'}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  isAdmin && !isCreator
                    ? 'border-[#ffc65c]/35 bg-[#ffc65c]/10 text-[#ffc65c] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300'
                    : 'border-[#263631] bg-[#1d2a26] text-[#a8b6ae] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300'
                }`}
                aria-label="Excluir desafio"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isAdmin && !isCreator && <span>Excluir</span>}
              </button>
            )}

            {confirmDelete && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleDelete()}
                  className="cursor-pointer rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/30"
                >
                  Confirmar exclusão
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="cursor-pointer rounded-xl px-2.5 py-2 text-xs text-[#a8b6ae] hover:bg-[#1d2a26]"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>

          {/* Lista de livros do desafio */}
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#7f8f87]">
              Livros do desafio ({challenge.books.length})
            </h3>
            <ul className="space-y-2">
              {challenge.books.map((book) => {
                const completed = isBookCompleted(challenge, book);
                return (
                  <li key={book.bookId}>
                    <button
                      type="button"
                      onClick={() => void onToggleBook(challenge, book.bookId)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-left transition-all active:scale-[0.99] sm:p-3 ${
                        completed
                          ? 'border-[#f2b84b]/40 bg-[#f2b84b]/8'
                          : 'border-[#263631] bg-[#0f1715]/60 hover:border-[#374c44] hover:bg-[#1d2a26]/60'
                      }`}
                    >
                      {/* Checkbox visual */}
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                          completed
                            ? 'border-[#f2b84b] bg-[#f2b84b] text-[#1c1405]'
                            : 'border-[#374c44] bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>

                      {/* Capa */}
                      <div className="h-14 w-10 shrink-0 overflow-hidden rounded border border-[#263631] bg-[#1d2a26]">
                        {book.coverUrl ? (
                          <img
                            src={book.coverUrl}
                            alt={book.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] font-bold tabular-nums text-[#7f8f87]">
                            #{book.order}
                          </div>
                        )}
                      </div>

                      {/* Dados */}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`font-serif-editorial line-clamp-1 text-sm font-semibold sm:text-base ${
                            completed ? 'text-[#f2b84b]' : 'text-[#f5f2e9]'
                          }`}
                        >
                          <span className="mr-1.5 font-sans text-xs font-medium tabular-nums text-[#7f8f87]">
                            {book.order}.
                          </span>
                          {book.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#a8b6ae]">
                          {book.authors.join(', ')}
                          {book.publishedYear ? ` · ${book.publishedYear}` : ''}
                          {book.pageCount ? ` · ${book.pageCount} págs` : ''}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!stats.isJoined && (
              <p className="mt-2.5 text-[11px] text-[#7f8f87]">
                Dica: clicar em qualquer livro adiciona este desafio automaticamente ao seu perfil.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
