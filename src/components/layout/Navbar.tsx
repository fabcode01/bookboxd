import { useEffect, useRef } from 'react';
import {
  Bell,
  BookOpen,
  Compass,
  Home,
  Library,
  LogIn,
  LogOut,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { BrandLogo } from '../ui/BrandLogo';
import type { ThemeMode } from '../../hooks/useTheme';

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
  isFirebaseConfigured: boolean;
  isAdmin?: boolean;
  user: FirebaseUser | null;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const DESKTOP_NAV_ITEMS: Array<{ id: NavSection; label: string }> = [
  { id: 'discover', label: 'Descobrir' },
  { id: 'feed', label: 'Feed' },
  { id: 'challenges', label: 'Desafios' },
  { id: 'diary', label: 'Diário' },
  { id: 'library', label: 'Biblioteca' },
  { id: 'social', label: 'Pessoas' },
];

const MOBILE_NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: 'feed', label: 'Início', icon: Home },
  { id: 'discover', label: 'Descobrir', icon: Compass },
  { id: 'challenges', label: 'Desafios', icon: Trophy },
  { id: 'library', label: 'Estante', icon: Library },
  { id: 'social', label: 'Pessoas', icon: Users },
];

export function Navbar({
  activeSection,
  onChangeSection,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  isFirebaseConfigured,
  isAdmin = false,
  user,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onSignIn,
  onSignOut,
  theme,
  onToggleTheme,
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

  const isSectionActive = (id: NavSection) => {
    if (id === 'library') {
      return (
        activeSection === 'library' ||
        activeSection === 'read_books' ||
        activeSection === 'reading_books' ||
        activeSection === 'want_to_read_books'
      );
    }
    if (id === 'social') {
      return activeSection === 'social' || activeSection === 'lists';
    }
    return activeSection === id;
  };

  const themeLabel = theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-paper/92 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6 md:h-16 lg:px-8">
          <button
            type="button"
            onClick={() => onChangeSection('discover')}
            className="shrink-0 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            aria-label="Ir para o início do Bookboxd"
          >
            <BrandLogo />
          </button>

          <nav className="hidden h-full items-stretch gap-6 pl-4 md:flex" aria-label="Principal">
            {DESKTOP_NAV_ITEMS.map(({ id, label }) => {
              const active = isSectionActive(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeSection(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative inline-flex cursor-pointer items-center text-[13.5px] font-medium transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-accent after:transition-opacity ${
                    active
                      ? 'text-ink after:opacity-100'
                      : 'text-ink-soft after:opacity-0 hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <form
            onSubmit={handleSubmit}
            action="."
            role="search"
            className="relative ml-auto hidden w-full max-w-xs items-center lg:flex"
          >
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-ink-faint"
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
              placeholder="Título, autor ou ISBN"
              aria-label="Buscar livros por título, autor ou ISBN"
              className="input-field h-9 rounded-lg py-0 pl-9 pr-14 text-[13px] [&::-webkit-search-cancel-button]:hidden"
            />
            <button type="submit" className="sr-only" tabIndex={-1}>
              Buscar
            </button>
            {searchQuery ? (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Limpar busca"
                className="absolute right-2 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2.5 rounded border border-line bg-paper px-1.5 py-0.5 font-sans text-[10px] font-medium text-ink-faint">
                Ctrl K
              </kbd>
            )}
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 lg:ml-0">
            {isAdmin && (
              <span
                title="Conta administradora"
                className="hidden h-8 items-center gap-1 rounded-lg border border-gold/40 bg-gold/10 px-2 text-[10px] font-bold uppercase tracking-wider text-gold sm:inline-flex"
              >
                <ShieldCheck className="h-3 w-3 shrink-0" />
                Admin
              </span>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              title={themeLabel}
              aria-label={themeLabel}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
            >
              {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </button>

            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                title="Notificações"
                aria-label={
                  unreadNotificationsCount > 0
                    ? `Abrir notificações (${unreadNotificationsCount} não lidas)`
                    : 'Abrir notificações'
                }
                className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold leading-4 tabular-nums text-white">
                    {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onChangeSection('diary')}
              title="Diário de leitura"
              aria-label="Abrir diário de leitura"
              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors md:hidden ${
                activeSection === 'diary'
                  ? 'bg-accent/10 text-accent-ink'
                  : 'text-ink-soft hover:bg-surface-2 hover:text-ink'
              }`}
            >
              <BookOpen className="h-4.5 w-4.5" />
            </button>

            {!user && isFirebaseConfigured && (
              <button
                type="button"
                onClick={onSignIn}
                className="btn btn-primary ml-1 h-9 px-3.5"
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
              aria-current={activeSection === 'profile' ? 'page' : undefined}
              className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-1.5 transition-colors ${
                activeSection === 'profile'
                  ? 'border-accent bg-accent/10'
                  : 'border-line bg-surface hover:border-line-strong'
              } ${user ? 'sm:pr-3' : 'sm:pr-3'}`}
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'Avatar'}
                  className="h-6.5 w-6.5 rounded-md object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : user ? (
                <span className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-md bg-accent/15 text-[11px] font-bold text-accent-ink">
                  {(user.displayName ?? user.email ?? 'U')[0].toUpperCase()}
                </span>
              ) : (
                <span className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-md text-ink-soft">
                  <User className="h-4 w-4" />
                </span>
              )}
              <span className="hidden max-w-28 truncate text-[13px] font-semibold text-ink sm:inline">
                {user ? user.displayName?.split(' ')[0] ?? 'Perfil' : 'Perfil'}
              </span>
            </button>

            {user && (
              <button
                type="button"
                onClick={onSignOut}
                title="Sair"
                aria-label="Sair da conta"
                className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink sm:inline-flex"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        aria-label="Navegação mobile"
      >
        <div className="mx-auto grid h-15 max-w-md grid-cols-5 px-2">
          {MOBILE_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = isSectionActive(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeSection(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 ${
                  active ? 'text-accent-ink' : 'text-ink-soft hover:text-ink'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.7} />
                <span className="text-[10px] font-medium leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
