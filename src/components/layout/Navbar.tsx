import { useEffect, useRef } from 'react';
import { BookOpen, Compass, LogIn, LogOut, Rss, Search, ShieldCheck, Trophy, User, Users, X } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { BrandLogo } from '../ui/BrandLogo';

export type NavSection =
  | 'discover'
  | 'feed'
  | 'challenges'
  | 'diary'
  | 'social'
  | 'lists'
  | 'profile'
  | 'read_books'
  | 'reading_books'
  | 'want_to_read_books';

interface NavbarProps {
  activeSection: NavSection;
  onChangeSection: (section: NavSection) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (value: string) => void;
  savedCount: number;
  isFirebaseConfigured: boolean;
  isAdmin?: boolean;
  user: FirebaseUser | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Compass }> = [
  { id: 'discover', label: 'Descobrir', icon: Compass },
  { id: 'feed', label: 'Feed', icon: Rss },
  { id: 'challenges', label: 'Desafios', icon: Trophy },
  { id: 'diary', label: 'Diário', icon: BookOpen },
  { id: 'social', label: 'Pessoas', icon: Users },
];

export function Navbar({
  activeSection,
  onChangeSection,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  savedCount,
  isFirebaseConfigured,
  isAdmin = false,
  user,
  onSignIn,
  onSignOut,
}: NavbarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === 'Escape' && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const blurSearchInput = () => {
    inputRef.current?.blur();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onChangeSection('discover');
    onSearchSubmit(searchQuery);
    blurSearchInput();
  };

  const handleClear = () => {
    onSearchChange('');
    onSearchSubmit('');
    blurSearchInput();
  };

  const renderSearchForm = (formClassName: string, attachRef: boolean) => (
    <form
      onSubmit={handleSubmit}
      action="."
      className={`relative flex items-center ${formClassName}`}
      role="search"
    >
      <Search
        className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7f8f87]"
        aria-hidden="true"
      />
      <input
        ref={attachRef ? inputRef : undefined}
        type="search"
        enterKeyHint="search"
        inputMode="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        value={searchQuery}
        onChange={(e) => {
          onSearchChange(e.target.value);
          if (activeSection !== 'discover') {
            onChangeSection('discover');
          }
        }}
        placeholder="Buscar título, autor ou ISBN..."
        aria-label="Buscar livros por título, autor ou ISBN"
        className="h-10 w-full rounded-full border border-[#263631] bg-[#16211e]/80 pl-10 pr-10 text-base text-[#f5f2e9] placeholder-[#7f8f87] outline-none transition-all hover:border-[#374c44] focus:border-[#f2b84b]/70 focus:bg-[#1d2a26] focus:ring-4 focus:ring-[#f2b84b]/10 md:h-10 md:pr-16 md:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      <button type="submit" className="sr-only" tabIndex={-1}>
        Buscar
      </button>
      {searchQuery ? (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Limpar busca"
          className="absolute right-2.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#a8b6ae] transition-colors hover:bg-[#263631] hover:text-[#f5f2e9] md:h-5 md:w-5"
        >
          <X className="h-4 w-4 md:h-3.5 md:w-3.5" />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-[#2e403a] bg-[#1d2a26] px-1.5 py-0.5 text-[10px] font-medium text-[#7f8f87] md:inline-block">
          Ctrl K
        </kbd>
      )}
    </form>
  );

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#263631]/70 bg-[#0f1715]/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between gap-3 md:h-[4.5rem] md:gap-4">
            {/* Esquerda: Marca + Navegação */}
            <div className="flex shrink-0 items-center gap-6 lg:gap-8">
              <button
                type="button"
                onClick={() => onChangeSection('discover')}
                className="shrink-0 cursor-pointer rounded-lg"
                aria-label="Ir para o início do Bookbox"
              >
                <BrandLogo />
              </button>

              <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
                {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                  const isActive = activeSection === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeSection(id)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#1d2a26] text-[#f5f2e9] ring-1 ring-inset ring-[#374c44]/70'
                          : 'text-[#a8b6ae] hover:bg-[#16211e] hover:text-[#f5f2e9]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 ${isActive ? 'text-[#f2b84b]' : 'text-[#7f8f87]'}`}
                      />
                      {label}
                      {id === 'diary' && savedCount > 0 && (
                        <span className="ml-0.5 rounded-full bg-[#f2b84b]/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#f2b84b]">
                          {savedCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Centro (desktop): Busca rápida */}
            {renderSearchForm('hidden w-full max-w-md md:flex', true)}

            {/* Direita: Selo Admin + Avatar (Perfil) + Auth */}
            <div className="flex shrink-0 items-center gap-2">
              {isAdmin && (
                <span
                  title="Conta administradora"
                  className="inline-flex h-7 items-center gap-1 rounded-full border border-[#ffc65c]/40 bg-[#ffc65c]/12 px-2 text-[10px] font-bold uppercase tracking-wider text-[#ffc65c] sm:px-2.5"
                >
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  Admin
                </span>
              )}

              {!user && isFirebaseConfigured && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#f2b84b] px-3 text-xs font-bold text-[#1c1405] shadow-[0_8px_20px_-10px_rgba(242,184,75,0.8)] transition-colors hover:bg-[#ffcd6d] sm:px-3.5"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Entrar
                </button>
              )}

              <button
                type="button"
                onClick={() => onChangeSection('profile')}
                title="Abrir perfil"
                aria-label="Abrir perfil"
                className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border p-1 transition-colors ${
                  activeSection === 'profile'
                    ? 'border-[#f2b84b] bg-[#f2b84b]/10'
                    : 'border-[#263631] bg-[#16211e] hover:border-[#374c44] hover:bg-[#1d2a26]'
                } ${user ? 'sm:pr-3' : 'pr-1 sm:pr-3'}`}
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Avatar'}
                    className="h-7 w-7 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : user ? (
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#f2b84b]/20 text-[11px] font-bold text-[#f2b84b]">
                    {(user.displayName ?? user.email ?? 'U')[0].toUpperCase()}
                  </span>
                ) : (
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1d2a26] text-[#a8b6ae]">
                    <User className="h-4 w-4" />
                  </span>
                )}
                <span className="hidden max-w-28 truncate text-xs font-semibold text-[#f5f2e9] sm:inline">
                  {user ? user.displayName?.split(' ')[0] ?? 'Perfil' : 'Perfil'}
                </span>
              </button>

              {user && (
                <button
                  type="button"
                  onClick={onSignOut}
                  title="Sair"
                  aria-label="Sair da conta"
                  className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#263631] bg-[#16211e] text-[#a8b6ae] transition-colors hover:border-[#374c44] hover:text-[#f5f2e9] sm:inline-flex"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Linha 2 (mobile): Busca em largura total para conforto no iPhone */}
          <div className="pb-3 md:hidden">{renderSearchForm('w-full', false)}</div>
        </div>
      </header>

      {/* Navegação mobile fixa no rodapé (safe-area iPhone) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#263631]/70 bg-[#0f1715]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
        aria-label="Navegação mobile"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-2 py-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeSection(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative inline-flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-semibold transition-colors active:bg-[#1d2a26]/60 sm:text-[11px] ${
                  isActive
                    ? 'bg-[#16211e] text-[#f2b84b] ring-1 ring-inset ring-[#374c44]/60'
                    : 'text-[#a8b6ae]'
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {id === 'diary' && savedCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[#f2b84b] px-1 text-[9px] font-bold leading-3.5 tabular-nums text-[#1c1405]">
                      {savedCount > 99 ? '99+' : savedCount}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
