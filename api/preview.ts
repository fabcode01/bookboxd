interface VercelReq {
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  setHeader: (name: string, value: string) => void;
  send: (body: string) => void;
}

interface PreviewMeta {
  title: string;
  description: string;
  image: string;
  url: string;
  cardType?: 'summary' | 'summary_large_image';
}

const DEFAULT_TITLE =
  'BookBoxd - Acompanhe suas leituras. Compartilhe com amigos. Monte seu box';
const DEFAULT_DESCRIPTION =
  'Acompanhe suas leituras. Compartilhe com amigos. Monte seu box.';
const DEFAULT_ORIGIN = 'https://bookboxd-lime.vercel.app';
const DEFAULT_IMAGE = `${DEFAULT_ORIGIN}/og-image.png`;

const PRESET_PREVIEWS: Record<
  string,
  { title: string; description: string; firstBookQuery: string }
> = {
  preset_dune: {
    title: 'Saga Duna',
    description:
      'A jornada completa da hexalogia original de Frank Herbert por Arrakis — 6 livros em ordem.',
    firstBookQuery: 'Duna Frank Herbert',
  },
  preset_harry_potter: {
    title: 'Saga Harry Potter',
    description:
      'Todos os 7 livros da jornada mágica em Hogwarts, da Pedra Filosofal às Relíquias da Morte.',
    firstBookQuery: 'Harry Potter e a Pedra Filosofal',
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncate(text: string, maxLen = 160): string {
  const cleaned = text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

function upgradeHttps(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/^http:\/\//i, 'https://').replace('&edge=curl', '');
}

function firstParam(value?: string | string[]): string {
  if (!value) return '';
  return Array.isArray(value) ? (value[0] ?? '') : value;
}

function getOrigin(req: VercelReq): string {
  const host = firstParam(req.headers?.['x-forwarded-host']) || firstParam(req.headers?.host);
  const proto = firstParam(req.headers?.['x-forwarded-proto']) || 'https';
  if (host) return `${proto}://${host}`;
  return DEFAULT_ORIGIN;
}

async function resolveFirstBookCoverFromQuery(query: string): Promise<string | undefined> {
  const apiKey = process.env.VITE_GOOGLE_BOOKS_API_KEY?.trim();
  if (apiKey) {
    try {
      const gbRes = await fetch(
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&langRestrict=pt&maxResults=5&printType=books&key=${encodeURIComponent(apiKey)}`
      );
      if (gbRes.ok) {
        const gbData = (await gbRes.json()) as {
          items?: Array<{
            volumeInfo?: {
              language?: string;
              imageLinks?: { thumbnail?: string; small?: string; medium?: string; large?: string };
            };
          }>;
        };
        const match =
          gbData.items?.find(
            (i) =>
              i.volumeInfo?.language?.toLowerCase().startsWith('pt') &&
              (i.volumeInfo?.imageLinks?.large ??
                i.volumeInfo?.imageLinks?.medium ??
                i.volumeInfo?.imageLinks?.thumbnail)
          ) ??
          gbData.items?.find(
            (i) =>
              i.volumeInfo?.imageLinks?.large ??
              i.volumeInfo?.imageLinks?.medium ??
              i.volumeInfo?.imageLinks?.thumbnail
          );
        const cover = upgradeHttps(
          match?.volumeInfo?.imageLinks?.large ??
            match?.volumeInfo?.imageLinks?.medium ??
            match?.volumeInfo?.imageLinks?.small ??
            match?.volumeInfo?.imageLinks?.thumbnail
        );
        if (cover) return cover;
      }
    } catch {
      // fallback Open Library
    }
  }

  try {
    const res = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(`${query} language:por`)}&limit=3&fields=cover_i`
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as { docs?: Array<{ cover_i?: number }> };
    const coverId = data.docs?.find((d) => d.cover_i)?.cover_i;
    return coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : undefined;
  } catch {
    return undefined;
  }
}

async function resolveChallengePreview(
  challengeId: string,
  origin: string
): Promise<PreviewMeta> {
  const pageUrl = `${origin}/?challenge=${encodeURIComponent(challengeId)}`;
  const defaultImage = `${origin}/og-image.png`;

  const preset = PRESET_PREVIEWS[challengeId];
  if (preset) {
    const cover = await resolveFirstBookCoverFromQuery(preset.firstBookQuery);
    return {
      title: `Bookboxd - ${preset.title}`,
      description: truncate(preset.description, 170) || DEFAULT_DESCRIPTION,
      image: cover || defaultImage,
      url: pageUrl,
      cardType: cover ? 'summary' : 'summary_large_image',
    };
  }

  const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
  if (projectId) {
    try {
      const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/challenges/${encodeURIComponent(challengeId)}`;
      const res = await fetch(firestoreUrl);
      if (res.ok) {
        const doc = (await res.json()) as {
          fields?: {
            title?: { stringValue?: string };
            description?: { stringValue?: string };
            books?: {
              arrayValue?: {
                values?: Array<{
                  mapValue?: {
                    fields?: {
                      coverUrl?: { stringValue?: string };
                      title?: { stringValue?: string };
                    };
                  };
                }>;
              };
            };
          };
        };

        const fields = doc.fields;
        const title = fields?.title?.stringValue?.trim();
        const description = fields?.description?.stringValue?.trim();
        const firstBook = fields?.books?.arrayValue?.values?.[0]?.mapValue?.fields;
        const firstCover = upgradeHttps(firstBook?.coverUrl?.stringValue);
        const booksCount = fields?.books?.arrayValue?.values?.length ?? 0;

        if (title) {
          return {
            title: `Bookboxd - ${title}`,
            description:
              truncate(description || '', 170) ||
              (booksCount > 0
                ? `Desafio de leitura com ${booksCount} ${booksCount === 1 ? 'livro' : 'livros'} no BookBoxd.`
                : DEFAULT_DESCRIPTION),
            image: firstCover || defaultImage,
            url: pageUrl,
            cardType: firstCover ? 'summary' : 'summary_large_image',
          };
        }
      }
    } catch {
      // fallback abaixo
    }
  }

  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    image: defaultImage,
    url: pageUrl,
    cardType: 'summary_large_image',
  };
}

async function resolveBookPreview(bookId: string, origin: string): Promise<PreviewMeta> {
  const pageUrl = `${origin}/?book=${encodeURIComponent(bookId)}`;
  const defaultImage = `${origin}/og-image.png`;

  try {
    if (bookId.startsWith('ol_')) {
      const workId = bookId.replace(/^ol_/, '');
      const res = await fetch(`https://openlibrary.org/works/${encodeURIComponent(workId)}.json`);
      if (res.ok) {
        const data = (await res.json()) as {
          title?: string;
          description?: string | { value?: string };
          covers?: number[];
        };
        const title = data.title?.trim();
        const rawDesc =
          typeof data.description === 'string'
            ? data.description
            : (data.description?.value ?? '');
        const cleanDesc = truncate(rawDesc.replace(/\s*\(\[source\].*$/i, ''), 160);
        const coverId = data.covers?.find((c) => c > 0);
        const cover = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : undefined;

        if (title) {
          return {
            title: `Bookboxd - ${title}`,
            description: cleanDesc || 'Confira avaliações, resenhas e registre sua leitura no BookBoxd.',
            image: cover || defaultImage,
            url: pageUrl,
            cardType: cover ? 'summary' : 'summary_large_image',
          };
        }
      }
    } else {
      const apiKey = process.env.VITE_GOOGLE_BOOKS_API_KEY?.trim();
      const url = `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(bookId)}${apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as {
          volumeInfo?: {
            title?: string;
            authors?: string[];
            description?: string;
            imageLinks?: {
              thumbnail?: string;
              small?: string;
              medium?: string;
              large?: string;
              extraLarge?: string;
            };
          };
        };
        const info = data.volumeInfo;
        const title = info?.title?.trim();
        const authorLine = info?.authors?.length ? `${info.authors.join(', ')} — ` : '';
        const cleanDesc = truncate(info?.description ?? '', 150);
        const cover = upgradeHttps(
          info?.imageLinks?.large ??
            info?.imageLinks?.medium ??
            info?.imageLinks?.small ??
            info?.imageLinks?.thumbnail
        );

        if (title) {
          return {
            title: `Bookboxd - ${title}`,
            description:
              (cleanDesc ? `${truncate(authorLine + cleanDesc, 165)}` : `${authorLine}Confira no BookBoxd.`).trim(),
            image: cover || defaultImage,
            url: pageUrl,
            cardType: cover ? 'summary' : 'summary_large_image',
          };
        }
      }
    }
  } catch {
    // fallback abaixo
  }

  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    image: defaultImage,
    url: pageUrl,
    cardType: 'summary_large_image',
  };
}

function renderHtml(meta: PreviewMeta): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeImage = escapeHtml(meta.image);
  const safeUrl = escapeHtml(meta.url);
  const cardType = meta.cardType ?? 'summary_large_image';

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#f3ecdf" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:site_name" content="BookBoxd" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:image" content="${safeImage}" />
    <meta name="twitter:card" content="${cardType}" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImage}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta http-equiv="refresh" content="0;url=${safeUrl}" />
  </head>
  <body style="background:#f3ecdf;color:#241c14;font-family:Georgia,serif;padding:24px;">
    <p><a href="${safeUrl}" style="color:#b8421f;">Abrir no BookBoxd</a></p>
    <script>window.location.replace(${JSON.stringify(meta.url)});</script>
  </body>
</html>`;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  const origin = getOrigin(req);
  const challengeId = firstParam(req.query?.challenge).trim();
  const bookId = firstParam(req.query?.book).trim();

  let meta: PreviewMeta = {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    image: DEFAULT_IMAGE.replace(DEFAULT_ORIGIN, origin),
    url: `${origin}/`,
    cardType: 'summary_large_image',
  };

  if (challengeId) {
    meta = await resolveChallengePreview(challengeId, origin);
  } else if (bookId) {
    meta = await resolveBookPreview(bookId, origin);
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(renderHtml(meta));
}
