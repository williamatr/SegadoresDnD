import React, { useState } from 'react';
import { Dices, Sun, Moon, Sparkles, X, CheckCircle2 } from 'lucide-react';
import { formatModifier } from '@segadores/dnd-core';
import { useRollManager } from '../context/RollContext.ts';
import { RollBoundary } from '../context/RollProvider.ts';
import { InlineRollBadge } from './InlineRollBadge.ts';
import { calculateHitDieHealing, createRollId } from '../utils/rollUtils.ts';

interface HitDiceTrackerProps {
  hitDiceTotal: string;
  hitDiceCurrent: number;
  totalLevel: number;
  conModifier?: number;
  currentHp?: number;
  maxHp?: number;
  tempHp?: number;
  onUpdateHp?: (currentHp: number, tempHp: number) => void;
  onUpdateHitDice?: (current: number) => void;
  onShortRest?: () => void;
  onLongRest?: () => void;
  readOnly?: boolean;
}

const HIT_DICE_SOURCE_ID = 'core:hit-dice';

export function HitDiceTracker(props: HitDiceTrackerProps) {
  return (
    <RollBoundary>
      <HitDiceTrackerContent {...props} />
    </RollBoundary>
  );
}

function HitDiceTrackerContent({
  hitDiceTotal,
  hitDiceCurrent,
  totalLevel,
  conModifier = 0,
  currentHp = 10,
  maxHp = 10,
  tempHp = 0,
  onUpdateHp,
  onUpdateHitDice,
  onShortRest,
  onLongRest,
  readOnly = false
}: HitDiceTrackerProps) {
  const { openTabletopRoll, publishRollResult, dismissSourceResult } = useRollManager();
  const current = Math.max(0, Math.min(totalLevel, hitDiceCurrent));
  const [restModal, setRestModal] = useState<'short' | 'long' | null>(null);

  // Extraer el tipo de dado (d6, d8, d10, d12) de la cadena hitDiceTotal
  const match = hitDiceTotal.match(/d(\d+)/i);
  const dieSides = match ? parseInt(match[1], 10) : 8;

  const applyHitDieResult = (rawRoll: number, mode: 'digital' | 'tabletop') => {
    const { clampedRoll, healing, newHp } = calculateHitDieHealing(
      rawRoll,
      dieSides,
      conModifier,
      currentHp,
      maxHp
    );

    onUpdateHitDice?.(current - 1);
    onUpdateHp?.(newHp, tempHp);

    const entry = {
      id: createRollId('hd'),
      sourceId: HIT_DICE_SOURCE_ID,
      title: `Dado de Golpe (1d${dieSides})`,
      subtitle: 'Curación en Descanso Corto',
      mode,
      category: 'healing' as const,
      timestamp: Date.now(),
      diceRolls: [clampedRoll],
      diceFormula: `1d${dieSides}`,
      modifier: conModifier,
      total: healing,
      damageFormula: `1d${dieSides}${formatModifier(conModifier)}`,
      damageDiceRolls: [clampedRoll],
      damageTotal: healing,
      damageLabel: 'Curación',
      outcomeLabel: `Vida: ${newHp}/${maxHp} PG`,
      details: `1d${dieSides} (${clampedRoll}) ${formatModifier(conModifier)} CON = +${healing} PG recuperados.`
    };

    publishRollResult(entry);
    return entry;
  };

  // Acción: Lanzar Dado de Golpe digital para curarse en descanso corto
  const handleRollHitDie = () => {
    if (readOnly || current <= 0 || currentHp >= maxHp) return;
    const roll = Math.floor(Math.random() * dieSides) + 1;
    applyHitDieResult(roll, 'digital');
  };

  // Acción: Abrir modal unificado para Dado de Golpe físico en la mesa
  const handleOpenTabletopHitDie = () => {
    if (readOnly || current <= 0 || currentHp >= maxHp) return;
    openTabletopRoll({
      sourceId: HIT_DICE_SOURCE_ID,
      title: 'Dado de Golpe',
      subtitle: `Descanso Corto · ${current}/${totalLevel} dados disponibles`,
      badge: `1d${dieSides}`,
      kind: 'hit_die',
      category: 'healing',
      dieSides,
      conModifier,
      currentHp,
      maxHp,
      confirmButtonLabel: 'Aplicar Curación en Mesa',
      onConfirm: ({ hitDieRoll }) => {
        if (hitDieRoll === undefined) return;
        return applyHitDieResult(hitDieRoll, 'tabletop');
      }
    });
  };

  const triggerShortRest = () => {
    onShortRest?.();
    setRestModal('short');
  };

  const triggerLongRest = () => {
    onLongRest?.();
    setRestModal('long');
    dismissSourceResult(HIT_DICE_SOURCE_ID);
  };

  return (
    <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-3 shadow-md relative">
      {/* Encabezado */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Dices className="w-4 h-4 text-dnd-gold" />
          <h4 className="font-dnd-title font-bold text-xs text-dnd-crimson uppercase tracking-wider">
            Dados de Golpe y Descansos
          </h4>
        </div>
        <span className="font-dnd-title text-xs font-bold text-dnd-ink">
          <span className="text-dnd-crimson font-black">{current}</span> / {totalLevel}{' '}
          <span className="text-[11px] text-dnd-ink-muted font-normal font-dnd-body">({hitDiceTotal})</span>
        </span>
      </div>

      {/* Botones de Tirar Dado de Golpe (Digital o Físico en Mesa) con feedback contextual y toast */}
      {!readOnly && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Opción A: Tirada digital automática */}
            <button
              type="button"
              disabled={current <= 0 || currentHp >= maxHp}
              onClick={handleRollHitDie}
              className="py-2 px-2.5 rounded-sm bg-dnd-parchment-contrast hover:bg-dnd-parchment border border-dnd-border-antique hover:border-dnd-gold text-xs font-dnd-title font-bold uppercase tracking-wider text-dnd-crimson disabled:opacity-40 disabled:cursor-not-allowed transition shadow-sm flex items-center justify-center gap-1.5 group cursor-pointer"
              title={
                current <= 0
                  ? 'No te quedan dados de golpe'
                  : currentHp >= maxHp
                    ? 'Tus PG ya están al máximo'
                    : `Tirada digital: 1d${dieSides} ${formatModifier(conModifier)} (CON)`
              }
            >
              <Dices className="w-3.5 h-3.5 text-dnd-gold group-hover:rotate-180 transition-transform duration-300" />
              <span>Tirar Digital (1d{dieSides})</span>
            </button>

            {/* Opción B: Tirada física en mesa (pop-up unificado) */}
            <button
              type="button"
              disabled={current <= 0 || currentHp >= maxHp}
              onClick={handleOpenTabletopHitDie}
              className="py-2 px-2.5 rounded-sm bg-dnd-parchment-contrast hover:bg-dnd-parchment border border-dnd-border-antique hover:border-dnd-gold text-xs font-dnd-title font-bold uppercase tracking-wider text-dnd-ink transition shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Abre el pop-up para introducir el resultado de tu dado físico en mesa"
            >
              <Sparkles className="w-3.5 h-3.5 text-dnd-terracotta" />
              <span>Tiré en Mesa 🎲</span>
            </button>
          </div>

          <InlineRollBadge sourceId={HIT_DICE_SOURCE_ID} />
        </div>
      )}

      {/* Botones de Descanso */}
      {!readOnly && (
        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-dnd-border-antique/80">
          <button
            type="button"
            onClick={triggerShortRest}
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md bg-dnd-parchment-contrast hover:bg-dnd-parchment border border-dnd-gold text-dnd-gold text-xs font-dnd-title font-bold uppercase tracking-wider transition shadow-sm cursor-pointer"
            title="Descanso Corto (1 hora): Restaura poderes de descanso corto (Acción Súbita, Nuevas Energías, Forma Salvaje) y permite curarse tirando dados de golpe"
          >
            <Sun className="w-3.5 h-3.5 text-dnd-gold" />
            Descanso Corto (1 h)
          </button>
          <button
            type="button"
            onClick={triggerLongRest}
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md bg-dnd-crimson hover:bg-dnd-crimson-hover border border-dnd-crimson text-white text-xs font-dnd-title font-bold uppercase tracking-wider transition shadow-sm cursor-pointer"
            title="Descanso Largo (8 h): Restaura el 100% de PG, recupera la mitad de dados de golpe, ranuras de magia y reduce 1 nivel de agotamiento"
          >
            <Moon className="w-3.5 h-3.5 text-dnd-gold-light" />
            Descanso Largo (8 h)
          </button>
        </div>
      )}

      {/* MODAL / BANNER DE DESCANSO CORTO */}
      {restModal === 'short' && (
        <div className="p-3.5 rounded-lg bg-dnd-parchment-dark border border-dnd-gold text-left space-y-2.5 shadow-md">
          <div className="flex items-center justify-between border-b border-dnd-border-antique pb-2">
            <div className="flex items-center gap-2 text-dnd-gold font-dnd-title font-bold text-xs uppercase tracking-wide">
              <Sun className="w-4 h-4 text-dnd-gold" />
              ¡Descanso Corto Completado! (1 Hora)
            </div>
            <button
              type="button"
              onClick={() => setRestModal(null)}
              className="p-1 rounded hover:bg-dnd-parchment-contrast text-dnd-ink-muted hover:text-dnd-ink transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1 text-xs text-dnd-ink font-dnd-body leading-relaxed">
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-xs font-dnd-title">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Recursos de descanso corto recargados al 100%
            </div>
            <p className="text-xs text-dnd-ink-muted">
              Tus habilidades de recuperación por hora (como <em>Acción Súbita</em>, <em>Nuevas Energías</em>, <em>Forma Salvaje / Esporas</em> o <em>Recuperación Arcana</em>) ya están listas para volver a usarse.
            </p>
          </div>

          {currentHp < maxHp && current > 0 && (
            <div className="p-2.5 rounded-md bg-dnd-parchment-contrast border border-dnd-border-antique text-xs text-dnd-ink space-y-1.5">
              <span className="block font-dnd-title font-bold text-dnd-crimson uppercase">¿Necesitas recuperar vida?</span>
              <p className="text-dnd-ink-muted text-xs font-dnd-body">
                En D&amp;D, durante un descanso corto no te curas automáticamente; debes vendarte tirando dados de golpe:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleRollHitDie}
                  className="py-1.5 px-2 rounded-md bg-dnd-crimson hover:bg-dnd-crimson-hover text-white font-dnd-title font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5 text-dnd-gold" />
                  Digital 1d{dieSides}{formatModifier(conModifier)} ({current})
                </button>
                <button
                  type="button"
                  onClick={handleOpenTabletopHitDie}
                  className="py-1.5 px-2 rounded-md bg-dnd-parchment border border-dnd-gold text-dnd-ink hover:bg-dnd-parchment-dark font-dnd-title font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <span>🎲 En Mesa</span>
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setRestModal(null)}
              className="px-3 py-1 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique hover:border-dnd-gold text-xs font-dnd-title font-bold text-dnd-ink-muted hover:text-dnd-ink uppercase tracking-wider transition cursor-pointer"
            >
              Reanudar Aventura
            </button>
          </div>
        </div>
      )}

      {/* MODAL / BANNER DE DESCANSO LARGO */}
      {restModal === 'long' && (
        <div className="p-3.5 rounded-sm bg-dnd-parchment-dark border-2 border-dnd-crimson text-left space-y-2.5 shadow-md">
          <div className="flex items-center justify-between border-b border-dnd-border-antique pb-2">
            <div className="flex items-center gap-2 text-dnd-crimson font-dnd-title font-bold text-xs uppercase tracking-wide">
              <Moon className="w-4 h-4 text-dnd-gold" />
              ¡Descanso Largo Completado! (8 Horas)
            </div>
            <button
              type="button"
              onClick={() => setRestModal(null)}
              className="p-1 rounded hover:bg-dnd-parchment-contrast text-dnd-ink-muted hover:text-dnd-ink transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5 text-xs text-dnd-ink font-dnd-body">
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] font-dnd-title">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Puntos de Golpe restaurados al 100% ({maxHp} PG)
            </div>
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] font-dnd-title">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Ranuras de conjuro y poderes diarios restablecidos
            </div>
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] font-dnd-title">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Dados de Golpe recuperados (+{Math.max(1, Math.floor(totalLevel / 2))} dados)
            </div>
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] font-dnd-title">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Fatiga / Agotamiento reducido en 1 nivel
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setRestModal(null)}
              className="px-3 py-1 rounded-md bg-dnd-crimson hover:bg-dnd-crimson-hover text-white border border-dnd-crimson text-xs font-dnd-title font-bold uppercase tracking-wider transition shadow-sm cursor-pointer"
            >
              Nuevo Día de Campaña
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
