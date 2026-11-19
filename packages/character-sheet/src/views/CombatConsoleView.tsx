import React, { useState, useMemo } from 'react';
import {
  Swords,
  Shield,
  Zap,
  Sparkles,
  AlertOctagon,
  Dices,
  Wine,
  ShieldAlert,
  Lock,
  Moon,
  Sun,
  Backpack
} from 'lucide-react';
import type { BaseViewProps } from '../types.ts';
import { InfoPopover } from '../components/InfoPopover.ts';
import { InlineRollBadge } from '../components/InlineRollBadge.ts';
import { AttackCard, EquippedWeaponCard } from '../components/WeaponAttackCard.ts';
import { useRollManager } from '../context/RollContext.ts';
import { RollBoundary } from '../context/RollProvider.ts';
import {
  buildSpellRollSpec,
  buildTabletopSpellResult,
  createRollId,
  executeDigitalSpellRoll
} from '../utils/rollUtils.ts';
import {
  calculateAbilityModifier,
  formatModifier,
  calculateGrappleOrShoveDC,
  isSpellCantrip,
  getCanonicalSpellBySlugOrName,
  getSpellPreparationRules,
  getEffectiveAbilityScore,
  getTacticalActions,
  getCombatResourcesOverview,
  isConsumableItem,
  type InventoryItem,
  type CanonicalSpellData,
  type CombatResourcesOverview,
  type WeaponTacticalState,
  rollDiceGroup,
  MAX_DICE_PER_ROLL
} from '@segadores/dnd-core';

const FREE_DICE_SOURCE_ID = 'combat:free-dice';

export function CombatConsoleView(props: BaseViewProps) {
  return (
    <RollBoundary scopeKey={props.character.slug}>
      <CombatConsoleContent {...props} />
    </RollBoundary>
  );
}

function CombatConsoleContent({
  character,
  readOnly = false,
  evaluatedState,
  onUpdateSpellSlot,
  onUpdateResource,
  onToggleConcentration,
  onConsumeItem,
  onUpdateItemCharges,
  onUpdateWeaponTacticalState
}: BaseViewProps) {
  const { openTabletopRoll, publishRollResult } = useRollManager();
  const [castFeedback, setCastFeedback] = useState<Record<string, string>>({});
  const [localWeaponStates, setLocalWeaponStates] = useState<Record<string, WeaponTacticalState>>({});

  // Estado para tirador táctico libre superior (bufos, salvaciones, dados libres de mesa)
  const [tacticalDieType, setTacticalDieType] = useState<number>(20);
  const [tacticalModifier, setTacticalModifier] = useState<number>(0);
  const [tacticalDescription, setTacticalDescription] = useState<string>('');
  const [tacticalDiceCount, setTacticalDiceCount] = useState<number>(1);

  const pb = character.proficiency_bonus || 3;
  const exhaustion = character.exhaustion || 0;
  const strScore = character.ability_scores.str ?? 10;
  const dexScore = character.ability_scores.dex ?? 10;

  // Fuerza efectiva evaluando objetos con stat override (guanteletes de ogro, prótesis arcana, etc.)
  const effectiveStr = getEffectiveAbilityScore(character, 'str');
  const strMod = calculateAbilityModifier(effectiveStr);
  const dexMod = calculateAbilityModifier(dexScore);

  const grappleDc = calculateGrappleOrShoveDC(effectiveStr, pb);

  // Detección de clases y rasgos
  const classesNorm = [
    (character.character_class || '').toLowerCase(),
    ...(character.multiclass || []).map(m => `${m.class} ${m.subclass || ''}`.toLowerCase())
  ].join(' ');
  const isMonk = classesNorm.includes('monje') || classesNorm.includes('monk');

  // Disponibilidad de acciones evaluada
  const availability = evaluatedState?.availability;
  const isActionBlocked = availability?.action && !availability.action.available;
  const isBonusActionBlocked = availability?.bonus_action && !availability.bonus_action.available;
  const isReactionBlocked = availability?.reaction && !availability.reaction.available;
  const isMartialArtsAvailable = isMonk && (availability?.martial_arts?.available !== false);

  // Acciones tácticas de clase, subclase y objetos mágicos derivadas de forma agnóstica
  const tacticalActions = getTacticalActions(character, availability);

  // Armas equipadas (estrictamente con equipped: true)
  const equippedWeapons = (character.inventory || []).filter(
    i => (i.category === 'weapon' || i.weapon !== undefined) && i.equipped
  );
  const equippedMeleeWeapons = equippedWeapons.filter(w => !w.weapon?.ranged);

  // Objetos consumibles y con cargas en el inventario real del personaje
  const consumableItems = (character.inventory || []).filter(isConsumableItem);
  const chargedItems = (character.inventory || []).filter(
    i => typeof i.maxCharges === 'number' && i.maxCharges > 0
  );

  // Motor de Recursos de Combate y Espacios Mágicos (D&D 5.5e)
  const combatResources: CombatResourcesOverview = getCombatResourcesOverview(character);

  // Estado del modal de confirmación para uso de objetos en combate (anti-missclick)
  const [confirmItemModal, setConfirmItemModal] = useState<{
    type: 'consume' | 'charge';
    item: InventoryItem;
    actionLabel: string;
    onConfirm: () => void;
  } | null>(null);

  // Clasificación de conjuros preparados, siempre preparados y trucos conocidos para la Economía de Acciones
  const prepRules = useMemo(() => getSpellPreparationRules(character), [character]);
  const rawPrepared = character.prepared_spells || [];
  const known = character.known_spells || [];
  const cantripNames = known.filter(isSpellCantrip);

  const activeSpellNames = useMemo(() => {
    const names = new Set<string>();
    // 1. Conjuros preparados explícitos
    for (const p of rawPrepared) {
      names.add(p);
    }
    // 2. Trucos conocidos (siempre listos a voluntad)
    for (const c of cantripNames) {
      names.add(c);
    }
    // 3. Conjuros siempre preparados de subclase (dominio, círculo, juramento, especialista)
    for (const ap of prepRules.alwaysPreparedSpells) {
      names.add(ap);
    }
    // 4. Conjuros conocidos de lanzadores de repertorio fijo (Bardo, Brujo, Hechicero, Explorador, etc.)
    for (const cs of prepRules.classes) {
      if (cs.model === 'fixed') {
        for (const k of cs.currentKnownSpells) {
          names.add(k);
        }
      }
    }
    return Array.from(names);
  }, [rawPrepared, cantripNames, prepRules]);

  const actionSpells: CanonicalSpellData[] = [];
  const bonusActionSpells: CanonicalSpellData[] = [];
  const reactionSpells: CanonicalSpellData[] = [];

  for (const name of activeSpellNames) {
    const sp = getCanonicalSpellBySlugOrName(name);
    if (!sp) {
      actionSpells.push({
        slug: name.toLowerCase().replace(/\s+/g, '-'),
        name,
        level: isSpellCantrip(name) ? 0 : 1,
        school: 'Evocación',
        castingTime: '1 acción',
        actionType: 'action',
        range: '60 pies',
        components: { verbal: true, somatic: true, material: false },
        duration: 'Instantáneo',
        concentration: false,
        ritual: false,
        classes: [],
        effectSummary: 'Conjuro preparado para el combate.',
        description: 'Conjuro listo en memoria arcana.'
      });
      continue;
    }
    if (sp.actionType === 'bonus_action') {
      bonusActionSpells.push(sp);
    } else if (sp.actionType === 'reaction') {
      reactionSpells.push(sp);
    } else {
      actionSpells.push(sp);
    }
  }

  const hasDisadvantage = Boolean(evaluatedState?.disadvantages && evaluatedState.disadvantages.length > 0);
  const hasInspiration = Boolean(character.inspiration);

  const getWeaponTacticalState = (wpn: InventoryItem): WeaponTacticalState => {
    const key = wpn.slug || wpn.name;
    const local = localWeaponStates[key];
    return {
      grip: local?.grip ?? wpn.tacticalState?.grip,
      abilityChoice: local?.abilityChoice ?? wpn.tacticalState?.abilityChoice,
      magicActive: local?.magicActive ?? wpn.tacticalState?.magicActive,
      activeConditionalIds: local?.activeConditionalIds ?? wpn.tacticalState?.activeConditionalIds
    };
  };

  const handleWeaponTacticalPatch = (wpn: InventoryItem, patch: Partial<WeaponTacticalState>) => {
    if (readOnly) return;
    const key = wpn.slug || wpn.name;
    const next: WeaponTacticalState = {
      ...getWeaponTacticalState(wpn),
      ...patch
    };
    setLocalWeaponStates(prev => ({ ...prev, [key]: next }));
    onUpdateWeaponTacticalState?.(wpn.slug, next);
  };

  // Tirador táctico libre: grupo de dados digitales (ej. 3d6 + mod). Solo visual, no se persiste.
  const handleRollTacticalDigital = () => {
    const group = rollDiceGroup(tacticalDiceCount, tacticalDieType, tacticalModifier);
    const diceLabel = `${group.count}d${group.sides}`;
    const isSingleD20 = group.count === 1 && group.sides === 20;
    const natural = group.rolls[0];

    publishRollResult({
      id: createRollId('free'),
      sourceId: FREE_DICE_SOURCE_ID,
      title: tacticalDescription.trim() || `Tirada ${diceLabel}`,
      subtitle: `${diceLabel}${group.modifier !== 0 ? ` ${formatModifier(group.modifier)}` : ''}`,
      mode: 'digital',
      category: 'dice_group',
      timestamp: Date.now(),
      d20: isSingleD20 ? natural : undefined,
      diceRolls: group.rolls,
      diceFormula: diceLabel,
      modifier: group.modifier,
      total: group.total,
      isCrit: isSingleD20 && natural === 20,
      isFumble: isSingleD20 && natural === 1,
      details:
        isSingleD20 && natural === 20
          ? '¡Crítico 20 Natural!'
          : isSingleD20 && natural === 1
            ? '¡Pifia 1 Natural!'
            : undefined
    });
  };

  // Auxiliar de verificación y consumo de ranura para conjuros
  const resolveSlotAvailability = (sp: CanonicalSpellData) => {
    const isCantrip = sp.level === 0;
    const rawSlots = character.spell_slots || {};
    const standardPool = sp.level > 0 ? (rawSlots[String(sp.level)] || rawSlots[sp.level]) : undefined;
    const pactPool = rawSlots['pact'];
    const hasStandardSlot = Boolean(standardPool && standardPool.used < standardPool.total);
    const hasPactSlot = Boolean(
      pactPool &&
      pactPool.used < pactPool.total &&
      combatResources.pactMagic &&
      combatResources.pactMagic.slotLevel >= sp.level
    );
    const remaining = standardPool
      ? Math.max(0, standardPool.total - standardPool.used)
      : hasPactSlot && pactPool
        ? Math.max(0, pactPool.total - pactPool.used)
        : 0;
    const total = standardPool
      ? standardPool.total
      : hasPactSlot && pactPool
        ? pactPool.total
        : 0;

    return { isCantrip, standardPool, pactPool, hasStandardSlot, hasPactSlot, remaining, total };
  };

  const showTransientSpellWarning = (slug: string, message: string) => {
    setCastFeedback(prev => ({ ...prev, [slug]: message }));
    setTimeout(() => {
      setCastFeedback(prev => {
        const next = { ...prev };
        delete next[slug];
        return next;
      });
    }, 3000);
  };

  const consumeSlotAndDescribe = (sp: CanonicalSpellData, isRitual: boolean): string | null => {
    const { isCantrip, standardPool, pactPool, hasStandardSlot, hasPactSlot } =
      resolveSlotAvailability(sp);

    if (isRitual) return 'Ritual (0 ranuras)';
    if (isCantrip) return 'Truco a voluntad';

    if (!hasStandardSlot && !hasPactSlot) {
      showTransientSpellWarning(sp.slug, `⚠️ Sin espacios de Nv. ${sp.level}`);
      return null;
    }

    if (hasStandardSlot && standardPool) {
      onUpdateSpellSlot?.(String(sp.level), standardPool.used + 1);
      return `Ranura Nv.${sp.level} (${standardPool.used + 1}/${standardPool.total})`;
    }

    if (hasPactSlot && pactPool) {
      onUpdateSpellSlot?.('pact', pactPool.used + 1);
      onUpdateResource?.('pact_magic', pactPool.used + 1);
      return `Ranura de Pacto Nv.${combatResources.pactMagic?.slotLevel || sp.level} (${pactPool.used + 1}/${pactPool.total})`;
    }

    return null;
  };

  // Lanzamiento de conjuro interactivo (Digital, En Mesa, Ritual) con deducción segura de ranuras
  const handleCastSpell = (
    sp: CanonicalSpellData,
    mode: 'digital' | 'table' | 'ritual'
  ) => {
    const isRitual = mode === 'ritual';
    const slotCheck = resolveSlotAvailability(sp);

    if (!isRitual && !slotCheck.isCantrip && !slotCheck.hasStandardSlot && !slotCheck.hasPactSlot) {
      showTransientSpellWarning(sp.slug, `⚠️ Sin espacios de Nv. ${sp.level}`);
      return;
    }

    if (mode === 'table') {
      const spec = buildSpellRollSpec(sp, character);
      const sourceId = `spell-${sp.slug}`;
      const slotWarning = slotCheck.isCantrip
        ? 'Truco a voluntad (0 ranuras)'
        : `Consumirá 1 ranura de Nivel ${sp.level} (${Math.max(0, slotCheck.remaining - 1)}/${slotCheck.total} restantes tras lanzar)`;

      openTabletopRoll({
        sourceId,
        title: sp.name,
        subtitle: `${sp.school} · ${sp.castingTime} · ${sp.range}`,
        badge: slotCheck.isCantrip ? 'Truco' : `Nv. ${sp.level}`,
        kind: spec.tabletopKind,
        category: spec.category,
        d20Modifier: spec.hasAttackRoll
          ? spec.spellAttackBonus
          : spec.hasAbilityCheck
            ? spec.spellAbilityMod
            : undefined,
        d20Label: spec.hasAttackRoll
          ? 'Tirada de Ataque de Conjuro (1d20)'
          : 'Prueba de Característica Mágica (1d20)',
        showCritBadges: spec.hasAttackRoll,
        damageFormula: spec.damageFormula,
        damageLabel: spec.damageLabel,
        damageOptional: spec.tabletopKind === 'attack_damage',
        extraDamageNotes: spec.extraNotes,
        saveDcLabel: spec.saveDcLabel,
        slotConsumptionWarning: slotWarning,
        effectDescription: sp.effectSummary,
        hasAdvantageReminder: spec.hasAttackRoll && hasInspiration,
        hasDisadvantageReminder: spec.hasAttackRoll && hasDisadvantage,
        confirmButtonLabel:
          spec.tabletopKind === 'utility_action'
            ? 'Confirmar Lanzamiento'
            : 'Registrar Conjuro',
        onConfirm: ({ d20, damageDiceSum, damageTotal, effectiveDamageFormula, notes }) => {
          // Consumir ranura únicamente al confirmar (evita gastar ranura si el usuario cancela)
          const slotInfo = consumeSlotAndDescribe(sp, false);
          if (slotInfo === null) return;
          return buildTabletopSpellResult({
            spell: sp,
            spec,
            slotInfo,
            d20,
            damageDiceSum,
            damageTotal,
            effectiveDamageFormula,
            notes
          });
        }
      });
      return;
    }

    // Modo digital o ritual
    const slotInfo = consumeSlotAndDescribe(sp, isRitual);
    if (slotInfo === null) return;

    const result = executeDigitalSpellRoll(sp, character, slotInfo);
    publishRollResult(result);
  };

  const renderSpellCard = (sp: CanonicalSpellData) => {
    const isCantrip = sp.level === 0;
    const rawSlots = character.spell_slots || {};
    const standardPool = sp.level > 0 ? (rawSlots[String(sp.level)] || rawSlots[sp.level]) : undefined;
    const pactPool = rawSlots['pact'];
    const hasStandardSlot = Boolean(standardPool && standardPool.used < standardPool.total);
    const hasPactSlot = Boolean(pactPool && pactPool.used < pactPool.total && combatResources.pactMagic && combatResources.pactMagic.slotLevel >= sp.level);
    const hasSlots = isCantrip || hasStandardSlot || hasPactSlot;
    const slotsRemaining = standardPool ? standardPool.total - standardPool.used : (hasPactSlot && pactPool ? pactPool.total - pactPool.used : 0);
    const feedback = castFeedback[sp.slug];

    return (
      <div
        key={sp.slug}
        className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex flex-col justify-between space-y-2 hover:border-dnd-gold transition text-xs min-w-0"
      >
        <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-1.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="font-dnd-title font-bold text-dnd-crimson leading-tight truncate">
                {sp.name}
              </span>
              <InfoPopover
                title={sp.name}
                description={sp.effectSummary}
                actionType={sp.castingTime}
                cost={isCantrip ? 'Truco (Gratis)' : `Ranura Nv. ${sp.level}`}
                badge={`${sp.school}${sp.range ? ` • ${sp.range}` : ''}`}
              />
            </div>
            <span className="text-[10px] text-dnd-ink-muted font-dnd-body block">
              {sp.school} • {sp.range}
            </span>
          </div>
          <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink font-dnd-title font-semibold shrink-0">
            {isCantrip ? 'Truco' : `Nv. ${sp.level}`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] flex-wrap font-sans">
          <span className="text-dnd-ink-muted">{sp.castingTime}</span>
          {sp.concentration && (
            <span className="text-purple-700 dark:text-purple-400 font-bold">
              • Conc.
            </span>
          )}
          {sp.ritual && (
            <span className="text-amber-600 dark:text-amber-400 font-bold">
              • Ritual
            </span>
          )}
          {sp.attackOrSave && (
            <span className="text-dnd-terracotta font-semibold">
              • {sp.attackOrSave}
            </span>
          )}
        </div>

        <p className="text-[10px] text-dnd-ink font-dnd-body leading-snug line-clamp-2 break-words">
          {sp.effectSummary}
        </p>

        {feedback && (
          <div className="px-2 py-1 rounded-sm bg-dnd-crimson-surface border border-dnd-crimson/60 text-dnd-crimson font-dnd-title font-bold text-[10px] text-center shadow-sm">
            {feedback}
          </div>
        )}
        </div>

        {!readOnly && (
          <div className="pt-1.5 border-t border-dnd-border-antique/50 space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!hasSlots}
                onClick={() => handleCastSpell(sp, 'digital')}
                className={`py-1 px-1.5 rounded-sm border text-[10px] font-dnd-title font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition ${
                  hasSlots
                    ? 'bg-dnd-parchment-contrast hover:bg-dnd-parchment border-dnd-border-antique hover:border-dnd-gold text-dnd-crimson shadow-sm cursor-pointer'
                    : 'bg-dnd-parchment-contrast/50 border-dnd-border-antique/40 text-dnd-ink-muted/50 cursor-not-allowed'
                }`}
                title={hasSlots ? (isCantrip ? 'Lanzar truco digitalmente' : `Lanzar digital (-1 ranura Nv.${sp.level})`) : `Sin ranuras de Nivel ${sp.level}`}
              >
                <Dices className="w-3 h-3 text-dnd-gold shrink-0" />
                <span>Digital {!isCantrip ? `(${slotsRemaining})` : ''}</span>
              </button>

              <button
                type="button"
                disabled={!hasSlots}
                onClick={() => handleCastSpell(sp, 'table')}
                className={`py-1 px-1.5 rounded-sm border text-[10px] font-dnd-title font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition ${
                  hasSlots
                    ? 'bg-dnd-parchment-contrast hover:bg-dnd-parchment border-dnd-border-antique hover:border-dnd-gold text-dnd-ink shadow-sm cursor-pointer'
                    : 'bg-dnd-parchment-contrast/50 border-dnd-border-antique/40 text-dnd-ink-muted/50 cursor-not-allowed'
                }`}
                title={hasSlots ? (isCantrip ? 'Registrar lanzamiento en mesa' : `Lanzar en mesa (-1 ranura Nv.${sp.level})`) : `Sin ranuras de Nivel ${sp.level}`}
              >
                <span>🎲 En Mesa</span>
              </button>
            </div>

            {sp.ritual && (
              <button
                type="button"
                onClick={() => handleCastSpell(sp, 'ritual')}
                className="w-full py-1 px-1.5 rounded-sm bg-amber-950/20 hover:bg-amber-950/30 border border-amber-700/40 hover:border-amber-600 text-amber-800 dark:text-amber-300 text-[10px] font-dnd-title font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition cursor-pointer"
                title="Lanzar como Ritual (+10 minutos). No gasta ranura de conjuro."
              >
                <span>📖 Lanzar como Ritual (0 ranuras)</span>
              </button>
            )}

            {!hasSlots && !sp.ritual && (
              <span className="text-[9px] text-dnd-crimson font-dnd-body font-semibold block text-center">
                ⚠️ Sin ranuras de Nivel {sp.level} disponibles
              </span>
            )}

            <InlineRollBadge sourceId={`spell-${sp.slug}`} />
          </div>
        )}
      </div>
    );
  };

  // Renderizador unificado de armas equipadas para Acción Principal y Reacción
  const renderWeaponCard = (wpn: InventoryItem, idx: number, context: 'action' | 'reaction') => (
    <EquippedWeaponCard
      key={`${context}-${wpn.slug || idx}`}
      character={character}
      item={wpn}
      index={idx}
      context={context}
      tacticalState={getWeaponTacticalState(wpn)}
      onUpdateTacticalState={patch => handleWeaponTacticalPatch(wpn, patch)}
      readOnly={readOnly}
      hasInspiration={hasInspiration}
      hasDisadvantage={hasDisadvantage}
    />
  );

  return (
    <div className="space-y-6">
      {/* 1. DISPOSICIÓN SUPERIOR: Concentración, Aptitudes y Condiciones */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Concentración Arcana */}
        <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-sm flex items-center justify-center shrink-0 border ${
              character.concentrating_on
                ? 'bg-dnd-crimson border-dnd-crimson-hover text-white animate-pulse shadow-sm'
                : 'bg-dnd-parchment-contrast border-dnd-border-antique text-dnd-ink-muted'
            }`}>
              <Sparkles className="w-5 h-5 text-dnd-gold" />
            </div>
            <div>
              <span className="text-[11px] font-dnd-title font-bold text-dnd-crimson uppercase tracking-wider block">
                Concentración Arcana
              </span>
              <p className="text-sm font-dnd-title font-bold text-dnd-ink">
                {character.concentrating_on ? (
                  <span className="text-dnd-crimson">{character.concentrating_on}</span>
                ) : (
                  <span className="text-dnd-ink-muted font-dnd-body font-normal">Ningún conjuro activo</span>
                )}
              </p>
              {character.concentrating_on && (
                <span className="text-[10px] text-dnd-ink-muted font-dnd-body block mt-0.5">
                  CD al recibir daño: Mayor entre 10 o mitad del daño (máx 30)
                </span>
              )}
            </div>
          </div>

          {!readOnly && character.concentrating_on && (
            <button
              onClick={() => onToggleConcentration?.(null)}
              className="px-2.5 py-1.5 rounded-sm bg-dnd-parchment-contrast hover:bg-dnd-crimson-surface border border-dnd-border-antique hover:border-dnd-crimson text-dnd-ink-muted hover:text-dnd-crimson text-xs font-dnd-title font-bold uppercase tracking-wider transition cursor-pointer"
              title="Romper concentración"
            >
              Terminar
            </button>
          )}
        </div>

        {/* Aptitudes Mágicas y CD de Salvación (con soporte multiclase) */}
        <div className="p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-2 shadow-md">
          <div className="flex items-center justify-between border-b border-dnd-border-antique/80 pb-1.5">
            <span className="text-[11px] font-dnd-title font-bold text-dnd-crimson uppercase tracking-wider">
              Aptitudes Mágicas
            </span>
            <span className="text-[10px] font-dnd-title text-dnd-ink-muted">CD / Ataque de Conjuro</span>
          </div>

          {character.spellcasting_stats && character.spellcasting_stats.length > 0 ? (
            <div className="space-y-1.5">
              {character.spellcasting_stats.map((sp, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs bg-dnd-parchment-dark p-2 rounded-sm border border-dnd-border-antique">
                  <span className="font-dnd-title font-bold text-dnd-crimson">{sp.source} ({sp.ability}):</span>
                  <div className="flex items-center gap-3 font-dnd-title">
                    <span className="text-dnd-crimson font-bold">CD {sp.save_dc ? sp.save_dc - exhaustion * 2 : '-'}</span>
                    <span className="text-dnd-gold font-bold">{sp.attack_bonus ? formatModifier(sp.attack_bonus - exhaustion * 2) : '-'} atk</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-dnd-ink-muted font-dnd-body">
              {character.spell_save_dc ? (
                <div className="flex items-center justify-between bg-dnd-parchment-dark p-2 rounded-sm border border-dnd-border-antique">
                  <span className="font-dnd-title font-semibold text-dnd-ink">Aptitud ({character.spellcasting_ability}):</span>
                  <span className="font-dnd-title text-dnd-crimson font-bold">CD {character.spell_save_dc - exhaustion * 2}</span>
                </div>
              ) : (
                'Sin aptitud mágica formal de lanzador.'
              )}
            </div>
          )}
        </div>
      </div>

      {/* Avisos Tácticos del Evaluador de Estado */}
      {evaluatedState && (evaluatedState.tacticalReminders.length > 0 || evaluatedState.disadvantages.length > 0) && (
        <div className="p-3.5 rounded-sm bg-dnd-parchment border-2 border-dnd-border-antique dnd-notched space-y-2 shadow-md">
          <div className="flex items-center gap-2 text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide">
            <ShieldAlert className="w-4 h-4 text-dnd-terracotta" />
            <span>Condiciones Tácticas y Avisos de Combate:</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {evaluatedState.disadvantages.map((d, i) => (
              <span key={i} className="px-2.5 py-1 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-crimson font-dnd-body font-semibold block">
                ⚠️ {d}
              </span>
            ))}
            {evaluatedState.tacticalReminders.map((r, i) => (
              <span key={i} className="px-2.5 py-1 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique text-dnd-gold font-dnd-body block">
                🛡️ {r}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 2. TIRADOR TÁCTICO LIBRE: Panel Dedicado Superior e Independiente (Solito) */}
      {!readOnly && (
        <div className="p-4 sm:p-5 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-3.5 shadow-md">
          <div className="flex items-center justify-between border-b border-dnd-border-antique/80 pb-2">
            <div className="flex items-center gap-2">
              <Dices className="w-4 h-4 text-dnd-gold" />
              <h3 className="font-dnd-title font-bold text-sm text-dnd-crimson tracking-wide uppercase">
                Tirador de Dados Digitales
              </h3>
            </div>
            <span className="text-xs text-dnd-ink-muted font-dnd-title hidden sm:inline">
              d4 · d6 · d8 · d10 · d12 · d20 · d100
            </span>
          </div>

          <div className="space-y-3">
            {/* Fila 1: Selectores de tipo de dado */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[4, 6, 8, 10, 12, 20, 100].map(sides => (
                  <button
                    key={sides}
                    type="button"
                    onClick={() => setTacticalDieType(sides)}
                    className={`px-3 py-1.5 rounded-sm text-xs font-dnd-title font-bold uppercase tracking-wider transition cursor-pointer ${
                      tacticalDieType === sides
                        ? 'bg-dnd-crimson text-white shadow-sm ring-1 ring-dnd-crimson'
                        : 'bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink hover:border-dnd-gold'
                    }`}
                  >
                    d{sides}
                  </button>
                ))}
              </div>

              {/* Modificador y Motivo */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  placeholder="Motivo (ej: Guía 1d4, Salvación FUE, Iniciativa...)"
                  value={tacticalDescription}
                  onChange={(e) => setTacticalDescription(e.target.value)}
                  className="flex-1 sm:w-60 px-2.5 py-1 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-xs text-dnd-ink placeholder:text-dnd-ink-subtle focus:outline-none focus:border-dnd-gold"
                />
                <div className="flex items-center gap-1" role="group" aria-label="Cantidad de dados">
                  <span className="text-[11px] text-dnd-ink-muted font-dnd-title">Dados:</span>
                  <button
                    type="button"
                    aria-label="Quitar un dado"
                    disabled={tacticalDiceCount <= 1}
                    onClick={() => setTacticalDiceCount(c => Math.max(1, c - 1))}
                    className="w-8 h-8 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink font-bold disabled:opacity-30 cursor-pointer"
                  >−</button>
                  <span className="w-6 text-center font-dnd-title text-sm text-dnd-crimson font-bold" aria-live="polite">{tacticalDiceCount}</span>
                  <button
                    type="button"
                    aria-label="Añadir un dado"
                    disabled={tacticalDiceCount >= MAX_DICE_PER_ROLL}
                    onClick={() => setTacticalDiceCount(c => Math.min(MAX_DICE_PER_ROLL, c + 1))}
                    className="w-8 h-8 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink font-bold disabled:opacity-30 cursor-pointer"
                  >+</button>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-dnd-ink-muted font-dnd-title">Mod:</span>
                  <input
                    type="number"
                    value={tacticalModifier}
                    onChange={(e) => setTacticalModifier(parseInt(e.target.value, 10) || 0)}
                    className="w-14 px-1.5 py-1 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-center font-dnd-title text-xs text-dnd-crimson font-bold focus:outline-none focus:border-dnd-gold"
                  />
                </div>
              </div>
            </div>

            {/* Fila 2: Botones de Acción */}
            <div className="pt-1 border-t border-dnd-border-antique/50 space-y-2">
              <button
                type="button"
                onClick={handleRollTacticalDigital}
                className="w-full py-2.5 px-3 rounded-sm bg-dnd-crimson hover:bg-dnd-crimson-hover text-white text-xs font-dnd-title font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                <span>Tirar {tacticalDiceCount}d{tacticalDieType}{tacticalModifier !== 0 ? ` ${formatModifier(tacticalModifier)}` : ''}</span>
              </button>

              <InlineRollBadge sourceId={FREE_DICE_SOURCE_ID} showTitle />
            </div>
          </div>
        </div>
      )}

      {/* 3. BARRA COMPACTA DE RECURSOS DE COMBATE Y MAGIA */}
      {combatResources.hasAnyResources && (
        <div className="p-3 sm:p-4 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique dnd-notched space-y-3 shadow-sm">
          <div className="flex items-center justify-between border-b border-dnd-border-antique/70 pb-1.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-dnd-gold shrink-0" />
              <h3 className="font-dnd-title font-bold text-xs sm:text-sm text-dnd-crimson tracking-wider uppercase">
                Reservas de Combate
              </h3>
            </div>
            <span className="text-[11px] text-dnd-ink-muted font-dnd-title hidden sm:inline">
              Ranuras y Poderes • Toca un círculo para gastar o recuperar
            </span>
          </div>

          {/* Grupo 1: Ranuras de Conjuro Estándar y Magia de Pacto agrupadas por nivel */}
          {(combatResources.hasStandardSpellSlots || (combatResources.hasPactMagic && combatResources.pactMagic)) && (
            <div className="flex flex-wrap items-center gap-2">
              {/* Ranuras estándar (Niveles 1-9) */}
              {combatResources.standardSpellSlots.map(slot => {
                const isExhausted = slot.remaining === 0;
                return (
                  <div
                    key={slot.level}
                    className={`inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-sm border transition text-xs font-dnd-title shadow-2xs ${
                      isExhausted
                        ? 'bg-dnd-parchment-contrast/70 border-dnd-border-antique/60 text-dnd-ink-muted'
                        : 'bg-dnd-parchment-dark border-dnd-border-antique text-dnd-ink'
                    }`}
                  >
                    <Moon className={`w-3.5 h-3.5 shrink-0 ${isExhausted ? 'text-dnd-ink-muted' : 'text-dnd-crimson'}`} />
                    <span className={`font-bold ${isExhausted ? 'text-dnd-ink-muted' : 'text-dnd-crimson'}`}>
                      Nv {slot.level}
                    </span>
                    <ResourcePips
                      total={slot.total}
                      used={slot.used}
                      variant="slot"
                      readOnly={readOnly}
                      label={`Ranuras de Nivel ${slot.level}`}
                      onChange={(n) => onUpdateSpellSlot?.(String(slot.level), n)}
                    />

                    <InfoPopover
                      title={`Ranura de Conjuro Nivel ${slot.level}`}
                      description={slot.description || `Ranura de conjuro de nivel ${slot.level} para lanzar conjuros conocidos o preparados. Se recupera tras completar un descanso largo.`}
                      recharge="Descanso Largo"
                      cost="1 Ranura"
                      badge={`Nivel ${slot.level}`}
                    />
                  </div>
                );
              })}

              {/* Ranuras de Pacto de Brujo */}
              {combatResources.hasPactMagic && combatResources.pactMagic && (() => {
                const pact = combatResources.pactMagic;
                const isExhausted = pact.remaining === 0;
                return (
                  <div
                    className={`inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-sm border-2 transition text-xs font-dnd-title shadow-2xs ${
                      isExhausted
                        ? 'bg-purple-950/10 border-purple-900/30 text-dnd-ink-muted'
                        : 'bg-purple-50 dark:bg-purple-950/40 border-purple-700/60 text-purple-900 dark:text-purple-200'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 text-dnd-gold shrink-0" />
                    <span className="font-bold text-purple-700 dark:text-purple-300">
                      Pacto Nv {pact.slotLevel}
                    </span>
                    <ResourcePips
                      total={pact.total}
                      used={pact.used}
                      variant="pact"
                      readOnly={readOnly}
                      label={`Ranuras de Pacto Nivel ${pact.slotLevel}`}
                      onChange={(n) => {
                        onUpdateSpellSlot?.('pact', n);
                        onUpdateResource?.('pact_magic', n);
                      }}
                    />

                    <InfoPopover
                      title={`Magia de Pacto (Nivel ${pact.slotLevel})`}
                      description={pact.description || `Ranuras de Magia de Pacto de Brujo que se lanzan siempre a su nivel máximo (${pact.slotLevel}). Se recuperan por completo al finalizar un Descanso Corto o Largo.`}
                      recharge="Descanso Corto"
                      cost={`1 Ranura (Nv. ${pact.slotLevel})`}
                      badge="Brujo"
                    />
                  </div>
                );
              })()}
            </div>
          )}

          {/* Separador de línea fina entre ranuras y poderes tácticos */}
          {(combatResources.hasStandardSpellSlots || combatResources.hasPactMagic) && combatResources.hasSpecificClassResources && (
            <div className="border-t border-dnd-border-antique/60" />
          )}

          {/* Grupo 2: Poderes Tácticos y Reservas de Clase */}
          {combatResources.hasSpecificClassResources && (
            <div className="flex flex-wrap items-center gap-2">
              {combatResources.classResources.map(res => {
                const isExhausted = res.remaining === 0;
                const isShortRest = res.recharge === 'short_rest';
                return (
                  <div
                    key={res.id}
                    className={`inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-sm border transition text-xs font-dnd-title shadow-2xs ${
                      isExhausted
                        ? 'bg-dnd-parchment-contrast/70 border-dnd-border-antique/60 text-dnd-ink-muted'
                        : 'bg-dnd-parchment-dark border-dnd-border-antique text-dnd-ink hover:border-dnd-gold'
                    }`}
                  >
                    {isShortRest ? (
                      <Sun className="w-3.5 h-3.5 text-dnd-gold shrink-0" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-dnd-crimson shrink-0" />
                    )}
                    <span className={`font-bold ${isExhausted ? 'text-dnd-ink-muted' : 'text-dnd-crimson'}`}>
                      {res.name}
                    </span>
                    <ResourcePips
                      total={res.max}
                      used={res.used}
                      variant="class"
                      readOnly={readOnly}
                      label={res.name}
                      onChange={(n) => onUpdateResource?.(res.id, n)}
                    />

                    <InfoPopover
                      title={res.name}
                      description={res.description || res.notes}
                      recharge={isShortRest ? 'Descanso Corto' : 'Descanso Largo'}
                      actionType={res.actionType ? (res.actionType === 'bonus_action' ? 'Acción Adicional' : res.actionType === 'reaction' ? 'Reacción' : 'Acción') : undefined}
                      cost="1 Uso"
                      badge={res.className}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. ECONOMÍA DE ACCIONES DE COMBATE (3 Filas Únicas de Ancho Completo + Interacción Libre) */}
      <div className="space-y-6">
        {/* FILA 1: ACCIÓN PRINCIPAL (Completa con Armas, Opciones, Cargas y Conjuros) */}
        <div className={`p-4 sm:p-5 rounded-sm bg-dnd-parchment text-dnd-ink border-2 space-y-4 dnd-notched shadow-md transition ${
          isActionBlocked ? 'opacity-40 border-dnd-crimson' : 'border-dnd-border-antique'
        }`}>
          <div className="flex items-center justify-between border-b-2 border-dnd-crimson/30 pb-2">
            <div className="flex items-center gap-2">
              <Swords className="w-5 h-5 text-dnd-crimson" />
              <h3 className="font-dnd-title font-black text-sm text-dnd-crimson uppercase tracking-wider">
                1. Acción Principal
              </h3>
            </div>
            {isActionBlocked ? (
              <span className="text-[10px] text-dnd-crimson font-dnd-title font-bold flex items-center gap-0.5">
                <Lock className="w-3 h-3" /> Bloqueado
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-sm bg-dnd-crimson text-white text-[10px] font-dnd-title font-bold uppercase tracking-wider">
                1 / turno
              </span>
            )}
          </div>

          {isActionBlocked && (
            <p className="text-xs text-dnd-crimson font-dnd-body font-semibold">
              Bloqueado por: {availability?.action.blockedBy.join(', ')}
            </p>
          )}

          {/* Subsección 1A: Ataques con Armas Equipadas y Ataque Desarmado */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-dnd-border-antique/60 pb-1">
              <span className="text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-dnd-gold" />
                Armas Equipadas y Ataques de Combate ({equippedWeapons.length + 1})
              </span>
              <span className="text-[11px] font-dnd-title text-dnd-ink-muted">
                Agarre CD: <strong className="text-dnd-crimson">{grappleDc}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {equippedWeapons.map((wpn, idx) => renderWeaponCard(wpn, idx, 'action'))}

              {/* Ataque Desarmado Dinámico (Artes Marciales vs Estándar) */}
              {(() => {
                const effectiveUnarmedAtk = (isMonk && isMartialArtsAvailable ? dexMod + pb : strMod + pb) - exhaustion * 2;
                const unarmedDamageFormula = isMonk && isMartialArtsAvailable
                  ? `1d6${dexMod !== 0 ? formatModifier(dexMod) : ''} contundente`
                  : `${Math.max(1, 1 + strMod)} contundente`;
                const unarmedTitle = isMonk && isMartialArtsAvailable
                  ? 'Ataque Desarmado (Artes Marciales)'
                  : 'Ataque Desarmado';
                const unarmedSubtitle = isMonk && isMartialArtsAvailable
                  ? 'Monje sin armadura · Usa Destreza · Habilita golpe adicional'
                  : isMonk
                    ? '⚠️ Artes Marciales desactivadas por armadura (usa Fuerza)'
                    : 'Ataque básico sin armas';

                return (
                  <AttackCard
                    key="action-unarmed"
                    sourceId="weapon-action-unarmed"
                    title={unarmedTitle}
                    subtitle={unarmedSubtitle}
                    popoverTitle={unarmedTitle}
                    popoverDescription={
                      isMonk && isMartialArtsAvailable
                        ? 'Artes Marciales (Monje): Puedes usar Destreza en lugar de Fuerza para las tiradas de ataque y daño de tus ataques desarmados. Tras realizar la acción de Atacar con un ataque desarmado o arma de monje, puedes realizar 1 ataque desarmado adicional como Acción Adicional.'
                        : 'Ataque Desarmado básico: Daño contundente igual a 1 + modificador de Fuerza. Si eres monje sin armadura, puedes usar tu dado de artes marciales y Destreza.'
                    }
                    popoverActionType="1 Acción"
                    popoverBadge={isMonk && isMartialArtsAvailable ? 'Artes Marciales' : 'Básico'}
                    effectiveAttackBonus={effectiveUnarmedAtk}
                    baseDamageFormula={unarmedDamageFormula}
                    proficiencyBadge={{
                      isProficient: true,
                      proficiencyBonus: pb,
                      reason: 'Todo personaje es competente con sus ataques desarmados (SRD 5.2.1).'
                    }}
                    onHitNote={
                      isMonk && isMartialArtsAvailable
                        ? '🥋 Artes Marciales: Tras este ataque, asesta 1 golpe desarmado gratis de Acción Adicional.'
                        : undefined
                    }
                    rollTitle={unarmedTitle}
                    rollSubtitle={unarmedSubtitle}
                    readOnly={readOnly}
                    hasInspiration={hasInspiration}
                    hasDisadvantage={hasDisadvantage}
                  />
                );
              })()}
            </div>
          </div>

          {/* Subsección 1B: Opciones Tácticas Universales */}
          <div className="space-y-2 pt-2 border-t border-dnd-border-antique/60">
            <span className="text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide block">
              🛡️ Opciones Tácticas Universales de la Acción
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <strong className="font-dnd-title text-dnd-crimson text-xs block truncate">Destrabarse (Disengage)</strong>
                  <InfoPopover
                    title="Destrabarse (Disengage)"
                    description="Si realizas la acción de Destrabarse, tu movimiento no provoca ataques de oportunidad durante el resto del turno actual."
                    actionType="1 Acción"
                    badge="Regla Básica SRD"
                  />
                </div>
                <span className="text-[10px] text-dnd-gold font-dnd-title font-bold shrink-0">1 Acción</span>
              </div>
              <div className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <strong className="font-dnd-title text-dnd-crimson text-xs block truncate">Correr (Dash)</strong>
                  <InfoPopover
                    title="Correr (Dash)"
                    description="Si realizas la acción de Correr, ganas movimiento adicional para el turno actual equivalente a tu velocidad actual, calculando cualquier modificador aplicable."
                    actionType="1 Acción"
                    badge="Regla Básica SRD"
                  />
                </div>
                <span className="text-[10px] text-dnd-gold font-dnd-title font-bold shrink-0">1 Acción</span>
              </div>
              <div className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <strong className="font-dnd-title text-dnd-crimson text-xs block truncate">Esquivar (Dodge)</strong>
                  <InfoPopover
                    title="Esquivar (Dodge)"
                    description="Te concentras enteramente en esquivar ataques. Hasta el comienzo de tu siguiente turno, cualquier tirada de ataque realizada contra ti tiene desventaja si puedes ver al atacante, y realizas las tiradas de salvación de Destreza con ventaja."
                    actionType="1 Acción"
                    badge="Regla Básica SRD"
                  />
                </div>
                <span className="text-[10px] text-dnd-gold font-dnd-title font-bold shrink-0">1 Acción</span>
              </div>
              <div className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <strong className="font-dnd-title text-dnd-crimson text-xs block truncate">Ayudar / Ocultarse</strong>
                  <InfoPopover
                    title="Ayudar / Ocultarse"
                    description="Ayudar: Prestas tu ayuda a un aliado para realizar una tarea o distraer a un enemigo en combate, otorgándole ventaja en su siguiente tirada.&#10;&#10;Ocultarse: Realizas una prueba de Destreza (Sigilo) para volverte oculto si dispones de cobertura o estás fuera de la vista de los enemigos."
                    actionType="1 Acción"
                    badge="Regla Básica SRD"
                  />
                </div>
                <span className="text-[10px] text-dnd-gold font-dnd-title font-bold shrink-0">1 Acción</span>
              </div>
            </div>
          </div>

          {/* Subsección 1C: Habilidades de Clase y Objetos Mágicos con Cargas (1 Acción) */}
          {(tacticalActions.actions.filter(a => !a.id.startsWith('universal-')).length > 0 || chargedItems.length > 0) && (
            <div className="space-y-2 pt-2 border-t border-dnd-border-antique/60">
              <span className="text-xs font-dnd-title font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wide block">
                🔮 Habilidades de Clase y Objetos con Cargas (1 Acción)
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {/* Habilidades de clase de acción */}
                {tacticalActions.actions.filter(a => !a.id.startsWith('universal-')).map(action => (
                  <div
                    key={action.id}
                    className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center justify-between gap-2 shadow-2xs"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-dnd-title font-bold text-xs text-dnd-crimson truncate">
                        {action.name}
                      </span>
                      <InfoPopover
                        title={action.name}
                        description={action.description}
                        actionType="1 Acción"
                        cost={action.cost}
                        badge={action.source}
                      />
                    </div>
                    {action.cost && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-dnd-parchment-contrast border border-dnd-border-antique font-bold shrink-0">
                        {action.cost}
                      </span>
                    )}
                  </div>
                ))}

                {/* Objetos con cargas */}
                {chargedItems.map(item => {
                  const currentCharges = item.charges ?? item.maxCharges ?? 0;
                  const isDepleted = currentCharges <= 0;
                  return (
                    <div
                      key={item.slug}
                      className="p-2.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique flex items-center justify-between gap-2 text-xs shadow-2xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-dnd-title font-bold text-dnd-ink truncate">
                            {item.name}
                          </span>
                          <InfoPopover
                            title={item.name}
                            description={item.notes || 'Objeto mágico que alberga cargas activables en combate.'}
                            actionType="1 Acción"
                            cost="1 Carga"
                            recharge={item.rechargeRule}
                            badge={`Cargas: ${currentCharges}/${item.maxCharges}`}
                          />
                        </div>
                        <span className="text-[10px] text-dnd-ink-muted">
                          Cargas: <strong className="text-purple-700 font-bold">{currentCharges} / {item.maxCharges}</strong>
                          {item.rechargeRule ? ` • ${item.rechargeRule}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={readOnly || isDepleted}
                        onClick={() => setConfirmItemModal({
                          type: 'charge',
                          item,
                          actionLabel: 'Gastar Carga (-1)',
                          onConfirm: () => onUpdateItemCharges?.(item.slug, -1)
                        })}
                        className="px-2.5 py-1 rounded text-[10px] font-dnd-title font-bold bg-purple-700 text-white hover:bg-purple-800 transition disabled:opacity-40 shrink-0 cursor-pointer"
                      >
                        Gastar Carga
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Subsección 1D: Conjuros de 1 Acción y Trucos Listos */}
          {actionSpells.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-dnd-border-antique/60">
              <div className="flex items-center justify-between">
                <span className="text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-dnd-gold" />
                  Conjuros de 1 Acción y Trucos Preparados ({actionSpells.length})
                </span>
                <span className="text-[10px] text-dnd-ink-muted font-dnd-title">Listos para Combate</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-96 overflow-y-auto pr-1">
                {actionSpells.map(renderSpellCard)}
              </div>
            </div>
          )}
        </div>

        {/* FILA 2: ACCIÓN ADICIONAL (Bonus Action) */}
        <div className={`p-4 sm:p-5 rounded-sm bg-dnd-parchment text-dnd-ink border-2 space-y-4 dnd-notched shadow-md transition ${
          isBonusActionBlocked ? 'opacity-40 border-dnd-crimson' : 'border-dnd-border-antique'
        }`}>
          <div className="flex items-center justify-between border-b-2 border-dnd-gold/40 pb-2">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-dnd-gold" />
              <h3 className="font-dnd-title font-black text-sm text-dnd-gold uppercase tracking-wider">
                2. Acción Adicional (Bonus Action)
              </h3>
            </div>
            {isBonusActionBlocked ? (
              <span className="text-[10px] text-dnd-crimson font-dnd-title font-bold flex items-center gap-0.5">
                <Lock className="w-3 h-3" /> Bloqueado
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-sm bg-dnd-gold text-dnd-ink text-[10px] font-dnd-title font-bold uppercase tracking-wider">
                1 / turno
              </span>
            )}
          </div>

          {/* Pociones y Consumibles (Regla Oficial D&D 5.5e: Beber poción como Acción Adicional) */}
          <div className="p-3 rounded-sm bg-dnd-parchment-contrast border border-dnd-gold space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-dnd-title font-bold text-xs text-dnd-gold">
                <Wine className="w-4 h-4 text-dnd-gold" /> Beber Poción o Consumible
              </span>
              <span className="text-[10px] text-dnd-gold font-dnd-title font-bold uppercase">Regla D&D 5.5e</span>
            </div>

            {consumableItems.length === 0 ? (
              <div className="p-2 rounded bg-dnd-parchment border border-dashed border-dnd-border-antique text-center space-y-1">
                <p className="text-[11px] text-dnd-ink-muted font-dnd-body italic">
                  Sin pociones ni elixires en el inventario.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-0.5">
                {consumableItems.map(item => (
                  <div
                    key={item.slug}
                    className="p-1.5 rounded bg-dnd-parchment border border-dnd-border-antique flex items-center justify-between gap-2 shadow-2xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-dnd-title font-bold text-xs text-dnd-ink truncate">
                          {item.name}
                        </span>
                        <InfoPopover
                          title={item.name}
                          description={item.notes || 'Poción o elixir consumible bebible como Acción Adicional (Regla D&D 5.5e).'}
                          actionType="Acción Adicional"
                          badge={`x${item.qty}`}
                        />
                      </div>
                      <span className="text-[10px] text-dnd-ink-muted font-mono">
                        Disponibles: <strong className="text-dnd-crimson font-bold">x{item.qty}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={readOnly || item.qty <= 0}
                      onClick={() => setConfirmItemModal({
                        type: 'consume',
                        item,
                        actionLabel: 'Beber Poción',
                        onConfirm: () => onConsumeItem?.(item.slug)
                      })}
                      className="px-2.5 py-1 rounded text-[10px] font-dnd-title font-bold bg-dnd-gold text-dnd-ink hover:bg-amber-400 shadow-xs transition disabled:opacity-40 shrink-0 cursor-pointer"
                    >
                      Beber (1)
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Habilidades Tácticas de Acción Adicional (Artes Marciales, Ráfaga, Acción Astuta, etc.) */}
          <div className="space-y-2">
            <span className="text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide block">
              ⚡ Habilidades y Ataques Secundarios
            </span>

            {isMonk && !isMartialArtsAvailable && (
              <div className="p-2 rounded-sm bg-dnd-crimson-surface border border-dnd-crimson text-dnd-crimson text-[11px]">
                <strong>⚠️ Artes Marciales Desactivadas:</strong> Llevar armadura o escudo desactiva el golpe adicional y Ráfaga.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs text-dnd-ink font-dnd-body">
              {tacticalActions.bonusActions.map(action => {
                const variantClass =
                  action.highlightVariant === 'crimson'
                    ? 'text-dnd-crimson'
                    : action.highlightVariant === 'green'
                      ? 'text-[#15803d]'
                      : action.highlightVariant === 'gold'
                        ? 'text-dnd-gold'
                        : 'text-dnd-ink';

                return (
                  <div
                    key={action.id}
                    className={`p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center justify-between gap-2 shadow-2xs ${
                      action.available === false ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`font-dnd-title font-bold text-xs truncate ${variantClass}`}>
                        {action.name}
                      </span>
                      <InfoPopover
                        title={action.name}
                        description={action.description}
                        actionType="Acción Adicional"
                        cost={action.cost}
                        badge={action.source}
                      />
                    </div>
                    {action.cost && (
                      <span className="text-[10px] text-dnd-ink-muted font-mono px-1.5 py-0.5 rounded bg-dnd-parchment-contrast border border-dnd-border-antique shrink-0">
                        {action.cost}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Conjuros Rápidos Preparados */}
          {bonusActionSpells.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-dnd-border-antique/60">
              <div className="flex items-center justify-between">
                <span className="text-xs font-dnd-title font-bold text-dnd-gold uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-dnd-gold" />
                  Conjuros Rápidos ({bonusActionSpells.length})
                </span>
                <span className="text-[10px] text-dnd-ink-muted font-dnd-title">1 Acción Adicional</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                {bonusActionSpells.map(renderSpellCard)}
              </div>
            </div>
          )}
        </div>

        {/* FILA 3: REACCIÓN */}
        <div className={`p-4 sm:p-5 rounded-sm bg-dnd-parchment text-dnd-ink border-2 space-y-4 dnd-notched shadow-md transition ${
          isReactionBlocked ? 'opacity-40 border-dnd-crimson' : 'border-dnd-border-antique'
        }`}>
          <div className="flex items-center justify-between border-b-2 border-dnd-terracotta/40 pb-2">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-dnd-terracotta" />
              <h3 className="font-dnd-title font-black text-sm text-dnd-terracotta uppercase tracking-wider">
                3. Reacción
              </h3>
            </div>
            {isReactionBlocked ? (
              <span className="text-[10px] text-dnd-crimson font-dnd-title font-bold flex items-center gap-0.5">
                <Lock className="w-3 h-3" /> Bloqueado
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-sm bg-dnd-terracotta text-white text-[10px] font-dnd-title font-bold uppercase tracking-wider">
                1 / ronda
              </span>
            )}
          </div>

          {/* Ataque de Oportunidad con Armas Equipadas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-dnd-gold" />
                <span className="text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide">
                  Ataques de Oportunidad (Cuerpo a Cuerpo)
                </span>
                <InfoPopover
                  title="Ataque de Oportunidad"
                  description="Puedes realizar un Ataque de Oportunidad cuando una criatura hostil que puedes ver sale de tu alcance. Debes usar tu reacción para asestar un ataque cuerpo a cuerpo contra esa criatura, interrumpiendo su movimiento justo antes de que abandone tu alcance."
                  actionType="Reacción"
                  badge="Regla Básica SRD"
                />
              </div>
              <span className="text-[10px] text-dnd-ink-muted font-dnd-title">Cuando el enemigo huye</span>
            </div>

            {equippedMeleeWeapons.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {equippedMeleeWeapons.map((wpn, idx) => renderWeaponCard(wpn, idx, 'reaction'))}
              </div>
            ) : (
              <p className="text-xs text-dnd-ink-muted font-dnd-body italic p-2 bg-dnd-parchment-dark rounded border border-dnd-border-antique">
                Sin arma cuerpo a cuerpo equipada: puedes asestar un Ataque Desarmado de Oportunidad.
              </p>
            )}
          </div>

          {/* Reacciones de Clase y Tácticas */}
          <div className="space-y-2 pt-2 border-t border-dnd-border-antique/60">
            <span className="text-xs font-dnd-title font-bold text-dnd-crimson uppercase tracking-wide block">
              🛡️ Reacciones de Clase y Rasgos Activos
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs text-dnd-ink font-dnd-body">
              {tacticalActions.reactions.map(action => {
                const variantClass =
                  action.highlightVariant === 'crimson'
                    ? 'text-dnd-crimson'
                    : action.highlightVariant === 'green'
                      ? 'text-[#15803d]'
                      : action.highlightVariant === 'gold'
                        ? 'text-dnd-gold'
                        : 'text-dnd-ink';

                return (
                  <div
                    key={action.id}
                    className={`p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center justify-between gap-2 shadow-2xs ${
                      action.available === false ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`font-dnd-title font-bold text-xs truncate ${variantClass}`}>
                        {action.name}
                      </span>
                      <InfoPopover
                        title={action.name}
                        description={action.description}
                        actionType="Reacción"
                        cost={action.cost}
                        badge={action.source}
                      />
                    </div>
                    {action.cost && (
                      <span className="text-[10px] text-dnd-ink-muted font-mono px-1.5 py-0.5 rounded bg-dnd-parchment-contrast border border-dnd-border-antique shrink-0">
                        {action.cost}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Conjuros de Reacción Preparados */}
          {reactionSpells.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-dnd-border-antique/60">
              <div className="flex items-center justify-between">
                <span className="text-xs font-dnd-title font-bold text-dnd-terracotta uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-dnd-gold" />
                  Conjuros de Reacción ({reactionSpells.length})
                </span>
                <span className="text-[10px] text-dnd-ink-muted font-dnd-title">1 Reacción</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                {reactionSpells.map(renderSpellCard)}
              </div>
            </div>
          )}
        </div>

        {/* FILA 4: INTERACCIÓN CON EL ENTORNO (Free Object Interaction) */}
        <div className="p-4 sm:p-5 rounded-sm bg-dnd-parchment text-dnd-ink border-2 border-dnd-border-antique space-y-3 dnd-notched shadow-md">
          <div className="flex items-center justify-between border-b-2 border-dnd-border-antique/80 pb-2">
            <div className="flex items-center gap-2">
              <Backpack className="w-5 h-5 text-dnd-gold" />
              <h3 className="font-dnd-title font-black text-sm text-dnd-crimson uppercase tracking-wider">
                4. Interacción con el Entorno
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-border-antique text-[10px] text-dnd-ink font-dnd-title font-bold uppercase tracking-wider">
              1 libre / turno
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs text-dnd-ink font-dnd-body">
            <div className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center gap-2 shadow-2xs">
              <span className="text-base shrink-0">⚔️</span>
              <span className="leading-snug">Desenvainar o enfundar un arma (gratis como parte de moverte o atacar).</span>
            </div>
            <div className="p-2.5 rounded-sm bg-dnd-parchment-contrast border border-dnd-gold/60 flex items-center gap-2 shadow-2xs">
              <span className="text-base shrink-0">🎒</span>
              <span className="leading-snug"><strong>Sacar poción o varita de la mochila</strong> para tenerla lista en mano.</span>
            </div>
            <div className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center gap-2 shadow-2xs">
              <span className="text-base shrink-0">🚪</span>
              <span className="leading-snug">Abrir o cerrar una puerta, trampilla o compuerta.</span>
            </div>
            <div className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center gap-2 shadow-2xs">
              <span className="text-base shrink-0">🖐️</span>
              <span className="leading-snug">Recoger un objeto o arma del suelo adyacente.</span>
            </div>
            <div className="p-2.5 rounded-sm bg-dnd-parchment-dark border border-dnd-border-antique flex items-center gap-2 shadow-2xs">
              <span className="text-base shrink-0">🤝</span>
              <span className="leading-snug">Entregar un objeto a un aliado cercano.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Confirmación Anti-Error para Consumo y Gasto de Cargas */}
      {confirmItemModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="max-w-md w-full bg-dnd-parchment border-2 border-dnd-crimson rounded p-5 shadow-2xl space-y-4 font-dnd-body">
            <div className="flex items-center gap-2 border-b border-dnd-border-antique pb-2">
              <AlertOctagon className="w-5 h-5 text-dnd-crimson shrink-0" />
              <h3 className="font-dnd-title font-bold text-sm text-dnd-crimson uppercase tracking-wider">
                Confirmar Acción de Combate
              </h3>
            </div>

            <div className="space-y-2 text-xs text-dnd-ink">
              {confirmItemModal.type === 'consume' ? (
                <>
                  <p>
                    ¿Deseas consumir o beber <strong>{confirmItemModal.item.name}</strong>?
                  </p>
                  <p className="text-dnd-ink-muted">
                    Actualmente dispones de <strong>x{confirmItemModal.item.qty}</strong> en tu inventario.
                  </p>
                  {confirmItemModal.item.qty === 1 && (
                    <div className="p-2 rounded bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold">
                      ⚠️ Esta es tu última unidad: saldrá de tu inventario inmediatamente tras consumirla.
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p>
                    ¿Deseas gastar 1 carga de <strong>{confirmItemModal.item.name}</strong>?
                  </p>
                  <p className="text-dnd-ink-muted">
                    Cargas restantes tras el uso:{' '}
                    <strong className="text-purple-700 font-bold">
                      {Math.max(0, (confirmItemModal.item.charges ?? confirmItemModal.item.maxCharges ?? 1) - 1)} /{' '}
                      {confirmItemModal.item.maxCharges}
                    </strong>
                  </p>
                  {(confirmItemModal.item.charges ?? confirmItemModal.item.maxCharges) === 1 && confirmItemModal.item.riskOnEmpty && (
                    <div className="p-2.5 rounded bg-red-100 border border-dnd-crimson text-dnd-crimson text-[11px] font-bold">
                      ⚠️ ¡PELIGRO DE DESTRUCCIÓN! Al gastar la última carga, este objeto corre riesgo de destrucción permanente si se obtiene un 1 en la tirada de d20 requerida en mesa.
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-dnd-border-antique">
              <button
                type="button"
                onClick={() => setConfirmItemModal(null)}
                className="px-3 py-1.5 rounded text-xs font-dnd-title bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink hover:bg-dnd-parchment-dark cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmItemModal.onConfirm();
                  setConfirmItemModal(null);
                }}
                className="px-3.5 py-1.5 rounded text-xs font-dnd-title font-bold bg-dnd-crimson text-white hover:bg-dnd-crimson-hover shadow-sm cursor-pointer"
              >
                {confirmItemModal.actionLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


/**
 * Círculos interactivos de recurso: un círculo lleno = uso disponible, vacío = uso gastado.
 * Tocar un círculo disponible gasta 1 uso; tocar uno gastado recupera 1 uso.
 */
function ResourcePips({
  total,
  used,
  variant,
  readOnly,
  label,
  onChange
}: {
  total: number;
  used: number;
  variant: 'slot' | 'pact' | 'class';
  readOnly?: boolean;
  label: string;
  onChange: (newUsed: number) => void;
}) {
  const remaining = Math.max(0, total - used);
  const availableClass =
    variant === 'pact'
      ? 'bg-purple-700 border-purple-500'
      : variant === 'class'
        ? 'bg-dnd-gold border-dnd-gold'
        : 'bg-dnd-crimson border-dnd-crimson-hover';
  const hoverClass = variant === 'pact' ? 'hover:border-purple-400' : 'hover:border-dnd-crimson';

  return (
    <div
      className="flex items-center gap-0.5 flex-wrap"
      role="group"
      aria-label={`${label}: ${remaining} de ${total} disponibles`}
    >
      {Array.from({ length: total }).map((_, idx) => {
        const isUsed = idx < used;
        return (
          <button
            key={idx}
            type="button"
            disabled={readOnly}
            aria-pressed={!isUsed}
            aria-label={isUsed ? `Recuperar uso de ${label}` : `Gastar uso de ${label}`}
            title={isUsed ? `Recuperar 1 uso (${remaining}/${total})` : `Gastar 1 uso (${remaining}/${total})`}
            onClick={() => onChange(isUsed ? Math.max(0, used - 1) : Math.min(total, used + 1))}
            className="w-7 h-7 flex items-center justify-center cursor-pointer disabled:cursor-default"
          >
            <span
              className={`w-4 h-4 rounded-full border-2 transition flex items-center justify-center ${
                isUsed
                  ? `bg-dnd-parchment-contrast border-dnd-border-antique ${readOnly ? '' : hoverClass}`
                  : `${availableClass} shadow-xs ${readOnly ? '' : 'hover:scale-110'}`
              }`}
            >
              {!isUsed && <span className="w-1 h-1 rounded-full bg-white" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
