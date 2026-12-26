import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Globe,
  Lock,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { searchBooks } from '../../services/googleBooks';
import type { CreateChallengeInput } from '../../hooks/useChallenges';
import type { Book, ChallengeBook, ReadingChallenge } from '../../types/bookbox';

const CATEGORY_OPTIONS = [
  'Personalizado',
  'Saga',
  'Trilogia',
  'Fantasia',
  'Ficção Científica',
  'Clássicos',
  'Suspense',
  'Romance',
  'Não ficção',
  'Meta anual',
];

interface CreateChallengeModalProps {
  isOpen: boolean;
  editingChallenge?: ReadingChallenge | null;
  onClose: () => void;
  onSave: (input: CreateChallengeInput, editingId?: string) => Promise<boolean>;
}

export function CreateChallengeModal({
  isOpen,
  editingChallenge,
  onClose,
  onSave,
}: CreateChallengeModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Personalizado');
  const [isPublic, setIsPublic] = useState(true);
  const [selectedBooks, setSelectedBooks] = useState<ChallengeBook[]>([]);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Book[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingChallenge) {
      setTitle(editingChallenge.title);
      setDescription(editingChallenge.description);
      setCategory(editingChallenge.category);
      setIsPublic(editingChallenge.isPublic);
      setSelectedBooks(editingChallenge.books);
    } else {
      setTitle('');
      setDescription('');
      setCategory('Personalizado');
      setIsPublic(true);
      setSelectedBooks([]);
    }
    setQuery('');
    setResults([]);
    setSearchError(null);
    setFormError(null);
  }, [isOpen, editingChallenge]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBookSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    searchInputRef.current?.blur();
    if (!cleaned || isSearching) return;

    setIsSearching(true);
    setSearchError(null);
    try {
      const res = await searchBooks(cleaned, { maxResults: 8 });
      setResults(res.books);
      if (res.books.length === 0) {
        setSearchError('Nenhum livro encontrado para essa busca.');
      }
    } catch {
      setSearchError('Erro ao buscar livros agora. Tente novamente.');
    } finally {
      setIsSearching(false);
    }
  };

  const addBook = (book: Book) => {
    if (selectedBooks.some((b) => b.bookId === book.id)) return;
    if (selectedBooks.length >= 30) {
      setFormError('Limite máximo de 30 livros por desafio.');
      return;
    }
    setFormError(null);
    const next: ChallengeBook = {
      bookId: book.id,
      title: book.title,
      authors: book.authors,
      coverUrl: book.coverLarge ?? book.thumbnail,
      publishedYear: book.publishedYear,
      pageCount: book.pageCount,
      order: selectedBooks.length + 1,
    };
    setSelectedBooks((prev) => [...prev, next]);
  };

  const removeBook = (bookId: string) => {
    setSelectedBooks((prev) =>
      prev.filter((b) => b.bookId !== bookId).map((b, idx) => ({ ...b, order: idx + 1 }))
    );
  };

  const moveBook = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= selectedBooks.length) return;
    setSelectedBooks((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy.map((b, idx) => ({ ...b, order: idx + 1 }));
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (!title.trim()) {
      setFormError('Dê um nome para o seu desafio.');
      return;
    }
    if (selectedBooks.length === 0) {
      setFormError('Adicione pelo menos 1 livro ao desafio.');
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      const ok = await onSave(
        {
          title,
          description,
          category,
          isPublic,
          books: selectedBooks,
        },
        editingChallenge?.id
      );
      if (ok) {
        onClose();
      } else {
        setFormError('Não foi possível salvar o desafio. Tente novamente.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-challenge-title"
    >
      <button
        type="button"
        aria-label="Fechar formulário de desafio"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      <div className="animate-modal-in relative z-10 max-h-[92dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl border border-b-0 border-[#2d3748] bg-[#151a22] shadow-2xl sm:max-h-[90vh] sm:rounded-2xl sm:border-b">
        {/* Handle + fechar fixo mobile */}
        <div className="sticky top-0 z-20 flex items-center justify-center bg-[#151a22]/95 px-4 pb-1 pt-2.5 backdrop-blur-md sm:hidden">
          <span className="h-1 w-10 rounded-full bg-[#344054]" aria-hidden="true" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="absolute right-3 top-2 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#0e1116]/90 text-[#9aa5b5]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-4 top-4 z-20 hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#0e1116]/80 text-[#9aa5b5] hover:bg-[#262e3d] hover:text-[#eef2f6] sm:inline-flex"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="space-y-5 px-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-3 sm:p-7">
          <div>
            <h2
              id="create-challenge-title"
              className="font-serif-editorial text-2xl font-bold text-[#eef2f6]"
            >
              {editingChallenge ? 'Editar desafio' : 'Criar desafio de leitura'}
            </h2>
            <p className="mt-1 text-xs text-[#9aa5b5]">
              Monte seu pack de livros, defina a ordem e compartilhe com outros leitores.
            </p>
          </div>

          {formError && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {formError}
            </p>
          )}

          <div className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#c3cdd9]" htmlFor="ch-title">
                Nome do desafio *
              </label>
              <input
                id="ch-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                placeholder="Ex: Trilogia O Senhor dos Anéis"
                className="h-10.5 w-full rounded-xl border border-[#262e3d] bg-[#0e1116] px-3.5 text-base text-[#eef2f6] placeholder-[#697586] outline-none focus:border-[#10e072] sm:h-10 sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#c3cdd9]" htmlFor="ch-desc">
                Descrição (opcional)
              </label>
              <textarea
                id="ch-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                maxLength={280}
                placeholder="Conte a ideia ou meta desse desafio..."
                className="w-full resize-none rounded-xl border border-[#262e3d] bg-[#0e1116] p-3 text-base text-[#eef2f6] placeholder-[#697586] outline-none focus:border-[#10e072] sm:text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#c3cdd9]" htmlFor="ch-cat">
                  Categoria
                </label>
                <select
                  id="ch-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10.5 w-full rounded-xl border border-[#262e3d] bg-[#0e1116] px-3 text-base text-[#eef2f6] outline-none focus:border-[#10e072] sm:h-10 sm:text-sm"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1 block text-xs font-medium text-[#c3cdd9]">Visibilidade</span>
                <button
                  type="button"
                  onClick={() => setIsPublic((v) => !v)}
                  className={`flex h-10.5 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors sm:h-10 ${
                    isPublic
                      ? 'border-[#10e072]/50 bg-[#10e072]/12 text-[#10e072]'
                      : 'border-[#262e3d] bg-[#0e1116] text-[#9aa5b5]'
                  }`}
                >
                  {isPublic ? (
                    <>
                      <Globe className="h-3.5 w-3.5" />
                      Público (compartilhável)
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Privado (só você)
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Busca de livros para adicionar */}
          <div className="space-y-3 rounded-xl border border-[#262e3d] bg-[#0e1116]/70 p-3.5 sm:p-4">
            <label className="block text-xs font-semibold text-[#eef2f6]">
              Adicionar livros ({selectedBooks.length}/30)
            </label>
            <form onSubmit={(e) => void handleBookSearch(e)} action="." className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#697586]" />
                <input
                  ref={searchInputRef}
                  type="search"
                  enterKeyHint="search"
                  inputMode="search"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar livro por título ou autor..."
                  className="h-10 w-full rounded-xl border border-[#262e3d] bg-[#151a22] pl-9 pr-3 text-base text-[#eef2f6] placeholder-[#697586] outline-none focus:border-[#10e072] sm:text-sm [&::-webkit-search-cancel-button]:hidden"
                />
              </div>
              <button
                type="submit"
                disabled={!query.trim() || isSearching}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#10e072] px-4 text-xs font-bold text-[#07120c] hover:bg-[#2cf088] disabled:opacity-50"
              >
                {isSearching ? '...' : 'Buscar'}
              </button>
            </form>

            {searchError && <p className="text-xs text-[#9aa5b5]">{searchError}</p>}

            {results.length > 0 && (
              <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {results.map((book) => {
                  const alreadyAdded = selectedBooks.some((b) => b.bookId === book.id);
                  return (
                    <li
                      key={book.id}
                      className="flex items-center gap-2.5 rounded-lg border border-[#262e3d]/80 bg-[#151a22] p-2"
                    >
                      <div className="h-11 w-8 shrink-0 overflow-hidden rounded bg-[#1c222d]">
                        {(book.coverLarge ?? book.thumbnail) && (
                          <img
                            src={book.coverLarge ?? book.thumbnail}
                            alt={book.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-xs font-semibold text-[#eef2f6]">
                          {book.title}
                        </p>
                        <p className="line-clamp-1 text-[11px] text-[#9aa5b5]">
                          {book.authors.join(', ')}
                          {book.publishedYear ? ` · ${book.publishedYear}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => addBook(book)}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                          alreadyAdded
                            ? 'bg-[#1c222d] text-[#697586]'
                            : 'bg-[#10e072]/15 text-[#10e072] hover:bg-[#10e072] hover:text-[#07120c]'
                        }`}
                      >
                        {alreadyAdded ? 'Adicionado' : <><Plus className="h-3.5 w-3.5" /> Add</>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Lista selecionada */}
          {selectedBooks.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#697586]">
                Ordem do desafio ({selectedBooks.length})
              </p>
              <ul className="space-y-1.5">
                {selectedBooks.map((book, idx) => (
                  <li
                    key={book.bookId}
                    className="flex items-center gap-2.5 rounded-xl border border-[#262e3d] bg-[#0e1116]/60 p-2"
                  >
                    <span className="w-5 shrink-0 text-center text-xs font-bold tabular-nums text-[#697586]">
                      {idx + 1}
                    </span>
                    <div className="h-11 w-8 shrink-0 overflow-hidden rounded bg-[#1c222d]">
                      {book.coverUrl && (
                        <img
                          src={book.coverUrl}
                          alt={book.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-xs font-semibold text-[#eef2f6]">
                        {book.title}
                      </p>
                      <p className="line-clamp-1 text-[11px] text-[#9aa5b5]">
                        {book.authors.join(', ')}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveBook(idx, -1)}
                        aria-label="Mover para cima"
                        className="cursor-pointer rounded p-1.5 text-[#9aa5b5] hover:bg-[#1c222d] hover:text-[#eef2f6] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === selectedBooks.length - 1}
                        onClick={() => moveBook(idx, 1)}
                        aria-label="Mover para baixo"
                        className="cursor-pointer rounded p-1.5 text-[#9aa5b5] hover:bg-[#1c222d] hover:text-[#eef2f6] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBook(book.bookId)}
                        aria-label="Remover livro"
                        className="cursor-pointer rounded p-1.5 text-[#697586] hover:bg-rose-500/10 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Rodapé de confirmação */}
          <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center justify-end gap-2 border-t border-[#262e3d] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-[#262e3d] bg-[#1c222d] px-4 py-2.5 text-xs font-semibold text-[#c3cdd9] hover:text-[#eef2f6]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="cursor-pointer rounded-xl bg-[#10e072] px-5 py-2.5 text-xs font-bold text-[#07120c] hover:bg-[#2cf088] disabled:opacity-60"
            >
              {isSaving
                ? 'Salvando...'
                : editingChallenge
                  ? 'Salvar alterações'
                  : 'Publicar desafio'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
