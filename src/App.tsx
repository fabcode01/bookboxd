import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart2,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Heart,
  LogIn,
  LogOut,
  Moon,
  Pencil,
  Plus,
  ShieldCheck,
  Star,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import { Navbar, type NavSection } from './components/layout/Navbar';
import { DiscoverView } from './components/discover/DiscoverView';

const BookDetailModal = lazy(() =>
  import('./components/books/BookDetailModal').then((m) => ({ default: m.BookDetailModal }))
);
const LibraryView = lazy(() =>
  import('./components/books/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const ReadBooksView = lazy(() =>
  import('./components/books/ReadBooksView').then((m) => ({ default: m.ReadBooksView }))
);
const ShelfBooksView = lazy(() =>
  import('./components/books/ShelfBooksView').then((m) => ({ default: m.ShelfBooksView }))
);
const DiaryView = lazy(() =>
  import('./components/diary/DiaryView').then((m) => ({ default: m.DiaryView }))
);
const FeedView = lazy(() =>
  import('./components/social/FeedView').then((m) => ({ default: m.FeedView }))
);
const SocialView = lazy(() =>
  import('./components/social/SocialView').then((m) => ({ default: m.SocialView }))
);
const UserProfileView = lazy(() =>
  import('./components/social/UserProfileView').then((m) => ({ default: m.UserProfileView }))
);
const NotificationsPanel = lazy(() =>
  import('./components/social/NotificationsPopover').then((m) => ({
    default: m.NotificationsPanel,
  }))
);
const ChallengesView = lazy(() =>
  import('./components/challenges/ChallengesView').then((m) => ({ default: m.ChallengesView }))
);
const ChallengeDetailModal = lazy(() =>
  import('./components/challenges/ChallengeDetailModal').then((m) => ({
    default: m.ChallengeDetailModal,
  }))
);
const CreateChallengeModal = lazy(() =>
  import('./components/challenges/CreateChallengeModal').then((m) => ({
    default: m.CreateChallengeModal,
  }))
);
import { useDebounce } from './hooks/useDebounce';
import { useAuth } from './hooks/useAuth';
import { useLibrary } from './hooks/useLibrary';
import { useSocial } from './hooks/useSocial';
import { useChallenges } from './hooks/useChallenges';
import { useNotifications } from './hooks/useNotifications';
import { useTheme } from './hooks/useTheme';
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
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [bioText, setBioText] = useState('Ler. Descobrir. Compartilhar.');

  const debouncedQuery = useDebounce(searchQuery, 420);
  const effectiveSearchQuery = immediateQuery ?? debouncedQuery;

  const { user, profile, authError, signInWithGoogle, logout, updateBio, clearAuthError } =
    useAuth();
  const { theme, toggleTheme } = useTheme();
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
    communityLogs,
    suggestedReaders,
    topReaders,
    likedLogIds,
    likeCounts,
    isLoadingSocial,
    isLoadingFeed,
    isLoadingCommunity,
    socialError,
    searchUsers,
    followUser,
    unfollowUser,
    isFollowing,
    toggleLikeLog,
  } = useSocial(user, profile);
  const { notifications, unreadCount, markAllRead } = useNotifications(user, followers, logs);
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

  useEffect(() => {
    if (profile?.bio !== undefined) {
      setBioText(profile.bio || 'Ler. Descobrir. Compartilhar.');
      return;
    }
    if (user) {
      try {
        const saved = localStorage.getItem(`bookbox:bio:${user.uid}`);
        if (saved) setBioText(saved);
      } catch {
        // ignore
      }
    }
  }, [profile?.bio, user]);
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
  const readBooks = Object.values(userBooks)
    .filter((b) => b.status === 'read')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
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
        unreadNotificationsCount={unreadCount}
        onOpenNotifications={() => {
          setIsNotificationsOpen((prev) => {
            const next = !prev;
            if (next) markAllRead();
            return next;
          });
        }}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void logout()}
      />

      {isNotificationsOpen && (
        <Suspense fallback={null}>
          <NotificationsPanel
            isOpen={isNotificationsOpen}
            notifications={notifications}
            onClose={() => setIsNotificationsOpen(false)}
            onOpenUser={openUserProfile}
            onOpenDiary={() => setActiveSection('diary')}
          />
        </Suspense>
      )}

      {activeBannerError && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
        <Suspense
          fallback={
            <div className="flex min-h-[40vh] items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#6366f1]/30 border-t-[#6366f1]" />
            </div>
          }
        >
        <div key={activeSection} className="animate-view-in">
        {activeSection === 'discover' && (
          <DiscoverView
            searchQuery={effectiveSearchQuery}
            rawSearchInput={searchQuery}
            onSearchChange={(val) => {
              setSearchQuery(val);
              setImmediateQuery(val === '' ? '' : null);
            }}
            onSearchSubmit={(val) => {
              setSearchQuery(val);
              setImmediateQuery(val);
            }}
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
            communityLogs={communityLogs}
            userBooks={userBooks}
            likedLogIds={likedLogIds}
            likeCounts={likeCounts}
            isLoadingFeed={isLoadingFeed}
            isLoadingCommunity={isLoadingCommunity}
            socialError={socialError}
            onToggleLike={toggleLikeLog}
            onToggleSaveBook={(book) => {
              if (userBooks[book.id]?.status === 'want_to_read') {
                removeFromShelf(book.id);
              } else {
                setBookStatus(book, 'want_to_read');
              }
            }}
            onSelectBook={setSelectedBook}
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
            readingBooks={readingBooks}
            readBooks={readBooks}
            totalPagesRead={profileStats.pagesReadThisYear}
            onExplore={() => setActiveSection('discover')}
            onSelectBook={setSelectedBook}
            onOpenLibrary={() => setActiveSection('library')}
            onOpenReadingShelf={() => setActiveSection('reading_books')}
            onUpdateLog={updateLog}
            onDeleteLog={deleteLog}
          />
        )}

        {activeSection === 'library' && (
          <LibraryView
            userBooks={userBooks}
            onSelectBook={setSelectedBook}
            onExplore={() => setActiveSection('discover')}
            onOpenDiary={() => setActiveSection('diary')}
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
              suggestedReaders={suggestedReaders}
              topReaders={topReaders}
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
            <div className="mb-6 flex flex-col gap-3 border-b border-[#262e3d] pb-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-serif-editorial text-2xl font-bold text-[#eef2f6] sm:text-3xl">
                  Listas personalizadas
                </h1>
                <p className="mt-1 text-sm text-[#9aa5b5]">
                  Coleções temáticas prontas para conectar ao Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('discover')}
                className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-[#262e3d] bg-[#151a22] px-3.5 py-2 text-xs font-semibold text-[#eef2f6] transition-colors hover:border-[#6366f1] hover:text-[#6366f1]"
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
                  className="rounded-xl border border-[#262e3d] bg-[#151a22] p-5 transition-colors hover:border-[#344054]"
                >
                  <div className="mb-3 flex h-24 items-end gap-1.5 rounded-lg border border-[#262e3d]/70 bg-[#0e1116] p-2.5">
                    {[0, 1, 2, 3].map((slot) => (
                      <div
                        key={slot}
                        className="h-full flex-1 rounded-[4px] border border-[#262e3d] bg-gradient-to-br from-[#1c222d] to-[#11161d]"
                      />
                    ))}
                  </div>
                  <h2 className="font-serif-editorial text-lg font-semibold text-[#eef2f6]">
                    {list.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#9aa5b5]">{list.desc}</p>
                  <p className="mt-3 text-[11px] font-medium tabular-nums text-[#697586]">
                    {list.count} {list.count === 1 ? 'livro' : 'livros'}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'profile' && (
          <section className="mx-auto max-w-4xl space-y-6 sm:space-y-8">
            {/* Hero centralizado estilo referência */}
            <div className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-[#101417] px-5 pb-6 pt-8 text-center sm:px-8">
              {/* Brilho atmosférico de fundo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#6366f1]/14 via-[#f5b942]/8 to-transparent"
              />

              <div className="relative z-10 flex flex-col items-center">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Avatar'}
                    className="h-24 w-24 rounded-full border-2 border-[#6366f1] object-cover shadow-[0_0_28px_-6px_rgba(99,102,241,0.6)]"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#6366f1] bg-[#6366f1]/15 text-3xl font-bold text-[#6366f1] shadow-[0_0_28px_-6px_rgba(99,102,241,0.5)]">
                    {(user?.displayName ?? 'B')[0].toUpperCase()}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-[#eef2f6]">
                    {user ? user.displayName ?? 'Leitor' : 'Leitor (Visitante)'}
                  </h1>
                  {isAdmin && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#f5b942]/40 bg-[#f5b942]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f5b942]">
                      <ShieldCheck className="h-3 w-3" />
                      Admin
                    </span>
                  )}
                  {isCloud && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#6366f1]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#6366f1]">
                      <Cloud className="h-3 w-3" />
                      Nuvem
                    </span>
                  )}
                </div>

                <p className="mt-0.5 text-xs text-[#98a4b3]">
                  {user
                    ? `@${profile?.username ?? user.email?.split('@')[0] ?? 'leitor'}`
                    : '@visitante'}
                </p>

                <p className="mt-1.5 text-xs italic text-[#98a4b3]">{bioText}</p>

                {/* Botão Editar perfil / Entrar + Switch Claro/Escuro */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile((v) => !v)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/12 bg-[#161c21] px-4 py-1.5 text-xs font-semibold text-[#eef2f6] transition-colors hover:border-[#6366f1]/50"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#6366f1]" />
                      Editar perfil
                    </button>
                  ) : (
                    isFirebaseConfigured && (
                      <button
                        type="button"
                        onClick={() => void signInWithGoogle()}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#6366f1] px-5 py-2 text-xs font-bold text-[#ffffff] transition-colors hover:bg-[#818cf8]"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        Entrar com Google
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    role="switch"
                    aria-checked={theme === 'light'}
                    onClick={toggleTheme}
                    title={theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
                    aria-label={
                      theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'
                    }
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/12 bg-[#161c21] px-3 py-1.5 text-xs font-semibold text-[#eef2f6] transition-colors hover:border-[#6366f1]/50"
                  >
                    {theme === 'light' ? (
                      <>
                        <Sun className="h-3.5 w-3.5 text-[#f5b942]" />
                        Modo claro
                      </>
                    ) : (
                      <>
                        <Moon className="h-3.5 w-3.5 text-[#f5b942]" />
                        Modo escuro
                      </>
                    )}
                  </button>
                </div>

                {isEditingProfile && user && (
                  <div className="mt-4 w-full max-w-sm space-y-3 rounded-2xl border border-white/[0.08] bg-[#14191e] p-3.5 text-left">
                    <label className="block text-[11px] font-medium text-[#98a4b3]">
                      Bio do perfil
                      <input
                        type="text"
                        value={bioText}
                        onChange={(e) => setBioText(e.target.value)}
                        maxLength={80}
                        className="mt-1 h-9 w-full rounded-xl border border-white/10 bg-[#0b0e11] px-3 text-xs text-[#eef2f6] outline-none focus:border-[#6366f1]"
                      />
                    </label>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => void logout()}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sair da conta
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void updateBio(bioText);
                          setIsEditingProfile(false);
                        }}
                        className="cursor-pointer rounded-full bg-[#6366f1] px-4 py-1.5 text-xs font-bold text-[#ffffff]"
                      >
                        Salvar
                      </button>
                    </div>
                  </div>
                )}

                {/* 3 colunas de métricas (Seguidores · Seguindo · ★ Média) */}
                <div className="mt-6 grid w-full max-w-md grid-cols-3 divide-x divide-white/[0.08] border-t border-white/[0.07] pt-4">
                  <button
                    type="button"
                    onClick={() => openSocialTab('followers')}
                    className="cursor-pointer px-2 py-1 transition-colors hover:text-[#6366f1]"
                  >
                    <p className="text-lg font-bold tabular-nums text-[#eef2f6]">
                      {followers.length}
                    </p>
                    <p className="text-[11px] text-[#98a4b3]">Seguidores</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => openSocialTab('following')}
                    className="cursor-pointer px-2 py-1 transition-colors hover:text-[#6366f1]"
                  >
                    <p className="text-lg font-bold tabular-nums text-[#eef2f6]">
                      {following.length}
                    </p>
                    <p className="text-[11px] text-[#98a4b3]">Seguindo</p>
                  </button>
                  <div className="px-2 py-1">
                    <p className="inline-flex items-center gap-1 text-lg font-bold tabular-nums text-[#eef2f6]">
                      <Star className="h-4 w-4 fill-[#f5b942] text-[#f5b942]" />
                      {profileStats.averageRating > 0 ? profileStats.averageRating.toFixed(1) : '—'}
                    </p>
                    <p className="text-[11px] text-[#98a4b3]">Média</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Minhas leituras (3 capas + Ver tudo →) */}
            {(() => {
              const recentCovers = Object.values(userBooks)
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                .slice(0, 3);
              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#eef2f6]">Minhas leituras</h2>
                    <button
                      type="button"
                      onClick={() => setActiveSection('library')}
                      className="cursor-pointer text-xs font-semibold text-[#6366f1] hover:underline"
                    >
                      Ver tudo →
                    </button>
                  </div>

                  {recentCovers.length > 0 ? (
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                      {recentCovers.map((item) => (
                        <button
                          key={item.bookId}
                          type="button"
                          onClick={() =>
                            setSelectedBook({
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
                            })
                          }
                          className="group focus:outline-none"
                        >
                          <div className="book-cover-frame aspect-[2/3] w-full border border-white/[0.08] bg-[#121619]">
                            {item.bookSnapshot.coverUrl ? (
                              <img
                                src={item.bookSnapshot.coverUrl}
                                alt={item.bookSnapshot.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center p-2 text-center text-[11px] text-[#98a4b3]">
                                {item.bookSnapshot.title}
                              </div>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {/* Pill inferior: X livros lidos em 2026 > */}
                  <button
                    type="button"
                    onClick={() => setActiveSection('read_books')}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#121619] px-4 py-3.5 text-left transition-colors hover:border-white/15 hover:bg-[#171d22]"
                  >
                    <span className="flex items-center gap-3">
                      <BarChart2 className="h-5 w-5 text-[#6366f1]" />
                      <span className="text-sm font-semibold text-[#eef2f6]">
                        {profileStats.totalRead}{' '}
                        {profileStats.totalRead === 1 ? 'livro lido' : 'livros lidos'} em{' '}
                        {new Date().getFullYear()}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#667384]" />
                  </button>
                </div>
              );
            })()}

            {/* Abas do Perfil */}
            <div className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-1 overflow-x-auto border-b border-[#262e3d] px-4 sm:mx-0 sm:gap-2 sm:px-0">
              <button
                type="button"
                onClick={() => setProfileTab('overview')}
                className={`shrink-0 cursor-pointer border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'overview'
                    ? 'border-[#6366f1] text-[#eef2f6]'
                    : 'border-transparent text-[#9aa5b5] hover:text-[#eef2f6]'
                }`}
              >
                Favoritos
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('reading')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'reading'
                    ? 'border-[#f5b942] text-[#eef2f6]'
                    : 'border-transparent text-[#9aa5b5] hover:text-[#eef2f6]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-[#f5b942]" />
                Lendo agora ({readingBooks.length})
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('want_to_read')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'want_to_read'
                    ? 'border-[#6366f1] text-[#eef2f6]'
                    : 'border-transparent text-[#9aa5b5] hover:text-[#eef2f6]'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5 text-[#9aa5b5]" />
                Quero ler ({wantToReadBooks.length})
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('challenges')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'challenges'
                    ? 'border-[#6366f1] text-[#eef2f6]'
                    : 'border-transparent text-[#9aa5b5] hover:text-[#eef2f6]'
                }`}
              >
                <Trophy className="h-3.5 w-3.5 text-[#6366f1]" />
                Desafios ({inProgressEntries.length + completedEntries.length})
              </button>
            </div>

            {profileTab === 'overview' ? (
              /* 4 Favoritos (estilo Letterboxd) */
              <div>
                <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#697586]">
                  <Heart className="h-3.5 w-3.5 text-[#f5b942]" />4 livros favoritos
                </h2>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((idx) => {
                    const fav = favoriteBooks[idx];
                    return (
                      <div
                        key={idx}
                        className="flex aspect-[2/3] flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#2d3748] bg-[#151a22] text-center"
                      >
                        {fav?.bookSnapshot.coverUrl ? (
                          <img
                            src={fav.bookSnapshot.coverUrl}
                            alt={fav.bookSnapshot.title}
                            className="h-full w-full object-cover"
                          />
                        ) : fav ? (
                          <p className="font-serif-editorial p-3 text-sm font-semibold text-[#eef2f6]">
                            {fav.bookSnapshot.title}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveSection('discover')}
                            className="cursor-pointer p-3 text-xs text-[#697586] transition-colors hover:text-[#6366f1]"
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
                      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa5b5]">
                        {isReadingTab ? (
                          <BookOpen className="h-3.5 w-3.5 text-[#f5b942]" />
                        ) : (
                          <Bookmark className="h-3.5 w-3.5 text-[#6366f1]" />
                        )}
                        {isReadingTab ? 'Lendo agora' : 'Quero ler'} ({list.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveSection(fullPageSection)}
                        className="cursor-pointer text-xs font-semibold text-[#6366f1] hover:underline"
                      >
                        Abrir página completa →
                      </button>
                    </div>

                    {list.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#262e3d] bg-[#151a22]/60 px-6 py-12 text-center">
                        {isReadingTab ? (
                          <BookOpen className="h-7 w-7 text-[#697586]" />
                        ) : (
                          <Bookmark className="h-7 w-7 text-[#697586]" />
                        )}
                        <p className="mt-2.5 text-sm text-[#9aa5b5]">
                          {isReadingTab
                            ? 'Nenhum livro em leitura no momento.'
                            : 'Você ainda não adicionou livros em “Quero ler”.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveSection('discover')}
                          className="mt-4 cursor-pointer rounded-full bg-[#6366f1] px-4 py-2 text-xs font-bold text-[#ffffff] hover:bg-[#818cf8]"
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
                              className="flex flex-col rounded-xl border border-[#262e3d] bg-[#151a22] p-2.5"
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedBook(bookObj)}
                                className="group w-full cursor-pointer text-left focus:outline-none"
                              >
                                <div className="book-cover-frame aspect-[2/3] w-full border border-[#262e3d]/80 bg-[#0e1116]">
                                  {item.bookSnapshot.coverUrl ? (
                                    <img
                                      src={item.bookSnapshot.coverUrl}
                                      alt={item.bookSnapshot.title}
                                      loading="lazy"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center p-3 text-center">
                                      <span className="font-serif-editorial line-clamp-3 text-xs font-semibold text-[#eef2f6]">
                                        {item.bookSnapshot.title}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <p className="mt-2 line-clamp-1 text-xs font-semibold text-[#eef2f6] group-hover:text-[#6366f1]">
                                  {item.bookSnapshot.title}
                                </p>
                                <p className="line-clamp-1 text-[11px] text-[#697586]">
                                  {item.bookSnapshot.authors[0]}
                                </p>
                              </button>
                              <button
                                type="button"
                                onClick={() => setBookStatus(bookObj, 'read')}
                                className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#6366f1]/12 px-2 py-1.5 text-[11px] font-semibold text-[#6366f1] transition-colors hover:bg-[#6366f1] hover:text-[#ffffff]"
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
                    <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa5b5]">
                      <span className="h-2 w-2 rounded-full bg-[#f5b942]" />
                      Em andamento ({inProgressEntries.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveSection('challenges')}
                      className="cursor-pointer text-xs font-medium text-[#6366f1] hover:underline"
                    >
                      Explorar desafios
                    </button>
                  </div>

                  {inProgressEntries.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#262e3d] bg-[#151a22]/50 px-4 py-8 text-center text-xs text-[#697586]">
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
                            className="flex cursor-pointer flex-col gap-3 rounded-xl border border-[#262e3d] bg-[#151a22] p-4 text-left transition-colors hover:border-[#344054]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#f5b942]">
                                  {progress.challengeSnapshot.category}
                                </span>
                                <h3 className="font-serif-editorial line-clamp-1 text-base font-bold text-[#eef2f6]">
                                  {progress.challengeSnapshot.title}
                                </h3>
                              </div>
                              <span className="shrink-0 text-xs font-bold tabular-nums text-[#eef2f6]">
                                {stats.percent}%
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              <div className="h-2 w-full overflow-hidden rounded-full bg-[#0e1116]">
                                <div
                                  className="h-full rounded-full bg-[#f5b942] transition-all duration-300"
                                  style={{ width: `${stats.percent}%` }}
                                />
                              </div>
                              <p className="text-[11px] tabular-nums text-[#9aa5b5]">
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
                  <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa5b5]">
                    <Trophy className="h-3.5 w-3.5 text-[#6366f1]" />
                    Concluídos ({completedEntries.length})
                  </h2>

                  {completedEntries.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#262e3d] bg-[#151a22]/50 px-4 py-8 text-center text-xs text-[#697586]">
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
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#6366f1]/40 bg-[#6366f1]/8 p-4 text-left transition-colors hover:border-[#6366f1]/70"
                        >
                          <div className="min-w-0">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6366f1]">
                              <CheckCircle2 className="h-3 w-3" />
                              Concluído
                            </span>
                            <h3 className="font-serif-editorial mt-0.5 line-clamp-1 text-base font-bold text-[#eef2f6]">
                              {progress.challengeSnapshot.title}
                            </h3>
                            <p className="mt-0.5 text-[11px] tabular-nums text-[#9aa5b5]">
                              {progress.challengeSnapshot.totalBooks}{' '}
                              {progress.challengeSnapshot.totalBooks === 1 ? 'livro' : 'livros'}
                              {progress.completedAt
                                ? ` · ${new Date(progress.completedAt).toLocaleDateString('pt-BR')}`
                                : ''}
                            </p>
                          </div>
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6366f1] text-[#ffffff]">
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
        </div>
        </Suspense>
      </main>

      <footer className="border-t border-[#262e3d]/60 bg-[#0e1116] pb-[calc(5.25rem+env(safe-area-inset-bottom))] pt-6 md:py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#697586] sm:flex-row sm:px-6 lg:px-8">
          <p>Bookboxd</p>
          <p>Feito com ❤️ <a className='underline' target='_blank' href="https://www.instagram.com/fabricio.silva01/">Fabricio Silva</a></p>
        </div>
      </footer>

      <Suspense fallback={null}>
        {selectedBook && (
          <BookDetailModal
            book={selectedBook}
            userState={userBooks[selectedBook.id]}
            existingLogs={logs.filter((l) => l.bookId === selectedBook.id)}
            syncError={syncError}
            onClose={closeBookModal}
            onSetStatus={setBookStatus}
            onToggleFavorite={toggleFavorite}
            onSetRating={setBookRating}
            onSaveLog={addLog}
          />
        )}

        {activeChallenge && (
          <ChallengeDetailModal
            challenge={activeChallenge}
            stats={getChallengeStats(activeChallenge)}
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
        )}

        {isCreateChallengeOpen && (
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
        )}
      </Suspense>
    </div>
  );
}
