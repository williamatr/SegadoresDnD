import {
  ALLOWED_DIE_SIDES,
  MAX_DICE_PER_ROLL,
  calculateAbilityModifier,
  calculateSpellAttackBonus,
  calculateSpellSaveDC,
  formatModifier,
  rollDiceGroup,
  type AbilityKey,
  type CanonicalSpellData,
  type Character,
  type DeathSaves
} from '@segadores/dnd-core';

export type RollSourceMode = 'digital' | 'tabletop';

export type RollCategory =
  | 'attack'
  | 'damage'
  | 'healing'
  | 'check'
  | 'save'
  | 'death_save'
  | 'injury_table'
  | 'dice_group'
  | 'utility';

export type TabletopRollKind =
  | 'attack_damage'
  | 'damage_or_effect'
  | 'd20_check'
  | 'hit_die'
  | 'death_save'
  | 'utility_action';

export interface ExtraDamageComponentSpec {
  id: string;
  label: string;
  formula: string;
}

export interface RolledExtraDamageEntry {
  id: string;
  label: string;
  formula: string;
  rolls?: number[];
  diceSum?: number;
  total: number;
}

export interface RollResultEntry {
  id: string;
  sourceId: string;
  title: string;
  subtitle?: string;
  mode: RollSourceMode;
  category: RollCategory;
  timestamp: number;
  d20?: number;
  diceRolls?: number[];
  diceFormula?: string;
  modifier?: number;
  total?: number;
  damageFormula?: string;
  damageDiceRolls?: number[];
  damageDiceSum?: number;
  damageTotal?: number;
  damageLabel?: string;
  extraDamageNotes?: string[];
  extraDamageBreakdown?: RolledExtraDamageEntry[];
  saveDcLabel?: string;
  slotInfo?: string;
  isCrit?: boolean;
  isFumble?: boolean;
  outcomeLabel?: string;
  details?: string;
}

export interface ParsedDiceTerm {
  count: number;
  sides: number;
}

export interface ParsedDiceExpression {
  terms: ParsedDiceTerm[];
  flatBonus: number;
  diceFormulaPart: string;
  normalizedFormula: string;
  minDiceSum: number;
  avgDiceSum: number;
  maxDiceSum: number;
  minTotal: number;
  avgTotal: number;
  maxTotal: number;
}

export interface DiceBounds {
  terms: ParsedDiceTerm[];
  hasDice: boolean;
  isCritScaled: boolean;
  diceFormulaPart: string;
  normalizedFormula: string;
  flatBonus: number;
  minDiceSum: number;
  avgDiceSum: number;
  maxDiceSum: number;
  minTotal: number;
  avgTotal: number;
  maxTotal: number;
}

export interface DiceRollValidationResult {
  valid: boolean;
  diceSum?: number;
  total?: number;
  error?: string;
}

export interface RolledDiceExpression {
  rolls: number[];
  flatBonus: number;
  total: number;
  formula: string;
}

export interface SpellcastingContext {
  abilityKey: AbilityKey;
  abilityMod: number;
  attackBonus: number;
  saveDc: number;
}

export interface SpellRollSpec {
  tabletopKind: TabletopRollKind;
  category: RollCategory;
  hasAttackRoll: boolean;
  hasAbilityCheck: boolean;
  spellAttackBonus: number;
  spellAbilityMod: number;
  saveDc: number;
  saveDcLabel?: string;
  damageFormula?: string;
  damageTypeLabel?: string;
  damageLabel: string;
  extraNotes: string[];
}

let rollSequence = 0;

export function createRollId(prefix = 'roll'): string {
  rollSequence += 1;
  return `${prefix}-${Date.now()}-${rollSequence}`;
}

function buildParsedDiceStats(
  terms: ParsedDiceTerm[],
  flatBonus: number
): ParsedDiceExpression {
  if (terms.length === 0) {
    const safeFlat = Math.max(0, flatBonus);
    return {
      terms: [],
      flatBonus: safeFlat,
      diceFormulaPart: '',
      normalizedFormula: String(safeFlat),
      minDiceSum: 0,
      avgDiceSum: 0,
      maxDiceSum: 0,
      minTotal: safeFlat,
      avgTotal: safeFlat,
      maxTotal: safeFlat
    };
  }

  const dicePart = terms.map(t => `${t.count}d${t.sides}`).join(' + ');
  const normalizedFormula =
    flatBonus > 0
      ? `${dicePart} + ${flatBonus}`
      : flatBonus < 0
        ? `${dicePart} - ${Math.abs(flatBonus)}`
        : dicePart;

  const minDiceSum = terms.reduce((acc, t) => acc + t.count, 0);
  const avgDiceRaw = terms.reduce((acc, t) => acc + t.count * ((t.sides + 1) / 2), 0);
  const maxDiceSum = terms.reduce((acc, t) => acc + t.count * t.sides, 0);

  return {
    terms,
    flatBonus,
    diceFormulaPart: dicePart,
    normalizedFormula,
    minDiceSum,
    avgDiceSum: Math.floor(avgDiceRaw),
    maxDiceSum,
    minTotal: Math.max(0, minDiceSum + flatBonus),
    avgTotal: Math.max(0, Math.floor(avgDiceRaw + flatBonus)),
    maxTotal: Math.max(0, maxDiceSum + flatBonus)
  };
}

/**
 * Parsea una expresión de dados D&D (ej. "1d8+4", "1d6-1", "1d6+-1", "3d4 + 3", "2d8 + 4d6", "5").
 * Tolera texto descriptivo posterior (ej. "1d6-1 contundente", "8d6 de daño de fuego").
 */
export function parseDiceExpression(rawFormula: string): ParsedDiceExpression | null {
  if (!rawFormula || typeof rawFormula !== 'string') return null;

  // Normalizar patrones como "+-1" -> "-1" o "+ -1" -> "- 1"
  const cleaned = rawFormula
    .replace(/\+\s*-/g, '-')
    .replace(/-\s*\+/g, '-')
    .trim();

  // Extraer todos los términos XdY (soportando suma de múltiples dados como 2d8 + 4d6)
  const diceRegex = /(\d+)\s*d\s*(\d+)/gi;
  const terms: ParsedDiceTerm[] = [];
  let match: RegExpExecArray | null;
  let lastMatchedIndex = 0;

  while ((match = diceRegex.exec(cleaned)) !== null) {
    const count = parseInt(match[1], 10);
    const sides = parseInt(match[2], 10);
    if (count > 0 && sides > 0) {
      terms.push({ count, sides });
      lastMatchedIndex = diceRegex.lastIndex;
    }
  }

  if (terms.length === 0) {
    // ¿Es un valor plano numérico (ej. "1", "4 contundente")?
    const flatMatch = cleaned.match(/^([+-]?\d+)\b/);
    if (!flatMatch) return null;
    const flatVal = parseInt(flatMatch[1], 10);
    return buildParsedDiceStats([], flatVal);
  }

  // Buscar un modificador numérico plano justo después del último dado (ej. "+ 4", "-1", "+3")
  const trailing = cleaned.slice(lastMatchedIndex);
  const bonusMatch = trailing.match(/^\s*([+-])\s*(\d+)\b/);
  let flatBonus = 0;
  if (bonusMatch) {
    const sign = bonusMatch[1] === '-' ? -1 : 1;
    flatBonus = sign * parseInt(bonusMatch[2], 10);
  }

  return buildParsedDiceStats(terms, flatBonus);
}

/**
 * Duplica los dados (manteniendo constante el modificador plano) cuando hay Impacto Crítico.
 */
export function scaleParsedDiceForCrit(
  parsed: ParsedDiceExpression,
  isCrit: boolean
): ParsedDiceExpression {
  if (!isCrit || parsed.terms.length === 0) return parsed;
  const doubledTerms = parsed.terms.map(t => ({ ...t, count: t.count * 2 }));
  return buildParsedDiceStats(doubledTerms, parsed.flatBonus);
}

/**
 * Combina la fórmula base con fórmulas de daño extra opcionales y aplica duplicación de dados si hay crítico.
 */
export function combineDamageExpressions(
  baseFormula?: string,
  extraFormulas?: string[],
  isCrit = false
): DiceBounds | null {
  if (!baseFormula) return null;
  const base = parseDiceExpression(baseFormula);
  if (!base) return null;

  const terms: ParsedDiceTerm[] = [...base.terms];
  let flatBonus = base.flatBonus;

  if (extraFormulas && extraFormulas.length > 0) {
    for (const extra of extraFormulas) {
      const parsedEx = parseDiceExpression(extra);
      if (parsedEx) {
        terms.push(...parsedEx.terms);
        flatBonus += parsedEx.flatBonus;
      }
    }
  }

  const combined = buildParsedDiceStats(terms, flatBonus);
  const scaled = scaleParsedDiceForCrit(combined, isCrit);

  return {
    terms: scaled.terms,
    hasDice: scaled.terms.length > 0,
    isCritScaled: isCrit && scaled.terms.length > 0,
    diceFormulaPart: scaled.diceFormulaPart,
    normalizedFormula: scaled.normalizedFormula,
    flatBonus: scaled.flatBonus,
    minDiceSum: scaled.minDiceSum,
    avgDiceSum: scaled.avgDiceSum,
    maxDiceSum: scaled.maxDiceSum,
    minTotal: scaled.minTotal,
    avgTotal: scaled.avgTotal,
    maxTotal: scaled.maxTotal
  };
}

/**
 * Valida estrictamente que la suma de dados ingresada en mesa pertenezca al rango matemático posible.
 */
export function validateTabletopDiceInput(
  rawDiceInput: string,
  bounds: DiceBounds | null,
  optional: boolean
): DiceRollValidationResult {
  if (!bounds) {
    return optional
      ? { valid: true }
      : { valid: false, error: 'Fórmula de tirada no válida.' };
  }

  const trimmed = rawDiceInput.trim();
  if (trimmed === '') {
    if (optional) {
      return { valid: true, diceSum: undefined, total: undefined };
    }
    return {
      valid: false,
      error: bounds.hasDice
        ? `Selecciona o ingresa lo obtenido en ${bounds.diceFormulaPart} (entre ${bounds.minDiceSum} y ${bounds.maxDiceSum}).`
        : `Confirma el valor fijo (${bounds.flatBonus}).`
    };
  }

  if (!/^-?\d+$/.test(trimmed)) {
    return {
      valid: false,
      error: 'Introduce únicamente un número entero válido.'
    };
  }

  const val = Number(trimmed);

  if (!bounds.hasDice) {
    if (val !== bounds.flatBonus) {
      return {
        valid: false,
        error: `Esta acción tiene daño fijo exacto de ${bounds.flatBonus} (no admite otros valores).`
      };
    }
    return { valid: true, diceSum: 0, total: bounds.flatBonus };
  }

  if (val < bounds.minDiceSum || val > bounds.maxDiceSum) {
    const totalHint =
      bounds.flatBonus !== 0 ? ` (total entre ${bounds.minTotal} y ${bounds.maxTotal})` : '';
    return {
      valid: false,
      error: `Valor fuera de rango: con ${bounds.diceFormulaPart} los dados deben sumar entre ${bounds.minDiceSum} y ${bounds.maxDiceSum}${totalHint}.`
    };
  }

  return {
    valid: true,
    diceSum: val,
    total: Math.max(0, val + bounds.flatBonus)
  };
}

/**
 * Valida estrictamente un valor de d20 ingresado manualmente (1..20).
 */
export function validateTabletopD20Input(rawInput: string): {
  valid: boolean;
  d20?: number;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed || !/^-?\d+$/.test(trimmed)) {
    return {
      valid: false,
      error: 'Introduce un número entero entre 1 y 20 para el dado d20.'
    };
  }
  const val = Number(trimmed);
  if (val < 1 || val > 20) {
    return {
      valid: false,
      error: 'Un dado d20 solo admite valores enteros entre 1 y 20.'
    };
  }
  return { valid: true, d20: val };
}

/**
 * Tira una expresión parseada de dados. Delega en `rollDiceGroup` de `@segadores/dnd-core`
 * para todos los dados estándar de D&D (d4..d100) dentro del límite permitido.
 */
export function rollParsedDiceExpression(
  parsed: ParsedDiceExpression,
  rng: () => number = Math.random,
  clampMinZero = true
): RolledDiceExpression {
  const allRolls: number[] = [];

  for (const term of parsed.terms) {
    const isStandardDie = (ALLOWED_DIE_SIDES as readonly number[]).includes(term.sides);
    if (isStandardDie && term.count <= MAX_DICE_PER_ROLL) {
      const group = rollDiceGroup(term.count, term.sides, 0, rng);
      allRolls.push(...group.rolls);
    } else {
      const safeCount = Math.min(MAX_DICE_PER_ROLL, Math.max(1, term.count));
      for (let i = 0; i < safeCount; i++) {
        allRolls.push(Math.floor(rng() * term.sides) + 1);
      }
    }
  }

  const diceSum = allRolls.reduce((acc, r) => acc + r, 0);
  const rawTotal = diceSum + parsed.flatBonus;
  const total = clampMinZero ? Math.max(0, rawTotal) : rawTotal;

  return {
    rolls: allRolls,
    flatBonus: parsed.flatBonus,
    total,
    formula: parsed.normalizedFormula
  };
}

function normalizeAbilityKeyFromLabel(label?: string | null): AbilityKey | null {
  if (!label) return null;
  const norm = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (norm.includes('int')) return 'int';
  if (norm.includes('sab') || norm.includes('wis')) return 'wis';
  if (norm.includes('car') || norm.includes('cha')) return 'cha';
  if (norm.includes('des') || norm.includes('dex')) return 'dex';
  if (norm.includes('con')) return 'con';
  if (norm.includes('fue') || norm.includes('str')) return 'str';
  return null;
}

/**
 * Resuelve el modificador de aptitud mágica, bonificador de ataque de conjuro y CD de salvación
 * efectivos del personaje (aplicando Agotamiento 5.5e exactamente una vez).
 */
export function resolveCharacterSpellcastingContext(
  character: Character,
  spell?: CanonicalSpellData
): SpellcastingContext {
  const exhaustion = Math.max(0, Math.min(6, character.exhaustion ?? 0));
  const exhaustionPenalty = exhaustion * 2;
  const pb = character.proficiency_bonus || 2;
  const stats = character.spellcasting_stats || [];

  // Intentar emparejar la clase del conjuro con una entrada de spellcasting_stats (soporte multiclase)
  let matchedStat = stats[0];
  if (spell && spell.classes.length > 0 && stats.length > 1) {
    const spellClassesLower = spell.classes.map(c => c.toLowerCase());
    const exact = stats.find(st =>
      spellClassesLower.some(sc => st.source.toLowerCase().includes(sc))
    );
    if (exact) {
      matchedStat = exact;
    }
  }

  const abilityKey =
    normalizeAbilityKeyFromLabel(matchedStat?.ability_en || matchedStat?.ability) ||
    normalizeAbilityKeyFromLabel(character.spellcasting_ability) ||
    'int';

  const abilityScore = character.ability_scores?.[abilityKey] ?? 10;
  const rawAbilityMod = calculateAbilityModifier(abilityScore);

  const baseAttack =
    matchedStat?.attack_bonus ??
    character.spell_attack_bonus ??
    calculateSpellAttackBonus(rawAbilityMod, pb, false, 0);

  const baseSaveDc =
    matchedStat?.save_dc ??
    character.spell_save_dc ??
    calculateSpellSaveDC(rawAbilityMod, pb, false, 0);

  return {
    abilityKey,
    abilityMod: rawAbilityMod,
    attackBonus: baseAttack - exhaustionPenalty,
    saveDc: baseSaveDc - exhaustionPenalty
  };
}

/**
 * Analiza un conjuro canónico y determina exactamente qué tipo de tirada requiere
 * (Ataque+Daño, Solo Daño/Curación/Efecto, Prueba de Característica D20 o Utilitario sin tirada).
 */
export function buildSpellRollSpec(
  spell: CanonicalSpellData,
  character: Character
): SpellRollSpec {
  const ctx = resolveCharacterSpellcastingContext(character, spell);
  const attackOrSave = spell.attackOrSave || '';
  const summary = spell.effectSummary || '';
  const summaryLower = summary.toLowerCase();

  const isSpellAttack = /ataque(?:s)? de conjuro/i.test(attackOrSave);
  const isSaveSpell = !isSpellAttack && /salvaci[oó]n de/i.test(attackOrSave);
  const isAbilityCheckSpell = /prueba de caracter[ií]stica/i.test(attackOrSave);

  // Detectar etiqueta de daño / curación / PG temporales
  const isTempHp = summaryLower.includes('temporales');
  const isHealing =
    !isTempHp &&
    (summaryLower.includes('restaura') ||
      spell.name.toLowerCase().includes('curar') ||
      spell.name.toLowerCase().includes('curación') ||
      spell.name.toLowerCase().includes('vitalidad'));
  const isSleepPool = spell.name.toLowerCase() === 'dormir';
  const isBuffDie =
    spell.name.toLowerCase() === 'guía' || spell.name.toLowerCase() === 'bendición';

  const damageLabel = isTempHp
    ? 'PG Temporales'
    : isHealing
      ? 'Curación'
      : isSleepPool
        ? 'PG Dormidos'
        : isBuffDie
          ? 'Dado de Bono'
          : 'Daño';

  // Extraer expresión de dados prioritaria:
  // 1) Si incluye "(total XdY+Z)" (ej. Proyectil mágico: "1d4+1 ... (total 3d4+3)"), usar el total.
  const totalExprMatch = summary.match(/total\s+(\d+\s*d\s*\d+(?:\s*[+-]\s*\d+)?)/i);
  // 2) Detectar suma simultánea explícita de dos dados distintos (ej. Tormenta de hielo: "2d8 contundente + 4d6 de frío")
  const multiDiceMatch =
    !summaryLower.includes('explosión') &&
    !summaryLower.includes('siguiente turno') &&
    !summaryLower.includes('nivel superior')
      ? summary.match(/(\d+\s*d\s*\d+)\s+[a-záéíóúñ]+\s*\+\s*(\d+\s*d\s*\d+)/i)
      : null;
  // 3) Detectar dado base + modificador numérico (ej. "1d4 + 4") o "+ Modificador de Característica / Mod. SAB"
  const singleDicePlusModMatch = summary.match(
    /(\d+\s*d\s*\d+(?:\s*[+-]\s*\d+)?)/i
  );

  let rawDiceExpr: string | undefined;
  if (totalExprMatch) {
    rawDiceExpr = totalExprMatch[1];
  } else if (multiDiceMatch && !summaryLower.includes('explosión')) {
    rawDiceExpr = `${multiDiceMatch[1]} + ${multiDiceMatch[2]}`;
  } else if (singleDicePlusModMatch) {
    rawDiceExpr = singleDicePlusModMatch[1];
    const usesSpellMod = /modificador de caracter[ií]stica|mod\.\s*(?:sab|int|car|aptitud)/i.test(
      summary
    );
    if (usesSpellMod && !/[+-]\s*\d+/.test(rawDiceExpr)) {
      rawDiceExpr = `${rawDiceExpr} ${formatModifier(ctx.abilityMod)}`;
    }
  }

  // Extraer tipo de daño si existe ("de daño de fuego", "dardos de fuerza", "2d8 contundente", etc.)
  const dmgTypeMatch = summary.match(
    /(?:de daño (?:de )?|dardos de )([a-záéíóúñ]+)|(\d+d\d+)\s+(perforante|cortante|contundente|radiante|necrótico|fuego|frío|eléctrico|ácido|veneno|trueno|fuerza|psíquico)/i
  );
  const damageTypeLabel = dmgTypeMatch ? (dmgTypeMatch[1] || dmgTypeMatch[3]) : undefined;

  const parsedDice = rawDiceExpr ? parseDiceExpression(rawDiceExpr) : null;
  const formattedDamageFormula = parsedDice
    ? damageTypeLabel
      ? `${parsedDice.normalizedFormula} ${damageTypeLabel}`
      : isTempHp
        ? `${parsedDice.normalizedFormula} PG temp.`
        : isHealing
          ? `${parsedDice.normalizedFormula} PG`
          : parsedDice.normalizedFormula
    : undefined;

  const saveDcLabel = isSaveSpell
    ? `${attackOrSave} · CD ${ctx.saveDc}`
    : isAbilityCheckSpell
      ? `${attackOrSave}`
      : attackOrSave || undefined;

  const extraNotes: string[] = [];
  if (spell.name.toLowerCase() === 'cuchillo de hielo') {
    extraNotes.push('Explosión adicional: 2d6 frío en área (Salvación DES CD ' + ctx.saveDc + ')');
  } else if (spell.name.toLowerCase() === 'flecha ácida de melf') {
    extraNotes.push('+ 2d4 de ácido al final del siguiente turno del objetivo');
  } else if (spell.name.toLowerCase() === 'rayo abrasador') {
    extraNotes.push('Dispara 3 rayos independientes (2d6 fuego cada uno)');
  } else if (spell.name.toLowerCase() === 'tocar a los muertos') {
    extraNotes.push('Usa 2d12 en lugar de 2d8 si al objetivo le faltan PG');
  }

  if (isSpellAttack) {
    return {
      tabletopKind: formattedDamageFormula ? 'attack_damage' : 'd20_check',
      category: 'attack',
      hasAttackRoll: true,
      hasAbilityCheck: false,
      spellAttackBonus: ctx.attackBonus,
      spellAbilityMod: ctx.abilityMod,
      saveDc: ctx.saveDc,
      saveDcLabel: attackOrSave.includes('Salvación') ? `${attackOrSave} (CD ${ctx.saveDc})` : undefined,
      damageFormula: formattedDamageFormula,
      damageTypeLabel,
      damageLabel,
      extraNotes
    };
  }

  if (isAbilityCheckSpell) {
    return {
      tabletopKind: 'd20_check',
      category: 'check',
      hasAttackRoll: false,
      hasAbilityCheck: true,
      spellAttackBonus: ctx.attackBonus,
      spellAbilityMod: ctx.abilityMod,
      saveDc: ctx.saveDc,
      saveDcLabel,
      damageLabel,
      extraNotes: ['Solo requiere tirada si el conjuro objetivo es de Nivel 4 o superior']
    };
  }

  if (formattedDamageFormula) {
    return {
      tabletopKind: 'damage_or_effect',
      category: isHealing || isTempHp ? 'healing' : isBuffDie ? 'check' : 'damage',
      hasAttackRoll: false,
      hasAbilityCheck: false,
      spellAttackBonus: ctx.attackBonus,
      spellAbilityMod: ctx.abilityMod,
      saveDc: ctx.saveDc,
      saveDcLabel,
      damageFormula: formattedDamageFormula,
      damageTypeLabel,
      damageLabel,
      extraNotes
    };
  }

  return {
    tabletopKind: 'utility_action',
    category: 'utility',
    hasAttackRoll: false,
    hasAbilityCheck: false,
    spellAttackBonus: ctx.attackBonus,
    spellAbilityMod: ctx.abilityMod,
    saveDc: ctx.saveDc,
    saveDcLabel,
    damageLabel: 'Efecto',
    extraNotes
  };
}

function extractDamageTypeSuffix(rawFormula: string): string {
  const cleaned = rawFormula
    .replace(/\+\s*-/g, '-')
    .replace(/-\s*\+/g, '-')
    .trim();
  const stripped = cleaned
    .replace(/^(?:\d+\s*d\s*\d+(?:\s*[+-]\s*\d+\s*d\s*\d+)*)(?:\s*[+-]\s*\d+)?/i, '')
    .trim();
  return stripped;
}

/**
 * Ejecuta una tirada digital de arma o ataque desarmado.
 * En Crítico Natural (d20 === 20), duplica los dados tanto del daño base como del daño extra activo,
 * manteniendo constante el modificador plano y detallando el desglose por tipo de daño.
 */
export function executeDigitalWeaponRoll(input: {
  sourceId: string;
  title: string;
  subtitle?: string;
  attackBonus: number;
  damageFormula: string;
  extraDamage?: Array<{ dice: string; type: string }>;
  rng?: () => number;
}): RollResultEntry {
  const rng = input.rng ?? Math.random;
  const d20 = Math.floor(rng() * 20) + 1;
  const total = d20 + input.attackBonus;
  const isCrit = d20 === 20;
  const isFumble = d20 === 1;

  const parsedDmg = parseDiceExpression(input.damageFormula);
  const scaledDmg = parsedDmg ? scaleParsedDiceForCrit(parsedDmg, isCrit) : null;
  const rolledDmg = scaledDmg ? rollParsedDiceExpression(scaledDmg, rng, true) : null;
  const dmgTypeSuffix = extractDamageTypeSuffix(input.damageFormula);
  const effectiveDamageFormula =
    isCrit && scaledDmg
      ? dmgTypeSuffix
        ? `${scaledDmg.normalizedFormula} ${dmgTypeSuffix}`
        : scaledDmg.normalizedFormula
      : input.damageFormula;

  const extraDamageBreakdown: RolledExtraDamageEntry[] = [];
  const extraNotes: string[] = [];

  (input.extraDamage || []).forEach((ex, idx) => {
    const parsedExtra = parseDiceExpression(ex.dice);
    if (!parsedExtra) {
      extraNotes.push(`+ ${ex.dice} ${ex.type}`);
      return;
    }
    const scaledExtra = scaleParsedDiceForCrit(parsedExtra, isCrit);
    const rolledExtra = rollParsedDiceExpression(scaledExtra, rng, true);
    extraDamageBreakdown.push({
      id: `extra-${idx}-${ex.type}`,
      label: ex.type,
      formula: scaledExtra.normalizedFormula,
      rolls: rolledExtra.rolls,
      diceSum: rolledExtra.rolls.reduce((acc, r) => acc + r, 0),
      total: rolledExtra.total
    });
    extraNotes.push(
      `+ ${rolledExtra.total} ${ex.type} (${scaledExtra.normalizedFormula}: [${rolledExtra.rolls.join(', ')}])`
    );
  });

  return {
    id: createRollId('wpn-dig'),
    sourceId: input.sourceId,
    title: input.title,
    subtitle: input.subtitle,
    mode: 'digital',
    category: 'attack',
    timestamp: Date.now(),
    d20,
    diceFormula: '1d20',
    modifier: input.attackBonus,
    total,
    damageFormula: effectiveDamageFormula,
    damageDiceRolls: rolledDmg?.rolls,
    damageTotal: rolledDmg?.total,
    damageLabel: 'Daño',
    extraDamageNotes: extraNotes.length > 0 ? extraNotes : undefined,
    extraDamageBreakdown: extraDamageBreakdown.length > 0 ? extraDamageBreakdown : undefined,
    isCrit,
    isFumble,
    details: isCrit
      ? '¡Impacto Crítico Natural Digital! (Dados de daño duplicados ×2)'
      : isFumble
        ? '¡Pifia Natural Digital!'
        : undefined
  };
}

/**
 * Ejecuta una tirada digital rápida de una fórmula de dados libre (ej. efecto recurrente 1d4 fuego o duración 1d4 turnos).
 */
export function executeDigitalFormulaRoll(input: {
  sourceId: string;
  title: string;
  subtitle?: string;
  formula: string;
  category?: RollCategory;
  damageLabel?: string;
  details?: string;
  rng?: () => number;
}): RollResultEntry {
  const rng = input.rng ?? Math.random;
  const parsed = parseDiceExpression(input.formula);
  const rolled = parsed ? rollParsedDiceExpression(parsed, rng, true) : null;
  const typeSuffix = extractDamageTypeSuffix(input.formula);

  return {
    id: createRollId('frm-dig'),
    sourceId: input.sourceId,
    title: input.title,
    subtitle: input.subtitle,
    mode: 'digital',
    category: input.category ?? 'damage',
    timestamp: Date.now(),
    diceRolls: rolled?.rolls,
    diceFormula: parsed?.normalizedFormula ?? input.formula,
    modifier: rolled && rolled.flatBonus !== 0 ? rolled.flatBonus : undefined,
    total: rolled?.total,
    damageFormula: input.formula,
    damageDiceRolls: rolled?.rolls,
    damageTotal: rolled?.total,
    damageLabel: input.damageLabel ?? (typeSuffix || 'Resultado'),
    details: input.details
  };
}

/**
 * Construye el resultado estructurado tras registrar un ataque con arma en mesa.
 */
export function buildTabletopWeaponResult(input: {
  sourceId: string;
  title: string;
  subtitle?: string;
  attackBonus: number;
  damageFormula: string;
  effectiveDamageFormula?: string;
  d20: number;
  damageDiceSum?: number;
  damageTotal?: number;
  extraDamage?: Array<{ dice: string; type: string }>;
  extraDamageResults?: RolledExtraDamageEntry[];
}): RollResultEntry {
  const clampedD20 = Math.max(1, Math.min(20, Math.round(input.d20)));
  const total = clampedD20 + input.attackBonus;
  const isCrit = clampedD20 === 20;
  const isFumble = clampedD20 === 1;

  const resolvedFormula = input.effectiveDamageFormula || input.damageFormula;
  const hasStructuredExtras = Boolean(input.extraDamageResults && input.extraDamageResults.length > 0);
  const extraNotes = hasStructuredExtras
    ? input.extraDamageResults!.map(
        ex =>
          `+ ${ex.total} ${ex.label} (${ex.formula}${ex.diceSum !== undefined ? `: ${ex.diceSum}` : ''})`
      )
    : input.extraDamage && input.extraDamage.length > 0
      ? input.extraDamage.map(e => `+ ${e.dice} ${e.type}`)
      : undefined;

  return {
    id: createRollId('wpn-tbl'),
    sourceId: input.sourceId,
    title: input.title,
    subtitle: input.subtitle,
    mode: 'tabletop',
    category: 'attack',
    timestamp: Date.now(),
    d20: clampedD20,
    diceFormula: '1d20',
    modifier: input.attackBonus,
    total,
    damageFormula: resolvedFormula,
    damageDiceSum: input.damageDiceSum,
    damageTotal: input.damageTotal,
    damageLabel: 'Daño',
    extraDamageNotes: extraNotes,
    extraDamageBreakdown: hasStructuredExtras ? input.extraDamageResults : undefined,
    isCrit,
    isFumble,
    details: isCrit
      ? '¡Impacto Crítico Natural en Mesa! (Dados de daño duplicados)'
      : isFumble
        ? '¡Pifia / Fallo Crítico Natural!'
        : undefined
  };
}

/**
 * Ejecuta un conjuro en modo digital respetando su clasificación real
 * (Ataque+Daño vs Solo Daño/Curación con Salvación/Auto-impacto vs Prueba D20 vs Utilitario).
 */
export function executeDigitalSpellRoll(
  spell: CanonicalSpellData,
  character: Character,
  slotInfo: string,
  rng: () => number = Math.random
): RollResultEntry {
  const spec = buildSpellRollSpec(spell, character);
  const parsedDmg = spec.damageFormula ? parseDiceExpression(spec.damageFormula) : null;

  // Caso 1: Ataque de conjuro (1d20 primero + daño después)
  if (spec.hasAttackRoll) {
    const d20 = Math.floor(rng() * 20) + 1;
    const rolledDmg = parsedDmg ? rollParsedDiceExpression(parsedDmg, rng, true) : null;
    const total = d20 + spec.spellAttackBonus;
    const isCrit = d20 === 20;
    const isFumble = d20 === 1;

    return {
      id: createRollId('spl-dig'),
      sourceId: `spell-${spell.slug}`,
      title: `Conjuro: ${spell.name}`,
      subtitle: `${spell.school} · ${spell.range}`,
      mode: 'digital',
      category: 'attack',
      timestamp: Date.now(),
      d20,
      diceFormula: '1d20',
      modifier: spec.spellAttackBonus,
      total,
      damageFormula: spec.damageFormula,
      damageDiceRolls: rolledDmg?.rolls,
      damageTotal: rolledDmg?.total,
      damageLabel: spec.damageLabel,
      saveDcLabel: spec.saveDcLabel,
      slotInfo,
      extraDamageNotes: spec.extraNotes.length > 0 ? spec.extraNotes : undefined,
      isCrit,
      isFumble,
      details: isCrit
        ? '¡Crítico Mágico Natural! (Duplica los dados de daño)'
        : isFumble
          ? '¡Pifia Mágica Natural!'
          : spell.effectSummary
    };
  }

  // Caso 2: Prueba de característica mágica (ej. Contrahechizo / Disipar magia)
  if (spec.hasAbilityCheck) {
    const d20 = Math.floor(rng() * 20) + 1;
    const total = d20 + spec.spellAbilityMod;
    return {
      id: createRollId('spl-chk'),
      sourceId: `spell-${spell.slug}`,
      title: `Conjuro: ${spell.name}`,
      subtitle: `${spell.school} · ${spell.range}`,
      mode: 'digital',
      category: 'check',
      timestamp: Date.now(),
      d20,
      diceFormula: '1d20',
      modifier: spec.spellAbilityMod,
      total,
      saveDcLabel: spec.saveDcLabel,
      slotInfo,
      extraDamageNotes: spec.extraNotes.length > 0 ? spec.extraNotes : undefined,
      isCrit: d20 === 20,
      isFumble: d20 === 1,
      details: spell.effectSummary
    };
  }

  // Caso 3: Solo daño / curación / efecto (Bola de fuego, Proyectil mágico, Falsa vida, Curar heridas)
  const rolledDmg = parsedDmg ? rollParsedDiceExpression(parsedDmg, rng, true) : null;
  if (rolledDmg && spec.damageFormula) {
    return {
      id: createRollId('spl-eff'),
      sourceId: `spell-${spell.slug}`,
      title: `Conjuro: ${spell.name}`,
      subtitle: `${spell.school} · ${spell.range}`,
      mode: 'digital',
      category: spec.category,
      timestamp: Date.now(),
      diceRolls: rolledDmg.rolls,
      diceFormula: parsedDmg?.normalizedFormula,
      modifier: rolledDmg.flatBonus !== 0 ? rolledDmg.flatBonus : undefined,
      total: rolledDmg.total,
      damageFormula: spec.damageFormula,
      damageDiceRolls: rolledDmg.rolls,
      damageTotal: rolledDmg.total,
      damageLabel: spec.damageLabel,
      saveDcLabel: spec.saveDcLabel,
      slotInfo,
      extraDamageNotes: spec.extraNotes.length > 0 ? spec.extraNotes : undefined,
      details: spell.effectSummary
    };
  }

  // Caso 4: Utilitario / Defensivo sin tirada de dados (Armadura de mago, Escudo, Paso brumoso)
  return {
    id: createRollId('spl-utl'),
    sourceId: `spell-${spell.slug}`,
    title: `Conjuro: ${spell.name}`,
    subtitle: `${spell.school} · ${spell.range}`,
    mode: 'digital',
    category: 'utility',
    timestamp: Date.now(),
    saveDcLabel: spec.saveDcLabel,
    slotInfo,
    outcomeLabel: 'Conjuro lanzado',
    details: spell.effectSummary
  };
}

/**
 * Construye el resultado de un conjuro lanzado en mesa física.
 */
export function buildTabletopSpellResult(input: {
  spell: CanonicalSpellData;
  spec: SpellRollSpec;
  slotInfo: string;
  d20?: number;
  damageDiceSum?: number;
  damageTotal?: number;
  effectiveDamageFormula?: string;
  notes?: string;
}): RollResultEntry {
  const { spell, spec, slotInfo, d20, damageDiceSum, damageTotal, effectiveDamageFormula, notes } = input;
  const sourceId = `spell-${spell.slug}`;
  const resolvedFormula = effectiveDamageFormula || spec.damageFormula;

  if (spec.hasAttackRoll && d20 !== undefined) {
    const clampedD20 = Math.max(1, Math.min(20, Math.round(d20)));
    return {
      id: createRollId('spl-tbl-atk'),
      sourceId,
      title: `Conjuro: ${spell.name}`,
      subtitle: `${spell.school} · ${spell.range}`,
      mode: 'tabletop',
      category: 'attack',
      timestamp: Date.now(),
      d20: clampedD20,
      diceFormula: '1d20',
      modifier: spec.spellAttackBonus,
      total: clampedD20 + spec.spellAttackBonus,
      damageFormula: resolvedFormula,
      damageDiceSum,
      damageTotal,
      damageLabel: spec.damageLabel,
      saveDcLabel: spec.saveDcLabel,
      slotInfo,
      isCrit: clampedD20 === 20,
      isFumble: clampedD20 === 1,
      details: notes || spell.effectSummary
    };
  }

  if (spec.hasAbilityCheck && d20 !== undefined) {
    const clampedD20 = Math.max(1, Math.min(20, Math.round(d20)));
    return {
      id: createRollId('spl-tbl-chk'),
      sourceId,
      title: `Conjuro: ${spell.name}`,
      subtitle: `${spell.school} · ${spell.range}`,
      mode: 'tabletop',
      category: 'check',
      timestamp: Date.now(),
      d20: clampedD20,
      diceFormula: '1d20',
      modifier: spec.spellAbilityMod,
      total: clampedD20 + spec.spellAbilityMod,
      saveDcLabel: spec.saveDcLabel,
      slotInfo,
      isCrit: clampedD20 === 20,
      isFumble: clampedD20 === 1,
      details: notes || spell.effectSummary
    };
  }

  if (spec.tabletopKind === 'damage_or_effect') {
    return {
      id: createRollId('spl-tbl-dmg'),
      sourceId,
      title: `Conjuro: ${spell.name}`,
      subtitle: `${spell.school} · ${spell.range}`,
      mode: 'tabletop',
      category: spec.category,
      timestamp: Date.now(),
      total: damageTotal,
      damageFormula: resolvedFormula,
      damageDiceSum,
      damageTotal,
      damageLabel: spec.damageLabel,
      saveDcLabel: spec.saveDcLabel,
      slotInfo,
      outcomeLabel:
        damageTotal !== undefined
          ? `${spec.damageLabel}: ${damageTotal}`
          : 'Lanzado en mesa',
      details: notes || spell.effectSummary
    };
  }

  return {
    id: createRollId('spl-tbl-utl'),
    sourceId,
    title: `Conjuro: ${spell.name}`,
    subtitle: `${spell.school} · ${spell.range}`,
    mode: 'tabletop',
    category: 'utility',
    timestamp: Date.now(),
    saveDcLabel: spec.saveDcLabel,
    slotInfo,
    outcomeLabel: 'Lanzado en mesa',
    details: notes ? `${notes} · ${spell.effectSummary}` : spell.effectSummary
  };
}

/**
 * Ejecuta una tirada pura de d20 (Iniciativa, Pruebas de Característica, Habilidades, Salvaciones).
 */
export function executeDigitalD20Roll(input: {
  sourceId: string;
  title: string;
  subtitle?: string;
  category: 'check' | 'save' | 'injury_table';
  modifier?: number;
  rawD20Only?: boolean;
  showCritBadges?: boolean;
  details?: string;
  rng?: () => number;
}): RollResultEntry {
  const rng = input.rng ?? Math.random;
  const d20 = Math.floor(rng() * 20) + 1;
  const mod = input.rawD20Only ? 0 : (input.modifier ?? 0);
  const total = d20 + mod;

  return {
    id: createRollId('d20-dig'),
    sourceId: input.sourceId,
    title: input.title,
    subtitle: input.subtitle,
    mode: 'digital',
    category: input.category,
    timestamp: Date.now(),
    d20,
    diceFormula: '1d20',
    modifier: input.rawD20Only ? undefined : mod,
    total,
    isCrit: input.showCritBadges !== false && d20 === 20,
    isFumble: input.showCritBadges !== false && d20 === 1,
    details: input.details
  };
}

export function buildTabletopD20Result(input: {
  sourceId: string;
  title: string;
  subtitle?: string;
  category: 'check' | 'save' | 'injury_table';
  d20: number;
  modifier?: number;
  rawD20Only?: boolean;
  showCritBadges?: boolean;
  outcomeLabel?: string;
  details?: string;
}): RollResultEntry {
  const clamped = Math.max(1, Math.min(20, Math.round(input.d20)));
  const mod = input.rawD20Only ? 0 : (input.modifier ?? 0);
  return {
    id: createRollId('d20-tbl'),
    sourceId: input.sourceId,
    title: input.title,
    subtitle: input.subtitle,
    mode: 'tabletop',
    category: input.category,
    timestamp: Date.now(),
    d20: clamped,
    diceFormula: '1d20',
    modifier: input.rawD20Only ? undefined : mod,
    total: clamped + mod,
    isCrit: input.showCritBadges !== false && clamped === 20,
    isFumble: input.showCritBadges !== false && clamped === 1,
    outcomeLabel: input.outcomeLabel,
    details: input.details
  };
}

export interface DeathSaveEvaluation {
  nextDeathSaves: DeathSaves;
  outcomeLabel: string;
  tone: 'crit' | 'success' | 'fail' | 'fumble';
  isCrit: boolean;
  isFumble: boolean;
}

/**
 * Evalúa el resultado oficial D&D 5e/5.5e de una Salvación contra la Muerte sobre 1d20.
 */
export function evaluateDeathSaveOutcome(
  current: DeathSaves,
  d20Roll: number
): DeathSaveEvaluation {
  const val = Math.max(1, Math.min(20, Math.round(d20Roll)));
  const successes = Math.min(3, Math.max(0, current.successes || 0));
  const failures = Math.min(3, Math.max(0, current.failures || 0));

  if (val === 1) {
    const nextFails = Math.min(3, failures + 2);
    return {
      nextDeathSaves: { successes, failures: nextFails },
      outcomeLabel: `Pifia (+2 Fallos → ${nextFails}/3)`,
      tone: 'fumble',
      isCrit: false,
      isFumble: true
    };
  }
  if (val <= 9) {
    const nextFails = Math.min(3, failures + 1);
    return {
      nextDeathSaves: { successes, failures: nextFails },
      outcomeLabel: `Fallo (+1 Fallo → ${nextFails}/3)`,
      tone: 'fail',
      isCrit: false,
      isFumble: false
    };
  }
  if (val <= 19) {
    const nextSucc = Math.min(3, successes + 1);
    return {
      nextDeathSaves: { successes: nextSucc, failures },
      outcomeLabel: `Éxito (+1 Éxito → ${nextSucc}/3)`,
      tone: 'success',
      isCrit: false,
      isFumble: false
    };
  }
  return {
    nextDeathSaves: { successes: 3, failures },
    outcomeLabel: '¡Crítico 20 Natural! Estabilizado (3/3)',
    tone: 'crit',
    isCrit: true,
    isFumble: false
  };
}

/**
 * Calcula la curación por Dado de Golpe (mínimo 1 PG según D&D 5e/5.5e).
 */
export function calculateHitDieHealing(
  dieRoll: number,
  dieSides: number,
  conModifier: number,
  currentHp: number,
  maxHp: number
): { clampedRoll: number; healing: number; newHp: number } {
  const clampedRoll = Math.max(1, Math.min(dieSides, Math.round(dieRoll)));
  const healing = Math.max(1, clampedRoll + conModifier);
  const newHp = Math.min(maxHp, currentHp + healing);
  return { clampedRoll, healing, newHp };
}

/**
 * Genera una línea compacta y legible para el badge contextual debajo de cada botón/tarjeta.
 */
export function formatCompactRollSummary(result: RollResultEntry): string {
  if (result.category === 'death_save') {
    return `d20 (${result.d20}) · ${result.outcomeLabel || ''}`.trim();
  }

  if (result.category === 'healing' && result.damageTotal !== undefined) {
    if (result.diceRolls && result.diceRolls.length > 0 && result.modifier !== undefined) {
      return `${result.diceFormula || 'Dado'} (${result.diceRolls.join('+')}) ${formatModifier(result.modifier)} = +${result.damageTotal} ${result.damageLabel || 'PG'}`;
    }
    return `+${result.damageTotal} ${result.damageLabel || 'PG'}${result.outcomeLabel ? ` · ${result.outcomeLabel}` : ''}`;
  }

  if (result.category === 'utility') {
    return result.slotInfo
      ? `${result.outcomeLabel || 'Lanzado'} · ${result.slotInfo}`
      : result.outcomeLabel || 'Lanzado';
  }

  if (result.category === 'injury_table') {
    return `1d20 (${result.d20})${result.outcomeLabel ? ` · ${result.outcomeLabel}` : ''}`;
  }

  if (result.d20 !== undefined && result.total !== undefined) {
    const modPart = result.modifier !== undefined ? ` ${formatModifier(result.modifier)}` : '';
    const base = `d20 (${result.d20})${modPart} = ${result.total}`;
    if (result.damageTotal !== undefined) {
      if (result.extraDamageBreakdown && result.extraDamageBreakdown.length > 0) {
        const extrasSum = result.extraDamageBreakdown.reduce((acc, e) => acc + e.total, 0);
        const extraSummary = result.extraDamageBreakdown
          .map(e => `+${e.total} ${e.label}`)
          .join(' ');
        return `${base} · Daño: ${result.damageTotal} ${extraSummary} (= ${result.damageTotal + extrasSum})`;
      }
      return `${base} · ${result.damageLabel || 'Daño'}: ${result.damageTotal}`;
    }
    if (result.saveDcLabel) {
      return `${base} · ${result.saveDcLabel}`;
    }
    return base;
  }

  if (result.damageTotal !== undefined) {
    const diceBreakdown =
      result.damageDiceRolls && result.damageDiceRolls.length > 1 && result.damageDiceRolls.length <= 4
        ? ` [${result.damageDiceRolls.join('+')}]`
        : '';
    return `${result.damageLabel || 'Total'}: ${result.damageTotal}${diceBreakdown}${result.saveDcLabel ? ` · ${result.saveDcLabel}` : ''}`;
  }

  if (result.total !== undefined) {
    const rollsStr =
      result.diceRolls && result.diceRolls.length > 1
        ? ` [${result.diceRolls.join('+')}]`
        : result.diceRolls && result.diceRolls.length === 1
          ? ` (${result.diceRolls[0]})`
          : '';
    const modStr = result.modifier ? ` ${formatModifier(result.modifier)}` : '';
    return `${result.diceFormula || 'Dados'}${rollsStr}${modStr} = ${result.total}`;
  }

  return result.outcomeLabel || result.title;
}
