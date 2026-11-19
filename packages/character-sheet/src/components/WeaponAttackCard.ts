import React from 'react';
import {
  Dices,
  Lock,
  ShieldAlert,
  Sparkles,
  Zap
} from 'lucide-react';
import {
  WEAPON_MASTERY_PROPERTIES,
  formatModifier,
  resolveCharacterWeaponAttack,
  type Character,
  type InventoryItem,
  type WeaponExtraDamageComponent,
  type WeaponOnHitEffectSpec,
  type WeaponSetBonusSpec,
  type WeaponTacticalState
} from '@segadores/dnd-core';
import { InfoPopover } from './InfoPopover.ts';
import { InlineRollBadge } from './InlineRollBadge.ts';
import { useOptionalRollContext } from '../context/RollContext.ts';
import {
  buildTabletopWeaponResult,
  createRollId,
  executeDigitalFormulaRoll,
  executeDigitalWeaponRoll,
  parseDiceExpression,
  type ExtraDamageComponentSpec
} from '../utils/rollUtils.ts';

const el = React.createElement;

function capitalizeWord(word: string): string {
  if (!word) return word;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export interface AttackCardProps {
  sourceId: string;
  title: string;
  subtitle: string;
  popoverTitle: string;
  popoverDescription: string;
  popoverActionType: string;
  popoverCost?: string;
  popoverBadge: string;
  effectiveAttackBonus: number;
  baseDamageFormula: string;
  activeExtraDamage?: WeaponExtraDamageComponent[];
  inactiveActivationHint?: string;
  proficiencyBadge?: {
    isProficient: boolean;
    proficiencyBonus: number;
    reason: string;
    masteryEligible?: boolean;
    masteryProperty?: keyof typeof WEAPON_MASTERY_PROPERTIES;
  };
  isAttunementBlocked?: boolean;
  sneakAttackDice?: string | null;
  setBonus?: WeaponSetBonusSpec;
  warnings?: string[];
  interactiveControls?: React.ReactNode;
  activeOnHitEffects?: WeaponOnHitEffectSpec[];
  onHitNote?: string;
  rollTitle: string;
  rollSubtitle: string;
  readOnly?: boolean;
  hasInspiration?: boolean;
  hasDisadvantage?: boolean;
}

/**
 * Tarjeta unificada de ataque (Armas equipadas o Ataque Desarmado) con desglose de competencia,
 * activación táctica, efectos al impactar con tirador rápido y conexión al modal unificado de mesa.
 */
export function AttackCard({
  sourceId,
  title,
  subtitle,
  popoverTitle,
  popoverDescription,
  popoverActionType,
  popoverCost,
  popoverBadge,
  effectiveAttackBonus,
  baseDamageFormula,
  activeExtraDamage = [],
  inactiveActivationHint,
  proficiencyBadge,
  isAttunementBlocked = false,
  sneakAttackDice,
  setBonus,
  warnings = [],
  interactiveControls,
  activeOnHitEffects = [],
  onHitNote,
  rollTitle,
  rollSubtitle,
  readOnly = false,
  hasInspiration = false,
  hasDisadvantage = false
}: AttackCardProps) {
  const rollCtx = useOptionalRollContext();

  const extraDamageComponents: ExtraDamageComponentSpec[] = activeExtraDamage.map((ex, i) => ({
    id: `${ex.type}-${i}`,
    label: ex.type,
    formula: ex.dice
  }));

  const onHitReminderNotes = activeOnHitEffects
    .filter(eff => eff.saveAbility && eff.saveDc)
    .map(eff => `⚡ ${eff.name}: TS ${eff.saveAbility} CD ${eff.saveDc}`);

  const handleDigitalAttack = () => {
    if (!rollCtx) return;
    rollCtx.publishRollResult(
      executeDigitalWeaponRoll({
        sourceId,
        title: rollTitle,
        subtitle: rollSubtitle,
        attackBonus: effectiveAttackBonus,
        damageFormula: baseDamageFormula,
        extraDamage: activeExtraDamage
      })
    );
  };

  const handleTabletopAttack = () => {
    if (!rollCtx) return;
    rollCtx.openTabletopRoll({
      sourceId,
      title: rollTitle,
      subtitle: rollSubtitle,
      badge: `${formatModifier(effectiveAttackBonus)} al impacto`,
      kind: 'attack_damage',
      category: 'attack',
      d20Modifier: effectiveAttackBonus,
      d20Label: 'Dado de Impacto (1d20)',
      damageFormula: baseDamageFormula,
      extraDamageFormulas: activeExtraDamage.map(e => e.dice),
      extraDamageComponents:
        extraDamageComponents.length > 0 ? extraDamageComponents : undefined,
      damageLabel: 'Daño',
      damageOptional: true,
      extraDamageNotes: onHitReminderNotes.length > 0 ? onHitReminderNotes : undefined,
      hasAdvantageReminder: hasInspiration,
      hasDisadvantageReminder: hasDisadvantage,
      confirmButtonLabel: 'Registrar Ataque',
      onConfirm: ({
        d20,
        damageDiceSum,
        damageTotal,
        effectiveDamageFormula,
        extraDamageResults
      }) => {
        if (d20 === undefined) return;
        return buildTabletopWeaponResult({
          sourceId,
          title: rollTitle,
          subtitle: rollSubtitle,
          attackBonus: effectiveAttackBonus,
          damageFormula: baseDamageFormula,
          effectiveDamageFormula,
          d20,
          damageDiceSum,
          damageTotal,
          extraDamage: activeExtraDamage,
          extraDamageResults
        });
      }
    });
  };

  const handleQuickEffectRoll = (eff: WeaponOnHitEffectSpec, mode: 'digital' | 'tabletop') => {
    if (!rollCtx) return;
    const isDamage = Boolean(eff.recurringDamage?.dice);
    const rawDice = isDamage
      ? `${eff.recurringDamage!.dice}${eff.recurringDamage?.type ? ` ${eff.recurringDamage.type}` : ''}`
      : eff.durationDice || eff.durationText || '';
    if (!parseDiceExpression(rawDice)) return;

    const effTitle = isDamage
      ? `${eff.name} (${title})`
      : `Duración: ${eff.name}`;
    const saveText = eff.saveAbility && eff.saveDc ? `TS ${eff.saveAbility} CD ${eff.saveDc}` : '';
    const effSubtitle = [saveText, eff.conditionApplied].filter(Boolean).join(' · ') || eff.description;

    if (mode === 'digital') {
      rollCtx.publishRollResult(
        executeDigitalFormulaRoll({
          sourceId,
          title: effTitle,
          subtitle: effSubtitle,
          formula: rawDice,
          category: isDamage ? 'damage' : 'dice_group',
          damageLabel: isDamage
            ? eff.recurringDamage?.type || 'Daño'
            : 'Turnos'
        })
      );
      return;
    }

    rollCtx.openTabletopRoll({
      sourceId,
      title: effTitle,
      subtitle: effSubtitle,
      badge: eff.saveDc ? `CD ${eff.saveDc}` : undefined,
      kind: 'damage_or_effect',
      category: isDamage ? 'damage' : 'dice_group',
      damageFormula: rawDice,
      damageLabel: isDamage
        ? `Daño (${eff.recurringDamage?.type || 'efecto'})`
        : 'Duración',
      damageOptional: false,
      saveDcLabel: saveText || undefined,
      confirmButtonLabel: 'Registrar Efecto',
      onConfirm: ({ damageDiceSum, damageTotal, effectiveDamageFormula }) => ({
        id: createRollId('eff-tbl'),
        sourceId,
        title: effTitle,
        subtitle: effSubtitle,
        mode: 'tabletop',
        category: isDamage ? 'damage' : 'dice_group',
        timestamp: Date.now(),
        diceFormula: effectiveDamageFormula || rawDice,
        damageFormula: effectiveDamageFormula || rawDice,
        damageDiceSum,
        damageTotal,
        total: damageTotal,
        damageLabel: isDamage
          ? eff.recurringDamage?.type || 'Daño'
          : 'Turnos',
        saveDcLabel: saveText || undefined,
        outcomeLabel:
          damageTotal !== undefined
            ? `${isDamage ? eff.recurringDamage?.type || 'Daño' : 'Turnos'}: ${damageTotal}`
            : undefined
      })
    });
  };

  return el(
    'div',
    {
      className:
        'p-3.5 rounded-sm bg-dnd-parchment-dark border-2 border-dnd-border-antique flex flex-col justify-between space-y-2.5 hover:border-dnd-gold transition shadow-sm'
    },
    el(
      'div',
      { className: 'space-y-2' },
      // Cabecera con título, popover y bono al impacto
      el(
        'div',
        { className: 'flex items-start justify-between gap-2' },
        el(
          'div',
          { className: 'min-w-0 flex-1' },
          el(
            'div',
            { className: 'flex items-center gap-1.5' },
            el(
              'span',
              {
                className:
                  'font-dnd-title font-bold text-sm text-dnd-crimson uppercase tracking-wide truncate'
              },
              title
            ),
            el(InfoPopover, {
              title: popoverTitle,
              description: popoverDescription,
              actionType: popoverActionType,
              cost: popoverCost,
              badge: popoverBadge
            })
          ),
          el(
            'span',
            { className: 'text-[11px] text-dnd-ink-muted font-dnd-body block mt-0.5' },
            subtitle
          )
        ),
        el(
          'span',
          {
            className:
              'px-2 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-crimson font-dnd-title font-bold text-xs shrink-0'
          },
          `${formatModifier(effectiveAttackBonus)} al impacto`
        )
      ),

      // Insignias de competencia, maestría, sintonización y ataque furtivo
      proficiencyBadge || isAttunementBlocked || sneakAttackDice
        ? el(
            'div',
            { className: 'flex items-center gap-1.5 flex-wrap' },
            proficiencyBadge
              ? proficiencyBadge.isProficient
                ? el(
                    'span',
                    {
                      className:
                        'inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/15 border border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-dnd-title font-bold',
                      title: proficiencyBadge.reason
                    },
                    `✓ Competente (+${proficiencyBadge.proficiencyBonus})`
                  )
                : el(
                    'span',
                    {
                      className:
                        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-dnd-crimson-surface border border-dnd-crimson/60 text-dnd-crimson text-[10px] font-dnd-title font-bold',
                      title: proficiencyBadge.reason
                    },
                    '⚠️ Sin competencia (+0 PB)',
                    el(InfoPopover, {
                      title: 'Sin competencia con el arma',
                      description: proficiencyBadge.reason,
                      badge: 'Regla 5.5e'
                    })
                  )
              : null,

            proficiencyBadge?.masteryEligible && proficiencyBadge.masteryProperty
              ? el(
                  'span',
                  {
                    className:
                      'inline-flex items-center px-1.5 py-0.5 rounded bg-dnd-gold-surface border border-dnd-gold/60 text-dnd-terracotta text-[10px] font-dnd-title font-bold',
                    title: WEAPON_MASTERY_PROPERTIES[proficiencyBadge.masteryProperty]?.description
                  },
                  `Maestría: ${
                    WEAPON_MASTERY_PROPERTIES[proficiencyBadge.masteryProperty]?.name ||
                    capitalizeWord(proficiencyBadge.masteryProperty)
                  }`
                )
              : null,

            isAttunementBlocked
              ? el(
                  'span',
                  {
                    className:
                      'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-dnd-parchment-contrast border border-dnd-crimson/50 text-dnd-crimson text-[10px] font-dnd-title font-bold'
                  },
                  el(Lock, { className: 'w-2.5 h-2.5' }),
                  'Sin sintonizar · Daño base'
                )
              : null,

            sneakAttackDice
              ? el(
                  'span',
                  {
                    className:
                      'inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-950/15 border border-indigo-600/40 text-indigo-800 dark:text-indigo-300 text-[10px] font-dnd-title font-bold'
                  },
                  `Apto Furtivo (+${sneakAttackDice})`
                )
              : null
          )
        : null,

      // Controles tácticos interactivos (Versátil 1M/2M, Sutil FUE/DES, Activación Mágica, Condicionales)
      interactiveControls ? interactiveControls : null,

      // Advertencias de empuñadura / escudo
      warnings.length > 0
        ? el(
            'div',
            { className: 'space-y-1' },
            warnings.map((warn, idx) =>
              el(
                'div',
                {
                  key: idx,
                  className:
                    'px-2 py-1 rounded bg-amber-950/15 border border-amber-700/40 text-amber-800 dark:text-amber-300 text-[10px] font-dnd-body font-semibold flex items-start gap-1'
                },
                el(ShieldAlert, { className: 'w-3 h-3 shrink-0 mt-0.5' }),
                el('span', null, warn)
              )
            )
          )
        : null,

      // Fórmula de daño activa y componentes elementales
      el(
        'div',
        { className: 'space-y-1 text-xs' },
        el(
          'div',
          { className: 'text-dnd-ink font-dnd-title font-semibold flex items-center flex-wrap gap-1' },
          el('span', null, 'Daño:'),
          el('span', { className: 'text-dnd-crimson font-bold' }, baseDamageFormula),
          activeExtraDamage.map((ex, i) =>
            el(
              'span',
              {
                key: `${ex.type}-${i}`,
                className:
                  'px-1.5 py-0.5 rounded bg-dnd-gold-surface border border-dnd-gold/50 text-dnd-terracotta font-bold text-[11px]'
              },
              `+ ${ex.dice} ${ex.type}`
            )
          )
        ),

        inactiveActivationHint
          ? el(
              'span',
              { className: 'text-[10px] text-dnd-ink-muted font-dnd-body italic block' },
              inactiveActivationHint
            )
          : null,

        // Bono de Conjunto
        setBonus
          ? el(
              'div',
              {
                className:
                  'px-2 py-1 rounded bg-dnd-parchment border border-dnd-gold/50 text-[10px] font-dnd-body text-dnd-ink flex items-center gap-1'
              },
              el(Sparkles, { className: 'w-3 h-3 text-dnd-gold shrink-0' }),
              el(
                'span',
                null,
                el('strong', { className: 'font-dnd-title text-dnd-crimson' }, setBonus.name),
                setBonus.rangeFeet ? ` (${setBonus.rangeFeet} pies)` : '',
                ': ',
                setBonus.description ||
                  (setBonus.grantsImmunities?.length
                    ? `Inmunidad a ${setBonus.grantsImmunities.join(', ')}`
                    : 'Bono de conjunto activo')
              )
            )
          : null,

        // Efectos al impactar estructurados con disparadores rápidos
        activeOnHitEffects.length > 0
          ? el(
              'div',
              { className: 'space-y-1 pt-0.5' },
              activeOnHitEffects.map(eff => {
                const isDamage = Boolean(eff.recurringDamage?.dice);
                const quickFormula = isDamage
                  ? `${eff.recurringDamage!.dice}${eff.recurringDamage?.type ? ` ${eff.recurringDamage.type}` : ''}`
                  : eff.durationDice
                    ? `${eff.durationDice} turnos`
                    : '';
                const hasQuickDice = Boolean(quickFormula && parseDiceExpression(quickFormula));

                return el(
                  'div',
                  {
                    key: eff.id,
                    className:
                      'px-2 py-1 rounded bg-dnd-parchment border border-dnd-border-antique text-[10px] font-dnd-body flex items-center justify-between gap-1.5 flex-wrap'
                  },
                  el(
                    'div',
                    { className: 'min-w-0 flex-1' },
                    el('strong', { className: 'font-dnd-title text-dnd-crimson' }, eff.name),
                    eff.requiresComboPartnerSlug
                      ? el(
                          'span',
                          { className: 'ml-1 text-dnd-gold font-bold' },
                          `[Combo ${capitalizeWord(eff.requiresComboPartnerSlug)}]`
                        )
                      : null,
                    el(
                      'span',
                      { className: 'text-dnd-ink-muted ml-1' },
                      eff.saveAbility && eff.saveDc ? `· TS ${eff.saveAbility} CD ${eff.saveDc}` : '',
                      eff.recurringDamage
                        ? ` (${eff.recurringDamage.dice} ${eff.recurringDamage.type}/turno)`
                        : eff.conditionApplied
                          ? ` (${eff.conditionApplied}${eff.durationText || eff.durationDice ? ` ${eff.durationText || eff.durationDice}` : ''})`
                          : eff.description
                            ? ` · ${eff.description}`
                            : ''
                    )
                  ),
                  !readOnly && hasQuickDice
                    ? el(
                        'div',
                        { className: 'flex items-center gap-1 shrink-0' },
                        el(
                          'button',
                          {
                            type: 'button',
                            onClick: () => handleQuickEffectRoll(eff, 'digital'),
                            className:
                              'px-1.5 py-0.5 rounded bg-dnd-parchment-contrast border border-dnd-border-antique hover:border-dnd-gold text-dnd-crimson font-dnd-title font-bold text-[10px] transition cursor-pointer',
                            title: `Tirar ${quickFormula} digitalmente`
                          },
                          `💻 ${quickFormula}`
                        ),
                        el(
                          'button',
                          {
                            type: 'button',
                            onClick: () => handleQuickEffectRoll(eff, 'tabletop'),
                            className:
                              'px-1.5 py-0.5 rounded bg-dnd-parchment-contrast border border-dnd-border-antique hover:border-dnd-gold text-dnd-ink font-dnd-title font-bold text-[10px] transition cursor-pointer',
                            title: `Registrar ${quickFormula} en mesa`,
                            'aria-label': `Registrar ${quickFormula} de ${eff.name} en mesa`
                          },
                          '🎲'
                        )
                      )
                    : null
                );
              })
            )
          : onHitNote
            ? el(
                'p',
                { className: 'text-[11px] text-dnd-ink-muted font-dnd-body leading-tight' },
                onHitNote
              )
            : null
      )
    ),

    // Botones de acción y retroalimentación contextual
    !readOnly
      ? el(
          'div',
          { className: 'space-y-2 pt-1.5 border-t border-dnd-border-antique/50' },
          el(
            'div',
            { className: 'grid grid-cols-2 gap-2' },
            el(
              'button',
              {
                type: 'button',
                onClick: handleDigitalAttack,
                className:
                  'py-1.5 px-2.5 rounded-sm bg-dnd-parchment-contrast hover:bg-dnd-parchment border border-dnd-border-antique hover:border-dnd-gold text-dnd-crimson text-xs font-dnd-title font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer',
                title: 'Tirar ataque y daño digitalmente'
              },
              el(Dices, { className: 'w-3.5 h-3.5 text-dnd-gold' }),
              el('span', null, 'Tirar Digital')
            ),
            el(
              'button',
              {
                type: 'button',
                onClick: handleTabletopAttack,
                className:
                  'py-1.5 px-2.5 rounded-sm bg-dnd-parchment-contrast hover:bg-dnd-parchment border border-dnd-border-antique hover:border-dnd-gold text-dnd-ink text-xs font-dnd-title font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer',
                title: 'Registrar tirada física de dados en la mesa'
              },
              el('span', null, '🎲 Tiré en Mesa')
            )
          ),
          el(InlineRollBadge, { sourceId })
        )
      : null
  );
}

export interface EquippedWeaponCardProps {
  character: Character;
  item: InventoryItem;
  index: number;
  context: 'action' | 'reaction';
  tacticalState?: WeaponTacticalState;
  onUpdateTacticalState?: (patch: Partial<WeaponTacticalState>) => void;
  readOnly?: boolean;
  hasInspiration?: boolean;
  hasDisadvantage?: boolean;
}

/**
 * Tarjeta interactiva de arma equipada alimentada directamente por `resolveCharacterWeaponAttack`.
 */
export function EquippedWeaponCard({
  character,
  item,
  index,
  context,
  tacticalState,
  onUpdateTacticalState,
  readOnly = false,
  hasInspiration = false,
  hasDisadvantage = false
}: EquippedWeaponCardProps) {
  const evaluation = resolveCharacterWeaponAttack(character, item, tacticalState);
  const { weapon: meta, proficiency, tacticalState: effectiveState, attack } = evaluation;
  const pb = character.proficiency_bonus || 2;
  const sourceId = `weapon-${context}-${item.slug || index}`;

  const isVersatile = Boolean(meta.versatileDice && !meta.twoHanded);
  const isFinesse = Boolean(meta.finesse);
  const activation = meta.activation;
  const conditionals = meta.conditionalDamage || [];
  const hasAnyControls = isVersatile || isFinesse || Boolean(activation) || conditionals.length > 0;

  const categoryLabel =
    meta.weaponCategory === 'martial'
      ? 'Marcial'
      : meta.weaponCategory === 'simple'
        ? 'Sencilla'
        : null;
  const rangeLabel = meta.ranged
    ? meta.range
      ? `A distancia (${meta.range})`
      : 'A distancia'
    : 'Cuerpo a cuerpo';
  const gripLabel = isVersatile
    ? attack.gripUsed === 'two_handed'
      ? '2 Manos'
      : '1 Mano'
    : null;
  const subtitle = [
    rangeLabel,
    categoryLabel,
    meta.finesse ? `Sutil (${attack.abilityUsed})` : null,
    gripLabel
  ]
    .filter(Boolean)
    .join(' · ');

  const inactiveActivationHint =
    activation && !attack.isMagicActive
      ? attack.isAttunementBlocked
        ? `(${activation.label} bloqueada: requiere sintonización)`
        : activation.extraDamage && activation.extraDamage.length > 0
          ? `(${activation.label} apagada · +${activation.extraDamage.map(e => `${e.dice} ${e.type}`).join(' + ')} al activar)`
          : `(${activation.label} apagada)`
      : undefined;

  const interactiveControls = hasAnyControls
    ? el(
        'div',
        {
          className:
            'p-2 rounded bg-dnd-parchment border border-dnd-border-antique/80 space-y-1.5 text-[10px]'
        },
        // Fila 1: Empuñadura Versátil + Selector Sutil FUE/DES
        isVersatile || isFinesse
          ? el(
              'div',
              { className: 'flex items-center justify-between gap-2 flex-wrap' },
              isVersatile
                ? el(
                    'div',
                    {
                      className: 'inline-flex rounded border border-dnd-border-antique overflow-hidden',
                      role: 'group',
                      'aria-label': `Empuñadura de ${item.name}`
                    },
                    el(
                      'button',
                      {
                        type: 'button',
                        disabled: readOnly,
                        onClick: () => onUpdateTacticalState?.({ grip: 'one_handed' }),
                        'aria-pressed': attack.gripUsed === 'one_handed',
                        className: `px-2 py-0.5 font-dnd-title font-bold transition cursor-pointer disabled:cursor-default ${
                          attack.gripUsed === 'one_handed'
                            ? 'bg-dnd-crimson text-white'
                            : 'bg-dnd-parchment-contrast text-dnd-ink-muted hover:text-dnd-ink'
                        }`
                      },
                      `1M (${meta.damageDice})`
                    ),
                    el(
                      'button',
                      {
                        type: 'button',
                        disabled: readOnly,
                        onClick: () => onUpdateTacticalState?.({ grip: 'two_handed' }),
                        'aria-pressed': attack.gripUsed === 'two_handed',
                        className: `px-2 py-0.5 font-dnd-title font-bold border-l border-dnd-border-antique transition cursor-pointer disabled:cursor-default ${
                          attack.gripUsed === 'two_handed'
                            ? 'bg-dnd-crimson text-white'
                            : 'bg-dnd-parchment-contrast text-dnd-ink-muted hover:text-dnd-ink'
                        }`
                      },
                      `2M (${meta.versatileDice})`
                    )
                  )
                : null,

              isFinesse
                ? el(
                    'div',
                    {
                      className: 'inline-flex rounded border border-dnd-border-antique overflow-hidden',
                      role: 'group',
                      'aria-label': `Característica de ${item.name}`
                    },
                    el(
                      'button',
                      {
                        type: 'button',
                        disabled: readOnly,
                        onClick: () => onUpdateTacticalState?.({ abilityChoice: 'str' }),
                        'aria-pressed': attack.abilityUsed === 'FUE',
                        className: `px-2 py-0.5 font-dnd-title font-bold transition cursor-pointer disabled:cursor-default ${
                          attack.abilityUsed === 'FUE'
                            ? 'bg-dnd-crimson text-white'
                            : 'bg-dnd-parchment-contrast text-dnd-ink-muted hover:text-dnd-ink'
                        }`
                      },
                      `FUE (${formatModifier(attack.strMod)})`
                    ),
                    el(
                      'button',
                      {
                        type: 'button',
                        disabled: readOnly,
                        onClick: () => onUpdateTacticalState?.({ abilityChoice: 'dex' }),
                        'aria-pressed': attack.abilityUsed === 'DES',
                        className: `px-2 py-0.5 font-dnd-title font-bold border-l border-dnd-border-antique transition cursor-pointer disabled:cursor-default ${
                          attack.abilityUsed === 'DES'
                            ? 'bg-dnd-crimson text-white'
                            : 'bg-dnd-parchment-contrast text-dnd-ink-muted hover:text-dnd-ink'
                        }`
                      },
                      `DES (${formatModifier(attack.dexMod)})`
                    )
                  )
                : null
            )
          : null,

        // Fila 2: Activación mágica por palabra de mando
        activation
          ? el(
              'button',
              {
                type: 'button',
                disabled: readOnly || attack.isAttunementBlocked,
                onClick: () =>
                  onUpdateTacticalState?.({ magicActive: !effectiveState.magicActive }),
                'aria-pressed': attack.isMagicActive,
                className: `w-full px-2 py-1 rounded border font-dnd-title font-bold flex items-center justify-between gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  attack.isMagicActive
                    ? 'bg-dnd-gold-surface border-dnd-gold text-dnd-crimson shadow-2xs'
                    : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink hover:border-dnd-gold'
                }`
              },
              el(
                'span',
                { className: 'flex items-center gap-1 min-w-0 truncate' },
                attack.isAttunementBlocked
                  ? el(Lock, { className: 'w-3 h-3 shrink-0' })
                  : el(Zap, {
                      className: `w-3 h-3 shrink-0 ${
                        attack.isMagicActive ? 'text-dnd-gold fill-dnd-gold' : 'text-dnd-ink-muted'
                      }`
                    }),
                el(
                  'span',
                  { className: 'truncate' },
                  `${activation.label} (${activation.actionType === 'bonus_action' ? 'Acc. Adic.' : 'Acción'})`
                )
              ),
              el(
                'span',
                {
                  className: `px-1.5 py-0.5 rounded text-[9px] uppercase shrink-0 ${
                    attack.isAttunementBlocked
                      ? 'bg-dnd-parchment border border-dnd-border-antique text-dnd-ink-muted'
                      : attack.isMagicActive
                        ? 'bg-dnd-crimson text-white'
                        : 'bg-dnd-parchment border border-dnd-border-antique text-dnd-ink-muted'
                  }`
                },
                attack.isAttunementBlocked
                  ? 'Bloqueada'
                  : attack.isMagicActive
                    ? 'Activa'
                    : 'Apagada'
              )
            )
          : null,

        // Fila 3: Daño condicional situacional
        conditionals.length > 0
          ? el(
              'div',
              { className: 'flex items-center gap-1.5 flex-wrap' },
              conditionals.map(cond => {
                const activeIds = effectiveState.activeConditionalIds || [];
                const isSelected = !attack.isAttunementBlocked && activeIds.includes(cond.id);
                return el(
                  'button',
                  {
                    key: cond.id,
                    type: 'button',
                    disabled: readOnly || attack.isAttunementBlocked,
                    onClick: () => {
                      const nextIds = isSelected
                        ? activeIds.filter(id => id !== cond.id)
                        : [...activeIds, cond.id];
                      onUpdateTacticalState?.({ activeConditionalIds: nextIds });
                    },
                    'aria-pressed': isSelected,
                    className: `px-2 py-0.5 rounded border font-dnd-title font-bold transition cursor-pointer disabled:opacity-50 ${
                      isSelected
                        ? 'bg-dnd-crimson text-white border-dnd-crimson'
                        : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                    }`
                  },
                  `${cond.label} (+${cond.dice} ${cond.type})`
                );
              })
            )
          : null
      )
    : undefined;

  return el(AttackCard, {
    sourceId,
    title: context === 'reaction' ? `⚔️ Reacción: ${item.name}` : item.name,
    subtitle,
    popoverTitle: item.name,
    popoverDescription:
      item.notes ||
      `Arma ${meta.finesse ? 'Sutil' : meta.ranged ? 'a distancia' : 'cuerpo a cuerpo'}. Daño base: ${attack.baseDamageFormula}.`,
    popoverActionType: context === 'reaction' ? 'Reacción' : '1 Acción',
    popoverCost: '1 Ataque',
    popoverBadge: categoryLabel || (meta.ranged ? 'A Distancia' : 'Cuerpo a Cuerpo'),
    effectiveAttackBonus: attack.attackBonus,
    baseDamageFormula: attack.baseDamageFormula,
    activeExtraDamage: attack.activeExtraDamage,
    inactiveActivationHint,
    proficiencyBadge: {
      isProficient: proficiency.isProficient,
      proficiencyBonus: pb,
      reason: proficiency.reason,
      masteryEligible: proficiency.masteryEligible,
      masteryProperty: meta.masteryProperty
    },
    isAttunementBlocked: attack.isAttunementBlocked,
    sneakAttackDice: attack.sneakAttackDice,
    setBonus: attack.activeSetBonus,
    warnings: attack.warnings,
    interactiveControls,
    activeOnHitEffects: attack.activeOnHitEffects,
    onHitNote:
      attack.activeOnHitEffects.length === 0 && !attack.isAttunementBlocked && meta.onHitEffect
        ? `⚡ Impacto: ${meta.onHitEffect}`
        : undefined,
    rollTitle: context === 'reaction' ? `Ataque de Oportunidad: ${item.name}` : item.name,
    rollSubtitle: subtitle,
    readOnly,
    hasInspiration,
    hasDisadvantage
  });
}
