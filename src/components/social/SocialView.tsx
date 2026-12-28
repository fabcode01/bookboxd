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
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#262e3d] bg-[#151a22] px-6 py-16 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#6366f1]/10 text-[#6366f1]">
            <Users className="h-7 w-7" />
          </span>
          <h1 className="font-serif-editorial mt-4 text-2xl font-bold text-[#eef2f6]">
            Encontre pessoas no Bookbox
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#9aa5b5]">
            Entre com sua conta Google para pesquisar leitores pelo @ ou e-mail, visitar perfis e
            seguir quem você curte.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#6366f1] px-5 py-2.5 text-sm font-bold text-[#ffffff] transition-colors hover:bg-[#818cf8]"
          >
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
        className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-[#121619] p-3.5 transition-colors hover:border-white/15"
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
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#6366f1]/15 text-sm font-bold text-[#6366f1]">
              {person.displayName[0]?.toUpperCase() ?? 'L'}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#eef2f6]">
              {person.displayName}
              {isMe && <span className="ml-1.5 text-[10px] font-normal text-[#667384]">(você)</span>}
            </p>
            <p className="truncate text-xs text-[#667384]">@{person.username}</p>
          </div>
        </button>

        {!isMe && (
          <button
            type="button"
            onClick={() => (followed ? void onUnfollow(person.uid) : void onFollow(person))}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
              followed
                ? 'border border-white/15 bg-[#171d22] text-[#98a4b3] hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300'
                : 'border border-[#6366f1]/40 bg-[#6366f1]/15 text-[#6366f1] hover:bg-[#6366f1] hover:text-[#ffffff]'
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
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#9aa5b5] transition-colors hover:text-[#eef2f6]"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </button>
      )}
      {/* Cabeçalho */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#eef2f6] sm:text-3xl">
            Pessoas
          </h1>
          <p className="mt-0.5 text-sm text-[#98a4b3]">Conecte-se com outros leitores.</p>
        </div>
        {profile?.username && (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#121619] px-3 py-1 text-xs text-[#98a4b3]">
            Seu @: <strong className="text-[#6366f1]">@{profile.username}</strong>
          </span>
        )}
      </div>

      {socialError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{socialError}</span>
        </div>
      )}

      {/* Busca de pessoas */}
      <div className="space-y-3">
        <form onSubmit={(e) => void handleSearch(e)} action="." className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667384]" />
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
              className="h-11.5 w-full rounded-2xl border border-white/[0.08] bg-[#121619] pl-11 pr-4 text-base text-[#eef2f6] placeholder-[#667384] outline-none transition-colors focus:border-[#6366f1]/70 sm:h-11 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
          <button
            type="submit"
            disabled={!searchTerm.trim() || isSearching}
            className="inline-flex h-11.5 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#6366f1] px-5 text-sm font-bold text-[#ffffff] transition-colors hover:bg-[#818cf8] disabled:cursor-not-allowed disabled:opacity-50 sm:h-11"
          >
            {isSearching ? 'Buscando...' : 'Buscar'}
          </button>
        </form>

        {searchError && <p className="text-xs text-rose-300">{searchError}</p>}

        {searchResults !== null && (
          <div className="space-y-2 pt-1">
            {searchResults.length === 0 ? (
              <p className="text-xs text-[#667384]">
                Nenhum usuário encontrado. Lembre a pessoa de entrar no Bookboxd ao menos uma vez.
              </p>
            ) : (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#667384]">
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
              className={`shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-[#6366f1] text-[#ffffff] shadow-[0_0_20px_-6px_rgba(99,102,241,0.6)]'
                  : 'border border-white/[0.08] bg-[#121619] text-[#98a4b3] hover:border-white/15 hover:text-[#eef2f6]'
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
              <div key={i} className="skeleton-shimmer h-18 rounded-2xl border border-white/[0.06]" />
            ))}
          </div>
        ) : activeTab === 'suggestions' ? (
          (() => {
            const fallback = followers.filter((f) => !isFollowing(f.uid));
            const list = suggestedReaders.length > 0 ? suggestedReaders : fallback;
            return list.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#121619]/60 py-12 text-center text-xs text-[#667384]">
                Nenhum leitor novo para sugerir no momento. Pesquise pelo @ ou e-mail acima.
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">{list.map(renderPersonCard)}</div>
            );
          })()
        ) : (activeTab === 'following' ? following : followers).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#121619]/60 py-12 text-center text-xs text-[#667384]">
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
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-bold text-[#eef2f6]">
            <Crown className="h-4 w-4 text-[#f5b942]" />
            Top leitores da semana
          </span>
          {topReaders.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllTopReaders((v) => !v)}
              className="cursor-pointer text-xs font-semibold text-[#6366f1] hover:underline"
            >
              {showAllTopReaders ? 'Mostrar menos' : 'Ver todos →'}
            </button>
          )}
        </div>

        {topReaders.length > 0 && (
          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-[#121619]">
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
                        idx === 0 ? 'text-[#f5b942]' : 'text-[#667384]'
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
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6366f1]/15 text-xs font-bold text-[#6366f1]">
                        {reader.displayName[0]?.toUpperCase() ?? 'L'}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#eef2f6]">
                        {reader.displayName}
                      </p>
                      <p className="text-[11px] text-[#667384]">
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
                          ? 'border border-white/15 bg-[#171d22] text-[#98a4b3]'
                          : 'border border-[#6366f1]/40 bg-[#6366f1]/15 text-[#6366f1] hover:bg-[#6366f1] hover:text-white'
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
