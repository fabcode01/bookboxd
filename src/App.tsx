import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Cloud,
  Heart,
  LogIn,
  LogOut,
  Plus,
  ShieldCheck,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { Navbar, type NavSection } from './components/layout/Navbar';
import { BookDetailModal } from './components/books/BookDetailModal';
import { ReadBooksView } from './components/books/ReadBooksView';
import { ShelfBooksView } from './components/books/ShelfBooksView';
import { DiscoverView } from './components/discover/DiscoverView';
import { DiaryView } from './components/diary/DiaryView';
import { FeedView } from './components/social/FeedView';
import { SocialView } from './components/social/SocialView';
import { UserProfileView } from './components/social/UserProfileView';
import { ChallengesView } from './components/challenges/ChallengesView';
import { ChallengeDetailModal } from './components/challenges/ChallengeDetailModal';
import { CreateChallengeModal } from './components/challenges/CreateChallengeModal';
import { useDebounce } from './hooks/useDebounce';
import { useAuth } from './hooks/useAuth';
import { useLibrary } from './hooks/useLibrary';
import { useSocial } from './hooks/useSocial';
import { useChallenges } from './hooks/useChallenges';
import { isFirebaseConfigured } from './services/firebase';
import { fetchBookById } from './services/googleBooks';
import { isAdminUser } from './utils/admin';
import type { Book, ReadingChallenge, SocialUserRef } from './types/bookbox';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('discover');
  const [searchQuery, setSearchQuery] = useState('');
  const [immediateQuery, setImmediateQuery] = useState<string | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [viewedUser, setViewedUser] = useState<SocialUserRef | null>(null);
  const [socialInitialTab, setSocialInitialTab] = useState<'following' | 'followers'>('following');
  const [socialReturnSection, setSocialReturnSection] = useState<NavSection>('feed');
  const [selectedChallengeId, setSelectedChallengeId] = useState<string | null>(null);
  const [sharedChallengeFallback, setSharedChallengeFallback] =
    useState<ReadingChallenge | null>(null);
  const [isCreateChallengeOpen, setIsCreateChallengeOpen] = useState(false);
  const [editingChallenge, setEditingChallenge] = useState<ReadingChallenge | null>(null);
  const [profileTab, setProfileTab] = useState<
    'overview' | 'reading' | 'want_to_read' | 'challenges'
  >('overview');

  const debouncedQuery = useDebounce(searchQuery, 420);
  const effectiveSearchQuery = immediateQuery ?? debouncedQuery;

  const { user, profile, authError, signInWithGoogle, logout, clearAuthError } = useAuth();
  const isAdmin = isAdminUser(user);
  const {
    userBooks,
    logs,
    stats,
    isCloud,
    syncError,
    setBookStatus,
    markBookRead,
    unmarkBookRead,
    removeFromShelf,
    toggleFavorite,
    setBookRating,
    addLog,
    updateLog,
    deleteLog,
  } = useLibrary(user);
  const {
    following,
    followers,
    feedLogs,
    isLoadingSocial,
    isLoadingFeed,
    socialError,
    searchUsers,
    followUser,
    unfollowUser,
    isFollowing,
  } = useSocial(user, profile);
  const {
    allChallenges,
    userChallenges,
    inProgressEntries,
    completedEntries,
    isLoadingChallenges,
    challengeError,
    currentUid,
    getChallengeStats,
    isBookCompletedInChallenge,
    joinChallenge,
    leaveChallenge,
    toggleChallengeBook,
    createChallenge,
    updateChallenge,
    deleteChallenge,
    fetchChallengeById,
    clearChallengeError,
  } = useChallenges(user, profile, userBooks);

  // Abre desafio compartilhado via link (?challenge=<id>) ou livro (?book=<id>)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedChallengeId = params.get('challenge');
    const sharedBookId = params.get('book');

    let cancelled = false;

    if (sharedChallengeId) {
      setActiveSection('challenges');
      void fetchChallengeById(sharedChallengeId).then((found) => {
        if (cancelled || !found) return;
        setSharedChallengeFallback(found);
        setSelectedChallengeId(found.id);
      });
    } else if (sharedBookId) {
      void fetchBookById(sharedBookId).then((found) => {
        if (cancelled || !found) return;
        setSelectedBook(found);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [fetchChallengeById]);

  const closeBookModal = () => {
    setSelectedBook(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('book')) {
      url.searchParams.delete('book');
      window.history.replaceState({}, '', url.pathname + (url.search || '') + url.hash);
    }
  };

  const activeChallenge =
    (selectedChallengeId
      ? allChallenges.find((c) => c.id === selectedChallengeId) ??
        (sharedChallengeFallback?.id === selectedChallengeId ? sharedChallengeFallback : null)
      : null);

  const openChallengeModal = (challenge: ReadingChallenge) => {
    setSharedChallengeFallback(challenge);
    setSelectedChallengeId(challenge.id);
  };

  const closeChallengeModal = () => {
    setSelectedChallengeId(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('challenge')) {
      url.searchParams.delete('challenge');
      window.history.replaceState({}, '', url.pathname + (url.search || '') + url.hash);
    }
  };

  const openSocialTab = (tab: 'following' | 'followers', from: NavSection = activeSection) => {
    setViewedUser(null);
    setSocialReturnSection(from === 'social' ? 'feed' : from);
    setSocialInitialTab(tab);
    setActiveSection('social');
  };

  const openUserProfile = (target: SocialUserRef) => {
    if (target.uid === user?.uid) {
      setViewedUser(null);
      setActiveSection('profile');
      return;
    }
    setViewedUser(target);
    setActiveSection('social');
  };

  const handleToggleChallengeBook = async (challenge: ReadingChallenge, bookId: string) => {
    const book = challenge.books.find((b) => b.bookId === bookId);
    const wasCompleted = book ? isBookCompletedInChallenge(challenge, book) : false;
    await toggleChallengeBook(challenge, bookId);
    if (!book) return;

    const norm = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');

    if (!wasCompleted) {
      const targetNorm = norm(book.title);
      const alreadyRead = Object.values(userBooks).some(
        (ub) =>
          ub.status === 'read' &&
          (ub.bookId === book.bookId || norm(ub.bookSnapshot.title) === targetNorm)
      );
      if (!alreadyRead) {
        markBookRead({
          id: book.bookId,
          title: book.title,
          authors: book.authors,
          publishedYear: book.publishedYear,
          pageCount: book.pageCount,
          categories: [challenge.category],
          description: '',
          thumbnail: book.coverUrl,
          coverLarge: book.coverUrl,
          source: book.bookId.startsWith('ol_') ? 'open_library' : 'google_books',
        });
      }
    } else {
      unmarkBookRead(book.bookId);
    }
  };

  // Estatísticas do perfil incluindo livros já concluídos em desafios (sem duplicar)
  const profileStats = useMemo(() => {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');

    const readItems = Object.values(userBooks).filter((b) => b.status === 'read');
    const seenIds = new Set(readItems.map((b) => b.bookId));
    const seenTitles = new Set(readItems.map((b) => norm(b.bookSnapshot.title)));
    const currentYear = String(new Date().getFullYear());

    let extraRead = 0;
    let extraPages = 0;

    for (const progress of Object.values(userChallenges)) {
      const challenge = allChallenges.find((c) => c.id === progress.challengeId);
      if (!challenge) continue;
      const isUpdatedThisYear = progress.updatedAt.startsWith(currentYear);

      for (const completedId of progress.completedBookIds) {
        const chBook = challenge.books.find((b) => b.bookId === completedId);
        if (!chBook) continue;
        const normTitle = norm(chBook.title);
        if (seenIds.has(chBook.bookId) || seenTitles.has(normTitle)) continue;

        seenIds.add(chBook.bookId);
        seenTitles.add(normTitle);
        extraRead += 1;
        if (isUpdatedThisYear) {
          extraPages += chBook.pageCount ?? 0;
        }
      }
    }

    return {
      totalRead: stats.totalRead + extraRead,
      pagesReadThisYear: stats.pagesReadThisYear + extraPages,
      averageRating: stats.averageRating,
    };
  }, [stats, userBooks, userChallenges, allChallenges]);

  const activeBannerError = authError ?? syncError;

  const favoriteBooks = Object.values(userBooks).filter((b) => b.isFavorite);
  const readingBooks = Object.values(userBooks)
    .filter((b) => b.status === 'reading')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const wantToReadBooks = Object.values(userBooks)
    .filter((b) => b.status === 'want_to_read')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        activeSection={activeSection}
        onChangeSection={(section) => {
          setViewedUser(null);
          setActiveSection(section);
        }}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setImmediateQuery(val === '' ? '' : null);
        }}
        onSearchSubmit={(val) => {
          setSearchQuery(val);
          setImmediateQuery(val);
          setActiveSection('discover');
        }}
        savedCount={logs.length}
        isFirebaseConfigured={isFirebaseConfigured}
        isAdmin={isAdmin}
        user={user}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void logout()}
      />

      {activeBannerError && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3.5 text-[13px] text-rose-200">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              {activeBannerError}
            </span>
            {authError && (
              <button
                type="button"
                onClick={clearAuthError}
                className="cursor-pointer rounded p-1 text-rose-300 hover:bg-rose-500/20"
                aria-label="Fechar aviso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pt-9 md:pb-20 lg:px-8">
        {activeSection === 'discover' && (
          <DiscoverView
            searchQuery={effectiveSearchQuery}
            userBooks={userBooks}
            onSelectBook={setSelectedBook}
            onSetStatus={setBookStatus}
          />
        )}

        {activeSection === 'feed' && (
          <FeedView
            user={user}
            profile={profile}
            followingCount={following.length}
            feedLogs={feedLogs}
            isLoadingFeed={isLoadingFeed}
            socialError={socialError}
            onOpenUserProfile={openUserProfile}
            onFindPeople={() => openSocialTab('following')}
            onSignIn={() => void signInWithGoogle()}
          />
        )}

        {activeSection === 'diary' && (
          <DiaryView
            logs={logs}
            user={user}
            profile={profile}
            onExplore={() => setActiveSection('discover')}
            onUpdateLog={updateLog}
            onDeleteLog={deleteLog}
          />
        )}

        {activeSection === 'read_books' && (
          <ReadBooksView
            userBooks={userBooks}
            logs={logs}
            userChallenges={userChallenges}
            allChallenges={allChallenges}
            averageRating={profileStats.averageRating}
            onBack={() => setActiveSection('profile')}
            onExplore={() => setActiveSection('discover')}
            onSetRating={setBookRating}
            onToggleFavorite={toggleFavorite}
            onCreateLog={addLog}
            onUpdateLog={updateLog}
            onDeleteLog={deleteLog}
            onUnmarkRead={unmarkBookRead}
            onUncheckChallengeBook={toggleChallengeBook}
          />
        )}

        {(activeSection === 'reading_books' || activeSection === 'want_to_read_books') && (
          <ShelfBooksView
            shelfStatus={activeSection === 'reading_books' ? 'reading' : 'want_to_read'}
            userBooks={userBooks}
            onBack={() => {
              setProfileTab(activeSection === 'reading_books' ? 'reading' : 'want_to_read');
              setActiveSection('profile');
            }}
            onExplore={() => setActiveSection('discover')}
            onSelectBook={setSelectedBook}
            onSetStatus={setBookStatus}
            onToggleFavorite={toggleFavorite}
            onRemoveFromShelf={removeFromShelf}
          />
        )}

        {activeSection === 'challenges' && (
          <ChallengesView
            allChallenges={allChallenges}
            currentUid={currentUid}
            inProgressCount={inProgressEntries.length}
            completedCount={completedEntries.length}
            isLoading={isLoadingChallenges}
            error={challengeError}
            onClearError={clearChallengeError}
            getChallengeStats={getChallengeStats}
            onSelectChallenge={openChallengeModal}
            onOpenCreate={() => {
              setEditingChallenge(null);
              setIsCreateChallengeOpen(true);
            }}
          />
        )}

        {activeSection === 'social' &&
          (viewedUser ? (
            <UserProfileView
              target={viewedUser}
              currentUser={user}
              currentProfile={profile}
              isFollowing={isFollowing(viewedUser.uid)}
              onBack={() => setViewedUser(null)}
              onFollow={followUser}
              onUnfollow={unfollowUser}
              onOpenUser={openUserProfile}
            />
          ) : (
            <SocialView
              key={socialInitialTab}
              user={user}
              profile={profile}
              following={following}
              followers={followers}
              isLoadingSocial={isLoadingSocial}
              socialError={socialError}
              initialTab={socialInitialTab}
              onSearchUsers={searchUsers}
              onFollow={followUser}
              onUnfollow={unfollowUser}
              isFollowing={isFollowing}
              onOpenUserProfile={openUserProfile}
              onBack={() => setActiveSection(socialReturnSection)}
              onSignIn={() => void signInWithGoogle()}
            />
          ))}

        {activeSection === 'lists' && (
          <section className="mx-auto max-w-5xl">
            <div className="mb-7 flex flex-col gap-4 border-b border-[#263631] pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f2b84b]">
                  <Bookmark className="h-3.5 w-3.5" />
                  Suas coleções
                </p>
                <h1 className="font-serif-editorial text-2xl font-bold text-balance text-[#f5f2e9] sm:text-[2rem] sm:leading-tight">
                  Listas personalizadas
                </h1>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#a8b6ae]">
                  Coleções temáticas prontas para conectar ao Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('discover')}
                className="inline-flex w-fit shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#263631] bg-[#16211e] px-4 py-2 text-xs font-semibold text-[#f5f2e9] transition-colors hover:border-[#f2b84b]/60 hover:text-[#f2b84b]"
              >
                <Plus className="h-4 w-4" />
                Nova lista (em breve)
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  title: 'Ficção científica essencial',
                  count: 12,
                  desc: 'Clássicos e obras modernas que definem o gênero.',
                },
                {
                  title: 'Lidos em 2026',
                  count: profileStats.totalRead,
                  desc: 'Todos os livros finalizados ao longo do ano.',
                },
                {
                  title: 'Quero ler',
                  count: wantToReadBooks.length,
                  desc: 'Próximas leituras salvas na sua estante rápida.',
                },
              ].map((list) => (
                <div
                  key={list.title}
                  className="rounded-2xl border border-[#263631] bg-[#16211e] p-5 shadow-[0_18px_40px_-32px_rgba(0,0,0,0.9)] transition-colors hover:border-[#374c44]"
                >
                  <div className="mb-4 flex h-24 items-end gap-1.5 rounded-xl border border-[#263631]/70 bg-[#0f1715] p-2.5">
                    {[0, 1, 2, 3].map((slot) => (
                      <div
                        key={slot}
                        className="h-full flex-1 rounded-md border border-[#263631] bg-gradient-to-br from-[#1d2a26] to-[#111a17]"
                      />
                    ))}
                  </div>
                  <h2 className="font-serif-editorial text-lg font-semibold text-[#f5f2e9]">
                    {list.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#a8b6ae]">{list.desc}</p>
                  <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider tabular-nums text-[#7f8f87]">
                    {list.count} {list.count === 1 ? 'livro' : 'livros'}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'profile' && (
          <section className="mx-auto max-w-4xl space-y-6 sm:space-y-8">
            <div className="rounded-3xl border border-[#263631] bg-[#16211e] p-5 shadow-[0_30px_70px_-46px_rgba(0,0,0,0.95)] sm:p-7">
              {/* Linha superior: Identidade + Seguidores/Seguindo separados no topo */}
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName ?? 'Avatar'}
                      className="h-14 w-14 shrink-0 rounded-full border border-[#f2b84b]/40 object-cover sm:h-16 sm:w-16"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#f2b84b]/40 bg-[#f2b84b]/10 text-xl font-bold text-[#f2b84b] sm:h-16 sm:w-16">
                      {(user?.displayName ?? 'B')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-serif-editorial truncate text-xl font-bold text-[#f5f2e9] sm:text-2xl">
                        {user ? user.displayName ?? 'Leitor' : 'Leitor (Visitante)'}
                      </h1>
                      {isAdmin && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#ffc65c]/40 bg-[#ffc65c]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#ffc65c]">
                          <ShieldCheck className="h-3 w-3" />
                          Admin
                        </span>
                      )}
                      {isCloud && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#f2b84b]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#f2b84b]">
                          <Cloud className="h-3 w-3" />
                          Sincronizado
                        </span>
                      )}
                    </div>
                    <p className="mt-1 break-words text-xs leading-relaxed text-[#a8b6ae]">
                      {user
                        ? `@${profile?.username ?? user.email?.split('@')[0] ?? 'leitor'} · ${user.email}`
                        : 'Entre com sua conta Google para salvar livros, notas e resenhas na nuvem.'}
                    </p>
                    <div className="mt-3">
                      {user ? (
                        <button
                          type="button"
                          onClick={() => void logout()}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#263631] bg-[#1d2a26] px-3 py-1.5 text-xs font-semibold text-[#cbd6cf] transition-colors hover:border-[#374c44] hover:text-[#f5f2e9]"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Sair da conta
                        </button>
                      ) : (
                        isFirebaseConfigured && (
                          <button
                            type="button"
                            onClick={() => void signInWithGoogle()}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#f2b84b] px-4 py-1.5 text-xs font-bold text-[#1c1405] transition-colors hover:bg-[#ffcd6d]"
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            Entrar com Google
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>

                {/* Seguidores e Seguindo separados no topo */}
                <div className="flex w-full items-center justify-around gap-2 rounded-xl border border-[#263631] bg-[#0f1715]/70 px-2 py-1.5 sm:w-auto sm:justify-start sm:self-start">
                  <button
                    type="button"
                    onClick={() => openSocialTab('followers')}
                    className="flex flex-1 cursor-pointer items-baseline justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors hover:bg-[#1d2a26] sm:flex-initial"
                  >
                    <span className="text-sm font-bold tabular-nums text-[#f5f2e9]">
                      {followers.length}
                    </span>
                    <span className="text-xs text-[#a8b6ae]">Seguidores</span>
                  </button>
                  <span className="h-4 w-px bg-[#263631]" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => openSocialTab('following')}
                    className="flex flex-1 cursor-pointer items-baseline justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors hover:bg-[#1d2a26] sm:flex-initial"
                  >
                    <span className="text-sm font-bold tabular-nums text-[#f5f2e9]">
                      {following.length}
                    </span>
                    <span className="text-xs text-[#a8b6ae]">Seguindo</span>
                  </button>
                </div>
              </div>

              {/* Estatísticas de leitura separadas abaixo */}
              <div className="mt-6 grid max-w-md grid-cols-3 gap-2 rounded-2xl border border-[#263631]/70 bg-[#0f1715]/50 p-2 text-center sm:max-w-lg sm:gap-3 sm:p-3 sm:text-left">
                <button
                  type="button"
                  onClick={() => setActiveSection('read_books')}
                  className="group cursor-pointer rounded-xl px-2 py-2 transition-colors hover:bg-[#1d2a26]"
                  title="Ver e editar livros lidos"
                >
                  <p className="font-serif-editorial text-2xl font-bold tabular-nums text-[#f5f2e9] transition-colors group-hover:text-[#f2b84b]">
                    {profileStats.totalRead}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-[#7f8f87] group-hover:text-[#f2b84b]/90">
                    Lidos →
                  </p>
                </button>
                <div className="px-2 py-2">
                  <p className="font-serif-editorial text-2xl font-bold tabular-nums text-[#f5f2e9]">
                    {profileStats.pagesReadThisYear.toLocaleString('pt-BR')}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-[#7f8f87]">
                    Págs {new Date().getFullYear()}
                  </p>
                </div>
                <div className="px-2 py-2">
                  <p className="inline-flex items-center gap-1 font-serif-editorial text-2xl font-bold tabular-nums text-[#ffc65c]">
                    <Star className="h-4 w-4 fill-[#ffc65c]" />
                    {profileStats.averageRating > 0 ? profileStats.averageRating.toFixed(1) : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-[#7f8f87]">
                    Média
                  </p>
                </div>
              </div>
            </div>

            {/* Abas do Perfil */}
            <div className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-1 overflow-x-auto border-b border-[#263631] px-4 sm:mx-0 sm:gap-2 sm:px-0">
              <button
                type="button"
                onClick={() => setProfileTab('overview')}
                className={`shrink-0 cursor-pointer border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'overview'
                    ? 'border-[#f2b84b] text-[#f5f2e9]'
                    : 'border-transparent text-[#a8b6ae] hover:text-[#f5f2e9]'
                }`}
              >
                Favoritos
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('reading')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'reading'
                    ? 'border-[#ffc65c] text-[#f5f2e9]'
                    : 'border-transparent text-[#a8b6ae] hover:text-[#f5f2e9]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-[#ffc65c]" />
                Lendo agora ({readingBooks.length})
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('want_to_read')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'want_to_read'
                    ? 'border-[#f2b84b] text-[#f5f2e9]'
                    : 'border-transparent text-[#a8b6ae] hover:text-[#f5f2e9]'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5 text-[#a8b6ae]" />
                Quero ler ({wantToReadBooks.length})
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('challenges')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'challenges'
                    ? 'border-[#f2b84b] text-[#f5f2e9]'
                    : 'border-transparent text-[#a8b6ae] hover:text-[#f5f2e9]'
                }`}
              >
                <Trophy className="h-3.5 w-3.5 text-[#f2b84b]" />
                Desafios ({inProgressEntries.length + completedEntries.length})
              </button>
            </div>

            {profileTab === 'overview' ? (
              /* 4 Favoritos (estilo Letterboxd) */
              <div>
                <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7f8f87]">
                  <Heart className="h-3.5 w-3.5 text-[#ffc65c]" />4 livros favoritos
                </h2>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((idx) => {
                    const fav = favoriteBooks[idx];
                    return (
                      <div
                        key={idx}
                        className="flex aspect-[2/3] flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#2e403a] bg-[#16211e] text-center"
                      >
                        {fav?.bookSnapshot.coverUrl ? (
                          <img
                            src={fav.bookSnapshot.coverUrl}
                            alt={fav.bookSnapshot.title}
                            className="h-full w-full object-cover"
                          />
                        ) : fav ? (
                          <p className="font-serif-editorial p-3 text-sm font-semibold text-[#f5f2e9]">
                            {fav.bookSnapshot.title}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveSection('discover')}
                            className="cursor-pointer p-3 text-xs text-[#7f8f87] transition-colors hover:text-[#f2b84b]"
                          >
                            + Escolher favorito
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : profileTab === 'reading' || profileTab === 'want_to_read' ? (
              /* Abas Lendo agora e Quero ler no Perfil */
              (() => {
                const isReadingTab = profileTab === 'reading';
                const list = isReadingTab ? readingBooks : wantToReadBooks;
                const fullPageSection: NavSection = isReadingTab
                  ? 'reading_books'
                  : 'want_to_read_books';

                return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#a8b6ae]">
                        {isReadingTab ? (
                          <BookOpen className="h-3.5 w-3.5 text-[#ffc65c]" />
                        ) : (
                          <Bookmark className="h-3.5 w-3.5 text-[#f2b84b]" />
                        )}
                        {isReadingTab ? 'Lendo agora' : 'Quero ler'} ({list.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveSection(fullPageSection)}
                        className="cursor-pointer text-xs font-semibold text-[#f2b84b] hover:underline"
                      >
                        Abrir página completa →
                      </button>
                    </div>

                    {list.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#263631] bg-[#16211e]/60 px-6 py-12 text-center">
                        {isReadingTab ? (
                          <BookOpen className="h-7 w-7 text-[#7f8f87]" />
                        ) : (
                          <Bookmark className="h-7 w-7 text-[#7f8f87]" />
                        )}
                        <p className="mt-2.5 text-sm text-[#a8b6ae]">
                          {isReadingTab
                            ? 'Nenhum livro em leitura no momento.'
                            : 'Você ainda não adicionou livros em “Quero ler”.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveSection('discover')}
                          className="mt-4 cursor-pointer rounded-full bg-[#f2b84b] px-4 py-2 text-xs font-bold text-[#1c1405] hover:bg-[#ffcd6d]"
                        >
                          Explorar livros
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
                        {list.map((item) => {
                          const bookObj: Book = {
                            id: item.bookId,
                            title: item.bookSnapshot.title,
                            authors: item.bookSnapshot.authors,
                            publishedYear: item.bookSnapshot.publishedYear,
                            pageCount: item.bookSnapshot.pageCount,
                            categories: item.bookSnapshot.categories ?? [],
                            description: '',
                            thumbnail: item.bookSnapshot.coverUrl,
                            coverLarge: item.bookSnapshot.coverUrl,
                            source: item.bookId.startsWith('ol_')
                              ? 'open_library'
                              : 'google_books',
                          };
                          return (
                            <div
                              key={item.bookId}
                              className="flex flex-col rounded-xl border border-[#263631] bg-[#16211e] p-2.5"
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedBook(bookObj)}
                                className="group w-full cursor-pointer text-left focus:outline-none"
                              >
                                <div className="book-cover-frame aspect-[2/3] w-full border border-[#263631]/80 bg-[#0f1715]">
                                  {item.bookSnapshot.coverUrl ? (
                                    <img
                                      src={item.bookSnapshot.coverUrl}
                                      alt={item.bookSnapshot.title}
                                      loading="lazy"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center p-3 text-center">
                                      <span className="font-serif-editorial line-clamp-3 text-xs font-semibold text-[#f5f2e9]">
                                        {item.bookSnapshot.title}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <p className="mt-2 line-clamp-1 text-xs font-semibold text-[#f5f2e9] group-hover:text-[#f2b84b]">
                                  {item.bookSnapshot.title}
                                </p>
                                <p className="line-clamp-1 text-[11px] text-[#7f8f87]">
                                  {item.bookSnapshot.authors[0]}
                                </p>
                              </button>
                              <button
                                type="button"
                                onClick={() => setBookStatus(bookObj, 'read')}
                                className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#f2b84b]/12 px-2 py-1.5 text-[11px] font-semibold text-[#f2b84b] transition-colors hover:bg-[#f2b84b] hover:text-[#1c1405]"
                              >
                                <Check className="h-3 w-3" />
                                Marcar lido
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              /* Aba de Desafios no Perfil: Em andamento + Concluídos */
              <div className="space-y-8">
                {/* Em andamento */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#a8b6ae]">
                      <span className="h-2 w-2 rounded-full bg-[#ffc65c]" />
                      Em andamento ({inProgressEntries.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveSection('challenges')}
                      className="cursor-pointer text-xs font-medium text-[#f2b84b] hover:underline"
                    >
                      Explorar desafios
                    </button>
                  </div>

                  {inProgressEntries.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#263631] bg-[#16211e]/50 px-4 py-8 text-center text-xs text-[#7f8f87]">
                      Você não tem nenhum desafio em andamento no momento.
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {inProgressEntries.map(({ progress, challenge }) => {
                        const stats = challenge
                          ? getChallengeStats(challenge)
                          : {
                              completedCount: progress.completedBookIds.length,
                              totalBooks: progress.challengeSnapshot.totalBooks,
                              percent:
                                progress.challengeSnapshot.totalBooks > 0
                                  ? Math.round(
                                      (progress.completedBookIds.length /
                                        progress.challengeSnapshot.totalBooks) *
                                        100
                                    )
                                  : 0,
                            };

                        return (
                          <button
                            key={progress.id}
                            type="button"
                            onClick={() => {
                              if (challenge) openChallengeModal(challenge);
                              else
                                void fetchChallengeById(progress.challengeId).then((found) => {
                                  if (found) openChallengeModal(found);
                                });
                            }}
                            className="flex cursor-pointer flex-col gap-3 rounded-xl border border-[#263631] bg-[#16211e] p-4 text-left transition-colors hover:border-[#374c44]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#ffc65c]">
                                  {progress.challengeSnapshot.category}
                                </span>
                                <h3 className="font-serif-editorial line-clamp-1 text-base font-bold text-[#f5f2e9]">
                                  {progress.challengeSnapshot.title}
                                </h3>
                              </div>
                              <span className="shrink-0 text-xs font-bold tabular-nums text-[#f5f2e9]">
                                {stats.percent}%
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f1715]">
                                <div
                                  className="h-full rounded-full bg-[#ffc65c] transition-all duration-300"
                                  style={{ width: `${stats.percent}%` }}
                                />
                              </div>
                              <p className="text-[11px] tabular-nums text-[#a8b6ae]">
                                {stats.completedCount} de {stats.totalBooks} livros lidos
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Concluídos */}
                <div className="space-y-3">
                  <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#a8b6ae]">
                    <Trophy className="h-3.5 w-3.5 text-[#f2b84b]" />
                    Concluídos ({completedEntries.length})
                  </h2>

                  {completedEntries.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#263631] bg-[#16211e]/50 px-4 py-8 text-center text-xs text-[#7f8f87]">
                      Conclua seu primeiro desafio para ele aparecer aqui com troféu!
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {completedEntries.map(({ progress, challenge }) => (
                        <button
                          key={progress.id}
                          type="button"
                          onClick={() => {
                            if (challenge) openChallengeModal(challenge);
                            else
                              void fetchChallengeById(progress.challengeId).then((found) => {
                                if (found) openChallengeModal(found);
                              });
                          }}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#f2b84b]/40 bg-[#f2b84b]/8 p-4 text-left transition-colors hover:border-[#f2b84b]/70"
                        >
                          <div className="min-w-0">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#f2b84b]">
                              <CheckCircle2 className="h-3 w-3" />
                              Concluído
                            </span>
                            <h3 className="font-serif-editorial mt-0.5 line-clamp-1 text-base font-bold text-[#f5f2e9]">
                              {progress.challengeSnapshot.title}
                            </h3>
                            <p className="mt-0.5 text-[11px] tabular-nums text-[#a8b6ae]">
                              {progress.challengeSnapshot.totalBooks}{' '}
                              {progress.challengeSnapshot.totalBooks === 1 ? 'livro' : 'livros'}
                              {progress.completedAt
                                ? ` · ${new Date(progress.completedAt).toLocaleDateString('pt-BR')}`
                                : ''}
                            </p>
                          </div>
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f2b84b] text-[#1c1405]">
                            <Trophy className="h-5 w-5" />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-[#263631]/60 bg-[#0f1715] pb-[calc(5.25rem+env(safe-area-inset-bottom))] pt-6 md:py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#7f8f87] sm:flex-row sm:px-6 lg:px-8">
          <p>Bookboxd</p>
          <p>Feito com ❤️ <a className='underline' target='_blank' href="https://www.instagram.com/fabricio.silva01/">Fabricio Silva</a></p>
        </div>
      </footer>

      <BookDetailModal
        book={selectedBook}
        userState={selectedBook ? userBooks[selectedBook.id] : undefined}
        existingLogs={selectedBook ? logs.filter((l) => l.bookId === selectedBook.id) : []}
        syncError={syncError}
        onClose={closeBookModal}
        onSetStatus={setBookStatus}
        onToggleFavorite={toggleFavorite}
        onSetRating={setBookRating}
        onSaveLog={addLog}
      />

      <ChallengeDetailModal
        challenge={activeChallenge}
        stats={activeChallenge ? getChallengeStats(activeChallenge) : undefined}
        currentUid={currentUid}
        isAdmin={isAdmin}
        isBookCompleted={isBookCompletedInChallenge}
        onClose={closeChallengeModal}
        onJoin={joinChallenge}
        onLeave={leaveChallenge}
        onToggleBook={handleToggleChallengeBook}
        onEdit={(challenge) => {
          closeChallengeModal();
          setEditingChallenge(challenge);
          setIsCreateChallengeOpen(true);
        }}
        onDelete={deleteChallenge}
      />

      <CreateChallengeModal
        isOpen={isCreateChallengeOpen}
        editingChallenge={editingChallenge}
        onClose={() => {
          setIsCreateChallengeOpen(false);
          setEditingChallenge(null);
        }}
        onSave={async (input, editingId) => {
          if (editingId) {
            return updateChallenge(editingId, input);
          }
          const created = await createChallenge(input);
          if (created) {
            openChallengeModal(created);
            return true;
          }
          return false;
        }}
      />
    </div>
  );
}
