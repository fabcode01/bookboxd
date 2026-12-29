import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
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
import { BrandLogo } from './components/ui/BrandLogo';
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
    removeBookFromRead,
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
    suggestedReaders,
    topReaders,
    likedLogIds,
    likeCounts,
    isLoadingSocial,
    isLoadingFeed,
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

  const handleRemoveFromRead = async (bookId: string, title?: string) => {
    await removeBookFromRead(bookId);

    const norm = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');

    const targetNorm = title ? norm(title) : '';

    for (const progress of Object.values(userChallenges)) {
      const challenge = allChallenges.find((c) => c.id === progress.challengeId);
      if (!challenge) continue;
      for (const completedId of progress.completedBookIds) {
        const chBook = challenge.books.find((b) => b.bookId === completedId);
        const matchesId = completedId === bookId;
        const matchesTitle = Boolean(targetNorm && chBook && norm(chBook.title) === targetNorm);
        if (matchesId || matchesTitle) {
          await toggleChallengeBook(challenge, completedId);
        }
      }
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
        isFirebaseConfigured={isFirebaseConfigured}
        isAdmin={isAdmin}
        user={user}
        theme={theme}
        onToggleTheme={toggleTheme}
        unreadNotificationsCount={unreadCount}
        onOpenNotifications={() => {
          const next = !isNotificationsOpen;
          setIsNotificationsOpen(next);
          if (next) markAllRead();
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
          <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
              {activeBannerError}
            </span>
            {authError && (
              <button
                type="button"
                onClick={clearAuthError}
                className="cursor-pointer rounded p-1 text-danger hover:bg-danger/20"
                aria-label="Fechar aviso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-6 sm:px-6 sm:pt-10 md:pb-16 lg:px-8">
        <Suspense
          fallback={
            <div className="flex min-h-[40vh] items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-accent/30 border-t-accent" />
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
            userBooks={userBooks}
            likedLogIds={likedLogIds}
            likeCounts={likeCounts}
            isLoadingFeed={isLoadingFeed}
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
            onRemoveFromRead={handleRemoveFromRead}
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
            <div className="mb-6 flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-serif-editorial text-2xl font-bold text-ink sm:text-3xl">
                  Listas personalizadas
                </h1>
                <p className="mt-1 text-sm text-ink-soft">
                  Coleções temáticas para organizar e compartilhar suas leituras.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('discover')}
                className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent-ink"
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
                  className="rounded-xl border border-line bg-surface-2 p-5 transition-colors hover:border-line-strong"
                >
                  <div className="mb-3 flex h-24 items-end gap-1.5 rounded-lg border border-line/70 bg-surface p-2.5">
                    {[0, 1, 2, 3].map((slot) => (
                      <div
                        key={slot}
                        className="h-full flex-1 rounded-[4px] border border-line bg-gradient-to-br from-surface-2 to-paper"
                      />
                    ))}
                  </div>
                  <h2 className="font-serif-editorial text-lg font-semibold text-ink">
                    {list.title}
                  </h2>
                  <p className="mt-1 text-xs text-ink-soft">{list.desc}</p>
                  <p className="mt-3 text-[11px] font-medium tabular-nums text-ink-faint">
                    {list.count} {list.count === 1 ? 'livro' : 'livros'}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'profile' && (
          <section className="mx-auto max-w-4xl space-y-6 sm:space-y-8">
            {/* Cabeçalho editorial do perfil */}
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4 sm:gap-5">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName ?? 'Avatar'}
                      className="h-17 w-17 shrink-0 rounded-xl border border-line object-cover sm:h-20 sm:w-20"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="flex h-17 w-17 shrink-0 items-center justify-center rounded-xl border border-line bg-paper font-serif-editorial text-3xl font-semibold text-accent-ink sm:h-20 sm:w-20">
                      {(user?.displayName ?? 'B')[0].toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-[1.6rem] font-semibold leading-tight text-ink sm:text-[1.9rem]">
                        {user ? user.displayName ?? 'Leitor' : 'Leitor (Visitante)'}
                      </h1>
                      {isAdmin && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold">
                          <ShieldCheck className="h-3 w-3" />
                          Admin
                        </span>
                      )}
                      {isCloud && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent-ink">
                          <Cloud className="h-3 w-3" />
                          Nuvem
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-ink-soft">
                      {user
                        ? `@${profile?.username ?? user.email?.split('@')[0] ?? 'leitor'}`
                        : '@visitante'}
                    </p>
                    <p className="mt-2 font-serif-editorial text-[15px] italic text-ink-2">
                      {bioText}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile((v) => !v)}
                      className="btn btn-secondary h-9"
                    >
                      <Pencil className="h-3.5 w-3.5 text-accent-ink" />
                      Editar perfil
                    </button>
                  ) : (
                    isFirebaseConfigured && (
                      <button
                        type="button"
                        onClick={() => void signInWithGoogle()}
                        className="btn btn-primary h-9"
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
                    className="btn btn-secondary h-9"
                  >
                    {theme === 'light' ? (
                      <>
                        <Sun className="h-3.5 w-3.5 text-gold" />
                        Modo claro
                      </>
                    ) : (
                      <>
                        <Moon className="h-3.5 w-3.5 text-gold" />
                        Modo escuro
                      </>
                    )}
                  </button>
                </div>
              </div>

              {isEditingProfile && user && (
                <div className="mt-5 max-w-sm space-y-3 rounded-xl border border-line bg-paper p-4">
                  <label className="block text-xs font-medium text-ink-soft">
                    Bio do perfil
                    <input
                      type="text"
                      value={bioText}
                      onChange={(e) => setBioText(e.target.value)}
                      maxLength={80}
                      className="input-field mt-1.5 h-9 py-0 text-[13px]"
                    />
                  </label>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void logout()}
                      className="btn h-8 border-danger/30 bg-danger/10 px-3 text-danger hover:bg-danger/15"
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
                      className="btn btn-primary h-8 px-4"
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-6 flex max-w-md items-stretch divide-x divide-line border-t border-line pt-5">
                <button
                  type="button"
                  onClick={() => openSocialTab('followers')}
                  className="flex-1 cursor-pointer pr-3 text-left transition-colors hover:text-accent-ink"
                >
                  <p className="font-serif-editorial text-2xl font-semibold tabular-nums leading-none text-ink">
                    {followers.length}
                  </p>
                  <p className="mt-1.5 text-xs text-ink-soft">Seguidores</p>
                </button>
                <button
                  type="button"
                  onClick={() => openSocialTab('following')}
                  className="flex-1 cursor-pointer px-4 text-left transition-colors hover:text-accent-ink"
                >
                  <p className="font-serif-editorial text-2xl font-semibold tabular-nums leading-none text-ink">
                    {following.length}
                  </p>
                  <p className="mt-1.5 text-xs text-ink-soft">Seguindo</p>
                </button>
                <div className="flex-1 pl-4">
                  <p className="inline-flex items-center gap-1.5 font-serif-editorial text-2xl font-semibold tabular-nums leading-none text-ink">
                    <Star className="h-4.5 w-4.5 fill-gold text-gold" />
                    {profileStats.averageRating > 0 ? profileStats.averageRating.toFixed(1) : '—'}
                  </p>
                  <p className="mt-1.5 text-xs text-ink-soft">Média</p>
                </div>
              </div>
            </div>

            {/* Minhas leituras */}
            {(() => {
              const recentCovers = Object.values(userBooks)
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                .slice(0, 3);
              return (
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <h2 className="text-xl font-semibold text-ink">Minhas leituras</h2>
                    <button
                      type="button"
                      onClick={() => setActiveSection('library')}
                      className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-accent-ink transition-colors hover:text-accent-2"
                    >
                      Ver tudo
                      <ChevronRight className="h-3.5 w-3.5" />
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
                          <div className="book-cover-frame aspect-[2/3] w-full border border-line bg-surface">
                            {item.bookSnapshot.coverUrl ? (
                              <img
                                src={item.bookSnapshot.coverUrl}
                                alt={item.bookSnapshot.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center p-2 text-center text-[11px] text-ink-soft">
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
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5 text-left transition-colors hover:border-line-strong hover:bg-surface-2"
                  >
                    <span className="flex items-center gap-3">
                      <BookOpen className="h-4.5 w-4.5 text-accent-ink" />
                      <span className="text-sm font-medium text-ink">
                        {profileStats.totalRead}{' '}
                        {profileStats.totalRead === 1 ? 'livro lido' : 'livros lidos'} em{' '}
                        {new Date().getFullYear()}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-ink-faint" />
                  </button>
                </div>
              );
            })()}

            {/* Abas do Perfil */}
            <div className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:gap-2 sm:px-0">
              <button
                type="button"
                onClick={() => setProfileTab('overview')}
                className={`shrink-0 cursor-pointer border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'overview'
                    ? 'border-accent text-ink'
                    : 'border-transparent text-ink-soft hover:text-ink'
                }`}
              >
                Favoritos
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('reading')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'reading'
                    ? 'border-gold text-ink'
                    : 'border-transparent text-ink-soft hover:text-ink'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-gold" />
                Lendo agora ({readingBooks.length})
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('want_to_read')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'want_to_read'
                    ? 'border-accent text-ink'
                    : 'border-transparent text-ink-soft hover:text-ink'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5 text-ink-soft" />
                Quero ler ({wantToReadBooks.length})
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('challenges')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  profileTab === 'challenges'
                    ? 'border-accent text-ink'
                    : 'border-transparent text-ink-soft hover:text-ink'
                }`}
              >
                <Trophy className="h-3.5 w-3.5 text-accent-ink" />
                Desafios ({inProgressEntries.length + completedEntries.length})
              </button>
            </div>

            {profileTab === 'overview' ? (
              /* 4 Favoritos (estilo Letterboxd) */
              <div>
                <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-faint">
                  <Heart className="h-3.5 w-3.5 text-gold" />4 livros favoritos
                </h2>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((idx) => {
                    const fav = favoriteBooks[idx];
                    return (
                      <div
                        key={idx}
                        className="flex aspect-[2/3] flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-surface-2 text-center"
                      >
                        {fav?.bookSnapshot.coverUrl ? (
                          <img
                            src={fav.bookSnapshot.coverUrl}
                            alt={fav.bookSnapshot.title}
                            className="h-full w-full object-cover"
                          />
                        ) : fav ? (
                          <p className="font-serif-editorial p-3 text-sm font-semibold text-ink">
                            {fav.bookSnapshot.title}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveSection('discover')}
                            className="cursor-pointer p-3 text-xs text-ink-faint transition-colors hover:text-accent-ink"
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
                      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
                        {isReadingTab ? (
                          <BookOpen className="h-3.5 w-3.5 text-gold" />
                        ) : (
                          <Bookmark className="h-3.5 w-3.5 text-accent-ink" />
                        )}
                        {isReadingTab ? 'Lendo agora' : 'Quero ler'} ({list.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveSection(fullPageSection)}
                        className="cursor-pointer text-xs font-semibold text-accent-ink hover:underline"
                      >
                        Abrir página completa →
                      </button>
                    </div>

                    {list.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-2/60 px-6 py-12 text-center">
                        {isReadingTab ? (
                          <BookOpen className="h-7 w-7 text-ink-faint" />
                        ) : (
                          <Bookmark className="h-7 w-7 text-ink-faint" />
                        )}
                        <p className="mt-2.5 text-sm text-ink-soft">
                          {isReadingTab
                            ? 'Nenhum livro em leitura no momento.'
                            : 'Você ainda não adicionou livros em “Quero ler”.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveSection('discover')}
                          className="mt-4 cursor-pointer rounded-full bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-2"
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
                              className="flex flex-col rounded-xl border border-line bg-surface-2 p-2.5"
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedBook(bookObj)}
                                className="group w-full cursor-pointer text-left focus:outline-none"
                              >
                                <div className="book-cover-frame aspect-[2/3] w-full border border-line/80 bg-surface">
                                  {item.bookSnapshot.coverUrl ? (
                                    <img
                                      src={item.bookSnapshot.coverUrl}
                                      alt={item.bookSnapshot.title}
                                      loading="lazy"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center p-3 text-center">
                                      <span className="font-serif-editorial line-clamp-3 text-xs font-semibold text-ink">
                                        {item.bookSnapshot.title}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <p className="mt-2 line-clamp-1 text-xs font-semibold text-ink group-hover:text-accent-ink">
                                  {item.bookSnapshot.title}
                                </p>
                                <p className="line-clamp-1 text-[11px] text-ink-faint">
                                  {item.bookSnapshot.authors[0]}
                                </p>
                              </button>
                              <button
                                type="button"
                                onClick={() => setBookStatus(bookObj, 'read')}
                                className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-accent/12 px-2 py-1.5 text-[11px] font-semibold text-accent-ink transition-colors hover:bg-accent hover:text-white"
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
                    <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
                      <span className="h-2 w-2 rounded-full bg-gold" />
                      Em andamento ({inProgressEntries.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveSection('challenges')}
                      className="cursor-pointer text-xs font-medium text-accent-ink hover:underline"
                    >
                      Explorar desafios
                    </button>
                  </div>

                  {inProgressEntries.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line bg-surface-2/50 px-4 py-8 text-center text-xs text-ink-faint">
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
                            className="flex cursor-pointer flex-col gap-3 rounded-xl border border-line bg-surface-2 p-4 text-left transition-colors hover:border-line-strong"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-gold">
                                  {progress.challengeSnapshot.category}
                                </span>
                                <h3 className="font-serif-editorial line-clamp-1 text-base font-bold text-ink">
                                  {progress.challengeSnapshot.title}
                                </h3>
                              </div>
                              <span className="shrink-0 text-xs font-bold tabular-nums text-ink">
                                {stats.percent}%
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                                <div
                                  className="h-full rounded-full bg-gold transition-all duration-300"
                                  style={{ width: `${stats.percent}%` }}
                                />
                              </div>
                              <p className="text-[11px] tabular-nums text-ink-soft">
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
                  <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
                    <Trophy className="h-3.5 w-3.5 text-accent-ink" />
                    Concluídos ({completedEntries.length})
                  </h2>

                  {completedEntries.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line bg-surface-2/50 px-4 py-8 text-center text-xs text-ink-faint">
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
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accent/8 p-4 text-left transition-colors hover:border-accent/70"
                        >
                          <div className="min-w-0">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-accent-ink">
                              <CheckCircle2 className="h-3 w-3" />
                              Concluído
                            </span>
                            <h3 className="font-serif-editorial mt-0.5 line-clamp-1 text-base font-bold text-ink">
                              {progress.challengeSnapshot.title}
                            </h3>
                            <p className="mt-0.5 text-[11px] tabular-nums text-ink-soft">
                              {progress.challengeSnapshot.totalBooks}{' '}
                              {progress.challengeSnapshot.totalBooks === 1 ? 'livro' : 'livros'}
                              {progress.completedAt
                                ? ` · ${new Date(progress.completedAt).toLocaleDateString('pt-BR')}`
                                : ''}
                            </p>
                          </div>
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white">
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

      <footer className="border-t border-line bg-surface pb-[calc(5.25rem+env(safe-area-inset-bottom))] pt-8 md:py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <BrandLogo />
            <p className="mt-2 text-xs text-ink-soft">
              Acompanhe suas leituras, compartilhe com amigos e monte seu box.
            </p>
          </div>
          <p className="text-xs text-ink-faint">
            Feito por{' '}
            <a
              className="font-medium text-ink-soft underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
              target="_blank"
              rel="noreferrer"
              href="https://www.instagram.com/fabricio.silva01/"
            >
              Fabricio Silva
            </a>
          </p>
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
            onRemoveFromRead={(b) => void handleRemoveFromRead(b.id, b.title)}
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
