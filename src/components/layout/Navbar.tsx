import { useEffect, useRef } from 'react';
import { BookOpen, Compass, LogIn, LogOut, Rss, Search, User, Users, X } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { BrandLogo } from '../ui/BrandLogo';

export type NavSection = 'discover' | 'feed' | 'diary' | 'social' | 'lists' | 'profile';

interface NavbarProps {
  activeSection: NavSection;
  onChangeSection: (section: NavSection) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (value: string) => void;
  savedCount: number;
  isFirebaseConfigured: boolean;
  user: FirebaseUser | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Compass }> = [
  { id: 'discover', label: 'Descobrir', icon: Compass },
  { id: 'feed', label: 'Feed', icon: Rss },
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onChangeSection('discover');
    onSearchSubmit(searchQuery);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#262e3d]/80 bg-[#0e1116]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Esquerda: Marca + Navegação */}
        <div className="flex items-center gap-6 lg:gap-8">
          <button
            type="button"
            onClick={() => onChangeSection('discover')}
            className="shrink-0 cursor-pointer focus:outline-none"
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
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#1c222d] text-[#eef2f6]'
                      : 'text-[#9aa5b5] hover:bg-[#151a22] hover:text-[#eef2f6]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${isActive ? 'text-[#10e072]' : 'text-[#697586]'}`}
                  />
                  {label}
                  {id === 'diary' && savedCount > 0 && (
                    <span className="ml-0.5 rounded-full bg-[#10e072]/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#10e072]">
                      {savedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Centro/Direita: Busca rápida */}
        <form
          onSubmit={handleSubmit}
          className="relative flex w-full max-w-md items-center"
          role="search"
        >
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-[#697586]"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (activeSection !== 'discover') {
                onChangeSection('discover');
              }
            }}
            placeholder="Buscar título, autor ou ISBN..."
            aria-label="Buscar livros por título, autor ou ISBN"
            className="h-9.5 w-full rounded-full border border-[#262e3d] bg-[#151a22] pl-9 pr-16 text-sm text-[#eef2f6] placeholder-[#697586] outline-none transition-all focus:border-[#10e072]/70 focus:bg-[#1c222d] focus:ring-2 focus:ring-[#10e072]/15 [&::-webkit-search-cancel-button]:hidden"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#9aa5b5] transition-colors hover:bg-[#262e3d] hover:text-[#eef2f6]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-[#2d3748] bg-[#1c222d] px-1.5 py-0.5 text-[10px] font-medium text-[#697586] sm:inline-block">
              Ctrl K
            </kbd>
          )}
        </form>

        {/* Direita: Avatar (Perfil) + Auth */}
        <div className="flex shrink-0 items-center gap-2">
          {!user && isFirebaseConfigured && (
            <button
              type="button"
              onClick={onSignIn}
              className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#10e072] px-3.5 text-xs font-bold text-[#07120c] transition-colors hover:bg-[#2cf088] sm:inline-flex"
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
                ? 'border-[#10e072] bg-[#10e072]/10'
                : 'border-[#262e3d] bg-[#151a22] hover:border-[#344054] hover:bg-[#1c222d]'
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
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#10e072]/20 text-[11px] font-bold text-[#10e072]">
                {(user.displayName ?? user.email ?? 'U')[0].toUpperCase()}
              </span>
            ) : (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1c222d] text-[#9aa5b5]">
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
              className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#262e3d] bg-[#151a22] text-[#9aa5b5] transition-colors hover:border-[#344054] hover:text-[#eef2f6] sm:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Navegação mobile compacta */}
      <nav
        className="flex items-center justify-around border-t border-[#262e3d]/60 px-2 py-1.5 md:hidden"
        aria-label="Navegação mobile"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeSection(id)}
              className={`inline-flex cursor-pointer flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#10e072]' : 'text-[#9aa5b5]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
