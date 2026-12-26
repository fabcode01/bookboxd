import type { ReadingChallenge } from '../types/bookbox';

const PRESET_CREATED_AT = '2026-01-01T00:00:00.000Z';

export const PRESET_CHALLENGES: ReadingChallenge[] = [
  {
    id: 'preset_dune',
    title: 'Saga Duna',
    description:
      'A jornada completa da hexalogia original de Frank Herbert por Arrakis — política, ecologia, religião e destino ao longo de milênios.',
    category: 'Ficção Científica',
    isPreset: true,
    isPublic: true,
    creatorUid: 'bookboxd_official',
    creatorUsername: 'bookboxd',
    creatorDisplayName: 'Bookboxd',
    accentColor: '#f5b942',
    createdAt: PRESET_CREATED_AT,
    updatedAt: PRESET_CREATED_AT,
    books: [
      {
        bookId: 'preset_dune_1',
        title: 'Duna',
        authors: ['Frank Herbert'],
        publishedYear: 1965,
        pageCount: 680,
        order: 1,
        searchQuery: 'Dune Frank Herbert',
      },
      {
        bookId: 'preset_dune_2',
        title: 'Messias de Duna',
        authors: ['Frank Herbert'],
        publishedYear: 1969,
        pageCount: 272,
        order: 2,
        searchQuery: 'Dune Messiah Frank Herbert',
      },
      {
        bookId: 'preset_dune_3',
        title: 'Filhos de Duna',
        authors: ['Frank Herbert'],
        publishedYear: 1976,
        pageCount: 444,
        order: 3,
        searchQuery: 'Children of Dune Frank Herbert',
      },
      {
        bookId: 'preset_dune_4',
        title: 'Imperador Deus de Duna',
        authors: ['Frank Herbert'],
        publishedYear: 1981,
        pageCount: 496,
        order: 4,
        searchQuery: 'God Emperor of Dune Frank Herbert',
      },
      {
        bookId: 'preset_dune_5',
        title: 'Hereges de Duna',
        authors: ['Frank Herbert'],
        publishedYear: 1984,
        pageCount: 480,
        order: 5,
        searchQuery: 'Heretics of Dune Frank Herbert',
      },
      {
        bookId: 'preset_dune_6',
        title: 'Casa Capitular Duna',
        authors: ['Frank Herbert'],
        publishedYear: 1985,
        pageCount: 464,
        order: 6,
        searchQuery: 'Chapterhouse Dune Frank Herbert',
      },
    ],
  },
  {
    id: 'preset_harry_potter',
    title: 'Saga Harry Potter',
    description:
      'Todos os 7 livros da jornada mágica em Hogwarts. Do primeiro ano na escola de magia à batalha final contra Lord Voldemort.',
    category: 'Fantasia',
    isPreset: true,
    isPublic: true,
    creatorUid: 'bookboxd_official',
    creatorUsername: 'bookboxd',
    creatorDisplayName: 'Bookboxd',
    accentColor: '#10e072',
    createdAt: PRESET_CREATED_AT,
    updatedAt: PRESET_CREATED_AT,
    books: [
      {
        bookId: 'preset_hp_1',
        title: 'Harry Potter e a Pedra Filosofal',
        authors: ['J.K. Rowling'],
        publishedYear: 1997,
        pageCount: 264,
        order: 1,
        searchQuery: "Harry Potter and the Philosopher's Stone Rowling",
      },
      {
        bookId: 'preset_hp_2',
        title: 'Harry Potter e a Câmara Secreta',
        authors: ['J.K. Rowling'],
        publishedYear: 1998,
        pageCount: 288,
        order: 2,
        searchQuery: 'Harry Potter and the Chamber of Secrets Rowling',
      },
      {
        bookId: 'preset_hp_3',
        title: 'Harry Potter e o Prisioneiro de Azkaban',
        authors: ['J.K. Rowling'],
        publishedYear: 1999,
        pageCount: 348,
        order: 3,
        searchQuery: 'Harry Potter and the Prisoner of Azkaban Rowling',
      },
      {
        bookId: 'preset_hp_4',
        title: 'Harry Potter e o Cálice de Fogo',
        authors: ['J.K. Rowling'],
        publishedYear: 2000,
        pageCount: 584,
        order: 4,
        searchQuery: 'Harry Potter and the Goblet of Fire Rowling',
      },
      {
        bookId: 'preset_hp_5',
        title: 'Harry Potter e a Ordem da Fênix',
        authors: ['J.K. Rowling'],
        publishedYear: 2003,
        pageCount: 704,
        order: 5,
        searchQuery: 'Harry Potter and the Order of the Phoenix Rowling',
      },
      {
        bookId: 'preset_hp_6',
        title: 'Harry Potter e o Enigma do Príncipe',
        authors: ['J.K. Rowling'],
        publishedYear: 2005,
        pageCount: 512,
        order: 6,
        searchQuery: 'Harry Potter and the Half-Blood Prince Rowling',
      },
      {
        bookId: 'preset_hp_7',
        title: 'Harry Potter e as Relíquias da Morte',
        authors: ['J.K. Rowling'],
        publishedYear: 2007,
        pageCount: 592,
        order: 7,
        searchQuery: 'Harry Potter and the Deathly Hallows Rowling',
      },
    ],
  },
];

export function isPresetChallenge(id: string): boolean {
  return PRESET_CHALLENGES.some((c) => c.id === id);
}

export function getPresetChallengeById(id: string): ReadingChallenge | undefined {
  return PRESET_CHALLENGES.find((c) => c.id === id);
}
