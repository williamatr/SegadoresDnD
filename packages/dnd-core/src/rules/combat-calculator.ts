import type {
  AbilityScores,
  ArmorMetadata,
  Character,
  FightingStyleId,
  InventoryItem,
  WeaponExtraDamageComponent,
  WeaponMetadata,
  WeaponOnHitEffectSpec,
  WeaponSetBonusSpec,
  WeaponTacticalState
} from '../types/character.ts';
import { calculateAbilityModifier, formatModifier, getEffectiveAbilityScore } from './abilities.ts';
import { enrichWeaponMetadataWithBase } from '../data/base-weapons.ts';
import { resolveWeaponProficiency, type WeaponProficiencyResolution } from './proficiencies.ts';

export interface ArmorCalculationInput {
  abilityScores: AbilityScores;
  equippedArmor?: ArmorMetadata | null;
  equippedShieldBonus?: number; // ej. 2 para escudo normal, 3 para Escudo +1, 5 para Escudo Baluarte
  hasMageArmor?: boolean;
  hasMonkUnarmoredDefense?: boolean;
  hasBarbarianUnarmoredDefense?: boolean;
  hasDefenseFightingStyle?: boolean;
  hasDualWielderFeat?: boolean;
  isDualWieldingMelee?: boolean;
  activeEffectsAcBonus?: number;
}

export interface ArmorCalculationResult {
  totalAc: number;
  baseAc: number;
  baseFormulaName: string;
  breakdown: string[];
}

/**
 * Calcula la Clase de Armadura (CA) respetando la regla oficial de no acumulación de fórmulas base
 * (Armadura equipada vs Defensa sin Armadura de Monje/Bárbaro vs Armadura de Mago).
 */
export function calculateArmorClass(input: ArmorCalculationInput): ArmorCalculationResult {
  const dexMod = calculateAbilityModifier(input.abilityScores.dex);
  const wisMod = calculateAbilityModifier(input.abilityScores.wis);
  const conMod = calculateAbilityModifier(input.abilityScores.con);
  const breakdown: string[] = [];

  let baseAc = 10 + dexMod;
  let baseFormulaName = 'Sin armadura';

  if (input.equippedArmor && input.equippedArmor.armorType !== 'shield') {
    const armor = input.equippedArmor;
    const magic = armor.magicalBonus ?? 0;
    let appliedDex = 0;

    if (armor.armorType === 'light') {
      appliedDex = dexMod;
    } else if (armor.armorType === 'medium') {
      const cap = armor.maxDexBonus !== undefined && armor.maxDexBonus !== null ? armor.maxDexBonus : 2;
      appliedDex = Math.min(dexMod, cap);
    } else if (armor.armorType === 'heavy') {
      appliedDex = 0;
    }

    baseAc = armor.baseAc + appliedDex + magic;
    baseFormulaName = `Armadura (${armor.armorType})`;
    breakdown.push(`Base armadura: ${armor.baseAc}`);
    if (appliedDex !== 0) breakdown.push(`DES (${formatModifier(appliedDex)})`);
    if (magic !== 0) breakdown.push(`Bono mágico armadura (${formatModifier(magic)})`);
  } else {
    // Evaluar fórmulas sin armadura (no se acumulan entre sí: se elige la más favorable)
    const candidates: Array<{ name: string; ac: number; detail: string }> = [
      { name: 'Base sin armadura', ac: 10 + dexMod, detail: `10 + DES (${formatModifier(dexMod)})` }
    ];

    if (input.hasMageArmor) {
      candidates.push({
        name: 'Armadura de Mago',
        ac: 13 + dexMod,
        detail: `13 + DES (${formatModifier(dexMod)})`
      });
    }

    if (input.hasMonkUnarmoredDefense && !input.equippedShieldBonus) {
      candidates.push({
        name: 'Defensa sin Armadura (Monje)',
        ac: 10 + dexMod + wisMod,
        detail: `10 + DES (${formatModifier(dexMod)}) + SAB (${formatModifier(wisMod)})`
      });
    }

    if (input.hasBarbarianUnarmoredDefense) {
      candidates.push({
        name: 'Defensa sin Armadura (Bárbaro)',
        ac: 10 + dexMod + conMod,
        detail: `10 + DES (${formatModifier(dexMod)}) + CON (${formatModifier(conMod)})`
      });
    }

    candidates.sort((a, b) => b.ac - a.ac);
    const best = candidates[0];
    baseAc = best.ac;
    baseFormulaName = best.name;
    breakdown.push(`${best.name}: ${best.detail}`);
  }

  let totalAc = baseAc;

  if (input.equippedShieldBonus && input.equippedShieldBonus > 0) {
    totalAc += input.equippedShieldBonus;
    breakdown.push(`Escudo (${formatModifier(input.equippedShieldBonus)})`);
  }

  if (input.hasDefenseFightingStyle && input.equippedArmor) {
    totalAc += 1;
    breakdown.push('Estilo de Combate: Defensa (+1)');
  }

  if (input.hasDualWielderFeat && input.isDualWieldingMelee && !input.equippedShieldBonus) {
    totalAc += 1;
    breakdown.push('Combatiente con dos armas (+1)');
  }

  if (input.activeEffectsAcBonus && input.activeEffectsAcBonus !== 0) {
    totalAc += input.activeEffectsAcBonus;
    breakdown.push(`Efectos activos (${formatModifier(input.activeEffectsAcBonus)})`);
  }

  return {
    totalAc,
    baseAc,
    baseFormulaName,
    breakdown
  };
}

export interface WeaponAttackInput {
  abilityScores: AbilityScores;
  proficiencyBonus: number;
  weapon: WeaponMetadata;
  isProficient?: boolean;
  isOffHandBonusAttack?: boolean;
  hasTwoWeaponFightingStyle?: boolean;
  fightingStyles?: FightingStyleId[];
  isDualWielding?: boolean;
  hasShieldEquipped?: boolean;
  grip?: 'one_handed' | 'two_handed';
  abilityChoice?: 'str' | 'dex';
  magicActive?: boolean;
  requiresAttunement?: boolean;
  isAttuned?: boolean;
  activeConditionalIds?: string[];
  rogueLevel?: number;
  exhaustionLevel?: number;
  flatAttackBonus?: number;
  flatDamageBonus?: number;
}

export interface WeaponAttackResult {
  abilityUsed: 'FUE' | 'DES';
  abilityMod: number;
  strMod: number;
  dexMod: number;
  gripUsed: 'one_handed' | 'two_handed';
  baseDiceUsed: string;
  attackBonus: number;
  damageModifier: number;
  attackRollFormula: string;
  baseDamageFormula: string;
  fullDamageFormula: string;
  activeExtraDamage: WeaponExtraDamageComponent[];
  activeOnHitEffects: WeaponOnHitEffectSpec[];
  activeSetBonus?: WeaponSetBonusSpec;
  isAttunementBlocked: boolean;
  isMagicActive: boolean;
  sneakAttackEligible: boolean;
  sneakAttackDice: string | null;
  warnings: string[];
}

/**
 * Calcula bonificador de ataque y fórmula de daño de un arma.
 * Soporta propiedad Sutil/Precisión (Finesse) con selección manual o automática entre FUE y DES,
 * propiedad Versátil (1M vs 2M), activación mágica por palabra de mando, sintonización estricta
 * y elegibilidad de Ataque Furtivo (Sneak Attack) incluso al usar FUE con un arma Sutil.
 */
export function calculateWeaponAttack(input: WeaponAttackInput): WeaponAttackResult {
  const strMod = calculateAbilityModifier(input.abilityScores.str);
  const dexMod = calculateAbilityModifier(input.abilityScores.dex);
  const isProficient = input.isProficient ?? true;
  const isAttunementBlocked = Boolean(input.requiresAttunement && input.isAttuned === false);
  const styles = input.fightingStyles ?? [];
  const warnings: string[] = [];

  let abilityUsed: 'FUE' | 'DES' = 'FUE';
  let abilityMod = strMod;

  if (input.weapon.finesse) {
    if (input.abilityChoice === 'dex') {
      abilityUsed = 'DES';
      abilityMod = dexMod;
    } else if (input.abilityChoice === 'str') {
      abilityUsed = 'FUE';
      abilityMod = strMod;
    } else if (dexMod > strMod) {
      abilityUsed = 'DES';
      abilityMod = dexMod;
    } else {
      abilityUsed = 'FUE';
      abilityMod = strMod;
    }
  } else if (input.weapon.ranged) {
    abilityUsed = 'DES';
    abilityMod = dexMod;
  }

  // Empuñadura Versátil / Dos manos
  const gripUsed: 'one_handed' | 'two_handed' = input.weapon.twoHanded
    ? 'two_handed'
    : input.grip === 'two_handed' && input.weapon.versatileDice
      ? 'two_handed'
      : 'one_handed';

  if (gripUsed === 'two_handed' && input.hasShieldEquipped) {
    warnings.push('Llevas un escudo equipado: empuñar a dos manos requiere soltar o guardar el escudo.');
  }

  const baseDiceUsed =
    gripUsed === 'two_handed' && input.weapon.versatileDice
      ? input.weapon.versatileDice
      : input.weapon.damageDice;

  const effectiveMagicBonus = isAttunementBlocked ? 0 : (input.weapon.magicalBonus ?? 0);
  const exhaustionPenalty = Math.max(0, Math.min(6, input.exhaustionLevel ?? 0)) * 2;
  const prof = isProficient ? input.proficiencyBonus : 0;
  const archeryAttackBonus = styles.includes('archery') && input.weapon.ranged ? 2 : 0;
  const extraAtk = (input.flatAttackBonus ?? 0) + archeryAttackBonus;

  const attackBonus = abilityMod + prof + effectiveMagicBonus + extraAtk - exhaustionPenalty;
  const attackRollFormula = `1d20 ${formatModifier(attackBonus)}`;

  // En ataque adicional con segunda mano, solo se suma el modificador positivo si tiene el Estilo de Combate con Dos Armas
  const hasTwfStyle = Boolean(input.hasTwoWeaponFightingStyle || styles.includes('two_weapon_fighting'));
  const applyPositiveAbilityToDamage =
    !input.isOffHandBonusAttack || hasTwfStyle || abilityMod < 0;

  // Estilo Duelo: +2 al daño cuerpo a cuerpo con 1 arma en 1 mano y sin otra arma empuñada
  const duelingDamageBonus =
    styles.includes('dueling') &&
    !input.weapon.ranged &&
    gripUsed === 'one_handed' &&
    !input.isDualWielding &&
    !input.isOffHandBonusAttack
      ? 2
      : 0;

  const effectiveDamageMod =
    (applyPositiveAbilityToDamage ? abilityMod : 0) +
    effectiveMagicBonus +
    duelingDamageBonus +
    (input.flatDamageBonus ?? 0);

  const modStr =
    effectiveDamageMod > 0
      ? ` + ${effectiveDamageMod}`
      : effectiveDamageMod < 0
        ? ` - ${Math.abs(effectiveDamageMod)}`
        : '';

  const baseDamageFormula = `${baseDiceUsed}${modStr} ${input.weapon.damageType}`;

  const hasActivation = Boolean(input.weapon.activation);
  const isMagicActive = Boolean(!isAttunementBlocked && hasActivation && input.magicActive);

  const activeExtraDamage: WeaponExtraDamageComponent[] = [];
  if (!isAttunementBlocked) {
    if (input.weapon.extraDamage && input.weapon.extraDamage.length > 0) {
      activeExtraDamage.push(...input.weapon.extraDamage);
    }
    if (isMagicActive && input.weapon.activation?.extraDamage) {
      activeExtraDamage.push(...input.weapon.activation.extraDamage);
    }
    if (input.weapon.conditionalDamage && input.activeConditionalIds?.length) {
      for (const cond of input.weapon.conditionalDamage) {
        if (input.activeConditionalIds.includes(cond.id)) {
          activeExtraDamage.push({ dice: cond.dice, type: cond.type });
        }
      }
    }
  }

  const extraParts = activeExtraDamage.map(e => `${e.dice} ${e.type}`);
  const fullDamageFormula = [baseDamageFormula, ...extraParts].join(' + ');

  const activeOnHitEffects: WeaponOnHitEffectSpec[] = !isAttunementBlocked
    ? (input.weapon.onHitEffects ?? []).filter(eff => !eff.requiresActivation || isMagicActive)
    : [];

  const activeSetBonus = !isAttunementBlocked ? input.weapon.setBonus : undefined;

  // Regla PHB 2024 / SRD 5.2.1: Ataque Furtivo requiere arma Sutil (Finesse) o a distancia
  const sneakAttackEligible = Boolean(input.weapon.finesse || input.weapon.ranged);
  const rogueLvl = input.rogueLevel ?? 0;
  const sneakDiceCount = sneakAttackEligible && rogueLvl >= 1 ? Math.ceil(rogueLvl / 2) : 0;
  const sneakAttackDice = sneakDiceCount > 0 ? `${sneakDiceCount}d6` : null;

  return {
    abilityUsed,
    abilityMod,
    strMod,
    dexMod,
    gripUsed,
    baseDiceUsed,
    attackBonus,
    damageModifier: effectiveDamageMod,
    attackRollFormula,
    baseDamageFormula,
    fullDamageFormula,
    activeExtraDamage,
    activeOnHitEffects,
    activeSetBonus,
    isAttunementBlocked,
    isMagicActive,
    sneakAttackEligible,
    sneakAttackDice,
    warnings
  };
}

export interface CharacterWeaponEvaluation {
  item: InventoryItem;
  weapon: WeaponMetadata;
  proficiency: WeaponProficiencyResolution;
  tacticalState: WeaponTacticalState;
  attack: WeaponAttackResult;
}

function normalizeRuleText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Resuelve la evaluación táctica completa de un arma equipada en la ficha del personaje:
 * competencia por clase/multiclase, fuerza/destreza efectiva, sintonización estricta,
 * empuñadura versátil, activación mágica y estilos de combate.
 */
export function resolveCharacterWeaponAttack(
  character: Character,
  item: InventoryItem,
  tacticalOverride?: WeaponTacticalState & { isOffHandBonusAttack?: boolean }
): CharacterWeaponEvaluation {
  const enrichedWeapon = enrichWeaponMetadataWithBase(item.weapon, item.name) ?? {
    damageDice: '1d6',
    damageType: 'cortante'
  };

  const proficiency = resolveWeaponProficiency(character, { ...item, weapon: enrichedWeapon });

  const effectiveStr = getEffectiveAbilityScore(character, 'str');
  const effectiveScores: AbilityScores = {
    ...character.ability_scores,
    str: effectiveStr
  };

  const state: WeaponTacticalState = {
    grip: tacticalOverride?.grip ?? item.tacticalState?.grip ?? (enrichedWeapon.twoHanded ? 'two_handed' : 'one_handed'),
    abilityChoice: tacticalOverride?.abilityChoice ?? item.tacticalState?.abilityChoice,
    magicActive: tacticalOverride?.magicActive ?? item.tacticalState?.magicActive ?? false,
    activeConditionalIds:
      tacticalOverride?.activeConditionalIds ?? item.tacticalState?.activeConditionalIds ?? []
  };

  const hasShieldEquipped = (character.inventory || []).some(
    it =>
      it.equipped &&
      (it.category === 'shield' ||
        it.armor?.armorType === 'shield' ||
        (it.category !== 'magic_item' &&
          it.category !== 'gear' &&
          normalizeRuleText(it.name).startsWith('escudo')))
  );

  const rogueEntry = (character.multiclass || []).find(m =>
    normalizeRuleText(m.class).includes('picaro') || normalizeRuleText(m.class).includes('rogue')
  );
  const rogueLevel =
    rogueEntry?.level ??
    (normalizeRuleText(character.character_class).includes('picaro') ? character.level : 0);

  const notesNorm = normalizeRuleText(`${character.player_notes || ''} ${character.character_class || ''}`);
  const fightingStyles: FightingStyleId[] = [...(character.fighting_styles ?? [])];
  if (
    !fightingStyles.includes('two_weapon_fighting') &&
    (notesNorm.includes('combate con dos armas') || notesNorm.includes('two-weapon fighting'))
  ) {
    fightingStyles.push('two_weapon_fighting');
  }
  if (!fightingStyles.includes('archery') && notesNorm.includes('arqueria')) {
    fightingStyles.push('archery');
  }

  const equippedMeleeCount = (character.inventory || []).filter(
    it => it.equipped && (it.category === 'weapon' || it.weapon !== undefined) && !it.weapon?.ranged
  ).length;

  const attack = calculateWeaponAttack({
    abilityScores: effectiveScores,
    proficiencyBonus: character.proficiency_bonus || 2,
    weapon: enrichedWeapon,
    isProficient: proficiency.isProficient,
    isOffHandBonusAttack: tacticalOverride?.isOffHandBonusAttack,
    fightingStyles,
    isDualWielding: equippedMeleeCount >= 2 && !hasShieldEquipped,
    hasShieldEquipped,
    grip: state.grip,
    abilityChoice: state.abilityChoice,
    magicActive: state.magicActive,
    requiresAttunement: item.requires_attunement,
    isAttuned: item.attuned,
    activeConditionalIds: state.activeConditionalIds,
    rogueLevel,
    exhaustionLevel: character.exhaustion || 0
  });

  return {
    item,
    weapon: enrichedWeapon,
    proficiency,
    tacticalState: state,
    attack
  };
}

/**
 * Aplica Puntos de Golpe Temporales respetando la regla de no acumulación (se conserva el mayor).
 */
export function applyTemporaryHp(currentTempHp: number, incomingTempHp: number): number {
  return Math.max(0, currentTempHp, incomingTempHp);
}

/**
 * Aplica daño absorbiendo primero con Puntos de Golpe Temporales y luego reduciendo PG actuales.
 */
export function applyDamageToCharacter(
  currentHp: number,
  maxHp: number,
  tempHp: number,
  damage: number
): { currentHp: number; tempHp: number; overflowDamage: number } {
  if (damage <= 0) {
    return { currentHp, tempHp, overflowDamage: 0 };
  }
  const absorbedByTemp = Math.min(tempHp, damage);
  const remainingDamage = damage - absorbedByTemp;
  const newTempHp = tempHp - absorbedByTemp;
  const newCurrentHp = Math.max(0, Math.min(maxHp, currentHp - remainingDamage));
  const overflowDamage = Math.max(0, remainingDamage - currentHp);

  return {
    currentHp: newCurrentHp,
    tempHp: newTempHp,
    overflowDamage
  };
}

/**
 * Aplica un Descanso Corto: recarga recursos de 'short_rest' y limpia heridas menores tratadas en descanso corto.
 */
export function applyShortRest(character: Character, hitDiceSpent = 0, hpRecovered = 0): Character {
  const newHitDiceCurrent = Math.max(0, character.hit_dice_current - Math.max(0, hitDiceSpent));
  const newCurrentHp = Math.min(character.max_hp, character.current_hp + Math.max(0, hpRecovered));

  const updatedResources = (character.class_resources ?? []).map(res =>
    res.recharge === 'short_rest' ? { ...res, used: 0 } : res
  );

  return {
    ...character,
    current_hp: newCurrentHp,
    hit_dice_current: newHitDiceCurrent,
    class_resources: updatedResources
  };
}

/**
 * Aplica un Descanso Largo (D&D 5.5e):
 * - Restaura PG al máximo y limpia PG temporales.
 * - Restaura todos los espacios de conjuro y recursos de descanso corto/largo.
 * - Reduce en 1 el nivel de Agotamiento.
 * - Recupera Dados de Golpe gastados.
 */
export function applyLongRest(character: Character): Character {
  const updatedSlots: typeof character.spell_slots = {};
  for (const [lvl, pool] of Object.entries(character.spell_slots ?? {})) {
    updatedSlots[lvl] = { total: pool.total, used: 0 };
  }

  const updatedResources = (character.class_resources ?? []).map(res =>
    res.recharge === 'short_rest' || res.recharge === 'long_rest' || res.recharge === 'dawn'
      ? { ...res, used: 0 }
      : res
  );

  return {
    ...character,
    current_hp: character.max_hp,
    temp_hp: 0,
    hit_dice_current: character.level,
    spell_slots: updatedSlots,
    class_resources: updatedResources,
    death_saves: { successes: 0, failures: 0 },
    exhaustion: Math.max(0, (character.exhaustion ?? 0) - 1)
  };
}

/**
 * Determina si una criatura se encuentra en el estado "Maltrecho" (Bloodied).
 * Regla oficial D&D 5.5e (PHB 2024 / SRD 5.2.1 pág. 18 / Dano_Resistencias_Vulnerabilidades_y_Criticos.md):
 * PG Actuales <= floor(PG Máximos / 2).
 */
export function isBloodied(currentHp: number, maxHp: number): boolean {
  if (maxHp <= 0) return false;
  return currentHp <= Math.floor(maxHp / 2);
}

/**
 * Determina si un personaje sufre Muerte Instantánea por Daño Masivo.
 * Regla oficial D&D 5.5e / SRD 5.2.1 pág. 18 / Descansos_Curacion_Muerte_y_Agotamiento.md:
 * Si el daño sobrante (overflowDamage) tras reducir los PG a 0 es igual o mayor a los PG Máximos.
 */
export function isInstantDeath(overflowDamage: number, maxHp: number): boolean {
  if (maxHp <= 0) return false;
  return overflowDamage >= maxHp;
}

export interface DamageMitigationOptions {
  isImmune?: boolean;
  hasResistance?: boolean;
  hasVulnerability?: boolean;
}

/**
 * Aplica el Orden Oficial Estricto de Daño (D&D 5.5e / SRD 5.2.1 pág. 19 / Dano_Resistencias_Vulnerabilidades_y_Criticos.md):
 * Paso 1: Inmunidad -> anula el daño a 0.
 * Paso 2: Resistencia -> divide el daño entre 2 (redondeando hacia abajo).
 * Paso 3: Vulnerabilidad -> multiplica el daño por 2.
 */
export function calculateDamageWithResistances(
  baseDamage: number,
  options: DamageMitigationOptions = {}
): number {
  if (baseDamage <= 0) return 0;
  if (options.isImmune) return 0;

  let damage = baseDamage;

  if (options.hasResistance) {
    damage = Math.floor(damage / 2);
  }

  if (options.hasVulnerability) {
    damage = damage * 2;
  }

  return Math.max(0, damage);
}
