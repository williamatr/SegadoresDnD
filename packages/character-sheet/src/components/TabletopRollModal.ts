import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Dices,
  Heart,
  ShieldAlert,
  Sparkles,
  X
} from 'lucide-react';
import { formatModifier } from '@segadores/dnd-core';
import {
  useOptionalRollContext,
  type TabletopRollRequest,
  type TabletopRollSubmitPayload
} from '../context/RollContext.ts';
import {
  calculateHitDieHealing,
  combineDamageExpressions,
  evaluateDeathSaveOutcome,
  validateTabletopD20Input,
  validateTabletopDiceInput,
  type DiceBounds,
  type DiceRollValidationResult,
  type RolledExtraDamageEntry
} from '../utils/rollUtils.ts';

export interface TabletopRollModalProps {
  request?: TabletopRollRequest | null;
  onClose?: () => void;
}

const el = React.createElement;
const COMPACT_DICE_BUTTON_LIMIT = 20;

export function TabletopRollModal({
  request: controlledRequest,
  onClose: controlledOnClose
}: TabletopRollModalProps = {}) {
  const ctx = useOptionalRollContext();
  const request = controlledRequest !== undefined ? controlledRequest : (ctx?.activeTabletopRequest ?? null);
  const closeModal = controlledOnClose ?? ctx?.closeTabletopRoll;

  const titleId = useId();
  const damageInputRef = useRef<HTMLInputElement>(null);

  const [d20Value, setD20Value] = useState<number>(10);
  const [d20Input, setD20Input] = useState<string>('10');
  const [damageDiceInput, setDamageDiceInput] = useState<string>('');
  const [extraDamageInputs, setExtraDamageInputs] = useState<Record<string, string>>({});
  const [hitDieValue, setHitDieValue] = useState<number>(5);
  const [notesInput, setNotesInput] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Reiniciar campos al abrir una nueva solicitud de tirada
  useEffect(() => {
    if (!request) return;
    setD20Value(10);
    setD20Input('10');
    setDamageDiceInput('');
    setExtraDamageInputs({});
    setHitDieValue(Math.max(1, Math.ceil((request.dieSides || 8) / 2)));
    setNotesInput('');
    setValidationError(null);

    if (request.kind === 'damage_or_effect') {
      const timer = setTimeout(() => {
        damageInputRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [request]);

  // Cierre accesible con tecla Escape
  useEffect(() => {
    if (!request || typeof document === 'undefined') return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeModal?.();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [request, closeModal]);

  if (!request) return null;

  const showD20Section =
    request.kind === 'attack_damage' ||
    request.kind === 'd20_check' ||
    request.kind === 'death_save';
  const showDamageSection =
    request.kind === 'damage_or_effect' ||
    (request.kind === 'attack_damage' && Boolean(request.damageFormula));
  const showHitDieSection = request.kind === 'hit_die';
  const showUtilitySection = request.kind === 'utility_action';

  const isCritAttack = request.kind === 'attack_damage' && d20Value === 20;
  const isDamageOptional = request.damageOptional ?? request.kind === 'attack_damage';
  const hasSeparateExtraComponents = Boolean(
    request.extraDamageComponents && request.extraDamageComponents.length > 0
  );
  const damageBounds = showDamageSection
    ? combineDamageExpressions(
        request.damageFormula,
        hasSeparateExtraComponents ? undefined : request.extraDamageFormulas,
        isCritAttack
      )
    : null;

  const extraComponents = showDamageSection && hasSeparateExtraComponents
    ? (request.extraDamageComponents || []).map(comp => {
        const bounds = combineDamageExpressions(comp.formula, undefined, isCritAttack);
        const rawValue = extraDamageInputs[comp.id] ?? '';
        const validation = validateTabletopDiceInput(rawValue, bounds, isDamageOptional);
        return { comp, bounds, rawValue, validation };
      })
    : [];

  const d20Validation = showD20Section ? validateTabletopD20Input(d20Input) : { valid: true };
  const liveDamageValidation = showDamageSection
    ? validateTabletopDiceInput(damageDiceInput, damageBounds, isDamageOptional)
    : { valid: true };

  const selectD20 = (num: number) => {
    const clamped = Math.max(1, Math.min(20, Math.round(num)));
    setD20Value(clamped);
    setD20Input(String(clamped));
    if (validationError) setValidationError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const payload: TabletopRollSubmitPayload = {};

    if (showD20Section) {
      const d20Check = validateTabletopD20Input(d20Input);
      if (!d20Check.valid || d20Check.d20 === undefined) {
        setValidationError(d20Check.error || 'Valor de d20 inválido.');
        return;
      }
      payload.d20 = d20Check.d20;
    }

    if (showDamageSection) {
      const dmgCheck = validateTabletopDiceInput(
        damageDiceInput,
        damageBounds,
        isDamageOptional
      );
      if (!dmgCheck.valid) {
        setValidationError(dmgCheck.error || 'Valor de daño fuera de rango.');
        return;
      }
      if (dmgCheck.total !== undefined) {
        payload.damageDiceSum = dmgCheck.diceSum;
        payload.damageTotal = dmgCheck.total;
        if (damageBounds) {
          payload.effectiveDamageFormula = damageBounds.normalizedFormula;
        }
      }

      if (extraComponents.length > 0) {
        const collectedExtras: RolledExtraDamageEntry[] = [];
        for (const entry of extraComponents) {
          const check = validateTabletopDiceInput(
            entry.rawValue,
            entry.bounds,
            isDamageOptional
          );
          if (!check.valid) {
            setValidationError(
              check.error || `Valor de daño extra (${entry.comp.label}) fuera de rango.`
            );
            return;
          }
          if (check.total !== undefined) {
            collectedExtras.push({
              id: entry.comp.id,
              label: entry.comp.label,
              formula: entry.bounds?.normalizedFormula || entry.comp.formula,
              diceSum: check.diceSum,
              total: check.total
            });
          }
        }
        if (collectedExtras.length > 0) {
          payload.extraDamageResults = collectedExtras;
        }
      }
    }

    if (showHitDieSection) {
      const sides = request.dieSides || 8;
      payload.hitDieRoll = Math.max(1, Math.min(sides, Math.round(hitDieValue)));
    }

    if (notesInput.trim()) {
      payload.notes = notesInput.trim();
    }

    const result = request.onConfirm(payload);
    if (result && ctx) {
      ctx.publishRollResult(result);
    }
    closeModal?.();
  };

  // Subsección 1: Selector de 1d20 (1..20)
  const renderD20Selector = () => {
    const mod = request.d20Modifier ?? 0;
    const isDeathSave = request.kind === 'death_save';
    const isRawD20 = Boolean(request.rawD20Only);
    const total = d20Value + mod;
    const isCrit = request.showCritBadges !== false && d20Value === 20;
    const isFumble = request.showCritBadges !== false && d20Value === 1;
    const deathPreview = isDeathSave
      ? evaluateDeathSaveOutcome({ successes: 0, failures: 0 }, d20Value)
      : null;
    const customPreview = request.d20PreviewFormatter
      ? request.d20PreviewFormatter(d20Value)
      : null;

    return el(
      'div',
      { className: 'space-y-2.5' },
      el(
        'div',
        { className: 'flex items-center justify-between gap-2 flex-wrap' },
        el(
          'label',
          {
            htmlFor: `${titleId}-d20-input`,
            className: 'text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide'
          },
          request.d20Label || (isDeathSave ? 'Dado d20 de Salvación' : 'Dado obtenido en mesa (1d20)')
        ),
        isDeathSave && deathPreview
          ? el(
              'span',
              {
                className: `px-2.5 py-1 rounded-md text-xs font-dnd-title font-bold border ${
                  deathPreview.tone === 'crit'
                    ? 'bg-dnd-gold-surface border-dnd-gold text-dnd-gold'
                    : deathPreview.tone === 'success'
                      ? 'bg-emerald-700 text-white border-emerald-600'
                      : 'bg-dnd-crimson text-white border-dnd-crimson-hover'
                }`
              },
              `d20: ${d20Value} · ${deathPreview.outcomeLabel.split(' → ')[0]}`
            )
          : isRawD20
            ? el(
                'div',
                { className: 'flex items-center gap-2' },
                el(
                  'span',
                  { className: 'px-2.5 py-0.5 rounded-md bg-dnd-parchment-contrast border border-dnd-border-antique text-xs font-dnd-title font-bold text-dnd-crimson' },
                  `1d20: ${d20Value}`
                ),
                customPreview
                  ? el(
                      'span',
                      { className: 'text-xs font-dnd-body font-semibold text-dnd-gold' },
                      customPreview.label
                    )
                  : null
              )
            : el(
                'div',
                { className: 'flex items-center gap-1.5 flex-wrap' },
                el(
                  'span',
                  { className: 'text-xs font-dnd-title font-bold text-dnd-ink-muted' },
                  `d20 (${d20Value}) ${formatModifier(mod)} =`
                ),
                el(
                  'span',
                  {
                    className: `px-2 py-0.5 rounded-md text-sm font-dnd-title font-black border ${
                      isCrit
                        ? 'bg-dnd-gold text-white border-dnd-gold shadow-sm'
                        : isFumble
                          ? 'bg-dnd-crimson text-white border-dnd-crimson-hover shadow-sm'
                          : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-crimson'
                    }`
                  },
                  String(total)
                ),
                isCrit
                  ? el(
                      'span',
                      { className: 'text-[10px] font-dnd-title font-bold uppercase text-dnd-gold' },
                      '¡Crítico!'
                    )
                  : isFumble
                    ? el(
                        'span',
                        { className: 'text-[10px] font-dnd-title font-bold uppercase text-dnd-crimson' },
                        '¡Pifia!'
                      )
                    : null
              )
      ),

      // Rejilla completa 1-20 en un solo clic
      el(
        'div',
        { className: 'grid grid-cols-5 sm:grid-cols-10 gap-1.5' },
        Array.from({ length: 20 }, (_, i) => i + 1).map(num => {
          const isSelected = d20Value === num;
          let btnClasses =
            'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink hover:border-dnd-gold';

          if (isDeathSave) {
            if (isSelected) {
              btnClasses =
                num === 20
                  ? 'bg-dnd-gold text-white border-dnd-gold ring-2 ring-dnd-gold/50 shadow-sm'
                  : num >= 10
                    ? 'bg-emerald-700 text-white border-emerald-600 ring-2 ring-emerald-500/40 shadow-sm'
                    : 'bg-dnd-crimson text-white border-dnd-crimson-hover ring-2 ring-dnd-crimson/40 shadow-sm';
            } else if (num === 20) {
              btnClasses = 'bg-dnd-gold-surface border-dnd-gold text-dnd-gold hover:bg-dnd-gold/20';
            } else if (num >= 10) {
              btnClasses = 'bg-emerald-950/10 border-emerald-700/40 text-emerald-700 dark:text-emerald-400 hover:border-emerald-500';
            } else if (num === 1) {
              btnClasses = 'bg-dnd-crimson-surface border-dnd-crimson/60 text-dnd-crimson hover:border-dnd-crimson';
            }
          } else if (isSelected) {
            btnClasses =
              num === 20
                ? 'bg-dnd-gold text-white border-dnd-gold ring-2 ring-dnd-gold/50 shadow-sm'
                : 'bg-dnd-crimson text-white border-dnd-crimson ring-2 ring-dnd-gold/40 shadow-sm';
          } else if (num === 20) {
            btnClasses = 'bg-dnd-gold-surface border-dnd-gold/60 text-dnd-gold hover:border-dnd-gold';
          } else if (num === 1) {
            btnClasses = 'bg-dnd-crimson-surface border-dnd-crimson/40 text-dnd-crimson hover:border-dnd-crimson';
          }

          return el(
            'button',
            {
              key: num,
              type: 'button',
              onClick: () => selectD20(num),
              'aria-pressed': isSelected,
              className: `h-8 rounded-md border text-xs font-dnd-title font-bold transition flex items-center justify-center cursor-pointer ${btnClasses}`
            },
            num === 20 ? '20★' : String(num)
          );
        })
      ),

      // Entrada numérica directa sincronizada con validación estricta 1..20
      el(
        'div',
        { className: 'flex items-center justify-between gap-2 pt-1 text-xs' },
        el(
          'span',
          { className: 'text-[11px] text-dnd-ink-muted font-dnd-body' },
          'O introduce el valor exacto del d20 (1–20):'
        ),
        el('input', {
          id: `${titleId}-d20-input`,
          type: 'number',
          min: 1,
          max: 20,
          step: 1,
          value: d20Input,
          onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
            const raw = e.target.value;
            setD20Input(raw);
            if (validationError) setValidationError(null);
            const parsed = validateTabletopD20Input(raw);
            if (parsed.valid && parsed.d20 !== undefined) {
              setD20Value(parsed.d20);
            }
          },
          className: `w-20 px-2.5 py-1 rounded-md bg-dnd-parchment-contrast border text-center font-dnd-title text-xs font-bold focus:outline-none ${
            !d20Validation.valid
              ? 'border-dnd-crimson text-dnd-crimson ring-1 ring-dnd-crimson'
              : 'border-dnd-border-antique text-dnd-crimson focus:border-dnd-gold'
          }`
        })
      )
    );
  };

  // Subsección 2: Daño / Curación / Efecto en mesa (con límites matemáticos estrictos y escala crítica)
  const renderDamageSelector = () => {
    const dmgLabel = request.damageLabel || 'Daño';
    const isFumble = request.kind === 'attack_damage' && d20Value === 1;

    if (!damageBounds) {
      return null;
    }

    // Caso A: Acción con valor fijo plano sin dados (ej. "1 contundente")
    if (!damageBounds.hasDice) {
      const isSelected = damageDiceInput.trim() === String(damageBounds.flatBonus);
      return el(
        'div',
        {
          className: `space-y-2.5 ${
            showD20Section ? 'pt-3 border-t border-dnd-border-antique' : ''
          }`
        },
        el(
          'div',
          { className: 'flex items-center justify-between gap-2 flex-wrap' },
          el(
            'span',
            { className: 'text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide' },
            `${dmgLabel} fijo`
          ),
          el(
            'span',
            { className: 'px-2 py-0.5 rounded-md bg-dnd-parchment-contrast border border-dnd-border-antique text-xs font-dnd-title font-bold text-dnd-ink' },
            `${damageBounds.flatBonus} fijo`
          )
        ),
        el(
          'div',
          { className: 'flex items-center gap-2 flex-wrap' },
          el(
            'button',
            {
              type: 'button',
              onClick: () => {
                setDamageDiceInput(String(damageBounds.flatBonus));
                if (validationError) setValidationError(null);
              },
              'aria-pressed': isSelected,
              className: `px-3 py-2 rounded-md border text-xs font-dnd-title font-bold transition cursor-pointer ${
                isSelected
                  ? 'bg-dnd-crimson text-white border-dnd-crimson shadow-sm'
                  : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink hover:border-dnd-gold'
              }`
            },
            `Aplicar ${damageBounds.flatBonus} de ${dmgLabel.toLowerCase()}`
          ),
          isDamageOptional
            ? el(
                'button',
                {
                  type: 'button',
                  onClick: () => {
                    setDamageDiceInput('');
                    if (validationError) setValidationError(null);
                  },
                  'aria-pressed': !isSelected,
                  className: `px-3 py-2 rounded-md border text-xs font-dnd-title font-bold transition cursor-pointer ${
                    !isSelected
                      ? 'bg-dnd-parchment-dark border-dnd-gold text-dnd-ink shadow-sm'
                      : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                  }`
                },
                'Sin daño (falló)'
              )
            : null
        )
      );
    }

    // Caso B: Fórmula con dados reales (ej. 1d6 - 1, crítico 2d6 - 1, 8d6, 3d4 + 3) + componentes extra desglosados
    const renderDiceComponentControl = (opts: {
      key: string;
      inputId: string;
      inputRef?: React.RefObject<HTMLInputElement | null>;
      heading: string;
      bounds: DiceBounds;
      rawValue: string;
      validation: DiceRollValidationResult;
      onChangeValue: (nextVal: string) => void;
      optional: boolean;
      optionalEmptyLabel: string;
      compactStyle?: boolean;
    }) => {
      const {
        key,
        inputId,
        inputRef,
        heading,
        bounds,
        rawValue,
        validation,
        onChangeValue,
        optional,
        optionalEmptyLabel,
        compactStyle
      } = opts;
      const rangeCount = bounds.maxDiceSum - bounds.minDiceSum + 1;
      const isCompactRange = rangeCount <= COMPACT_DICE_BUTTON_LIMIT;
      const hasEntered = rawValue.trim() !== '';
      const isInputInvalid = hasEntered && !validation.valid;

      return el(
        'div',
        {
          key,
          className: compactStyle
            ? 'p-2.5 rounded-md bg-dnd-parchment-dark/80 border border-dnd-border-antique space-y-2'
            : 'space-y-2.5'
        },
        el(
          'div',
          { className: 'flex items-center justify-between gap-2 flex-wrap' },
          el(
            'div',
            { className: 'flex items-center gap-1.5 flex-wrap' },
            el(
              'label',
              {
                htmlFor: inputId,
                className: compactStyle
                  ? 'text-[11px] font-dnd-title font-bold text-dnd-ink uppercase tracking-wide'
                  : 'text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide'
              },
              `${heading} (${bounds.diceFormulaPart})`
            ),
            bounds.isCritScaled
              ? el(
                  'span',
                  { className: 'px-1.5 py-0.5 rounded bg-dnd-gold text-white text-[10px] font-dnd-title font-bold uppercase' },
                  'Crítico ×2'
                )
              : null
          ),

          hasEntered && validation.valid && validation.diceSum !== undefined
            ? el(
                'div',
                { className: 'flex items-center gap-1.5 flex-wrap' },
                bounds.flatBonus !== 0
                  ? el(
                      'span',
                      { className: 'text-xs font-dnd-title font-bold text-dnd-ink-muted' },
                      `${bounds.diceFormulaPart} (${validation.diceSum}) ${formatModifier(bounds.flatBonus)} =`
                    )
                  : el(
                      'span',
                      { className: 'text-xs font-dnd-title font-bold text-dnd-ink-muted' },
                      `${bounds.diceFormulaPart} =`
                    ),
                el(
                  'span',
                  { className: 'px-2 py-0.5 rounded-md bg-dnd-parchment-contrast border border-dnd-border-antique text-sm font-dnd-title font-black text-dnd-crimson' },
                  String(validation.total)
                )
              )
            : el(
                'span',
                { className: 'px-2 py-0.5 rounded-md bg-dnd-parchment-contrast border border-dnd-border-antique text-[11px] font-dnd-title font-bold text-dnd-ink-muted' },
                bounds.flatBonus !== 0
                  ? `Dados ${bounds.minDiceSum}–${bounds.maxDiceSum} (${bounds.normalizedFormula})`
                  : `Rango: ${bounds.minDiceSum}–${bounds.maxDiceSum}`
              )
        ),

        isCompactRange
          ? el(
              'div',
              { className: 'flex items-center gap-1.5 flex-wrap' },
              Array.from({ length: rangeCount }, (_, i) => bounds.minDiceSum + i).map(val => {
                const isSelected = rawValue.trim() === String(val);
                return el(
                  'button',
                  {
                    key: val,
                    type: 'button',
                    onClick: () => {
                      if (isSelected && optional) {
                        onChangeValue('');
                      } else {
                        onChangeValue(String(val));
                      }
                    },
                    'aria-pressed': isSelected,
                    className: `min-w-[2.1rem] h-7 px-2 rounded-md border text-xs font-dnd-title font-bold transition flex items-center justify-center cursor-pointer ${
                      isSelected
                        ? 'bg-dnd-crimson text-white border-dnd-crimson ring-2 ring-dnd-gold/40 shadow-sm'
                        : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink hover:border-dnd-gold'
                    }`
                  },
                  String(val)
                );
              }),
              optional
                ? el(
                    'button',
                    {
                      type: 'button',
                      onClick: () => onChangeValue(''),
                      'aria-pressed': !hasEntered,
                      className: `h-7 px-2.5 rounded-md border text-[11px] font-dnd-title font-bold transition cursor-pointer ${
                        !hasEntered
                          ? 'bg-dnd-parchment-dark border-dnd-gold text-dnd-ink shadow-sm'
                          : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                      }`
                    },
                    optionalEmptyLabel
                  )
                : null
            )
          : null,

        el(
          'div',
          { className: 'flex flex-col sm:flex-row items-stretch sm:items-center gap-2' },
          el('input', {
            ...(inputRef ? { ref: inputRef } : {}),
            id: inputId,
            type: 'number',
            min: bounds.minDiceSum,
            max: bounds.maxDiceSum,
            step: 1,
            placeholder: optional
              ? `Dados (${bounds.minDiceSum}–${bounds.maxDiceSum}, opcional)`
              : `Suma de dados (${bounds.minDiceSum}–${bounds.maxDiceSum})`,
            value: rawValue,
            onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChangeValue(e.target.value),
            className: `flex-1 px-3 py-1.5 rounded-md bg-dnd-parchment-contrast border text-sm font-dnd-title font-bold focus:outline-none placeholder:text-dnd-ink-subtle placeholder:font-normal ${
              isInputInvalid
                ? 'border-dnd-crimson text-dnd-crimson ring-1 ring-dnd-crimson'
                : 'border-dnd-border-antique text-dnd-ink focus:border-dnd-gold'
            }`
          }),

          !isCompactRange
            ? el(
                'div',
                { className: 'flex items-center gap-1.5 shrink-0 flex-wrap' },
                [
                  { label: 'Mín', val: bounds.minDiceSum },
                  { label: 'Prom', val: bounds.avgDiceSum },
                  { label: 'Máx', val: bounds.maxDiceSum }
                ].map(preset =>
                  el(
                    'button',
                    {
                      key: preset.label,
                      type: 'button',
                      onClick: () => onChangeValue(String(preset.val)),
                      className: `px-2.5 py-1.5 rounded-md border text-[11px] font-dnd-title font-bold transition cursor-pointer ${
                        rawValue.trim() === String(preset.val)
                          ? 'bg-dnd-crimson text-white border-dnd-crimson shadow-sm'
                          : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink hover:border-dnd-gold'
                      }`,
                      title: `Usar ${preset.label.toLowerCase()} en dados (${preset.val})`
                    },
                    `${preset.label} ${preset.val}`
                  )
                ),
                optional
                  ? el(
                      'button',
                      {
                        type: 'button',
                        onClick: () => onChangeValue(''),
                        className: `px-2.5 py-1.5 rounded-md border text-[11px] font-dnd-title font-bold transition cursor-pointer ${
                          !hasEntered
                            ? 'bg-dnd-parchment-dark border-dnd-gold text-dnd-ink'
                            : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink'
                        }`
                      },
                      optionalEmptyLabel
                    )
                  : null
              )
            : null
        ),

        isInputInvalid && validation.error
          ? el(
              'p',
              { className: 'text-[11px] font-dnd-body font-semibold text-dnd-crimson' },
              validation.error
            )
          : null
      );
    };

    const critExtraLabel = extraComponents
      .filter(c => c.bounds?.isCritScaled)
      .map(c => `${c.bounds!.diceFormulaPart} ${c.comp.label}`)
      .join(' + ');

    return el(
      'div',
      {
        className: `space-y-3 ${
          showD20Section ? 'pt-3 border-t border-dnd-border-antique' : ''
        }`
      },
      isCritAttack
        ? el(
            'div',
            {
              className:
                'p-2 rounded-md bg-dnd-gold-surface border border-dnd-gold text-[11px] font-dnd-body font-semibold text-dnd-ink flex items-center gap-1.5'
            },
            el(Sparkles, { className: 'w-3.5 h-3.5 text-dnd-gold shrink-0' }),
            el(
              'span',
              null,
              `¡20 Natural! Dados duplicados a ${damageBounds.diceFormulaPart} (${damageBounds.minDiceSum}–${damageBounds.maxDiceSum} en dados · ${damageBounds.minTotal}–${damageBounds.maxTotal} total)${
                critExtraLabel ? ` + ${critExtraLabel}` : ''
              }.`
            )
          )
        : null,

      isFumble
        ? el(
            'div',
            {
              className:
                'p-2 rounded-md bg-dnd-crimson-surface border border-dnd-crimson/40 text-[11px] font-dnd-body text-dnd-crimson'
            },
            'Obtuviste 1 Natural (fallo automático). Puedes registrar el ataque sin daño.'
          )
        : null,

      renderDiceComponentControl({
        key: 'base-damage',
        inputId: `${titleId}-damage-input`,
        inputRef: damageInputRef,
        heading: `Dados de ${dmgLabel}`,
        bounds: damageBounds,
        rawValue: damageDiceInput,
        validation: liveDamageValidation,
        onChangeValue: nextVal => {
          setDamageDiceInput(nextVal);
          if (validationError) setValidationError(null);
        },
        optional: isDamageOptional,
        optionalEmptyLabel: 'Sin daño'
      }),

      extraComponents.map(entry => {
        if (!entry.bounds) return null;
        return renderDiceComponentControl({
          key: `extra-${entry.comp.id}`,
          inputId: `${titleId}-extra-${entry.comp.id}`,
          heading: `+ Daño ${entry.comp.label}`,
          bounds: entry.bounds,
          rawValue: entry.rawValue,
          validation: entry.validation,
          onChangeValue: nextVal => {
            setExtraDamageInputs(prev => ({ ...prev, [entry.comp.id]: nextVal }));
            if (validationError) setValidationError(null);
          },
          optional: isDamageOptional,
          optionalEmptyLabel: 'Omitir',
          compactStyle: true
        });
      }),

      request.extraDamageNotes && request.extraDamageNotes.length > 0
        ? el(
            'div',
            { className: 'flex flex-wrap gap-1.5 pt-0.5' },
            request.extraDamageNotes.map((note, idx) =>
              el(
                'span',
                {
                  key: idx,
                  className:
                    'px-2 py-0.5 rounded-md bg-dnd-parchment-dark border border-dnd-border-antique text-[11px] font-dnd-body text-dnd-terracotta font-semibold'
                },
                note
              )
            )
          )
        : null
    );
  };

  // Subsección 3: Selector de Dado de Golpe (1d6..1d12)
  const renderHitDieSelector = () => {
    const sides = request.dieSides || 8;
    const conMod = request.conModifier ?? 0;
    const curHp = request.currentHp ?? 0;
    const maxHp = request.maxHp ?? 1;
    const preview = calculateHitDieHealing(hitDieValue, sides, conMod, curHp, maxHp);

    return el(
      'div',
      { className: 'space-y-3' },
      el(
        'div',
        { className: 'flex items-center justify-between flex-wrap gap-2' },
        el(
          'span',
          { className: 'text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide' },
          `Selecciona tu dado físico (1d${sides})`
        ),
        el(
          'span',
          { className: 'text-xs font-dnd-body text-dnd-ink-muted' },
          'Mod. CON: ',
          el(
            'strong',
            { className: 'font-dnd-title text-dnd-ink' },
            formatModifier(conMod)
          )
        )
      ),

      el(
        'div',
        { className: 'flex items-center gap-1.5 flex-wrap' },
        Array.from({ length: sides }, (_, i) => i + 1).map(num => {
          const isSelected = hitDieValue === num;
          return el(
            'button',
            {
              key: num,
              type: 'button',
              onClick: () => setHitDieValue(num),
              'aria-pressed': isSelected,
              className: `w-9 h-9 rounded-md border text-xs font-dnd-title font-bold transition flex items-center justify-center cursor-pointer ${
                isSelected
                  ? 'bg-dnd-crimson text-white border-dnd-gold shadow-sm'
                  : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink hover:border-dnd-gold'
              }`
            },
            String(num)
          );
        })
      ),

      el(
        'div',
        {
          className:
            'p-3 rounded-md bg-dnd-parchment-dark border border-dnd-border-antique flex items-center justify-between gap-3 flex-wrap'
        },
        el(
          'div',
          { className: 'flex items-center gap-2 text-xs font-dnd-body' },
          el(Heart, { className: 'w-4 h-4 text-dnd-crimson shrink-0' }),
          el(
            'span',
            null,
            `1d${sides} (${preview.clampedRoll}) ${formatModifier(conMod)} = `,
            el(
              'strong',
              { className: 'text-emerald-700 dark:text-emerald-400 font-dnd-title text-sm font-black' },
              `+${preview.healing} PG`
            )
          )
        ),
        el(
          'span',
          { className: 'text-xs font-dnd-title font-bold text-dnd-ink' },
          `Vida: ${curHp} → ${preview.newHp}/${maxHp}`
        )
      )
    );
  };

  // Subsección 4: Acción Utilitaria / Confirmación sin tirada
  const renderUtilitySection = () =>
    el(
      'div',
      { className: 'space-y-2.5' },
      el(
        'p',
        { className: 'text-xs font-dnd-body text-dnd-ink leading-relaxed' },
        'Este conjuro o acción no requiere tirada de dados por tu parte. Confirma para registrarlo en mesa.'
      ),
      el(
        'div',
        { className: 'space-y-1' },
        el(
          'label',
          {
            htmlFor: `${titleId}-notes-input`,
            className: 'text-[11px] font-dnd-title font-bold text-dnd-ink-muted uppercase tracking-wide block'
          },
          'Nota rápida en mesa (opcional)'
        ),
        el('input', {
          id: `${titleId}-notes-input`,
          type: 'text',
          placeholder: 'Ej: Objetivo aliado, duración 1 hora...',
          value: notesInput,
          onChange: (e: React.ChangeEvent<HTMLInputElement>) => setNotesInput(e.target.value),
          className:
            'w-full px-3 py-2 rounded-md bg-dnd-parchment-contrast border border-dnd-border-antique text-xs font-dnd-body text-dnd-ink focus:outline-none focus:border-dnd-gold placeholder:text-dnd-ink-subtle'
        })
      )
    );

  const hasTypedInvalidDamage =
    showDamageSection && damageDiceInput.trim() !== '' && !liveDamageValidation.valid;
  const hasTypedInvalidExtra =
    showDamageSection &&
    extraComponents.some(entry => entry.rawValue.trim() !== '' && !entry.validation.valid);
  const canSubmit = d20Validation.valid && !hasTypedInvalidDamage && !hasTypedInvalidExtra;

  const modalMarkup = el(
    'div',
    {
      className:
        'fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto',
      onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
          closeModal?.();
        }
      }
    },
    el(
      'div',
      {
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': titleId,
        className:
          'relative w-full max-w-lg max-h-[90vh] flex flex-col rounded-lg bg-dnd-parchment text-dnd-ink border-2 border-dnd-gold shadow-2xl overflow-hidden my-auto'
      },
      // Cabecera del modal
      el(
        'header',
        {
          className:
            'px-4 py-3.5 sm:px-5 border-b border-dnd-border-antique bg-dnd-parchment-dark flex items-start justify-between gap-3 shrink-0'
        },
        el(
          'div',
          { className: 'flex items-start gap-3 min-w-0' },
          el(
            'div',
            {
              className:
                'w-9 h-9 rounded-md bg-dnd-crimson border border-dnd-gold flex items-center justify-center text-white shrink-0 shadow-sm'
            },
            el(Dices, { className: 'w-4 h-4 text-dnd-gold-light' })
          ),
          el(
            'div',
            { className: 'min-w-0' },
            el(
              'div',
              { className: 'flex items-center gap-2 flex-wrap' },
              el(
                'h3',
                {
                  id: titleId,
                  className:
                    'font-dnd-title font-bold text-sm text-dnd-crimson uppercase tracking-wide leading-tight'
                },
                `Tirada en Mesa: ${request.title}`
              ),
              request.badge
                ? el(
                    'span',
                    {
                      className:
                        'px-2 py-0.5 rounded-md bg-dnd-parchment-contrast border border-dnd-border-antique text-[10px] font-dnd-title font-bold text-dnd-ink uppercase'
                    },
                    request.badge
                  )
                : null
            ),
            request.subtitle
              ? el(
                  'p',
                  { className: 'text-xs text-dnd-ink-muted font-dnd-body mt-0.5' },
                  request.subtitle
                )
              : null
          )
        ),
        el(
          'button',
          {
            type: 'button',
            onClick: () => closeModal?.(),
            'aria-label': 'Cerrar modal de tirada en mesa',
            className:
              'p-1.5 rounded-md text-dnd-ink-muted hover:text-dnd-crimson hover:bg-dnd-parchment-contrast transition cursor-pointer shrink-0'
          },
          el(X, { className: 'w-4 h-4' })
        )
      ),

      // Formulario principal
      el(
        'form',
        { onSubmit: handleSubmit, noValidate: true, className: 'flex flex-col flex-1 overflow-hidden' },
        el(
          'div',
          { className: 'p-4 sm:p-5 space-y-4 overflow-y-auto flex-1' },
          request.saveDcLabel ||
            request.slotConsumptionWarning ||
            request.hasDisadvantageReminder ||
            request.hasAdvantageReminder ||
            request.effectDescription
            ? el(
                'div',
                { className: 'space-y-2' },
                el(
                  'div',
                  { className: 'flex items-center gap-1.5 flex-wrap' },
                  request.saveDcLabel
                    ? el(
                        'span',
                        {
                          className:
                            'px-2.5 py-1 rounded-md bg-dnd-gold-surface border border-dnd-gold text-[11px] font-dnd-title font-bold text-dnd-crimson'
                        },
                        `🎯 ${request.saveDcLabel}`
                      )
                    : null,
                  request.slotConsumptionWarning
                    ? el(
                        'span',
                        {
                          className:
                            'px-2.5 py-1 rounded-md bg-dnd-parchment-contrast border border-dnd-border-antique text-[11px] font-dnd-title font-bold text-dnd-ink'
                        },
                        `✨ ${request.slotConsumptionWarning}`
                      )
                    : null,
                  request.hasDisadvantageReminder
                    ? el(
                        'span',
                        {
                          className:
                            'px-2 py-0.5 rounded-md bg-dnd-crimson-surface border border-dnd-crimson/40 text-[10px] font-dnd-title font-bold text-dnd-crimson flex items-center gap-1'
                        },
                        el(ShieldAlert, { className: 'w-3 h-3' }),
                        'Desventaja activa'
                      )
                    : null,
                  request.hasAdvantageReminder
                    ? el(
                        'span',
                        {
                          className:
                            'px-2 py-0.5 rounded-md bg-emerald-950/15 border border-emerald-600/40 text-[10px] font-dnd-title font-bold text-emerald-700 dark:text-emerald-400'
                        },
                        '★ Inspiración disponible'
                      )
                    : null
                ),
                request.effectDescription
                  ? el(
                      'p',
                      {
                        className:
                          'text-xs font-dnd-body text-dnd-ink-muted bg-dnd-parchment-dark px-3 py-2 rounded-md border border-dnd-border-antique/80 leading-relaxed'
                      },
                      request.effectDescription
                    )
                  : null
              )
            : null,

          showD20Section ? renderD20Selector() : null,
          showDamageSection ? renderDamageSelector() : null,
          showHitDieSection ? renderHitDieSelector() : null,
          showUtilitySection ? renderUtilitySection() : null,

          validationError
            ? el(
                'div',
                {
                  role: 'alert',
                  className:
                    'p-2.5 rounded-md bg-dnd-crimson-surface border border-dnd-crimson text-xs font-dnd-body font-semibold text-dnd-crimson'
                },
                validationError
              )
            : null
        ),

        // Pie de acciones
        el(
          'footer',
          {
            className:
              'px-4 py-3 sm:px-5 border-t border-dnd-border-antique bg-dnd-parchment-dark flex items-center justify-end gap-2.5 shrink-0'
          },
          el(
            'button',
            {
              type: 'button',
              onClick: () => closeModal?.(),
              className:
                'px-3.5 py-2 rounded-md bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink-muted hover:text-dnd-ink text-xs font-dnd-title font-bold uppercase tracking-wider transition cursor-pointer'
            },
            'Cancelar'
          ),
          el(
            'button',
            {
              type: 'submit',
              disabled: !canSubmit,
              className:
                'px-4 py-2 rounded-md bg-dnd-crimson hover:bg-dnd-crimson-hover border border-dnd-gold text-white text-xs font-dnd-title font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
            },
            el(CheckCircle2, { className: 'w-3.5 h-3.5 text-dnd-gold-light' }),
            el('span', null, request.confirmButtonLabel || 'Registrar en Mesa')
          )
        )
      )
    )
  );

  return typeof document !== 'undefined'
    ? createPortal(modalMarkup, document.body)
    : modalMarkup;
}
