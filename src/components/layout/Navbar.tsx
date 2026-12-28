import { useEffect, useRef } from 'react';
import {
  BarChart2,
  Bell,
  BookOpen,
  Compass,
  Home,
  Library,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { BrandLogo } from '../ui/BrandLogo';

export type NavSection =
  | 'discover'
  | 'feed'
  | 'challenges'
  | 'diary'
  | 'library'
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
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const DESKTOP_NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Compass }> = [
  { id: 'feed', label: 'Feed', icon: Home },
  { id: 'discover', label: 'Descobrir', icon: Compass },
  { id: 'challenges', label: 'Desafios', icon: Trophy },
  { id: 'diary', label: 'Diário', icon: BookOpen },
  { id: 'library', label: 'Biblioteca', icon: Library },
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
  unreadNotificationsCount = 0,
  onOpenNotifications,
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

  const isBottomActive = (id: NavSection) => {
    if (id === 'library') {
      return (
        activeSection === 'library' ||
        activeSection === 'read_books' ||
        activeSection === 'reading_books' ||
        activeSection === 'want_to_read_books'
      );
    }
    return activeSection === id;
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#080a0c]/88 pt-[env(safe-area-inset-top)] backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 md:h-16 md:gap-4 lg:px-8">
          {/* Esquerda: Marca + Navegação desktop */}
          <div className="flex shrink-0 items-center gap-5 lg:gap-7">
            <button
              type="button"
              onClick={() => onChangeSection('discover')}
              className="shrink-0 cursor-pointer focus:outline-none"
              aria-label="Ir para o início do Bookboxd"
            >
              <BrandLogo />
            </button>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
              {DESKTOP_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive =
                  activeSection === id ||
                  (id === 'library' &&
                    (activeSection === 'read_books' ||
                      activeSection === 'reading_books' ||
                      activeSection === 'want_to_read_books'));
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeSection(id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-[#6366f1]/15 text-[#eef2f6] ring-1 ring-[#6366f1]/35'
                        : 'text-[#98a4b3] hover:bg-white/[0.04] hover:text-[#eef2f6]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${isActive ? 'text-[#6366f1]' : 'text-[#667384]'}`}
                    />
                    {label}
                    {id === 'diary' && savedCount > 0 && (
                      <span className="ml-0.5 rounded-full bg-[#6366f1]/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#6366f1]">
                        {savedCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Centro (desktop): Busca rápida + Switch de tema ao lado */}
          <div className="hidden w-full max-w-md items-center gap-2 md:flex">
            <form
              onSubmit={handleSubmit}
              action="."
              className="relative flex flex-1 items-center"
              role="search"
            >
              <Search
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#667384]"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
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
                className="h-9.5 w-full rounded-full border border-white/[0.08] bg-[#121619] pl-10 pr-16 text-sm text-[#eef2f6] placeholder-[#667384] outline-none transition-all focus:border-[#6366f1]/70 focus:bg-[#171d22] focus:ring-2 focus:ring-[#6366f1]/15 [&::-webkit-search-cancel-button]:hidden"
              />
              <button type="submit" className="sr-only" tabIndex={-1}>
                Buscar
              </button>
              {searchQuery ? (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#98a4b3] transition-colors hover:bg-white/10 hover:text-[#eef2f6]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-3 hidden rounded border border-white/10 bg-[#171d22] px-1.5 py-0.5 text-[10px] font-medium text-[#667384] lg:inline-block">
                  Ctrl K
                </kbd>
              )}
            </form>

            {/* Notificações ao lado da barra de pesquisa (desktop) */}
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                title="Notificações"
                aria-label="Abrir notificações"
                className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#121619] text-[#98a4b3] transition-colors hover:border-[#6366f1]/50 hover:text-[#eef2f6]"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex min-w-4.5 items-center justify-center rounded-full bg-[#6366f1] px-1 text-[9px] font-bold leading-4 tabular-nums text-[#ffffff]">
                    {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Direita: Notificações + Busca rápida mobile + Diário + Avatar (Perfil) + Auth */}
          <div className="flex shrink-0 items-center gap-2">
            {isAdmin && (
              <span
                title="Conta administradora"
                className="hidden h-7 items-center gap-1 rounded-full border border-[#f5b942]/40 bg-[#f5b942]/12 px-2 text-[10px] font-bold uppercase tracking-wider text-[#f5b942] sm:inline-flex sm:px-2.5"
              >
                <ShieldCheck className="h-3 w-3 shrink-0" />
                Admin
              </span>
            )}

            {/* Notificações mobile */}
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                title="Notificações"
                aria-label="Abrir notificações"
                className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#121619] text-[#98a4b3] transition-colors hover:border-[#6366f1]/50 hover:text-[#eef2f6] md:hidden"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-[#6366f1] px-1 text-[9px] font-bold leading-3.5 tabular-nums text-[#ffffff]">
                    {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}

            {activeSection !== 'discover' && (
              <button
                type="button"
                onClick={() => onChangeSection('discover')}
                aria-label="Buscar livros"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#98a4b3] transition-colors hover:bg-white/[0.06] hover:text-[#eef2f6] md:hidden"
              >
                <Search className="h-4.5 w-4.5" />
              </button>
            )}

            {!user && isFirebaseConfigured && (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full bg-[#6366f1] px-3.5 text-xs font-bold text-[#ffffff] transition-colors hover:bg-[#818cf8]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Entrar
              </button>
            )}

            <button
              type="button"
              onClick={() => onChangeSection('diary')}
              title="Diário de leitura"
              aria-label="Abrir diário de leitura"
              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors md:hidden ${
                activeSection === 'diary'
                  ? 'border-[#6366f1]/60 bg-[#6366f1]/15 text-[#6366f1]'
                  : 'border-white/10 bg-[#121619] text-[#98a4b3] hover:border-white/20 hover:text-[#6366f1]'
              }`}
            >
              <BookOpen className="h-4.5 w-4.5" />
            </button>

            <button
              type="button"
              onClick={() => onChangeSection('profile')}
              title="Abrir perfil"
              aria-label="Abrir perfil"
              className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border p-0.5 transition-all ${
                activeSection === 'profile'
                  ? 'border-[#6366f1] bg-[#6366f1]/10 ring-2 ring-[#6366f1]/25'
                  : 'border-white/10 bg-[#121619] hover:border-white/20 hover:bg-[#171d22]'
              } ${user ? 'sm:pr-3' : 'pr-0.5 sm:pr-3'}`}
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'Avatar'}
                  className="h-7.5 w-7.5 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : user ? (
                <span className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-full bg-[#6366f1]/20 text-[11px] font-bold text-[#6366f1]">
                  {(user.displayName ?? user.email ?? 'U')[0].toUpperCase()}
                </span>
              ) : (
                <span className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-full bg-[#171d22] text-[#98a4b3]">
                  <User className="h-4 w-4" />
                </span>
              )}
              <span className="hidden max-w-28 truncate text-xs font-semibold text-[#eef2f6] sm:inline">
                {user ? user.displayName?.split(' ')[0] ?? 'Perfil' : 'Perfil'}
              </span>
            </button>

            {user && (
              <button
                type="button"
                onClick={onSignOut}
                title="Sair"
                aria-label="Sair da conta"
                className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#121619] text-[#98a4b3] transition-colors hover:border-white/20 hover:text-[#eef2f6] sm:inline-flex"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Navegação mobile inferior minimalista (exatamente como na referência) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0a0d10]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl md:hidden"
        aria-label="Navegação mobile"
      >
        <div className="mx-auto grid h-15 max-w-md grid-cols-5 items-center px-3">
          {/* Feed */}
          <button
            type="button"
            onClick={() => onChangeSection('feed')}
            aria-label="Feed"
            title="Feed"
            className={`inline-flex h-11 cursor-pointer items-center justify-center rounded-xl transition-colors ${
              isBottomActive('feed') ? 'text-[#6366f1]' : 'text-[#667384] hover:text-[#98a4b3]'
            }`}
          >
            <Home className="h-5.5 w-5.5" strokeWidth={isBottomActive('feed') ? 2.4 : 1.8} />
          </button>

          {/* Descobrir */}
          <button
            type="button"
            onClick={() => onChangeSection('discover')}
            aria-label="Descobrir"
            title="Descobrir"
            className={`inline-flex h-11 cursor-pointer items-center justify-center rounded-xl transition-colors ${
              isBottomActive('discover') ? 'text-[#6366f1]' : 'text-[#667384] hover:text-[#98a4b3]'
            }`}
          >
            <Search
              className="h-5.5 w-5.5"
              strokeWidth={isBottomActive('discover') ? 2.5 : 1.8}
            />
          </button>

          {/* Botão central elevado: Desafios */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => onChangeSection('challenges')}
              aria-label="Desafios"
              title="Desafios"
              className={`-mt-4 inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-[3px] border-[#0a0d10] transition-transform active:scale-95 ${
                isBottomActive('challenges')
                  ? 'glow-emerald bg-[#6366f1] text-[#ffffff]'
                  : 'bg-[#171d22] text-[#f5b942] ring-1 ring-white/15'
              }`}
            >
              {activeSection === 'challenges' ? (
                <Trophy className="h-5 w-5" strokeWidth={2.2} />
              ) : (
                <Sparkles className="h-5 w-5" strokeWidth={2.2} />
              )}
            </button>
          </div>

          {/* Pessoas */}
          <button
            type="button"
            onClick={() => onChangeSection('social')}
            aria-label="Pessoas"
            title="Pessoas"
            className={`inline-flex h-11 cursor-pointer items-center justify-center rounded-xl transition-colors ${
              isBottomActive('social') ? 'text-[#6366f1]' : 'text-[#667384] hover:text-[#98a4b3]'
            }`}
          >
            <Users className="h-5.5 w-5.5" strokeWidth={isBottomActive('social') ? 2.4 : 1.8} />
          </button>

          {/* Minha Biblioteca */}
          <button
            type="button"
            onClick={() => onChangeSection('library')}
            aria-label="Minha Biblioteca"
            title="Minha Biblioteca"
            className={`relative inline-flex h-11 cursor-pointer items-center justify-center rounded-xl transition-colors ${
              isBottomActive('library') ? 'text-[#6366f1]' : 'text-[#667384] hover:text-[#98a4b3]'
            }`}
          >
            <span className="relative">
              <BarChart2
                className="h-5.5 w-5.5"
                strokeWidth={isBottomActive('library') ? 2.5 : 1.8}
              />
              {savedCount > 0 && (
                <span className="absolute -right-2 -top-1.5 inline-flex min-w-3.5 items-center justify-center rounded-full bg-[#6366f1] px-1 text-[8px] font-bold leading-3 tabular-nums text-[#ffffff]">
                  {savedCount > 99 ? '99+' : savedCount}
                </span>
              )}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
