import React from 'react';
import { Skull, CheckCircle2, RotateCcw, Dices } from 'lucide-react';
import type { DeathSaves } from '@segadores/dnd-core';
import { useRollManager } from '../context/RollContext.ts';
import { RollBoundary } from '../context/RollProvider.ts';
import { InlineRollBadge } from './InlineRollBadge.ts';
import { createRollId, evaluateDeathSaveOutcome } from '../utils/rollUtils.ts';

interface DeathSavesTrackerProps {
  deathSaves: DeathSaves;
  onUpdateDeathSaves?: (deathSaves: DeathSaves) => void;
  readOnly?: boolean;
}

const DEATH_SAVES_SOURCE_ID = 'core:death-saves';

export function DeathSavesTracker(props: DeathSavesTrackerProps) {
  return (
    <RollBoundary>
      <DeathSavesTrackerContent {...props} />
    </RollBoundary>
  );
}

function DeathSavesTrackerContent({
  deathSaves,
  onUpdateDeathSaves,
  readOnly = false
}: DeathSavesTrackerProps) {
  const { openTabletopRoll, publishRollResult, dismissSourceResult } = useRollManager();
  const successes = Math.min(3, Math.max(0, deathSaves.successes || 0));
  const failures = Math.min(3, Math.max(0, deathSaves.failures || 0));

  const applyRollResult = (val: number, mode: 'digital' | 'tabletop') => {
    if (readOnly) return;
    const evaluation = evaluateDeathSaveOutcome({ successes, failures }, val);
    onUpdateDeathSaves?.(evaluation.nextDeathSaves);

    const entry = {
      id: createRollId('ds'),
      sourceId: DEATH_SAVES_SOURCE_ID,
      title: 'Salvación contra la Muerte',
      subtitle: 'CD 10 (1d20 sin modificadores)',
      mode,
      category: 'death_save' as const,
      timestamp: Date.now(),
      d20: Math.max(1, Math.min(20, Math.round(val))),
      diceFormula: '1d20',
      total: Math.max(1, Math.min(20, Math.round(val))),
      isCrit: evaluation.isCrit,
      isFumble: evaluation.isFumble,
      outcomeLabel: evaluation.outcomeLabel
    };

    publishRollResult(entry);
    return entry;
  };

  const handleRollDigital = () => {
    const val = Math.floor(Math.random() * 20) + 1;
    applyRollResult(val, 'digital');
  };

  const handleOpenTabletopDeathSave = () => {
    if (readOnly) return;
    openTabletopRoll({
      sourceId: DEATH_SAVES_SOURCE_ID,
      title: 'Salvación contra la Muerte',
      subtitle: `Éxitos actuales: ${successes}/3 · Fallos: ${failures}/3`,
      badge: '1d20 · CD 10',
      kind: 'death_save',
      category: 'death_save',
      showCritBadges: true,
      confirmButtonLabel: 'Registrar Salvación',
      onConfirm: ({ d20 }) => {
        if (d20 === undefined) return;
        return applyRollResult(d20, 'tabletop');
      }
    });
  };

  const handleToggleSuccess = (index: number) => {
    if (readOnly) return;
    const newSuccesses = index + 1 === successes ? index : index + 1;
    onUpdateDeathSaves?.({
      ...deathSaves,
      successes: newSuccesses
    });
  };

  const handleToggleFailure = (index: number) => {
    if (readOnly) return;
    const newFailures = index + 1 === failures ? index : index + 1;
    onUpdateDeathSaves?.({
      ...deathSaves,
      failures: newFailures
    });
  };

  const handleReset = () => {
    if (readOnly) return;
    dismissSourceResult(DEATH_SAVES_SOURCE_ID);
    onUpdateDeathSaves?.({
      successes: 0,
      failures: 0
    });
  };

  const isDead = failures >= 3;
  const isStabilized = successes >= 3;

  return (
    <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-3 shadow-md">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Skull className={`w-4 h-4 ${isDead ? 'text-dnd-crimson animate-bounce' : 'text-dnd-ink-muted'}`} />
          <h4 className="font-dnd-title font-bold text-xs text-dnd-crimson uppercase tracking-wider">
            Salvaciones contra la Muerte
          </h4>
        </div>
        {!readOnly && (successes > 0 || failures > 0) && (
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 text-[11px] font-dnd-title text-dnd-ink-muted hover:text-dnd-crimson transition cursor-pointer"
            title="Reiniciar salvaciones"
          >
            <RotateCcw className="w-3 h-3" /> Reiniciar
          </button>
        )}
      </div>

      {/* Estados extremos */}
      {isDead && (
        <div className="p-2.5 rounded-md bg-dnd-crimson border border-dnd-crimson-hover text-white text-xs font-dnd-title font-bold text-center animate-pulse shadow-md">
          💀 ¡3 Fallos! El personaje ha sucumbido a la muerte.
        </div>
      )}
      {isStabilized && !isDead && (
        <div className="p-2.5 rounded-sm bg-emerald-700 border border-emerald-600 text-white text-xs font-dnd-title font-bold text-center shadow-md">
          ✨ ¡3 Éxitos! El personaje está estabilizado (0 PG inconsciente).
        </div>
      )}

      {/* Selector de Dados (Digital o Tirado en Mesa Físico vía Pop-up Unificado) */}
      {!readOnly && !isDead && !isStabilized && (
        <div className="space-y-2 pt-1 border-t border-dnd-border-antique/80">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleRollDigital}
              className="py-1.5 px-2 rounded-sm bg-dnd-parchment-contrast hover:bg-dnd-parchment border border-dnd-border-antique hover:border-dnd-gold text-dnd-crimson text-[11px] font-dnd-title font-bold flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer"
              title="Tirar 1d20 digital"
            >
              <Dices className="w-3 h-3 text-dnd-gold" />
              <span>Tirar Digital</span>
            </button>

            <button
              type="button"
              onClick={handleOpenTabletopDeathSave}
              className="py-1.5 px-2 rounded-sm bg-dnd-parchment-contrast hover:bg-dnd-parchment border border-dnd-border-antique hover:border-dnd-gold text-dnd-ink text-[11px] font-dnd-title font-bold flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer"
              title="Registrar tirada física en mesa"
            >
              <span>🎲 Tiré en Mesa</span>
            </button>
          </div>

          <InlineRollBadge sourceId={DEATH_SAVES_SOURCE_ID} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 pt-1">
        {/* Éxitos (3 Orbes Encadenados Canónicos ○─○─○) */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-dnd-title font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Éxitos
          </span>
          <div className="relative flex items-center justify-between w-28">
            <div className="absolute top-1/2 left-2 right-2 h-0.5 bg-dnd-border-antique -translate-y-1/2" />
            {[0, 1, 2].map(idx => (
              <button
                key={idx}
                type="button"
                disabled={readOnly}
                onClick={() => handleToggleSuccess(idx)}
                className={`relative z-10 w-6 h-6 rounded-full border-2 transition flex items-center justify-center ${
                  idx < successes
                    ? 'bg-emerald-700 border-emerald-600 shadow-sm'
                    : 'bg-dnd-parchment-dark border-dnd-border-antique hover:border-emerald-600'
                }`}
              >
                {idx < successes && <span className="w-2 h-2 rounded-full bg-dnd-parchment" />}
              </button>
            ))}
          </div>
        </div>

        {/* Fallos (3 Orbes Encadenados Canónicos ○─○─○) */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-dnd-title font-bold text-dnd-crimson flex items-center gap-1">
            <Skull className="w-3.5 h-3.5" /> Fallos
          </span>
          <div className="relative flex items-center justify-between w-28">
            <div className="absolute top-1/2 left-2 right-2 h-0.5 bg-dnd-border-antique -translate-y-1/2" />
            {[0, 1, 2].map(idx => (
              <button
                key={idx}
                type="button"
                disabled={readOnly}
                onClick={() => handleToggleFailure(idx)}
                className={`relative z-10 w-6 h-6 rounded-full border-2 transition flex items-center justify-center ${
                  idx < failures
                    ? 'bg-dnd-crimson border-dnd-crimson-hover shadow-sm'
                    : 'bg-dnd-parchment-dark border-dnd-border-antique hover:border-dnd-crimson'
                }`}
              >
                {idx < failures && <span className="w-2 h-2 rounded-full bg-dnd-parchment" />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
