import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  Eye,
  EyeOff,
  Heart,
  PencilLine,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type {
  Book,
  ReadingChallenge,
  ReadingLog,
  UserBookState,
  UserChallengeProgress,
} from '../../types/bookbox';
import type { SaveLogInput, SaveLogResult, UpdateLogInput } from '../../hooks/useLibrary';
import { StarRating } from './StarRating';

export interface ReadBookEntry {
  bookId: string;
  title: string;
  authors: string[];
  coverUrl?: string;
  publishedYear?: number;
  pageCount?: number;
  categories: string[];
  rating?: number;
  readDate?: string;
  isFavorite: boolean;
  latestLog?: ReadingLog;
  logsCount: number;
  challengeTitle?: string;
  source: 'google_books' | 'open_library';
}

interface ReadBooksViewProps {
  userBooks: Record<string, UserBookState>;
  logs: ReadingLog[];
  userChallenges: Record<string, UserChallengeProgress>;
  allChallenges: ReadingChallenge[];
  averageRating: number;
  onBack: () => void;
  onExplore: () => void;
  onSetRating: (book: Book, rating: number) => void;
  onToggleFavorite: (book: Book) => void;
  onCreateLog: (input: SaveLogInput) => Promise<SaveLogResult>;
  onUpdateLog: (input: UpdateLogInput) => Promise<SaveLogResult>;
  onDeleteLog: (logId: string) => Promise<void>;
  onUnmarkRead: (bookId: string) => void;
  onUncheckChallengeBook?: (challenge: ReadingChallenge, bookId: string) => Promise<void>;
  onRemoveFromRead?: (bookId: string, title?: string) => Promise<void>;
}

function normalizeTitle(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function toBookObject(entry: ReadBookEntry): Book {
  return {
    id: entry.bookId,
    title: entry.title,
    authors: entry.authors,
    publishedYear: entry.publishedYear,
    pageCount: entry.pageCount,
    categories: entry.categories,
    description: '',
    thumbnail: entry.coverUrl,
    coverLarge: entry.coverUrl,
    source: entry.source,
  };
}

export function ReadBooksView({
  userBooks,
  logs,
  userChallenges,
  allChallenges,
  averageRating,
  onBack,
  onExplore,
  onSetRating,
  onToggleFavorite,
  onCreateLog,
  onUpdateLog,
  onDeleteLog,
  onUnmarkRead,
  onUncheckChallengeBook,
  onRemoveFromRead,
}: ReadBooksViewProps) {
  const [filterQuery, setFilterQuery] = useState('');
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [readDate, setReadDate] = useState('');
  const [rating, setRating] = useState<number>(0);
  const [reviewText, setReviewText] = useState('');
  const [isReread, setIsReread] = useState(false);
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedBookId, setSavedBookId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const filterInputRef = useRef<HTMLInputElement>(null);

  // Constrói lista unificada de livros lidos (estante + concluídos em desafios)
  const entries = useMemo<ReadBookEntry[]>(() => {
    const logsByBook = new Map<string, ReadingLog[]>();
    for (const log of logs) {
      const list = logsByBook.get(log.bookId) ?? [];
      list.push(log);
      logsByBook.set(log.bookId, list);
    }

    // Mapeia desafios onde cada livro foi concluído (para exibir selo ou permitir remover)
    const challengeByBookId = new Map<string, ReadingChallenge>();
    for (const progress of Object.values(userChallenges)) {
      const challenge = allChallenges.find((c) => c.id === progress.challengeId);
      if (!challenge) continue;
      for (const id of progress.completedBookIds) {
        if (!challengeByBookId.has(id)) {
          challengeByBookId.set(id, challenge);
        }
      }
    }

    const result: ReadBookEntry[] = [];
    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();

    const readUserBooks = Object.values(userBooks).filter((b) => b.status === 'read');
    for (const ub of readUserBooks) {
      const bookLogs = logsByBook.get(ub.bookId) ?? [];
      const latestLog = bookLogs[0];
      const normTitle = normalizeTitle(ub.bookSnapshot.title);
      seenIds.add(ub.bookId);
      seenTitles.add(normTitle);

      result.push({
        bookId: ub.bookId,
        title: ub.bookSnapshot.title,
        authors: ub.bookSnapshot.authors,
        coverUrl: ub.bookSnapshot.coverUrl,
        publishedYear: ub.bookSnapshot.publishedYear,
        pageCount: ub.bookSnapshot.pageCount,
        categories: ub.bookSnapshot.categories ?? [],
        rating: ub.rating ?? latestLog?.rating,
        readDate: latestLog?.readDate ?? ub.lastReadDate,
        isFavorite: ub.isFavorite,
        latestLog,
        logsCount: bookLogs.length,
        challengeTitle: challengeByBookId.get(ub.bookId)?.title,
        source: ub.bookId.startsWith('ol_') ? 'open_library' : 'google_books',
      });
    }

    // Inclui livros concluídos em desafios que ainda não estejam em userBooks
    for (const progress of Object.values(userChallenges)) {
      const challenge = allChallenges.find((c) => c.id === progress.challengeId);
      if (!challenge) continue;
      for (const completedId of progress.completedBookIds) {
        const chBook = challenge.books.find((b) => b.bookId === completedId);
        if (!chBook) continue;
        const normTitle = normalizeTitle(chBook.title);
        if (seenIds.has(chBook.bookId) || seenTitles.has(normTitle)) continue;

        seenIds.add(chBook.bookId);
        seenTitles.add(normTitle);

        result.push({
          bookId: chBook.bookId,
          title: chBook.title,
          authors: chBook.authors,
          coverUrl: chBook.coverUrl,
          publishedYear: chBook.publishedYear,
          pageCount: chBook.pageCount,
          categories: [challenge.category],
          rating: undefined,
          readDate: progress.updatedAt.slice(0, 10),
          isFavorite: false,
          latestLog: undefined,
          logsCount: 0,
          challengeTitle: challenge.title,
          source: chBook.bookId.startsWith('ol_') ? 'open_library' : 'google_books',
        });
      }
    }

    // Ordena pelos mais recentemente lidos primeiro
    result.sort((a, b) => (b.readDate ?? '').localeCompare(a.readDate ?? ''));
    return result;
  }, [userBooks, logs, userChallenges, allChallenges]);

  const filteredEntries = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.authors.some((a) => a.toLowerCase().includes(q)) ||
        (e.challengeTitle?.toLowerCase().includes(q) ?? false)
    );
  }, [entries, filterQuery]);

  const startEditing = (entry: ReadBookEntry) => {
    setEditingBookId(entry.bookId);
    setReadDate(entry.latestLog?.readDate ?? entry.readDate ?? new Date().toISOString().slice(0, 10));
    setRating(entry.rating ?? 0);
    setReviewText(entry.latestLog?.reviewText ?? '');
    setIsReread(entry.latestLog?.isReread ?? false);
    setContainsSpoilers(entry.latestLog?.containsSpoilers ?? false);
    setFormError(null);
    setConfirmRemoveId(null);
  };

  const cancelEditing = () => {
    setEditingBookId(null);
    setFormError(null);
  };

  const handleSave = async (e: React.FormEvent, entry: ReadBookEntry) => {
    e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    setFormError(null);
    try {
      const result = entry.latestLog
        ? await onUpdateLog({
            logId: entry.latestLog.id,
            rating: rating > 0 ? rating : undefined,
            readDate,
            reviewText,
            isReread,
            containsSpoilers,
          })
        : await onCreateLog({
            book: toBookObject(entry),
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

      setEditingBookId(null);
      setSavedBookId(entry.bookId);
      window.setTimeout(() => {
        setSavedBookId((curr) => (curr === entry.bookId ? null : curr));
      }, 2600);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async (entry: ReadBookEntry) => {
    setConfirmRemoveId(null);

    if (onRemoveFromRead) {
      await onRemoveFromRead(entry.bookId, entry.title);
      return;
    }

    const bookLogs = logs.filter((l) => l.bookId === entry.bookId);
    if (bookLogs.length > 0) {
      for (const log of bookLogs) {
        await onDeleteLog(log.id);
      }
    } else {
      onUnmarkRead(entry.bookId);
    }

    // Se também veio de desafio (por ID ou título equivalente), desmarca no desafio
    if (onUncheckChallengeBook) {
      const targetNormTitle = normalizeTitle(entry.title);
      for (const progress of Object.values(userChallenges)) {
        const challenge = allChallenges.find((c) => c.id === progress.challengeId);
        if (!challenge) continue;
        for (const completedId of progress.completedBookIds) {
          const chBook = challenge.books.find((b) => b.bookId === completedId);
          const matchesId = completedId === entry.bookId;
          const matchesTitle = chBook ? normalizeTitle(chBook.title) === targetNormTitle : false;
          if (matchesId || matchesTitle) {
            await onUncheckChallengeBook(challenge, completedId);
          }
        }
      }
    }
  };

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar ao perfil
      </button>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Sua estante</p>
          <h1 className="mt-1 text-[2rem] font-semibold leading-none text-ink sm:text-[2.5rem]">
            Livros lidos
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-soft">
            Edite suas notas, resenhas e datas de leitura — inclui livros concluídos em desafios.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs">
          <span className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium tabular-nums text-ink-soft">
            {entries.length} {entries.length === 1 ? 'livro' : 'livros'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 font-medium tabular-nums text-ink">
            <Star className="h-3.5 w-3.5 fill-gold text-gold" />
            {averageRating > 0 ? averageRating.toFixed(1) : '—'}
          </span>
        </div>
      </header>

      {/* Filtro rápido */}
      {entries.length > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            filterInputRef.current?.blur();
          }}
          className="relative"
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            ref={filterInputRef}
            type="search"
            enterKeyHint="search"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filtrar livros lidos por título, autor ou desafio..."
            className="input-field h-10 rounded-xl pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery('')}
              aria-label="Limpar filtro"
              className="absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-soft hover:bg-surface-2 hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </form>
      )}

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-16 text-center">
          <BookOpen className="h-7 w-7 text-ink-faint" />
          <h2 className="mt-3 text-xl font-semibold text-ink">
            Você ainda não marcou nenhum livro como lido
          </h2>
          <p className="mt-1 max-w-sm text-sm text-ink-soft">
            Explore o catálogo ou conclua livros em seus desafios para vê-los aqui.
          </p>
          <button type="button" onClick={onExplore} className="btn btn-primary mt-5 h-10 px-4">
            Explorar livros
          </button>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-surface-2/50 px-6 py-12 text-center text-sm text-ink-soft">
          Nenhum livro lido corresponde a “{filterQuery}”.
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredEntries.map((entry) => {
            const isEditing = editingBookId === entry.bookId;
            const isConfirmingRemove = confirmRemoveId === entry.bookId;
            const isSpoilerHidden =
              Boolean(entry.latestLog?.containsSpoilers) && !revealedSpoilers[entry.bookId];
            const bookObj = toBookObject(entry);

            return (
              <article
                key={entry.bookId}
                className={`rounded-xl border bg-surface p-3.5 transition-colors sm:p-5 ${
                  isEditing ? 'border-accent' : 'border-line'
                }`}
              >
                <div className="flex gap-3.5 sm:gap-6">
                  {/* Capa */}
                  <div className="book-cover-frame h-24 w-16 shrink-0 sm:h-28 sm:w-20">
                    {entry.coverUrl ? (
                      <img
                        src={entry.coverUrl}
                        alt={entry.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-2 text-center">
                        <span className="font-serif-editorial line-clamp-3 text-[10px] text-ink-soft">
                          {entry.title}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Conteúdo */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-serif-editorial text-base font-semibold leading-snug text-ink sm:text-lg">
                          {entry.title}
                        </h2>
                        <p className="text-xs text-ink-soft">
                          {entry.authors.join(', ')}
                          {entry.publishedYear ? ` · ${entry.publishedYear}` : ''}
                          {entry.pageCount ? ` · ${entry.pageCount} págs` : ''}
                        </p>
                      </div>

                      {/* Ações */}
                      <div className="flex items-center gap-1">
                        {savedBookId === entry.bookId && !isEditing && (
                          <span className="mr-1 inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent-ink">
                            <Check className="h-3 w-3" />
                            Salvo
                          </span>
                        )}

                        {!isEditing && !isConfirmingRemove && (
                          <>
                            <button
                              type="button"
                              onClick={() => onToggleFavorite(bookObj)}
                              title={entry.isFavorite ? 'Remover favorito' : 'Favoritar'}
                              aria-label={entry.isFavorite ? 'Remover favorito' : 'Favoritar'}
                              className={`cursor-pointer rounded p-1.5 transition-colors hover:bg-surface-2 ${
                                entry.isFavorite ? 'text-gold' : 'text-ink-faint hover:text-gold'
                              }`}
                            >
                              <Heart className={`h-3.5 w-3.5 ${entry.isFavorite ? 'fill-gold' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditing(entry)}
                              title="Editar nota e review"
                              aria-label={`Editar nota e review de ${entry.title}`}
                              className="cursor-pointer rounded p-1.5 text-ink-soft transition-colors hover:bg-surface-2 hover:text-accent-ink"
                            >
                              <PencilLine className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(entry.bookId)}
                              title="Remover dos lidos"
                              aria-label={`Remover ${entry.title} dos lidos`}
                              className="cursor-pointer rounded p-1.5 text-ink-faint transition-colors hover:bg-danger/10 hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}

                        {isConfirmingRemove && !isEditing && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleRemove(entry)}
                              className="cursor-pointer rounded-md bg-danger/20 px-2.5 py-1 text-[11px] font-semibold text-danger hover:bg-danger/30"
                            >
                              Remover
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="cursor-pointer rounded-md px-2 py-1 text-[11px] text-ink-soft hover:bg-surface-2"
                            >
                              Cancelar
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Visualização */}
                    {!isEditing && (
                      <>
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          <StarRating
                            value={entry.rating ?? 0}
                            onChange={(next) => onSetRating(bookObj, next)}
                            size="sm"
                            showValue
                          />

                          {entry.readDate && (
                            <span className="text-[11px] tabular-nums text-ink-faint">
                              {new Date(`${entry.readDate}T12:00:00`).toLocaleDateString('pt-BR', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          )}

                          {entry.challengeTitle && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-medium text-accent-ink">
                              <Trophy className="h-2.5 w-2.5" />
                              {entry.challengeTitle}
                            </span>
                          )}

                          {entry.latestLog?.isReread && (
                            <span className="inline-flex items-center gap-1 rounded bg-surface-2 px-2 py-0.5 text-[10px] text-ink-soft">
                              <RotateCcw className="h-2.5 w-2.5" />
                              Releitura
                            </span>
                          )}
                        </div>

                        {entry.latestLog?.reviewText ? (
                          <div className="mt-3">
                            {isSpoilerHidden ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedSpoilers((prev) => ({
                                    ...prev,
                                    [entry.bookId]: true,
                                  }))
                                }
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-medium text-gold"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Contém spoilers — clique para revelar
                              </button>
                            ) : (
                              <p className="font-serif-editorial whitespace-pre-line text-sm leading-relaxed text-ink-2">
                                {entry.latestLog.reviewText}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditing(entry)}
                            className="mt-2.5 cursor-pointer text-xs text-ink-faint underline-offset-2 transition-colors hover:text-accent-ink hover:underline"
                          >
                            + Adicionar review / editar data
                          </button>
                        )}
                      </>
                    )}

                    {/* Editor inline de review, nota e data */}
                    {isEditing && (
                      <form
                        onSubmit={(e) => void handleSave(e, entry)}
                        className="mt-3 space-y-3 rounded-xl border border-line bg-surface/80 p-3.5 sm:p-4"
                      >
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
                              className="rounded-md border border-line bg-surface-2 px-2.5 py-1.5 text-base text-ink outline-none focus:border-accent sm:py-1 sm:text-xs"
                            />
                          </label>

                          <div className="flex items-center gap-2">
                            <StarRating value={rating} onChange={setRating} size="sm" showValue />
                            {rating > 0 && (
                              <button
                                type="button"
                                onClick={() => setRating(0)}
                                className="cursor-pointer text-[11px] text-ink-faint hover:text-ink"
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
                          placeholder="Escreva ou edite sua resenha sobre o livro..."
                          className="font-serif-editorial w-full resize-y rounded-lg border border-line bg-surface-2 p-3 text-base text-ink placeholder-ink-faint outline-none focus:border-accent sm:text-sm"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-soft">
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={isReread}
                                onChange={(e) => setIsReread(e.target.checked)}
                                className="accent-accent"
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

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={cancelEditing}
                              disabled={isSaving}
                              className="cursor-pointer rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-xs font-medium text-ink-2 hover:text-ink disabled:opacity-60"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={isSaving}
                              className="cursor-pointer rounded-lg bg-accent px-4 py-1.5 text-xs font-bold text-white hover:bg-accent-2 disabled:opacity-60"
                            >
                              {isSaving
                                ? 'Salvando...'
                                : entry.latestLog
                                  ? 'Salvar alterações'
                                  : 'Salvar no diário'}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
