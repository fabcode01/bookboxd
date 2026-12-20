import { useState } from 'react';
import {
  AlertCircle,
  Cloud,
  Heart,
  LogIn,
  LogOut,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { Navbar, type NavSection } from './components/layout/Navbar';
import { BookDetailModal } from './components/books/BookDetailModal';
import { DiscoverView } from './components/discover/DiscoverView';
import { DiaryView } from './components/diary/DiaryView';
import { FeedView } from './components/social/FeedView';
import { SocialView } from './components/social/SocialView';
import { UserProfileView } from './components/social/UserProfileView';
import { useDebounce } from './hooks/useDebounce';
import { useAuth } from './hooks/useAuth';
import { useLibrary } from './hooks/useLibrary';
import { useSocial } from './hooks/useSocial';
import { isFirebaseConfigured } from './services/firebase';
import type { Book, SocialUserRef } from './types/bookbox';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('discover');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [viewedUser, setViewedUser] = useState<SocialUserRef | null>(null);
  const [socialInitialTab, setSocialInitialTab] = useState<'following' | 'followers'>('following');
  const [socialReturnSection, setSocialReturnSection] = useState<NavSection>('feed');

  const debouncedQuery = useDebounce(searchQuery, 420);

  const { user, profile, authError, signInWithGoogle, logout, clearAuthError } = useAuth();
  const {
    userBooks,
    logs,
    stats,
    isCloud,
    syncError,
    setBookStatus,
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

  const activeBannerError = authError ?? syncError;

  const favoriteBooks = Object.values(userBooks).filter((b) => b.isFavorite);
  const wantToReadBooks = Object.values(userBooks).filter((b) => b.status === 'want_to_read');

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        activeSection={activeSection}
        onChangeSection={(section) => {
          setViewedUser(null);
          setActiveSection(section);
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={(val) => {
          setSearchQuery(val);
          setActiveSection('discover');
        }}
        savedCount={logs.length}
        isFirebaseConfigured={isFirebaseConfigured}
        user={user}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void logout()}
      />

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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        {activeSection === 'discover' && (
          <DiscoverView
            searchQuery={debouncedQuery}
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
            <div className="mb-6 flex items-end justify-between border-b border-[#262e3d] pb-4">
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
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#262e3d] bg-[#151a22] px-3.5 py-2 text-xs font-semibold text-[#eef2f6] transition-colors hover:border-[#10e072] hover:text-[#10e072]"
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
                  count: stats.totalRead,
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
          <section className="mx-auto max-w-4xl space-y-8">
            <div className="rounded-2xl border border-[#262e3d] bg-[#151a22] p-6">
              {/* Linha superior: Identidade + Seguidores/Seguindo separados no topo */}
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-center gap-4">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName ?? 'Avatar'}
                      className="h-16 w-16 rounded-full border border-[#10e072]/40 object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#10e072]/40 bg-[#10e072]/10 text-xl font-bold text-[#10e072]">
                      {(user?.displayName ?? 'B')[0].toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-serif-editorial text-2xl font-bold text-[#eef2f6]">
                        {user ? user.displayName ?? 'Leitor' : 'Leitor (Visitante)'}
                      </h1>
                      {isCloud && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#10e072]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#10e072]">
                          <Cloud className="h-3 w-3" />
                          Sincronizado
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#9aa5b5]">
                      {user
                        ? `@${profile?.username ?? user.email?.split('@')[0] ?? 'leitor'} · ${user.email}`
                        : 'Entre com sua conta Google para salvar livros, notas e resenhas na nuvem.'}
                    </p>
                    <div className="mt-3">
                      {user ? (
                        <button
                          type="button"
                          onClick={() => void logout()}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#262e3d] bg-[#1c222d] px-3 py-1.5 text-xs font-semibold text-[#c3cdd9] transition-colors hover:border-[#344054] hover:text-[#eef2f6]"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Sair da conta
                        </button>
                      ) : (
                        isFirebaseConfigured && (
                          <button
                            type="button"
                            onClick={() => void signInWithGoogle()}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10e072] px-4 py-1.5 text-xs font-bold text-[#07120c] transition-colors hover:bg-[#2cf088]"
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
                <div className="flex items-center gap-2 self-start rounded-xl border border-[#262e3d] bg-[#0e1116]/70 px-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => openSocialTab('followers')}
                    className="flex cursor-pointer items-baseline gap-1.5 rounded-lg px-3 py-1 transition-colors hover:bg-[#1c222d]"
                  >
                    <span className="text-sm font-bold tabular-nums text-[#eef2f6]">
                      {followers.length}
                    </span>
                    <span className="text-xs text-[#9aa5b5]">Seguidores</span>
                  </button>
                  <span className="h-4 w-px bg-[#262e3d]" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => openSocialTab('following')}
                    className="flex cursor-pointer items-baseline gap-1.5 rounded-lg px-3 py-1 transition-colors hover:bg-[#1c222d]"
                  >
                    <span className="text-sm font-bold tabular-nums text-[#eef2f6]">
                      {following.length}
                    </span>
                    <span className="text-xs text-[#9aa5b5]">Seguindo</span>
                  </button>
                </div>
              </div>

              {/* Estatísticas de leitura separadas abaixo */}
              <div className="mt-5 grid grid-cols-3 gap-4 border-t border-[#262e3d]/80 pt-4 text-center sm:max-w-md sm:text-left">
                <div>
                  <p className="text-xl font-bold tabular-nums text-[#eef2f6]">
                    {stats.totalRead}
                  </p>
                  <p className="text-[11px] uppercase tracking-wider text-[#697586]">Lidos</p>
                </div>
                <div>
                  <p className="text-xl font-bold tabular-nums text-[#eef2f6]">
                    {stats.pagesReadThisYear.toLocaleString('pt-BR')}
                  </p>
                  <p className="text-[11px] uppercase tracking-wider text-[#697586]">
                    Págs {new Date().getFullYear()}
                  </p>
                </div>
                <div>
                  <p className="inline-flex items-center gap-1 text-xl font-bold tabular-nums text-[#10e072]">
                    <Star className="h-4 w-4 fill-[#10e072]" />
                    {stats.averageRating > 0 ? stats.averageRating.toFixed(1) : '—'}
                  </p>
                  <p className="text-[11px] uppercase tracking-wider text-[#697586]">Média</p>
                </div>
              </div>
            </div>

            {/* 4 Favoritos (estilo Letterboxd) */}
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
                          className="cursor-pointer p-3 text-xs text-[#697586] transition-colors hover:text-[#10e072]"
                        >
                          + Escolher favorito
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-[#262e3d]/60 bg-[#0e1116] py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#697586] sm:flex-row sm:px-6 lg:px-8">
          <p>Bookboxd</p>
          <p>Feito com ❤️ <a className='underline' target='_blank' href="https://www.instagram.com/fabricio.silva01/">Fabricio Silva</a></p>
        </div>
      </footer>

      <BookDetailModal
        book={selectedBook}
        userState={selectedBook ? userBooks[selectedBook.id] : undefined}
        existingLogs={selectedBook ? logs.filter((l) => l.bookId === selectedBook.id) : []}
        syncError={syncError}
        onClose={() => setSelectedBook(null)}
        onSetStatus={setBookStatus}
        onToggleFavorite={toggleFavorite}
        onSetRating={setBookRating}
        onSaveLog={addLog}
      />
    </div>
  );
}
