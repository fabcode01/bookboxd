import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Crown,
  LogIn,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { SocialUserRef, UserProfile } from '../../types/bookbox';

interface TopReader extends SocialUserRef {
  booksReadCount: number;
}

interface SocialViewProps {
  user: User | null;
  profile: UserProfile | null;
  following: SocialUserRef[];
  followers: SocialUserRef[];
  suggestedReaders?: SocialUserRef[];
  topReaders?: TopReader[];
  isLoadingSocial: boolean;
  socialError: string | null;
  initialTab?: 'following' | 'followers';
  onSearchUsers: (query: string) => Promise<SocialUserRef[]>;
  onFollow: (target: SocialUserRef) => Promise<void>;
  onUnfollow: (targetUid: string) => Promise<void>;
  isFollowing: (uid: string) => boolean;
  onOpenUserProfile: (target: SocialUserRef) => void;
  onBack?: () => void;
  onSignIn: () => void;
}

export function SocialView({
  user,
  profile,
  following,
  followers,
  suggestedReaders = [],
  topReaders = [],
  isLoadingSocial,
  socialError,
  initialTab = 'following',
  onSearchUsers,
  onFollow,
  onUnfollow,
  isFollowing,
  onOpenUserProfile,
  onBack,
  onSignIn,
}: SocialViewProps) {
  const [activeTab, setActiveTab] = useState<'suggestions' | 'following' | 'followers'>(
    initialTab === 'followers' ? 'followers' : 'following'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<SocialUserRef[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showAllTopReaders, setShowAllTopReaders] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  if (!user) {
    return (
      <section className="mx-auto max-w-2xl">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-16 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent-ink">
            <Users className="h-5.5 w-5.5" />
          </span>
          <p className="mt-4 eyebrow">Comunidade</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink sm:text-3xl">
            Encontre pessoas no Bookboxd
          </h1>
          <p className="mt-2 max-w-md text-sm text-ink-soft">
            Entre com sua conta Google para pesquisar leitores pelo @ ou e-mail, visitar perfis e
            seguir quem você curte.
          </p>
          <button type="button" onClick={onSignIn} className="btn btn-primary mt-6 h-10 px-4">
            <LogIn className="h-4 w-4" />
            Entrar com Google
          </button>
        </div>
      </section>
    );
  }

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchTerm.trim();
    searchInputRef.current?.blur();
    if (!cleaned || isSearching) return;

    setIsSearching(true);
    setSearchError(null);
    try {
      const results = await onSearchUsers(cleaned);
      setSearchResults(results);
    } catch (err) {
      console.error('Erro ao pesquisar pessoas:', err);
      setSearchError('Não foi possível pesquisar pessoas agora.');
    } finally {
      setIsSearching(false);
    }
  };

  const renderPersonCard = (person: SocialUserRef) => {
    const isMe = person.uid === user.uid;
    const followed = isFollowing(person.uid);

    return (
      <div
        key={person.uid}
        className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3.5 transition-colors hover:border-line-strong"
      >
        <button
          type="button"
          onClick={() => onOpenUserProfile(person)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
        >
          {person.avatarUrl ? (
            <img
              src={person.avatarUrl}
              alt={person.displayName}
              className="h-11 w-11 shrink-0 rounded-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm font-bold text-accent-ink">
              {person.displayName[0]?.toUpperCase() ?? 'L'}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">
              {person.displayName}
              {isMe && <span className="ml-1.5 text-[10px] font-normal text-ink-faint">(você)</span>}
            </p>
            <p className="truncate text-xs text-ink-faint">@{person.username}</p>
          </div>
        </button>

        {!isMe && (
          <button
            type="button"
            onClick={() => (followed ? void onUnfollow(person.uid) : void onFollow(person))}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
              followed
                ? 'border border-line bg-surface-2 text-ink-soft hover:border-danger/50 hover:bg-danger/10 hover:text-danger'
                : 'border border-accent/40 bg-accent/15 text-accent-ink hover:bg-accent hover:text-white'
            }`}
          >
            {followed ? (
              <>
                <UserCheck className="h-3.5 w-3.5" />
                Seguindo
              </>
            ) : (
              <>
                <UserPlus className="h-3.5 w-3.5" />
                Seguir
              </>
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-soft transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </button>
      )}
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Comunidade</p>
          <h1 className="mt-1 text-[2rem] font-semibold leading-none text-ink sm:text-[2.5rem]">
            Pessoas
          </h1>
          <p className="mt-2 text-sm text-ink-soft">Conecte-se com outros leitores.</p>
        </div>
        {profile?.username && (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink-soft">
            Seu @: <strong className="text-accent-ink">@{profile.username}</strong>
          </span>
        )}
      </header>

      {socialError && (
        <div className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          <span>{socialError}</span>
        </div>
      )}

      {/* Busca de pessoas */}
      <div className="space-y-3">
        <form onSubmit={(e) => void handleSearch(e)} action="." className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              ref={searchInputRef}
              type="search"
              enterKeyHint="search"
              inputMode="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!e.target.value.trim()) setSearchResults(null);
              }}
              placeholder="Buscar pessoas..."
              className="input-field h-11 rounded-xl pl-10 pr-4 [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
          <button
            type="submit"
            disabled={!searchTerm.trim() || isSearching}
            className="btn btn-primary h-11 shrink-0 px-5"
          >
            {isSearching ? 'Buscando...' : 'Buscar'}
          </button>
        </form>

        {searchError && <p className="text-xs text-danger">{searchError}</p>}

        {searchResults !== null && (
          <div className="space-y-2 pt-1">
            {searchResults.length === 0 ? (
              <p className="text-xs text-ink-faint">
                Nenhum usuário encontrado. Lembre a pessoa de entrar no Bookboxd ao menos uma vez.
              </p>
            ) : (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wider text-ink-faint">
                  Resultados ({searchResults.length}) · clique para ver o perfil
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {searchResults.map(renderPersonCard)}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Pílulas Sugestões / Seguindo / Seguidores */}
      <div className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0">
        {(
          [
            { id: 'suggestions', label: 'Sugestões' },
            { id: 'following', label: `Seguindo (${following.length})` },
            { id: 'followers', label: `Seguidores (${followers.length})` },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={isActive}
              className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                isActive
                  ? 'border-accent bg-accent text-accent-fg'
                  : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Listas */}
      <div>
        {isLoadingSocial ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="skeleton-shimmer h-18 rounded-2xl border border-line" />
            ))}
          </div>
        ) : activeTab === 'suggestions' ? (
          (() => {
            const fallback = followers.filter((f) => !isFollowing(f.uid));
            const list = suggestedReaders.length > 0 ? suggestedReaders : fallback;
            return list.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-surface/60 py-12 text-center text-xs text-ink-faint">
                Nenhum leitor novo para sugerir no momento. Pesquise pelo @ ou e-mail acima.
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">{list.map(renderPersonCard)}</div>
            );
          })()
        ) : (activeTab === 'following' ? following : followers).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface/60 py-12 text-center text-xs text-ink-faint">
            {activeTab === 'following'
              ? 'Você ainda não segue ninguém.'
              : 'Você ainda não tem seguidores.'}
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(activeTab === 'following' ? following : followers).map(renderPersonCard)}
          </div>
        )}
      </div>

      {/* Ranking Top leitores da semana */}
      <div className="space-y-3 pt-2">
        <div className="flex items-baseline justify-between">
          <h2 className="flex items-center gap-2 font-serif-editorial text-xl font-semibold text-ink">
            <Crown className="h-4 w-4 text-gold" />
            Top leitores da semana
          </h2>
          {topReaders.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllTopReaders((v) => !v)}
              className="cursor-pointer text-xs font-semibold text-accent-ink hover:underline"
            >
              {showAllTopReaders ? 'Mostrar menos' : 'Ver todos →'}
            </button>
          )}
        </div>

        {topReaders.length > 0 && (
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {(showAllTopReaders ? topReaders : topReaders.slice(0, 3)).map((reader, idx) => {
              const isMe = reader.uid === user.uid;
              const followed = isFollowing(reader.uid);
              return (
                <div
                  key={`top-${reader.uid}`}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(reader)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                  >
                    <span
                      className={`w-5 text-center text-xs font-bold tabular-nums ${
                        idx === 0 ? 'text-gold' : 'text-ink-faint'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    {reader.avatarUrl ? (
                      <img
                        src={reader.avatarUrl}
                        alt={reader.displayName}
                        className="h-9 w-9 shrink-0 rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent-ink">
                        {reader.displayName[0]?.toUpperCase() ?? 'L'}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {reader.displayName}
                      </p>
                      <p className="text-[11px] text-ink-faint">
                        @{reader.username} · {reader.booksReadCount}{' '}
                        {reader.booksReadCount === 1 ? 'livro lido' : 'livros lidos'}
                      </p>
                    </div>
                  </button>

                  {!isMe && (
                    <button
                      type="button"
                      onClick={() =>
                        followed ? void onUnfollow(reader.uid) : void onFollow(reader)
                      }
                      className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                        followed
                          ? 'border border-line bg-surface-2 text-ink-soft'
                          : 'border border-accent/40 bg-accent/15 text-accent-ink hover:bg-accent hover:text-white'
                      }`}
                    >
                      {followed ? 'Seguindo' : 'Seguir'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
