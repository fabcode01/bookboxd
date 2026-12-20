# Arquitetura do Bookbox

## 1. Estrutura de Pastas

```text
BookBoxd/
├── docs/
│   └── ARCHITECTURE.md          # Modelo de dados Firestore e decisões técnicas
├── public/                      # Assets estáticos (favicon, OG image)
├── src/
│   ├── components/
│   │   ├── layout/
│   │   │   └── Navbar.tsx       # Barra superior fixa com busca, links e avatar/login
│   │   ├── books/
│   │   │   ├── BookCard.tsx     # Card minimalista focado na capa (hover revela meta)
│   │   │   ├── BookGrid.tsx     # Grid responsivo + skeleton loading + estado vazio
│   │   │   ├── BookDetailModal.tsx # Modal de detalhes, ações rápidas, estrelas e log
│   │   │   └── StarRating.tsx   # Avaliação interativa de 0.5 a 5.0 estrelas
│   │   └── ui/
│   │       └── BrandLogo.tsx    # Marca geométrica do Bookbox
│   ├── hooks/
│   │   ├── useDebounce.ts       # Debounce para busca na API de livros
│   │   └── useLocalLibrary.ts   # Persistência local imediata (pronta para migrar ao Firestore)
│   ├── services/
│   │   ├── firebase.ts          # Inicialização Firebase (Auth + Firestore) via .env
│   │   └── googleBooks.ts       # Cliente Google Books API com fallback para Open Library
│   ├── types/
│   │   └── bookbox.ts           # Interfaces TypeScript espelhando o Firestore
│   ├── App.tsx                  # Tela principal (Descobrir, Busca, Grid, Modal)
│   ├── index.css                # Tokens do tema dark mode e utilitários visuais
│   └── main.tsx                 # Entrypoint React
├── .env.example                 # Variáveis de ambiente (Google Books e Firebase)
├── index.html                   # Fontes (Inter + Lora) e metadata dark mode
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 2. Modelagem do Firestore

### Coleção `users/{uid}`
Perfil público, os 4 livros favoritos em destaque (estilo Letterboxd) e contadores agregados.

```json
{
  "uid": "usr_123",
  "username": "marina_le",
  "displayName": "Marina Costa",
  "email": "marina@exemplo.com",
  "avatarUrl": "https://...",
  "bio": "Ficção científica, literatura brasileira e cafés longos.",
  "favoriteBookIds": ["id1", "id2", "id3", "id4"],
  "favoriteBooksPreview": [
    { "bookId": "id1", "title": "Duna", "coverUrl": "https://...", "author": "Frank Herbert" }
  ],
  "stats": {
    "totalRead": 48,
    "pagesReadThisYear": 5420,
    "currentYear": 2026,
    "averageRating": 4.1,
    "ratingsCount": 42,
    "reviewsCount": 19,
    "listsCount": 4
  },
  "followersCount": 128,
  "followingCount": 86,
  "createdAt": "2026-01-10T12:00:00Z",
  "updatedAt": "2026-12-20T04:00:00Z"
}
```

### Coleção `books/{bookId}`
Cache compartilhado dos metadados do livro (evita bater repetidamente na Google Books API) e estatísticas da comunidade.

```json
{
  "bookId": "google_volume_id",
  "isbn13": "9788576573135",
  "title": "Duna",
  "authors": ["Frank Herbert"],
  "coverUrl": "https://...",
  "publishedYear": 1965,
  "pageCount": 680,
  "categories": ["Ficção Científica"],
  "description": "Em um futuro distante...",
  "communityStats": {
    "readsCount": 312,
    "ratingsCount": 290,
    "ratingSum": 1334,
    "averageRating": 4.6,
    "likesCount": 198,
    "listsCount": 54
  },
  "updatedAt": "2026-12-20T04:00:00Z"
}
```

### Coleção `userBooks/{uid}_{bookId}`
Relação atual do usuário com o livro (botões rápidos: `want_to_read`, `reading`, `read`, favorito e última nota).

```json
{
  "id": "usr_123_google_volume_id",
  "uid": "usr_123",
  "bookId": "google_volume_id",
  "status": "read",
  "isFavorite": true,
  "rating": 4.5,
  "lastReadDate": "2026-11-18",
  "bookSnapshot": {
    "title": "Duna",
    "authors": ["Frank Herbert"],
    "coverUrl": "https://...",
    "pageCount": 680,
    "publishedYear": 1965,
    "categories": ["Ficção Científica"]
  },
  "updatedAt": "2026-11-18T22:10:00Z"
}
```

### Coleção `logs/{logId}`
Entradas do diário de leitura e resenhas (permite múltiplos logs do mesmo livro em casos de releitura).

```json
{
  "id": "log_987",
  "uid": "usr_123",
  "authorUsername": "marina_le",
  "authorDisplayName": "Marina Costa",
  "authorAvatarUrl": "https://...",
  "bookId": "google_volume_id",
  "bookSnapshot": {
    "title": "Duna",
    "authors": ["Frank Herbert"],
    "coverUrl": "https://...",
    "pageCount": 680,
    "publishedYear": 1965
  },
  "rating": 4.5,
  "readDate": "2026-11-18",
  "reviewText": "Construção de mundo hipnótica. Ainda melhor na releitura.",
  "isReread": true,
  "containsSpoilers": false,
  "isLiked": true,
  "likesCount": 14,
  "commentsCount": 2,
  "visibility": "public",
  "createdAt": "2026-11-18T22:10:00Z",
  "updatedAt": "2026-11-18T22:10:00Z"
}
```

### Coleção `lists/{listId}` e subcoleção `lists/{listId}/items/{bookId}`
Listas temáticas personalizadas com preview das 4–5 primeiras capas para carregamento rápido.

```json
// lists/{listId}
{
  "id": "list_456",
  "ownerUid": "usr_123",
  "ownerUsername": "marina_le",
  "title": "Ficção científica essencial",
  "slug": "ficcao-cientifica-essencial",
  "description": "Clássicos e modernos que mudaram minha forma de ler sci-fi.",
  "isPublic": true,
  "isRanked": true,
  "tags": ["sci-fi", "favoritos"],
  "itemsCount": 12,
  "likesCount": 37,
  "coverPreviews": [
    { "bookId": "id1", "title": "Duna", "coverUrl": "https://..." }
  ],
  "createdAt": "2026-08-02T10:00:00Z",
  "updatedAt": "2026-12-01T15:00:00Z"
}
```

```json
// lists/{listId}/items/{bookId}
{
  "bookId": "id1",
  "order": 1,
  "note": "Comece por aqui se quiser imersão total.",
  "bookSnapshot": {
    "title": "Duna",
    "authors": ["Frank Herbert"],
    "coverUrl": "https://...",
    "publishedYear": 1965,
    "pageCount": 680
  },
  "addedAt": "2026-08-02T10:01:00Z"
}
```
