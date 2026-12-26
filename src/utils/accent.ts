const LEGACY_ACCENTS: Record<string, string> = {
  '#10e072': '#f2b84b',
  '#2cf088': '#f2b84b',
  '#f5b942': '#ffc65c',
};

const DEFAULT_ACCENT = '#f2b84b';

// Desafios gravados antes da nova paleta ainda guardam o verde antigo no Firestore.
export function resolveAccentColor(value?: string): string {
  if (!value) return DEFAULT_ACCENT;
  return LEGACY_ACCENTS[value.toLowerCase()] ?? value;
}
