import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Plus,
  Sparkles,
  Star,
  Trophy,
  Users,
  X,
} from 'lucide-react';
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

  const tabs: Array<{ id: ChallengeFilterTab; label: string; icon?: typeof Sparkles }> = [
    { id: 'all', label: 'Todos' },
    { id: 'presets', label: 'Prontos', icon: Sparkles },
    { id: 'community', label: 'Comunidade', icon: Users },
    { id: 'mine', label: 'Meus' },
  ];

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      {/* Cabeçalho com brilho atmosférico de troféu (estilo referência) */}
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-gradient-to-br from-[#161b20] via-[#101417] to-[#0b0e11] p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 rounded-full bg-[#f5b942]/12 blur-2xl"
        />
        <Trophy
          aria-hidden="true"
          className="pointer-events-none absolute right-5 top-5 h-20 w-20 text-[#f5b942]/10 sm:h-24 sm:w-24"
        />

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#eef2f6] sm:text-3xl">
              Desafios
            </h1>
            <p className="mt-1 max-w-xl text-sm text-[#98a4b3]">
              Complete metas, descubra novos horizontes.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full bg-[#6366f1] px-4 py-2 text-xs font-bold text-[#ffffff] transition-colors hover:bg-[#818cf8]"
          >
            <Plus className="h-4 w-4" />
            Criar desafio
          </button>
        </div>
      </div>

      {/* Lista rápida: Desafios populares (estilo referência) */}
      {allChallenges.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#eef2f6]">Desafios populares</h2>
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className="cursor-pointer text-xs font-semibold text-[#6366f1] hover:underline"
            >
              Ver todos →
            </button>
          </div>

          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-[#121619]">
            {allChallenges.slice(0, 3).map((ch, idx) => {
              const st = getChallengeStats(ch);
              const Icon = idx === 0 ? BookOpen : idx === 1 ? Star : Sparkles;
              const iconColor =
                idx === 0
                  ? 'text-[#eef2f6]'
                  : idx === 1
                    ? 'text-[#f5b942]'
                    : 'text-[#60a5fa]';
              return (
                <button
                  key={`pop-${ch.id}`}
                  type="button"
                  onClick={() => onSelectChallenge(ch)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.03]"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon className={`h-4.5 w-4.5 shrink-0 ${iconColor}`} />
                    <span className="truncate text-sm font-medium text-[#eef2f6]">
                      {ch.title}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-[#667384]">
                    {st.completedCount} / {ch.books.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {error}
          </span>
          <button
            type="button"
            onClick={onClearError}
            className="cursor-pointer rounded p-1 text-rose-300 hover:bg-rose-500/20"
            aria-label="Fechar aviso"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Resumo rápido */}
      {(inProgressCount > 0 || completedCount > 0) && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#262e3d] bg-[#151a22] px-4 py-3 text-xs sm:px-5">
          <span className="inline-flex items-center gap-2 font-medium text-[#eef2f6]">
            <span className="inline-flex h-2 w-2 rounded-full bg-[#f5b942]" />
            <strong className="tabular-nums">{inProgressCount}</strong> em andamento
          </span>
          <span className="h-3.5 w-px bg-[#262e3d]" aria-hidden="true" />
          <span className="inline-flex items-center gap-2 font-medium text-[#eef2f6]">
            <Trophy className="h-3.5 w-3.5 text-[#6366f1]" />
            <strong className="tabular-nums">{completedCount}</strong>{' '}
            {completedCount === 1 ? 'concluído' : 'concluídos'}
          </span>
          <span className="ml-auto hidden text-[11px] text-[#697586] sm:inline">
            Veja seu histórico completo na aba Desafios do Perfil
          </span>
        </div>
      )}

      {/* Filtros */}
      <div className="no-scrollbar touch-scroll-x -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {tabs.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                isActive
                  ? 'border-[#6366f1] bg-[#6366f1]/15 text-[#6366f1]'
                  : 'border-[#262e3d] bg-[#151a22] text-[#9aa5b5] hover:border-[#344054] hover:text-[#eef2f6]'
              }`}
            >
              {Icon && <Icon className="h-3.5 w-3.5" />}
              {label}
            </button>
          );
        })}
      </div>

      {/* Grid de desafios */}
      {isLoading && filtered.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton-shimmer h-72 rounded-2xl border border-[#262e3d]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#262e3d] bg-[#151a22]/60 px-6 py-16 text-center">
          <Trophy className="h-8 w-8 text-[#697586]" />
          <h2 className="mt-3 text-base font-semibold text-[#eef2f6]">
            {activeTab === 'community'
              ? 'Nenhum desafio da comunidade ainda'
              : activeTab === 'mine'
                ? 'Você ainda não entrou ou criou desafios'
                : 'Nenhum desafio encontrado'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[#9aa5b5]">
            Crie o seu primeiro pack de livros e compartilhe o link com os amigos!
          </p>
          <button
            type="button"
            onClick={onOpenCreate}
            className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#6366f1] px-4 py-2 text-xs font-bold text-[#ffffff] hover:bg-[#818cf8]"
          >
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
