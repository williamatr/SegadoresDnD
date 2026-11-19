import React from 'react';
import { X } from 'lucide-react';
import { useOptionalRollContext } from '../context/RollContext.ts';
import {
  formatCompactRollSummary,
  type RollResultEntry
} from '../utils/rollUtils.ts';

export interface InlineRollBadgeProps {
  sourceId: string;
  result?: RollResultEntry | null;
  onDismiss?: () => void;
  showTitle?: boolean;
  className?: string;
}

const el = React.createElement;

/**
 * Píldora compacta de retroalimentación inmediata que se muestra justo debajo
 * del botón o tarjeta que acaba de realizar una tirada digital o en mesa.
 */
export function InlineRollBadge({
  sourceId,
  result: controlledResult,
  onDismiss: controlledOnDismiss,
  showTitle = false,
  className = ''
}: InlineRollBadgeProps) {
  const ctx = useOptionalRollContext();
  const result =
    controlledResult !== undefined
      ? controlledResult
      : (ctx?.resultsBySourceId[sourceId] ?? null);
  const dismiss =
    controlledOnDismiss ?? (ctx ? () => ctx.dismissSourceResult(sourceId) : undefined);

  if (!result) return null;

  const isCrit = Boolean(result.isCrit);
  const isFumble = Boolean(result.isFumble);
  const isHealing = result.category === 'healing';
  const summary = formatCompactRollSummary(result);

  const toneClasses = isCrit
    ? 'bg-dnd-gold-surface border-dnd-gold text-dnd-ink'
    : isFumble
      ? 'bg-dnd-crimson-surface border-dnd-crimson text-dnd-crimson'
      : isHealing
        ? 'bg-emerald-950/10 border-emerald-600/50 text-emerald-800 dark:text-emerald-300'
        : 'bg-dnd-parchment border-dnd-gold/70 text-dnd-ink';

  return el(
    'div',
    {
      role: 'status',
      className: `px-2.5 py-1.5 rounded-md border text-[11px] flex items-center justify-between gap-2 shadow-sm transition-all duration-150 ${toneClasses} ${className}`
    },
    el(
      'div',
      { className: 'flex items-center gap-1.5 min-w-0 flex-wrap' },
      el(
        'span',
        { className: 'shrink-0 text-[11px]', 'aria-hidden': 'true' },
        result.mode === 'tabletop' ? '🎲' : '💻'
      ),
      showTitle
        ? el(
            'strong',
            { className: 'font-dnd-title font-bold text-dnd-crimson truncate max-w-[140px]' },
            `${result.title}:`
          )
        : null,
      el(
        'span',
        { className: 'font-dnd-title font-bold truncate' },
        summary
      ),
      isCrit
        ? el(
            'span',
            { className: 'px-1.5 py-0.5 rounded bg-dnd-gold text-white text-[9px] font-dnd-title font-bold uppercase' },
            'Crítico'
          )
        : null,
      isFumble
        ? el(
            'span',
            { className: 'px-1.5 py-0.5 rounded bg-dnd-crimson text-white text-[9px] font-dnd-title font-bold uppercase' },
            'Pifia'
          )
        : null
    ),
    dismiss
      ? el(
          'button',
          {
            type: 'button',
            onClick: dismiss,
            'aria-label': `Ocultar resultado de ${result.title}`,
            className:
              'p-0.5 rounded text-dnd-ink-muted hover:text-dnd-crimson transition cursor-pointer shrink-0'
          },
          el(X, { className: 'w-3 h-3' })
        )
      : null
  );
}
