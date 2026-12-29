import { useState } from 'react';
import { AlertCircle, BookOpen, Plus, Star, Trophy, X } from 'lucide-react';
import type { ChallengeStats } from '../../hooks/useChallenges';
import type { ReadingChallenge } from '../../types/bookbox';
import { ChallengeCard } from './ChallengeCard';

type ChallengeFilterTab = 'all' | 'presets' | 'community' | 'mine';

interface ChallengesViewProps {
  allChallenges: ReadingChallenge[];
  currentUid: string;
  inProgressCount: number;
  completedCount: number;
  isLoading: boolean;
  error: string | null;
  onClearError: () => void;
  getChallengeStats: (challenge: ReadingChallenge) => ChallengeStats;
  onSelectChallenge: (challenge: ReadingChallenge) => void;
  onOpenCreate: () => void;
}

const TABS: Array<{ id: ChallengeFilterTab; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'presets', label: 'Prontos' },
  { id: 'community', label: 'Comunidade' },
  { id: 'mine', label: 'Meus' },
];

export function ChallengesView({
  allChallenges,
  currentUid,
  inProgressCount,
  completedCount,
  isLoading,
  error,
  onClearError,
  getChallengeStats,
  onSelectChallenge,
  onOpenCreate,
}: ChallengesViewProps) {
  const [activeTab, setActiveTab] = useState<ChallengeFilterTab>('all');

  const filtered = allChallenges.filter((challenge) => {
    if (activeTab === 'presets') return challenge.isPreset;
    if (activeTab === 'community') return !challenge.isPreset && challenge.isPublic;
    if (activeTab === 'mine') {
      const stats = getChallengeStats(challenge);
      return challenge.creatorUid === currentUid || stats.isJoined;
    }
    return true;
  });

  return (
    <section className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Metas de leitura</p>
          <h1 className="mt-1 text-[2rem] font-semibold leading-none text-ink sm:text-[2.5rem]">
            Desafios
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-soft">
            Complete metas, descubra novos horizontes.
          </p>
        </div>

        <button type="button" onClick={onOpenCreate} className="btn btn-primary h-10 px-4">
          <Plus className="h-4 w-4" />
          Criar desafio
        </button>
      </header>

      {allChallenges.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-semibold text-ink">Desafios populares</h2>
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className="cursor-pointer text-[13px] font-medium text-accent-ink transition-colors hover:text-accent-2"
            >
              Ver todos
            </button>
          </div>

          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {allChallenges.slice(0, 3).map((ch, idx) => {
              const st = getChallengeStats(ch);
              const Icon = idx === 0 ? BookOpen : idx === 1 ? Star : Trophy;
              const iconColor =
                idx === 0 ? 'text-ink-soft' : idx === 1 ? 'text-gold' : 'text-accent-ink';
              return (
                <button
                  key={`pop-${ch.id}`}
                  type="button"
                  onClick={() => onSelectChallenge(ch)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
                    <span className="truncate font-serif-editorial text-[15px] font-semibold text-ink">
                      {ch.title}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-ink-faint">
                    {st.completedCount} / {ch.books.length} livros
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
            {error}
          </span>
          <button
            type="button"
            onClick={onClearError}
            className="cursor-pointer rounded p-1 text-danger hover:bg-danger/20"
            aria-label="Fechar aviso"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {(inProgressCount > 0 || completedCount > 0) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-xs sm:px-5">
          <span className="inline-flex items-center gap-2 text-ink">
            <span className="inline-flex h-2 w-2 rounded-full bg-gold" />
            <strong className="tabular-nums">{inProgressCount}</strong> em andamento
          </span>
          <span className="h-3.5 w-px bg-line" aria-hidden="true" />
          <span className="inline-flex items-center gap-2 text-ink">
            <Trophy className="h-3.5 w-3.5 text-accent-ink" />
            <strong className="tabular-nums">{completedCount}</strong>{' '}
            {completedCount === 1 ? 'concluído' : 'concluídos'}
          </span>
          <span className="ml-auto hidden text-[11px] text-ink-faint sm:inline">
            Veja seu histórico completo na aba Desafios do Perfil
          </span>
        </div>
      )}

      <div
        className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
        role="group"
        aria-label="Filtrar desafios"
      >
        {TABS.map(({ id, label }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-pressed={isActive}
              className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                isActive
                  ? 'border-accent bg-accent text-accent-fg'
                  : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {isLoading && filtered.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton-shimmer h-72 rounded-2xl border border-line" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-16 text-center">
          <Trophy className="h-7 w-7 text-ink-faint" />
          <h2 className="mt-3 text-xl font-semibold text-ink">
            {activeTab === 'community'
              ? 'Nenhum desafio da comunidade ainda'
              : activeTab === 'mine'
                ? 'Você ainda não entrou ou criou desafios'
                : 'Nenhum desafio encontrado'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-ink-soft">
            Crie o seu primeiro pacote de livros e compartilhe o link com os amigos.
          </p>
          <button type="button" onClick={onOpenCreate} className="btn btn-primary mt-5 h-10 px-4">
            <Plus className="h-4 w-4" />
            Criar desafio
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((challenge) => (
            <ChallengeCard
              key={challenge.id}
              challenge={challenge}
              stats={getChallengeStats(challenge)}
              onSelect={onSelectChallenge}
            />
          ))}
        </div>
      )}
    </section>
  );
}
