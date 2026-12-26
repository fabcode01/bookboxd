import type { Book } from '../types/bookbox';

interface GoogleBooksVolumeInfo {
  title?: string;
  authors?: string[];
  publishedDate?: string;
  description?: string;
  pageCount?: number;
  categories?: string[];
  language?: string;
  publisher?: string;
  averageRating?: number;
  ratingsCount?: number;
  imageLinks?: {
    smallThumbnail?: string;
    thumbnail?: string;
    small?: string;
    medium?: string;
    large?: string;
    extraLarge?: string;
  };
  industryIdentifiers?: Array<{
    type: string;
    identifier: string;
  }>;
}

interface GoogleBooksItem {
  id: string;
  volumeInfo?: GoogleBooksVolumeInfo;
}

interface GoogleBooksResponse {
  totalItems?: number;
  items?: GoogleBooksItem[];
}

interface OpenLibraryDoc {
  key: string;
  title?: string;
  author_name?: string[];
  authors?: Array<{ name?: string }>;
  first_publish_year?: number;
  number_of_pages_median?: number;
  subject?: string[];
  isbn?: string[];
  cover_i?: number;
  cover_id?: number;
  publisher?: string[];
  language?: string[];
}

interface OpenLibrarySearchResponse {
  numFound?: number;
  docs?: OpenLibraryDoc[];
}

interface OpenLibraryWorksResponse {
  works?: OpenLibraryDoc[];
}

interface OpenLibraryWorkDetail {
  description?: string | { value?: string };
}

const GOOGLE_BOOKS_ENDPOINT = 'https://www.googleapis.com/books/v1/volumes';
const OPEN_LIBRARY_SEARCH = 'https://openlibrary.org/search.json';
const OPEN_LIBRARY_TRENDING = 'https://openlibrary.org/trending/daily.json';
const OPEN_LIBRARY_SUBJECT = 'https://openlibrary.org/subjects';

const JUNK_TITLE_REGEX = /\b(summary|study guide|workbook|sparknotes|cliffnotes|resumo|análise crítica|guia de estudo)\b/i;

// Cache leve em memória para evitar estourar cota ao trocar de aba
const searchCache = new Map<string, { timestamp: number; data: SearchBooksResult }>();
const descriptionCache = new Map<string, string>();
const CACHE_TTL_MS = 1000 * 60 * 10; // 10 min

function hasGoogleApiKey(): string | undefined {
  const key = (import.meta.env.VITE_GOOGLE_BOOKS_API_KEY as string | undefined)?.trim();
  return key || undefined;
}

function upgradeCoverUrl(url?: string): string | undefined {
  if (!url) return undefined;
  return url
    .replace(/^http:\/\//i, 'https://')
    .replace('&edge=curl', '');
}

function stripHtml(text?: string): string {
  if (!text) return '';
  return text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function parseYear(dateStr?: string): number | undefined {
  if (!dateStr) return undefined;
  const match = dateStr.match(/\b(\d{4})\b/);
  return match ? Number(match[1]) : undefined;
}

function isIsbnQuery(query: string): string | null {
  const cleaned = query.replace(/[-\s]/g, '');
  if (/^\d{10}$/.test(cleaned) || /^\d{13}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

function normalizeKey(book: Book): string {
  const title = book.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 28);
  const author = (book.authors[0] ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 14);
  return `${title}|${author}`;
}

function isPortugueseLanguage(lang?: string): boolean {
  if (!lang) return false;
  const norm = lang.toLowerCase();
  return norm === 'por' || norm === 'pt' || norm.startsWith('pt-') || norm.startsWith('pt_');
}

function sortPortugueseFirst(books: Book[]): Book[] {
  const pt: Book[] = [];
  const other: Book[] = [];
  for (const book of books) {
    if (isPortugueseLanguage(book.language)) pt.push(book);
    else other.push(book);
  }
  return [...pt, ...other];
}

function interleaveGroups(groups: Book[][]): Book[] {
  const result: Book[] = [];
  const maxLen = groups.reduce((max, g) => Math.max(max, g.length), 0);
  for (let i = 0; i < maxLen; i += 1) {
    for (const group of groups) {
      if (i < group.length) result.push(group[i]);
    }
  }
  return result;
}

function curateBooks(raw: Book[], options: { requireCover?: boolean } = {}): Book[] {
  const seen = new Set<string>();
  const result: Book[] = [];

  for (const book of raw) {
    if (JUNK_TITLE_REGEX.test(book.title)) continue;
    if (options.requireCover && !(book.coverLarge ?? book.thumbnail)) continue;

    const key = normalizeKey(book);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(book);
  }

  return result;
}

function mapGoogleBook(item: GoogleBooksItem): Book | null {
  const info = item.volumeInfo;
  if (!info?.title) return null;

  const isbn10 = info.industryIdentifiers?.find((id) => id.type === 'ISBN_10')?.identifier;
  const isbn13 = info.industryIdentifiers?.find((id) => id.type === 'ISBN_13')?.identifier;
  const rawThumb = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail;
  const rawLarge =
    info.imageLinks?.extraLarge ??
    info.imageLinks?.large ??
    info.imageLinks?.medium ??
    info.imageLinks?.small ??
    info.imageLinks?.thumbnail;

  return {
    id: item.id,
    isbn10,
    isbn13,
    title: info.title,
    authors: info.authors?.length ? info.authors : ['Autor desconhecido'],
    publishedYear: parseYear(info.publishedDate),
    pageCount: info.pageCount,
    categories: info.categories ?? [],
    description: stripHtml(info.description),
    thumbnail: upgradeCoverUrl(rawThumb),
    coverLarge: upgradeCoverUrl(rawLarge),
    language: info.language,
    publisher: info.publisher,
    averageRating: info.averageRating,
    ratingsCount: info.ratingsCount,
    source: 'google_books',
  };
}

function mapOpenLibraryDoc(doc: OpenLibraryDoc, fallbackCategory?: string): Book | null {
  if (!doc.title) return null;
  const workId = doc.key.replace(/^\/works\//, '');
  const coverId = doc.cover_i ?? doc.cover_id;
  const coverUrl = coverId
    ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
    : undefined;
  const authors = doc.author_name?.length
    ? doc.author_name
    : doc.authors?.map((a) => a.name).filter((n): n is string => Boolean(n)) ?? [
        'Autor desconhecido',
      ];
  const isbn13 = doc.isbn?.find((i) => i.length === 13);
  const isbn10 = doc.isbn?.find((i) => i.length === 10);

  return {
    id: `ol_${workId}`,
    isbn10,
    isbn13,
    title: doc.title,
    authors: authors.length ? authors : ['Autor desconhecido'],
    publishedYear: doc.first_publish_year,
    pageCount: doc.number_of_pages_median,
    categories: doc.subject?.slice(0, 3) ?? (fallbackCategory ? [fallbackCategory] : []),
    description: '',
    thumbnail: coverUrl,
    coverLarge: coverUrl,
    language: doc.language?.[0],
    publisher: doc.publisher?.[0],
    source: 'open_library',
  };
}

export interface SearchBooksResult {
  books: Book[];
  totalItems: number;
  provider: 'google_books' | 'open_library';
  googleRateLimited?: boolean;
}

function getCached(key: string): SearchBooksResult | null {
  const entry = searchCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    searchCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key: string, data: SearchBooksResult) {
  searchCache.set(key, { timestamp: Date.now(), data });
}

export async function searchBooks(
  rawQuery: string,
  options: {
    maxResults?: number;
    signal?: AbortSignal;
    preferPortuguese?: boolean;
    strictPortuguese?: boolean;
    requireCover?: boolean;
    orderBy?: 'relevance' | 'newest';
  } = {}
): Promise<SearchBooksResult> {
  const query = rawQuery.trim();
  const maxResults = options.maxResults ?? 20;
  const preferPortuguese = options.preferPortuguese ?? true;
  const strictPortuguese = options.strictPortuguese ?? false;

  if (!query) {
    return { books: [], totalItems: 0, provider: 'google_books' };
  }

  const cacheKey = `search:${query}:${maxResults}:${preferPortuguese ? (strictPortuguese ? 'pt-strict' : 'pt') : 'any'}:${options.requireCover ? 'cov' : 'all'}:${options.orderBy ?? 'relevance'}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const isbn = isIsbnQuery(query);
  const formattedQuery = isbn ? `isbn:${isbn}` : query;
  const apiKey = hasGoogleApiKey();
  let googleRateLimited = false;

  const fetchGoogle = async (restrictPt: boolean) => {
    const params = new URLSearchParams({
      q: formattedQuery,
      maxResults: String(Math.min(maxResults + 16, 40)),
      printType: 'books',
      orderBy: options.orderBy ?? 'relevance',
    });

    if (restrictPt && !isbn) {
      params.set('langRestrict', 'pt');
    }
    if (apiKey) {
      params.set('key', apiKey);
    }

    const response = await fetch(`${GOOGLE_BOOKS_ENDPOINT}?${params.toString()}`, {
      signal: options.signal,
    });

    if (response.status === 429) {
      googleRateLimited = true;
      return { books: [] as Book[], totalItems: 0 };
    }
    if (!response.ok) {
      return { books: [] as Book[], totalItems: 0 };
    }
    const data = (await response.json()) as GoogleBooksResponse;
    const mapped = (data.items ?? [])
      .map(mapGoogleBook)
      .filter((b): b is Book => b !== null);
    return { books: mapped, totalItems: data.totalItems ?? mapped.length };
  };

  // 1) Tenta Google Books API primeiro (priorizando edições PT-BR)
  try {
    const primary = await fetchGoogle(preferPortuguese);
    const curatedPrimary = curateBooks(sortPortugueseFirst(primary.books), {
      requireCover: options.requireCover,
    });
    const ptOnly = curatedPrimary.filter((b) => isPortugueseLanguage(b.language));

    if (strictPortuguese && !isbn) {
      if (ptOnly.length > 0) {
        const result: SearchBooksResult = {
          books: ptOnly.slice(0, maxResults),
          totalItems: primary.totalItems,
          provider: 'google_books',
        };
        setCached(cacheKey, result);
        return result;
      }
    } else if (preferPortuguese && !isbn) {
      // Se achou pelo menos 3 em PT-BR, foca 100% em PT-BR; senão completa com outros
      const chosen =
        ptOnly.length >= 3
          ? ptOnly.slice(0, maxResults)
          : curatedPrimary.slice(0, maxResults);
      if (chosen.length > 0) {
        const result: SearchBooksResult = {
          books: chosen,
          totalItems: primary.totalItems,
          provider: 'google_books',
        };
        setCached(cacheKey, result);
        return result;
      }
      // Se não achou nada com langRestrict=pt, tenta busca global para não deixar vazio
      if (!googleRateLimited) {
        const fallback = await fetchGoogle(false);
        const curatedFallback = curateBooks(sortPortugueseFirst(fallback.books), {
          requireCover: options.requireCover,
        }).slice(0, maxResults);
        if (curatedFallback.length > 0) {
          const result: SearchBooksResult = {
            books: curatedFallback,
            totalItems: fallback.totalItems,
            provider: 'google_books',
          };
          setCached(cacheKey, result);
          return result;
        }
      }
    } else if (curatedPrimary.length > 0) {
      const result: SearchBooksResult = {
        books: curatedPrimary.slice(0, maxResults),
        totalItems: primary.totalItems,
        provider: 'google_books',
      };
      setCached(cacheKey, result);
      return result;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
  }

  // 2) Fallback automático: Open Library (priorizando idioma português)
  const fetchOpenLibrary = async (restrictPor: boolean) => {
    const q = isbn ? `isbn:${isbn}` : restrictPor ? `${query} language:por` : query;
    const olParams = new URLSearchParams({
      q,
      limit: String(Math.min(maxResults + 16, 40)),
      fields:
        'key,title,author_name,first_publish_year,number_of_pages_median,subject,isbn,cover_i,publisher,language',
    });

    const olResponse = await fetch(`${OPEN_LIBRARY_SEARCH}?${olParams.toString()}`, {
      signal: options.signal,
    });

    if (!olResponse.ok) {
      throw new Error('Não foi possível consultar o catálogo de livros agora.');
    }

    const olData = (await olResponse.json()) as OpenLibrarySearchResponse;
    const mapped = (olData.docs ?? [])
      .map((doc) => mapOpenLibraryDoc(doc))
      .filter((b): b is Book => b !== null);
    return { books: mapped, totalItems: olData.numFound ?? mapped.length };
  };

  let olPrimary = await fetchOpenLibrary(preferPortuguese && !isbn);
  if (preferPortuguese && !isbn && olPrimary.books.length < 3 && !strictPortuguese) {
    const olBroad = await fetchOpenLibrary(false);
    olPrimary = {
      books: [...olPrimary.books, ...olBroad.books],
      totalItems: Math.max(olPrimary.totalItems, olBroad.totalItems),
    };
  }

  const prioritized = sortPortugueseFirst(olPrimary.books);
  // Prioriza resultados com capa (mantendo PT-BR na frente)
  const withCover = curateBooks(prioritized, { requireCover: true });
  const curated = options.requireCover
    ? withCover.slice(0, maxResults)
    : curateBooks([...withCover, ...prioritized]).slice(0, maxResults);

  const result: SearchBooksResult = {
    books: curated,
    totalItems: olPrimary.totalItems,
    provider: 'open_library',
    googleRateLimited,
  };
  setCached(cacheKey, result);
  return result;
}

export interface DiscoverShelfSpec {
  id: string;
  title: string;
  subtitle?: string;
  googleQuery: string;
  /** Consultas curadas para trazer livros populares em PT-BR com capa no Google Books. */
  ptQueries: string[];
  openLibrarySubject?: string;
  isTrending?: boolean;
  categoryLabel?: string;
  orderBy?: 'relevance' | 'newest';
}

export const DISCOVER_SHELVES: DiscoverShelfSpec[] = [
  {
    id: 'trending',
    title: 'Em alta agora',
    subtitle: 'Destaques populares em português para sua próxima leitura',
    googleQuery: 'Torto Arado',
    ptQueries: ['Torto Arado', 'Carla Madeira', 'Raphael Montes', 'Taylor Jenkins Reid'],
    isTrending: true,
    categoryLabel: 'Em alta',
  },
  {
    id: 'brazilian',
    title: 'Literatura brasileira',
    subtitle: 'Grandes vozes nacionais em edições com capa e sinopse',
    googleQuery: 'inauthor:"Machado de Assis"',
    ptQueries: [
      'inauthor:"Machado de Assis"',
      'inauthor:"Clarice Lispector"',
      'inauthor:"Jorge Amado"',
    ],
    openLibrarySubject: 'brazilian_literature',
    categoryLabel: 'Brasileira',
  },
  {
    id: 'scifi',
    title: 'Ficção científica',
    subtitle: 'Mundos distantes, distopias e futuros possíveis em PT-BR',
    googleQuery: 'Duna Frank Herbert',
    ptQueries: [
      'Duna Frank Herbert',
      'inauthor:"Isaac Asimov"',
      'Admirável Mundo Novo',
      'Fahrenheit 451',
    ],
    openLibrarySubject: 'science_fiction',
    categoryLabel: 'Ficção Científica',
  },
  {
    id: 'fantasy',
    title: 'Fantasia & Aventura',
    subtitle: 'Sagas épicas, magia e universos inesquecíveis em PT-BR',
    googleQuery: 'O Senhor dos Anéis',
    ptQueries: [
      'O Senhor dos Anéis',
      'inauthor:"J. K. Rowling"',
      'inauthor:"Rick Riordan"',
      'As Crônicas de Gelo e Fogo',
    ],
    openLibrarySubject: 'fantasy',
    categoryLabel: 'Fantasia',
  },
  {
    id: 'mystery',
    title: 'Suspense & Mistério',
    subtitle: 'Tramas tensas e reviravoltas até a última página em PT-BR',
    googleQuery: 'inauthor:"Agatha Christie"',
    ptQueries: [
      'inauthor:"Agatha Christie"',
      'inauthor:"Harlan Coben"',
      'inauthor:"Stephen King"',
    ],
    openLibrarySubject: 'mystery_and_detective_stories',
    categoryLabel: 'Suspense',
  },
  {
    id: 'classics',
    title: 'Clássicos atemporais',
    subtitle: 'Obras essenciais traduzidas que marcaram gerações',
    googleQuery: 'inauthor:"Jane Austen"',
    ptQueries: [
      'inauthor:"Jane Austen"',
      'inauthor:"Dostoiévski"',
      'Cem Anos de Solidão',
      'O Pequeno Príncipe',
    ],
    openLibrarySubject: 'classics',
    categoryLabel: 'Clássicos',
  },
];

export async function fetchDiscoverShelf(
  shelf: DiscoverShelfSpec,
  options: { limit?: number; signal?: AbortSignal } = {}
): Promise<SearchBooksResult> {
  const limit = options.limit ?? 14;
  const cacheKey = `shelf:${shelf.id}:${limit}:pt`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const apiKey = hasGoogleApiKey();
  let googleRateLimited = false;

  // Se há chave do Google Books, busca prateleiras curadas em PT-BR e intercala autores/títulos
  if (apiKey) {
    try {
      const queries = shelf.ptQueries.length ? shelf.ptQueries : [shelf.googleQuery];
      const settled = await Promise.allSettled(
        queries.map((q) =>
          searchBooks(q, {
            maxResults: Math.max(8, Math.ceil(limit / queries.length) + 4),
            signal: options.signal,
            preferPortuguese: true,
            strictPortuguese: true,
            requireCover: true,
            orderBy: shelf.orderBy ?? 'relevance',
          })
        )
      );

      const groups: Book[][] = [];
      for (const item of settled) {
        if (item.status === 'fulfilled') {
          if (item.value.googleRateLimited) googleRateLimited = true;
          if (item.value.provider === 'google_books' && item.value.books.length > 0) {
            groups.push(item.value.books);
          }
        } else if (item.reason instanceof DOMException && item.reason.name === 'AbortError') {
          throw item.reason;
        }
      }

      const interleaved = curateBooks(interleaveGroups(groups), { requireCover: true }).slice(
        0,
        limit
      );

      if (interleaved.length >= 4) {
        const result: SearchBooksResult = {
          books: interleaved,
          totalItems: interleaved.length,
          provider: 'google_books',
        };
        setCached(cacheKey, result);
        return result;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
    }
  } else {
    googleRateLimited = true;
  }

  // Sem chave (ou em caso de 429): Open Library priorizando obras com edição em português
  const url = shelf.isTrending
    ? `${OPEN_LIBRARY_TRENDING}?limit=${limit + 12}`
    : `${OPEN_LIBRARY_SUBJECT}/${shelf.openLibrarySubject ?? 'fiction'}.json?limit=${limit + 16}`;

  const response = await fetch(url, { signal: options.signal });
  if (!response.ok) {
    throw new Error(`Não foi possível carregar a prateleira "${shelf.title}".`);
  }

  const data = (await response.json()) as OpenLibraryWorksResponse;
  const mapped = (data.works ?? [])
    .map((doc) => mapOpenLibraryDoc(doc, shelf.categoryLabel))
    .filter((b): b is Book => b !== null);
  const curated = curateBooks(sortPortugueseFirst(mapped), { requireCover: true }).slice(
    0,
    limit
  );

  const result: SearchBooksResult = {
    books: curated,
    totalItems: curated.length,
    provider: 'open_library',
    googleRateLimited,
  };
  setCached(cacheKey, result);
  return result;
}

/**
 * Busca a sinopse completa sob demanda quando o livro vem da Open Library sem descrição.
 */
export async function fetchBookDescription(book: Book): Promise<string> {
  if (book.description) return book.description;
  if (book.source !== 'open_library') return '';

  const cached = descriptionCache.get(book.id);
  if (cached !== undefined) return cached;

  const workId = book.id.replace(/^ol_/, '');
  try {
    const response = await fetch(`https://openlibrary.org/works/${workId}.json`);
    if (!response.ok) return '';
    const data = (await response.json()) as OpenLibraryWorkDetail;
    const raw =
      typeof data.description === 'string'
        ? data.description
        : data.description?.value ?? '';
    const cleaned = stripHtml(raw)
      .replace(/\s*\(\[source\].*$/i, '')
      .trim();
    descriptionCache.set(book.id, cleaned);
    return cleaned;
  } catch {
    return '';
  }
}

export function isGoogleBooksKeyConfigured(): boolean {
  return Boolean(hasGoogleApiKey());
}

/**
 * Busca um livro específico por ID (Google Books volumeId ou Open Library `ol_<workId>`).
 * Usado para abrir links compartilhados `/?book=<id>`.
 */
export async function fetchBookById(bookId: string): Promise<Book | null> {
  const id = bookId.trim();
  if (!id) return null;

  try {
    if (id.startsWith('ol_')) {
      const workId = id.replace(/^ol_/, '');
      const res = await fetch(`https://openlibrary.org/works/${encodeURIComponent(workId)}.json`);
      if (!res.ok) return null;
      const data = (await res.json()) as {
        title?: string;
        description?: string | { value?: string };
        covers?: number[];
        subjects?: string[];
        first_publish_date?: string;
        authors?: Array<{ author?: { key?: string } }>;
      };
      if (!data.title) return null;

      const coverId = data.covers?.find((c) => c > 0);
      const coverUrl = coverId
        ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
        : undefined;
      const rawDesc =
        typeof data.description === 'string'
          ? data.description
          : (data.description?.value ?? '');
      const cleanedDesc = stripHtml(rawDesc)
        .replace(/\s*\(\[source\].*$/i, '')
        .trim();

      let authorNames: string[] = [];
      const firstAuthorKey = data.authors?.[0]?.author?.key;
      if (firstAuthorKey) {
        try {
          const authorRes = await fetch(`https://openlibrary.org${firstAuthorKey}.json`);
          if (authorRes.ok) {
            const authorData = (await authorRes.json()) as { name?: string };
            if (authorData.name) authorNames = [authorData.name];
          }
        } catch {
          // fallback abaixo
        }
      }

      return {
        id,
        title: data.title,
        authors: authorNames.length ? authorNames : ['Autor desconhecido'],
        publishedYear: parseYear(data.first_publish_date),
        categories: data.subjects?.slice(0, 3) ?? [],
        description: cleanedDesc,
        thumbnail: coverUrl,
        coverLarge: coverUrl,
        source: 'open_library',
      };
    }

    const apiKey = hasGoogleApiKey();
    const url = `${GOOGLE_BOOKS_ENDPOINT}/${encodeURIComponent(id)}${apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const item = (await res.json()) as GoogleBooksItem;
    return mapGoogleBook(item);
  } catch {
    return null;
  }
}
