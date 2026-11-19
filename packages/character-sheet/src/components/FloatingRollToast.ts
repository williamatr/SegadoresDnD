import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { History, Pin, PinOff, Sparkles, X } from 'lucide-react';
import { formatModifier } from '@segadores/dnd-core';
import { useOptionalRollContext } from '../context/RollContext.ts';
import {
  formatCompactRollSummary,
  type RollResultEntry
} from '../utils/rollUtils.ts';

export interface FloatingRollToastProps {
  roll?: RollResultEntry | null;
  history?: RollResultEntry[];
  visible?: boolean;
  onDismiss?: () => void;
  autoDismissMs?: number;
}

const el = React.createElement;
const DEFAULT_AUTO_DISMISS_MS = 16000;

export function FloatingRollToast({
  roll: controlledRoll,
  history: controlledHistory,
  visible: controlledVisible,
  onDismiss: controlledOnDismiss,
  autoDismissMs = DEFAULT_AUTO_DISMISS_MS
}: FloatingRollToastProps = {}) {
  const ctx = useOptionalRollContext();
  const roll = controlledRoll !== undefined ? controlledRoll : (ctx?.lastRoll ?? null);
  const history = controlledHistory !== undefined ? controlledHistory : (ctx?.rollHistory ?? []);
  const isVisible = controlledVisible !== undefined ? controlledVisible : Boolean(ctx?.isToastVisible);
  const dismiss = controlledOnDismiss ?? ctx?.dismissToast;

  const [isPinned, setIsPinned] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [inspectedRoll, setInspectedRoll] = useState<RollResultEntry | null>(null);

  // Cuando llega una tirada nueva, mostrarla directamente y reiniciar estado inspeccionado
  useEffect(() => {
    setInspectedRoll(null);
  }, [roll?.id]);

  // Auto-ocultado no intrusivo si no está fijado ni en hover/historial
  useEffect(() => {
    if (!isVisible || !roll || isPinned || isPaused || showHistory || autoDismissMs <= 0) {
      return;
    }
    const timer = setTimeout(() => {
      dismiss?.();
    }, autoDismissMs);
    return () => clearTimeout(timer);
  }, [isVisible, roll?.id, isPinned, isPaused, showHistory, autoDismissMs, dismiss]);

  if (!isVisible || !roll) return null;

  const activeRoll = inspectedRoll || roll;

  const isCrit = Boolean(activeRoll.isCrit);
  const isFumble = Boolean(activeRoll.isFumble);
  const isHealing = activeRoll.category === 'healing';
  const isTabletop = activeRoll.mode === 'tabletop';

  const medallionValue =
    activeRoll.d20 !== undefined
      ? String(activeRoll.d20)
      : activeRoll.damageTotal !== undefined
        ? String(activeRoll.damageTotal)
        : activeRoll.total !== undefined
          ? String(activeRoll.total)
          : null;

  const medallionCaption =
    activeRoll.d20 !== undefined
      ? 'd20'
      : activeRoll.category === 'healing'
        ? 'PG'
        : activeRoll.damageTotal !== undefined
          ? 'Daño'
          : activeRoll.diceFormula || 'Total';

  const borderTone = isCrit
    ? 'border-dnd-gold ring-2 ring-dnd-gold/40'
    : isFumble
      ? 'border-dnd-crimson ring-2 ring-dnd-crimson/40'
      : isHealing
        ? 'border-emerald-600/80 ring-1 ring-emerald-500/30'
        : 'border-dnd-gold/80';

  const medallionTone = isCrit
    ? 'bg-dnd-gold text-white border-dnd-gold-light'
    : isFumble
      ? 'bg-dnd-crimson text-white border-dnd-crimson-hover'
      : isHealing
        ? 'bg-emerald-700 text-white border-emerald-500'
        : 'bg-dnd-parchment-contrast text-dnd-crimson border-dnd-crimson/60';

  const renderMathBreakdown = () => {
    // 1) Tirada con d20 (Ataque, Prueba, Salvación, Iniciativa, Muerte, Herida)
    if (activeRoll.d20 !== undefined) {
      return el(
        'div',
        { className: 'space-y-1' },
        el(
          'div',
          { className: 'text-xs font-dnd-title text-dnd-ink flex items-center gap-1.5 flex-wrap' },
          activeRoll.modifier !== undefined
            ? el(
                React.Fragment,
                null,
                el('span', { className: 'text-dnd-ink-muted' }, `1d20 (${activeRoll.d20})`),
                el('span', { className: 'text-dnd-ink-muted' }, formatModifier(activeRoll.modifier)),
                el('span', { className: 'text-dnd-ink-muted' }, '='),
                el(
                  'strong',
                  { className: 'text-base font-black text-dnd-crimson' },
                  String(activeRoll.total ?? activeRoll.d20 + activeRoll.modifier)
                )
              )
            : el(
                React.Fragment,
                null,
                el('span', { className: 'text-dnd-ink-muted' }, 'Dado 1d20 ='),
                el('strong', { className: 'text-base font-black text-dnd-crimson' }, String(activeRoll.d20))
              )
        ),

        activeRoll.damageTotal !== undefined
          ? el(
              'div',
              { className: 'space-y-1' },
              el(
                'div',
                { className: 'text-xs font-dnd-title font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 flex-wrap' },
                el(
                  'span',
                  null,
                  `${activeRoll.damageLabel || 'Daño'}${activeRoll.damageFormula ? ` (${activeRoll.damageFormula})` : ''}:`
                ),
                activeRoll.damageDiceRolls && activeRoll.damageDiceRolls.length > 0
                  ? el(
                      'span',
                      { className: 'text-[11px] font-mono text-dnd-ink-muted font-normal' },
                      `[${activeRoll.damageDiceRolls.join(' + ')}]`
                    )
                  : activeRoll.damageDiceSum !== undefined && activeRoll.damageDiceSum !== activeRoll.damageTotal
                    ? el(
                        'span',
                        { className: 'text-[11px] font-mono text-dnd-ink-muted font-normal' },
                        `(dados: ${activeRoll.damageDiceSum})`
                      )
                    : null,
                el('strong', { className: 'text-sm font-black' }, String(activeRoll.damageTotal))
              ),
              activeRoll.extraDamageBreakdown && activeRoll.extraDamageBreakdown.length > 0
                ? el(
                    'div',
                    { className: 'flex flex-wrap items-center gap-1.5 text-[11px] font-dnd-title' },
                    activeRoll.extraDamageBreakdown.map(ex =>
                      el(
                        'span',
                        {
                          key: ex.id,
                          className:
                            'px-1.5 py-0.5 rounded bg-dnd-gold-surface border border-dnd-gold/50 text-dnd-ink font-semibold'
                        },
                        ex.rolls && ex.rolls.length > 0
                          ? `+${ex.total} ${ex.label} (${ex.formula}: [${ex.rolls.join('+')}] )`.replace(' )', ')')
                          : `+${ex.total} ${ex.label} (${ex.formula})`
                      )
                    ),
                    el(
                      'span',
                      {
                        className:
                          'px-1.5 py-0.5 rounded bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-crimson font-black'
                      },
                      `Total: ${
                        activeRoll.damageTotal +
                        activeRoll.extraDamageBreakdown.reduce((acc, e) => acc + e.total, 0)
                      }`
                    )
                  )
                : null
            )
          : null
      );
    }

    // 2) Grupo de dados sin d20 (ej. Bola de fuego 8d6, Proyectil mágico 3d4+3, Tirador libre NdX, Curar heridas)
    if (activeRoll.diceRolls && activeRoll.diceRolls.length > 0) {
      const diceText = `[${activeRoll.diceRolls.join(' + ')}]`;
      const modText =
        activeRoll.modifier !== undefined && activeRoll.modifier !== 0
          ? ` ${formatModifier(activeRoll.modifier)}`
          : '';
      const resultVal = activeRoll.damageTotal ?? activeRoll.total ?? 0;

      return el(
        'div',
        { className: 'space-y-1' },
        el(
          'div',
          { className: 'text-xs font-dnd-title text-dnd-ink flex items-center gap-1.5 flex-wrap' },
          el('span', { className: 'text-dnd-ink-muted' }, `${activeRoll.diceFormula || 'Dados'}:`),
          el('span', { className: 'font-mono text-[11px] text-dnd-ink break-all' }, diceText),
          modText ? el('span', { className: 'text-dnd-ink-muted' }, modText) : null,
          el('span', { className: 'text-dnd-ink-muted' }, '='),
          el(
            'strong',
            {
              className: `text-base font-black ${
                isHealing ? 'text-emerald-700 dark:text-emerald-400' : 'text-dnd-crimson'
              }`
            },
            isHealing ? `+${resultVal} PG` : String(resultVal)
          )
        )
      );
    }

    // 3) Daño / Curación registrada en mesa sin array de dados individuales
    if (activeRoll.damageTotal !== undefined) {
      return el(
        'div',
        { className: 'text-xs font-dnd-title text-dnd-ink flex items-center gap-1.5 flex-wrap' },
        el(
          'span',
          { className: 'text-dnd-ink-muted' },
          `${activeRoll.damageLabel || 'Resultado'}${activeRoll.damageFormula ? ` (${activeRoll.damageFormula})` : ''}:`
        ),
        activeRoll.damageDiceSum !== undefined && activeRoll.damageDiceSum !== activeRoll.damageTotal
          ? el(
              'span',
              { className: 'text-[11px] font-mono text-dnd-ink-muted font-normal' },
              `(dados: ${activeRoll.damageDiceSum})`
            )
          : null,
        el(
          'strong',
          {
            className: `text-base font-black ${
              isHealing ? 'text-emerald-700 dark:text-emerald-400' : 'text-dnd-crimson'
            }`
          },
          isHealing ? `+${activeRoll.damageTotal} PG` : String(activeRoll.damageTotal)
        )
      );
    }

    return null;
  };

  const toastContent = el(
    'aside',
    {
      role: 'status',
      'aria-live': 'polite',
      'aria-label': `Resultado de tirada: ${activeRoll.title}`,
      onMouseEnter: () => setIsPaused(true),
      onMouseLeave: () => setIsPaused(false),
      onFocusCapture: () => setIsPaused(true),
      onBlurCapture: () => setIsPaused(false),
      className: `fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-5 sm:w-[25rem] z-50 rounded-lg bg-dnd-parchment text-dnd-ink border-2 shadow-2xl overflow-hidden transition-all duration-200 ${borderTone}`
    },
    // Barra superior de estado/controles
    el(
      'div',
      {
        className:
          'px-3.5 py-2 bg-dnd-parchment-dark border-b border-dnd-border-antique flex items-center justify-between gap-2'
      },
      el(
        'div',
        { className: 'flex items-center gap-1.5 flex-wrap min-w-0' },
        el(
          'span',
          {
            className: `px-2 py-0.5 rounded-md text-[10px] font-dnd-title font-bold uppercase tracking-wider border ${
              isTabletop
                ? 'bg-dnd-gold-surface border-dnd-gold text-dnd-gold'
                : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-crimson'
            }`
          },
          isTabletop ? '🎲 En Mesa' : '💻 Digital'
        ),
        isCrit
          ? el(
              'span',
              {
                className:
                  'px-2 py-0.5 rounded-md text-[10px] font-dnd-title font-bold uppercase bg-dnd-gold text-white shadow-sm'
              },
              '¡Crítico!'
            )
          : null,
        isFumble
          ? el(
              'span',
              {
                className:
                  'px-2 py-0.5 rounded-md text-[10px] font-dnd-title font-bold uppercase bg-dnd-crimson text-white shadow-sm'
              },
              '¡Pifia!'
            )
          : null,
        activeRoll.slotInfo
          ? el(
              'span',
              {
                className:
                  'px-2 py-0.5 rounded-md text-[10px] font-dnd-title font-semibold bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink-muted truncate max-w-[140px]'
              },
              activeRoll.slotInfo
            )
          : null
      ),

      el(
        'div',
        { className: 'flex items-center gap-1 shrink-0' },
        history.length > 1
          ? el(
              'button',
              {
                type: 'button',
                onClick: () => setShowHistory(v => !v),
                'aria-expanded': showHistory,
                title: 'Ver historial reciente de tiradas',
                className: `px-1.5 py-1 rounded text-[10px] font-dnd-title font-bold flex items-center gap-1 transition cursor-pointer ${
                  showHistory
                    ? 'bg-dnd-crimson text-white'
                    : 'text-dnd-ink-muted hover:text-dnd-crimson hover:bg-dnd-parchment-contrast'
                }`
              },
              el(History, { className: 'w-3 h-3' }),
              el('span', null, String(history.length))
            )
          : null,
        el(
          'button',
          {
            type: 'button',
            onClick: () => setIsPinned(p => !p),
            'aria-pressed': isPinned,
            title: isPinned ? 'Desfijar notificación' : 'Fijar notificación en pantalla',
            className: `p-1 rounded transition cursor-pointer ${
              isPinned
                ? 'bg-dnd-gold-surface text-dnd-gold'
                : 'text-dnd-ink-muted hover:text-dnd-ink hover:bg-dnd-parchment-contrast'
            }`
          },
          el(isPinned ? PinOff : Pin, { className: 'w-3.5 h-3.5' })
        ),
        el(
          'button',
          {
            type: 'button',
            onClick: () => dismiss?.(),
            'aria-label': 'Cerrar notificación de tirada',
            className:
              'p-1 rounded text-dnd-ink-muted hover:text-dnd-crimson hover:bg-dnd-parchment-contrast transition cursor-pointer'
          },
          el(X, { className: 'w-3.5 h-3.5' })
        )
      )
    ),

    // Contenido principal de la tirada
    el(
      'div',
      { className: 'p-3.5 flex items-start gap-3' },
      // Medallón del dado/resultado principal
      el(
        'div',
        {
          className: `w-12 h-12 rounded-md border-2 flex flex-col items-center justify-center shrink-0 shadow-sm ${medallionTone}`
        },
        medallionValue !== null
          ? el(
              React.Fragment,
              null,
              el('span', { className: 'font-dnd-title font-black text-xl leading-none' }, medallionValue),
              el(
                'span',
                { className: 'text-[9px] font-dnd-title font-bold uppercase opacity-80 mt-0.5' },
                medallionCaption
              )
            )
          : el(Sparkles, { className: 'w-5 h-5 text-dnd-gold' })
      ),

      // Texto y desglose
      el(
        'div',
        { className: 'min-w-0 flex-1 space-y-1' },
        el(
          'div',
          null,
          el(
            'h4',
            { className: 'font-dnd-title font-bold text-xs text-dnd-crimson uppercase tracking-wide truncate' },
            activeRoll.title
          ),
          activeRoll.subtitle
            ? el(
                'span',
                { className: 'text-[11px] font-dnd-body text-dnd-ink-muted block truncate' },
                activeRoll.subtitle
              )
            : null
        ),

        renderMathBreakdown(),

        activeRoll.saveDcLabel
          ? el(
              'div',
              {
                className:
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded bg-dnd-gold-surface border border-dnd-gold/60 text-[11px] font-dnd-title font-bold text-dnd-crimson'
              },
              `🎯 ${activeRoll.saveDcLabel}`
            )
          : null,

        activeRoll.outcomeLabel
          ? el(
              'div',
              { className: 'text-xs font-dnd-title font-bold text-emerald-700 dark:text-emerald-400' },
              activeRoll.outcomeLabel
            )
          : null,

        !activeRoll.extraDamageBreakdown?.length &&
        activeRoll.extraDamageNotes &&
        activeRoll.extraDamageNotes.length > 0
          ? el(
              'div',
              { className: 'space-y-0.5' },
              activeRoll.extraDamageNotes.map((n, idx) =>
                el(
                  'span',
                  { key: idx, className: 'text-[11px] font-dnd-body text-dnd-terracotta block' },
                  n
                )
              )
            )
          : null,

        activeRoll.details
          ? el(
              'p',
              { className: 'text-[11px] font-dnd-body text-dnd-ink-muted leading-snug line-clamp-2' },
              activeRoll.details
            )
          : null
      )
    ),

    // Historial desplegable de las últimas tiradas de la sesión
    showHistory && history.length > 1
      ? el(
          'div',
          {
            className:
              'px-3.5 py-2.5 bg-dnd-parchment-dark border-t border-dnd-border-antique space-y-1.5 max-h-40 overflow-y-auto'
          },
          el(
            'span',
            { className: 'text-[10px] font-dnd-title font-bold uppercase tracking-wider text-dnd-ink-muted block' },
            'Tiradas recientes'
          ),
          history.slice(0, 5).map(item => {
            const isActiveItem = item.id === activeRoll.id;
            return el(
              'button',
              {
                key: item.id,
                type: 'button',
                onClick: () => setInspectedRoll(item),
                className: `w-full text-left px-2 py-1 rounded border text-[11px] flex items-center justify-between gap-2 transition cursor-pointer ${
                  isActiveItem
                    ? 'bg-dnd-parchment border-dnd-gold text-dnd-crimson font-bold'
                    : 'bg-dnd-parchment-contrast/60 border-dnd-border-antique/60 text-dnd-ink hover:border-dnd-gold'
                }`
              },
              el(
                'span',
                { className: 'truncate font-dnd-body' },
                `${item.mode === 'tabletop' ? '🎲' : '💻'} ${item.title}`
              ),
              el(
                'span',
                { className: 'font-dnd-title font-bold shrink-0 text-[10px] text-dnd-crimson' },
                formatCompactRollSummary(item)
              )
            );
          })
        )
      : null
  );

  return typeof document !== 'undefined'
    ? createPortal(toastContent, document.body)
    : toastContent;
}
