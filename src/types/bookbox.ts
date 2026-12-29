export type ReadingStatus = 'want_to_read' | 'reading' | 'read';

/**
 * Representação normalizada de um livro vinda da Google Books API
 * (com fallback automático para Open Library).
 */
export interface Book {
  id: string; // volumeId do Google Books ou workId do Open Library
  isbn10?: string;
  isbn13?: string;
  title: string;
  authors: string[];
  publishedYear?: number;
  pageCount?: number;
  categories: string[];
  description: string;
  thumbnail?: string;
  coverLarge?: string;
  language?: string;
  publisher?: string;
  averageRating?: number;
  ratingsCount?: number;
  source: 'google_books' | 'open_library';
}

/**
 * Coleção Firestore: `users/{uid}`
 */
export interface UserProfile {
  uid: string;
  username: string; // único, lowercase, ex: "leitor_sp"
  displayName: string;
  email: string;
  avatarUrl?: string;
  bio?: string;
  /** Até 4 livros favoritos em destaque no perfil (estilo Letterboxd). */
  favoriteBookIds: string[];
  /** Snapshot leve dos 4 favoritos para evitar N leituras no carregamento do perfil. */
  favoriteBooksPreview?: Array<{
    bookId: string;
    title: string;
    coverUrl?: string;
    author?: string;
  }>;
  stats: {
    totalRead: number;
    pagesReadThisYear: number;
    currentYear: number;
    averageRating: number;
    ratingsCount: number;
    reviewsCount: number;
    listsCount: number;
  };
  followersCount: number;
  followingCount: number;
  notificationsLastSeenAt?: string;
  createdAt: string; // ISO ou Firestore Timestamp
  updatedAt: string;
}

/**
 * Coleção Firestore: `books/{bookId}`
 * Cache leve e compartilhado de livros já interagidos pela comunidade
 * (evita chamadas repetidas à Google Books API).
 */
export interface BookCacheDoc {
  bookId: string;
  isbn13?: string;
  title: string;
  authors: string[];
  coverUrl?: string;
  publishedYear?: number;
  pageCount?: number;
  categories: string[];
  description: string;
  communityStats: {
    readsCount: number;
    ratingsCount: number;
    ratingSum: number;
    averageRating: number;
    likesCount: number;
    listsCount: number;
  };
  updatedAt: string;
}

/**
 * Coleção Firestore: `userBooks/{uid}_{bookId}`
 * Estado atual do usuário em relação a um livro (estante rápida + última nota).
 */
export interface UserBookState {
  id: string; // `${uid}_${bookId}`
  uid: string;
  bookId: string;
  status?: ReadingStatus;
  isFavorite: boolean;
  rating?: number; // 0.5 a 5.0 (incrementos de 0.5)
  lastReadDate?: string; // YYYY-MM-DD
  bookSnapshot: {
    title: string;
    authors: string[];
    coverUrl?: string;
    pageCount?: number;
    publishedYear?: number;
    categories: string[];
  };
  updatedAt: string;
}

/**
 * Coleção Firestore: `logs/{logId}`
 * Entrada individual no diário de leitura / resenha.
 * Um mesmo livro pode ter múltiplos logs (ex: releituras em anos diferentes).
 */
export interface ReadingLog {
  id: string;
  uid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl?: string;
  bookId: string;
  bookSnapshot: {
    title: string;
    authors: string[];
    coverUrl?: string;
    pageCount?: number;
    publishedYear?: number;
  };
  rating?: number; // 0.5 a 5.0
  readDate: string; // YYYY-MM-DD
  reviewText?: string;
  isReread: boolean;
  containsSpoilers: boolean;
  isLiked: boolean;
  likesCount: number;
  commentsCount: number;
  visibility: 'public' | 'followers' | 'private';
  createdAt: string;
  updatedAt: string;
}

/**
 * Coleção Firestore: `lists/{listId}`
 * Listas temáticas personalizadas (ex: "Ficção científica essencial").
 */
export interface BookList {
  id: string;
  ownerUid: string;
  ownerUsername: string;
  title: string;
  slug: string;
  description?: string;
  isPublic: boolean;
  isRanked: boolean;
  tags: string[];
  itemsCount: number;
  likesCount: number;
  /** Preview das primeiras 4–5 capas para renderização rápida nos cards de lista. */
  coverPreviews: Array<{
    bookId: string;
    title: string;
    coverUrl?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

/**
 * Subcoleção Firestore: `lists/{listId}/items/{bookId}`
 */
export interface BookListItem {
  bookId: string;
  order: number;
  note?: string;
  bookSnapshot: {
    title: string;
    authors: string[];
    coverUrl?: string;
    publishedYear?: number;
    pageCount?: number;
  };
  addedAt: string;
}

/**
 * Subcoleção Firestore: `users/{uid}/following/{targetUid}`
 * e `users/{targetUid}/followers/{uid}`
 */
export interface SocialUserRef {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  createdAt: string;
}

/**
 * Subcoleção Firestore: `logs/{logId}/comments/{commentId}`
 */
export interface LogComment {
  id: string;
  logId: string;
  uid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl?: string;
  text: string;
  createdAt: string;
}

export type ChallengeStatus = 'in_progress' | 'completed';

/**
 * Livro individual dentro de um desafio de leitura.
 */
export interface ChallengeBook {
  bookId: string;
  title: string;
  authors: string[];
  coverUrl?: string;
  publishedYear?: number;
  pageCount?: number;
  order: number;
  /** Usado para buscar a capa automaticamente em desafios pré-prontos. */
  searchQuery?: string;
}

/**
 * Coleção Firestore: `challenges/{challengeId}`
 * Pode ser um desafio pré-pronto (isPreset) ou criado por um usuário.
 */
export interface ReadingChallenge {
  id: string;
  title: string;
  description: string;
  category: string;
  isPreset: boolean;
  isPublic: boolean;
  creatorUid: string;
  creatorUsername: string;
  creatorDisplayName: string;
  creatorAvatarUrl?: string;
  books: ChallengeBook[];
  participantsCount?: number;
  accentColor?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Coleção Firestore: `userChallenges/{uid}_{challengeId}`
 * Progresso individual de um usuário em um desafio aceito.
 */
export interface UserChallengeProgress {
  id: string; // `${uid}_${challengeId}`
  uid: string;
  challengeId: string;
  status: ChallengeStatus;
  completedBookIds: string[];
  startedAt: string;
  completedAt?: string;
  updatedAt: string;
  /** Snapshot leve para exibir no perfil mesmo se o desafio original mudar. */
  challengeSnapshot: {
    title: string;
    category: string;
    totalBooks: number;
    isPreset: boolean;
    coverUrls: string[];
    creatorDisplayName: string;
  };
}
