import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  LogIn,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { SocialUserRef, UserProfile } from '../../types/bookbox';

interface SocialViewProps {
  user: User | null;
  profile: UserProfile | null;
  following: SocialUserRef[];
  followers: SocialUserRef[];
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
  const [activeTab, setActiveTab] = useState<'following' | 'followers'>(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<SocialUserRef[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  if (!user) {
    return (
      <section className="mx-auto max-w-2xl">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#263631] bg-[#16211e] px-6 py-16 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#f2b84b]/10 text-[#f2b84b]">
            <Users className="h-7 w-7" />
          </span>
          <h1 className="font-serif-editorial mt-4 text-2xl font-bold text-[#f5f2e9]">
            Encontre pessoas no Bookbox
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#a8b6ae]">
            Entre com sua conta Google para pesquisar leitores pelo @ ou e-mail, visitar perfis e
            seguir quem você curte.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#f2b84b] px-5 py-2.5 text-sm font-bold text-[#1c1405] transition-colors hover:bg-[#ffcd6d]"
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
        className="flex items-center justify-between gap-3 rounded-xl border border-[#263631] bg-[#16211e] p-3 transition-colors hover:border-[#374c44]"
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
              className="h-10 w-10 shrink-0 rounded-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f2b84b]/15 text-sm font-bold text-[#f2b84b]">
              {person.displayName[0]?.toUpperCase() ?? 'L'}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#f5f2e9]">
              {person.displayName}
              {isMe && <span className="ml-1.5 text-[10px] font-normal text-[#7f8f87]">(você)</span>}
            </p>
            <p className="truncate text-xs text-[#7f8f87]">@{person.username}</p>
          </div>
        </button>

        {!isMe && (
          <button
            type="button"
            onClick={() => (followed ? void onUnfollow(person.uid) : void onFollow(person))}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              followed
                ? 'border border-[#f2b84b]/50 bg-[#f2b84b]/15 text-[#f2b84b] hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300'
                : 'bg-[#f2b84b] text-[#1c1405] hover:bg-[#ffcd6d]'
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
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#a8b6ae] transition-colors hover:text-[#f5f2e9]"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </button>
      )}
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 border-b border-[#263631] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f2b84b]">
            <Users className="h-3.5 w-3.5" />
            Comunidade
          </p>
          <h1 className="font-serif-editorial text-2xl font-bold text-balance text-[#f5f2e9] sm:text-[2rem] sm:leading-tight">
            Pessoas
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#a8b6ae]">
            Pesquise leitores pelo @ ou e-mail e gerencie quem você segue.
          </p>
        </div>
        {profile?.username && (
          <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-[#263631] bg-[#16211e] px-3 py-1 text-xs text-[#a8b6ae]">
            Seu @: <strong className="text-[#f2b84b]">@{profile.username}</strong>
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
      <div className="space-y-3 rounded-2xl border border-[#263631] bg-[#16211e] p-4 sm:p-5">
        <form onSubmit={(e) => void handleSearch(e)} action="." className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f8f87]" />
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
              placeholder="Pesquisar pessoa por @usuario ou e-mail..."
              className="h-10.5 w-full rounded-xl border border-[#263631] bg-[#0f1715] pl-10 pr-4 text-base text-[#f5f2e9] placeholder-[#7f8f87] outline-none transition-colors focus:border-[#f2b84b] sm:h-10 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
          <button
            type="submit"
            disabled={!searchTerm.trim() || isSearching}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#f2b84b] px-5 text-sm font-bold text-[#1c1405] transition-colors hover:bg-[#ffcd6d] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            {isSearching ? 'Buscando...' : 'Pesquisar'}
          </button>
        </form>

        {searchError && <p className="text-xs text-rose-300">{searchError}</p>}

        {searchResults !== null && (
          <div className="pt-1">
            {searchResults.length === 0 ? (
              <p className="text-xs text-[#7f8f87]">
                Nenhum usuário encontrado. Lembre a pessoa de entrar no Bookbox ao menos uma vez.
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#7f8f87]">
                  Resultados ({searchResults.length}) · clique para ver o perfil
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {searchResults.map(renderPersonCard)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Abas Seguindo / Seguidores */}
      <div className="flex items-center gap-2 border-b border-[#263631]">
        {(
          [
            { id: 'following', label: `Seguindo (${following.length})` },
            { id: 'followers', label: `Seguidores (${followers.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`cursor-pointer border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'border-[#f2b84b] text-[#f5f2e9]'
                : 'border-transparent text-[#a8b6ae] hover:text-[#f5f2e9]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Listas */}
      <div>
        {isLoadingSocial ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="skeleton-shimmer h-16 rounded-xl border border-[#263631]" />
            ))}
          </div>
        ) : (activeTab === 'following' ? following : followers).length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#263631] bg-[#16211e]/50 py-12 text-center text-xs text-[#7f8f87]">
            {activeTab === 'following'
              ? 'Você ainda não segue ninguém.'
              : 'Você ainda não tem seguidores.'}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(activeTab === 'following' ? following : followers).map(renderPersonCard)}
          </div>
        )}
      </div>
    </section>
  );
}
