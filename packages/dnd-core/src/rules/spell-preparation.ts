import type { Character, MulticlassEntry } from '../types/character.ts';
import { calculateAbilityModifier } from './abilities.ts';
import {
  CANONICAL_SPELLS_CATALOG,
  getSpellsForClass,
  getCanonicalSpellBySlugOrName,
  type CanonicalSpellData
} from '../data/class-spells.ts';

export type SpellcastingModel = 'universal' | 'spellbook' | 'fixed';

export interface ClassSpellPrepInfo {
  className: string;
  subclass?: string;
  casterType: 'prepared' | 'known';
  casterLevel: number;
  keyAbility: 'INT' | 'WIS' | 'CHA' | 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
  abilityModifier: number;
  maxPrepared: number; // Para preparadores (0 si es fijo)
  formulaDescription: string;
  alwaysPreparedSpells: string[];
  canCastRitualsUnprepared: boolean;
}

export interface ClassSpellcastingState extends ClassSpellPrepInfo {
  model: SpellcastingModel;
  classLevel: number;
  maxKnown: number;
  maxCastableSpellLevel: number;
  currentPreparedCount: number;
  currentPreparedSpells: string[];
  currentKnownCount: number;
  currentKnownSpells: string[];
  canPrepareMore: boolean;
  canLearnMore: boolean;
  availableClassSpells: CanonicalSpellData[];
}

export interface SpellPreparationRules {
  isPreparedCaster: boolean;
  primaryPreparationMode: 'prepared' | 'known' | 'hybrid';
  maxPreparedSpells: number; // Total de conjuros preparados en clases preparadoras
  currentPreparedCount: number; // Conjuros preparados que consumen cupo
  alwaysPreparedSpells: string[]; // Conjuros automáticos de subclase/dominio
  cantrips: string[];
  canCastRitualsUnprepared: boolean;
  formulaDescription: string;
  canPrepareMore: boolean;
  classes: ClassSpellcastingState[];
}

function normalize(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Lista canónica de trucos para identificación rápida en preparación de conjuros.
 */
export const CANONICAL_CANTRIPS = new Set([
  'prestidigitacion',
  'agarre electrizante',
  'agarre electrico',
  'rociada venenosa',
  'rayo de escarcha',
  'ilusion menor',
  'luz',
  'mano de mago',
  'reparar',
  'latigo de espinas',
  'piedad con los moribundos',
  'saber druidico',
  'infestacion',
  'guia',
  'fuego sagrado',
  'tocar a los muertos',
  'toque helado',
  'burla danina',
  'descarga sobrenatural',
  'descarga de fuego',
  'salpicadura acida',
  'luces danzantes',
  'amistad',
  'mensaje',
  'guardia de cuchillas',
  'proteccion contra armas blancas',
  'impacto certero',
  'tanido por los muertos',
  'elementalismo',
  'estallido de espadas',
  'filo atronador',
  'filo de llamas verdes'
]);

export function isSpellCantrip(spellName: string): boolean {
  return CANONICAL_CANTRIPS.has(normalize(spellName));
}

/**
 * Determina el modelo canónico de gestión mágica de una clase (D&D 5.5e / Adquisicion_y_Preparacion_de_Conjuros.md):
 * - 'universal': Preparadores Universales con acceso a toda la lista de clase (Clérigo, Druida, Paladín, Artífice).
 * - 'spellbook': Preparador de Grimorio (Mago).
 * - 'fixed': Lanzadores de Repertorio Fijo Conocido (Bardo, Brujo, Hechicero, Explorador, Caballero Eldritch, Embaucador Arcano).
 * - null: Clase no lanzadora (Bárbaro, Guerrero marcial, Monje, Pícaro mundano).
 */
export function getClassSpellcastingModel(className: string, subclass?: string): SpellcastingModel | null {
  const norm = normalize(className);
  const subNorm = normalize(subclass || '');
  const combined = `${norm} ${subNorm}`;

  if (norm.includes('mago') || norm.includes('wizard')) {
    return 'spellbook';
  }
  if (
    norm.includes('clerigo') ||
    norm.includes('cleric') ||
    norm.includes('druida') ||
    norm.includes('druid') ||
    norm.includes('paladin') ||
    norm.includes('paladín') ||
    norm.includes('artifice') ||
    norm.includes('artificiero') ||
    norm.includes('artificer')
  ) {
    return 'universal';
  }
  if (
    norm.includes('bardo') ||
    norm.includes('bard') ||
    norm.includes('brujo') ||
    norm.includes('warlock') ||
    norm.includes('hechicero') ||
    norm.includes('sorcerer') ||
    norm.includes('explorador') ||
    norm.includes('ranger') ||
    combined.includes('embaucador arcano') ||
    combined.includes('arcane trickster') ||
    combined.includes('caballero eldritch') ||
    combined.includes('caballero arcano') ||
    combined.includes('eldritch knight')
  ) {
    return 'fixed';
  }

  return null;
}

/**
 * Obtiene la característica de aptitud mágica para una clase lanzadora:
 * - INT: Mago, Artífice, Caballero Eldritch, Embaucador Arcano.
 * - WIS: Clérigo, Druida, Explorador.
 * - CHA: Bardo, Brujo, Hechicero, Paladín.
 */
export function getKeyAbilityForClass(className: string, subclass?: string): 'INT' | 'WIS' | 'CHA' {
  const norm = normalize(className);
  const subNorm = normalize(subclass || '');
  const combined = `${norm} ${subNorm}`;

  if (
    norm.includes('mago') ||
    norm.includes('artif') ||
    combined.includes('embaucador') ||
    combined.includes('eldritch') ||
    combined.includes('caballero arcano')
  ) {
    return 'INT';
  }
  if (norm.includes('clerigo') || norm.includes('druida') || norm.includes('explorador')) {
    return 'WIS';
  }
  return 'CHA';
}

/**
 * Calcula el nivel máximo de conjuro (1 a 9) que una clase individual puede preparar o aprender,
 * de acuerdo con la Regla A de Multiclase (PHB 2024 / SRD 5.2.1 / Reglas_de_Multiclase.md § 5).
 */
export function getMaxCastableSpellLevel(className: string, classLevel: number): number {
  const norm = normalize(className);
  const lvl = Math.max(1, Math.floor(classLevel || 1));

  // Lanzadores completos (Mago, Clérigo, Druida, Bardo, Hechicero):
  // Niv 1-2: 1 | Niv 3-4: 2 | Niv 5-6: 3 | Niv 7-8: 4 | Niv 9-10: 5 | Niv 11-12: 6 | Niv 13-14: 7 | Niv 15-16: 8 | Niv 17-20: 9
  if (
    norm.includes('mago') ||
    norm.includes('clerigo') ||
    norm.includes('druida') ||
    norm.includes('bardo') ||
    norm.includes('hechicero')
  ) {
    return Math.min(9, Math.ceil(lvl / 2));
  }

  // Semilanzadores (Paladín, Explorador, Artífice):
  // En 5.5e y Tasha lanzan desde Nivel 1.
  // Niv 1-4: 1 | Niv 5-8: 2 | Niv 9-12: 3 | Niv 13-16: 4 | Niv 17-20: 5
  if (norm.includes('paladin') || norm.includes('explorador') || norm.includes('artif')) {
    return Math.min(5, Math.ceil(lvl / 4));
  }

  // Un tercio de lanzador (Caballero Eldritch, Embaucador Arcano):
  // Niv 1-2: 0 | Niv 3-6: 1 | Niv 7-12: 2 | Niv 13-18: 3 | Niv 19-20: 4
  if (norm.includes('picar') || norm.includes('guerr')) {
    if (lvl < 3) return 0;
    if (lvl <= 6) return 1;
    if (lvl <= 12) return 2;
    if (lvl <= 18) return 3;
    return 4;
  }

  // Magia de Pacto (Brujo):
  // Niv 1-2: 1 | Niv 3-4: 2 | Niv 5-6: 3 | Niv 7-8: 4 | Niv 9-20: 5
  if (norm.includes('brujo')) {
    if (lvl <= 2) return 1;
    if (lvl <= 4) return 2;
    if (lvl <= 6) return 3;
    if (lvl <= 8) return 4;
    return 5;
  }

  return 1;
}

/**
 * Calcula el número máximo de conjuros preparados para una clase preparadora:
 * - Mago, Clérigo, Druida: Nivel de Clase + Modificador de Característica (mínimo 1).
 * - Paladín, Artífice: ⌊Nivel de Clase / 2⌋ + Modificador de Característica (mínimo 1).
 */
export function calculateMaxPreparedSpells(className: string, classLevel: number, abilityModifier: number): number {
  const norm = normalize(className);
  const lvl = Math.max(1, Math.floor(classLevel || 1));

  if (norm.includes('mago') || norm.includes('clerigo') || norm.includes('druida')) {
    return Math.max(1, lvl + abilityModifier);
  }
  if (norm.includes('paladin') || norm.includes('artif')) {
    return Math.max(1, Math.floor(lvl / 2) + abilityModifier);
  }
  return 0;
}

/**
 * Tablas oficiales de conjuros conocidos para lanzadores de repertorio fijo (SRD 5.2.1 / Notas de clase).
 */
const BARD_KNOWN_TABLE = [0, 4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 22];
const SORCERER_KNOWN_TABLE = [0, 2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 22];
const WARLOCK_KNOWN_TABLE = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15];
const RANGER_KNOWN_TABLE = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15];
const THIRD_CASTER_KNOWN_TABLE = [0, 0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 8, 8, 8, 9, 9, 9, 10, 11];

export function calculateMaxKnownSpells(className: string, classLevel: number): number {
  const norm = normalize(className);
  const lvl = Math.max(1, Math.min(20, Math.floor(classLevel || 1)));

  if (norm.includes('bardo')) return BARD_KNOWN_TABLE[lvl] ?? 4;
  if (norm.includes('hechicero')) return SORCERER_KNOWN_TABLE[lvl] ?? 2;
  if (norm.includes('brujo')) return WARLOCK_KNOWN_TABLE[lvl] ?? 2;
  if (norm.includes('explorador')) return RANGER_KNOWN_TABLE[lvl] ?? 2;
  if (norm.includes('picar') || norm.includes('guerr')) return THIRD_CASTER_KNOWN_TABLE[lvl] ?? 3;

  // Para el Mago: 6 de inicio a nivel 1 + 2 por cada nivel subsiguiente
  if (norm.includes('mago')) return 6 + (lvl - 1) * 2;

  return 0;
}

/**
 * Obtiene la lista canónica de conjuros siempre preparados de subclase
 * (Dominio de Clérigo, Círculo de Druida, Juramento de Paladín, Especialista de Artífice).
 */
export function getSubclassAlwaysPreparedSpells(className: string, subclass?: string): string[] {
  const normCls = normalize(className);
  const normSub = normalize(subclass || '');
  const combined = `${normCls} ${normSub}`;
  const list: string[] = [];

  // 1. Artífice Alquimista
  if (combined.includes('alquim')) {
    list.push('Curar heridas', 'Rayo nauseabundo', 'Esfera flamígera', 'Flecha ácida de Melf', 'Palabra de curación');
  } else if (combined.includes('armero')) {
    list.push('Proyectil mágico', 'Escudo', 'Imagen especular', 'Hacer añicos');
  } else if (combined.includes('artillero')) {
    list.push('Escudo', 'Ola atronadora', 'Rayo abrasador', 'Hacer añicos');
  } else if (combined.includes('herrero de batalla')) {
    list.push('Heroísmo', 'Escudo', 'Vínculo protector');
  }

  // 2. Druida Círculo de las Esporas
  if (combined.includes('espora')) {
    list.push(
      'Toque helado',
      'Ceguera/Sordera',
      'Sordera_Ceguera',
      'Rayo debilitador',
      'Animar a los muertos',
      'Forma gaseosa',
      'Marchitar',
      'Confusión'
    );
  } else if (combined.includes('luna')) {
    list.push('Rayo de luna');
  }

  // 3. Clérigo Dominio de la Vida
  if (combined.includes('vida')) {
    list.push(
      'Bendición',
      'Curar heridas',
      'Restablecimiento menor',
      'Arma espiritual',
      'Faro de esperanza',
      'Revivir',
      'Guardián de la fe',
      'Aura de vida'
    );
  } else if (combined.includes('luz')) {
    list.push(
      'Manos ardientes',
      'Fuego sagrado',
      'Esfera flamígera',
      'Rayo abrasador',
      'Luz del día',
      'Bola de fuego',
      'Guardián de la fe',
      'Muro de fuego'
    );
  } else if (combined.includes('guerra')) {
    list.push('Favor divino', 'Escudo de fe', 'Arma espiritual', 'Auxilio');
  } else if (combined.includes('forja')) {
    list.push('Manos ardientes', 'Escudo de fe', 'Arma mágica');
  }

  // 4. Paladín Juramento de Devoción
  if (combined.includes('devocion')) {
    list.push('Santuario', 'Escudo de fe', 'Zona de la verdad', 'Arma mágica', 'Disipar magia');
  } else if (combined.includes('venganza')) {
    list.push('Marca del cazador', 'Paso brumoso', 'Acelerar', 'Protección contra energía');
  } else if (combined.includes('antiguos')) {
    list.push('Enmarañar', 'Rayo de luna', 'Paso brumoso', 'Protección contra energía');
  }

  return Array.from(new Set(list));
}

/**
 * Extrae y desglosa las clases lanzadoras de un personaje con sus estados canónicos individuales.
 */
export function getClassSpellcastingOverview(character: Character): ClassSpellcastingState[] {
  const scores = character.ability_scores || { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  const rawClasses = character.multiclass && character.multiclass.length > 0
    ? character.multiclass
    : [{ class: character.character_class || 'Aventurero', level: character.level || 1, subclass: undefined }];

  const rawPrepared = character.prepared_spells || [];
  const rawKnown = character.known_spells || [];

  const states: ClassSpellcastingState[] = [];

  for (const mc of rawClasses) {
    const model = getClassSpellcastingModel(mc.class, mc.subclass);
    if (!model) continue; // Omite clases marciales puras sin magia

    const keyAbility = getKeyAbilityForClass(mc.class, mc.subclass);
    const scoreVal = scores[keyAbility.toLowerCase() as 'int' | 'wis' | 'cha'] ?? 10;
    const abilityModifier = calculateAbilityModifier(scoreVal);
    const lvl = Math.max(1, mc.level || 1);

    const maxPrepared = calculateMaxPreparedSpells(mc.class, lvl, abilityModifier);
    const maxKnown = calculateMaxKnownSpells(mc.class, lvl);
    const maxCastableLevel = getMaxCastableSpellLevel(mc.class, lvl);
    const alwaysPrepared = getSubclassAlwaysPreparedSpells(mc.class, mc.subclass);

    // Obtener conjuros de su catálogo de clase hasta el nivel máximo accesible
    const allClassSpells = getSpellsForClass(mc.class);
    const availableClassSpells = allClassSpells.filter(s => s.level <= maxCastableLevel);
    const classSpellNames = new Set(allClassSpells.map(s => s.name.toLowerCase()));

    // Filtrar los conjuros preparados correspondientes a esta clase
    const currentPreparedSpells = rawPrepared.filter(name => {
      if (isSpellCantrip(name)) return false;
      const lower = name.toLowerCase();
      // Si el conjuro es de subclase de esta clase, o está en la lista de clase
      return alwaysPrepared.some(ap => ap.toLowerCase() === lower) || classSpellNames.has(lower);
    });

    // Conteo de preparados que consumen cupo (excluyendo subclase)
    const alwaysPrepSet = new Set(alwaysPrepared.map(s => s.toLowerCase()));
    const countingPrepared = currentPreparedSpells.filter(name => !alwaysPrepSet.has(name.toLowerCase()));
    const currentPreparedCount = countingPrepared.length;

    // Filtrar conocidos correspondientes a esta clase
    const currentKnownSpells = rawKnown.filter(name => {
      const lower = name.toLowerCase();
      return classSpellNames.has(lower) || alwaysPrepSet.has(lower);
    });
    const currentKnownCount = currentKnownSpells.length;

    const canPrepareMore = model === 'fixed' ? false : currentPreparedCount < maxPrepared;
    const canLearnMore = model === 'fixed' ? currentKnownCount < maxKnown : true;

    let formulaDesc = '';
    if (model === 'universal') {
      const modStr = abilityModifier >= 0 ? `+${abilityModifier}` : `${abilityModifier}`;
      if (normalize(mc.class).includes('paladin') || normalize(mc.class).includes('artif')) {
        formulaDesc = `${mc.class} ⌊Nv.${lvl}/2⌋ + Mod. ${keyAbility} (${modStr}) = ${maxPrepared} máx. (Lista completa)`;
      } else {
        formulaDesc = `${mc.class} Nv.${lvl} + Mod. ${keyAbility} (${modStr}) = ${maxPrepared} máx. (Lista completa)`;
      }
    } else if (model === 'spellbook') {
      const modStr = abilityModifier >= 0 ? `+${abilityModifier}` : `${abilityModifier}`;
      formulaDesc = `Mago Nv.${lvl} + Mod. INT (${modStr}) = ${maxPrepared} máx. (de Grimorio)`;
    } else {
      formulaDesc = `${mc.class}: ${currentKnownCount} de ${maxKnown} conjuros conocidos (Repertorio Fijo)`;
    }

    states.push({
      className: mc.class,
      subclass: mc.subclass,
      classLevel: lvl,
      model,
      casterType: model === 'fixed' ? 'known' : 'prepared',
      casterLevel: lvl,
      keyAbility,
      abilityModifier,
      maxPrepared,
      maxKnown,
      maxCastableSpellLevel: maxCastableLevel,
      currentPreparedCount,
      currentPreparedSpells,
      currentKnownCount,
      currentKnownSpells,
      alwaysPreparedSpells: alwaysPrepared,
      canPrepareMore,
      canLearnMore,
      availableClassSpells,
      formulaDescription: formulaDesc,
      canCastRitualsUnprepared: model === 'spellbook'
    });
  }

  return states;
}

/**
 * Calcula las reglas oficiales de preparación de conjuros (D&D 5e / 5.5e SRD 5.2.1) para un personaje.
 * Mantiene compatibilidad total con llamadas heredadas incorporando el desglose por clase.
 */
export function getSpellPreparationRules(character: Character): SpellPreparationRules {
  const classStates = getClassSpellcastingOverview(character);

  const hasPreparedCaster = classStates.some(cs => cs.model === 'universal' || cs.model === 'spellbook');
  const hasKnownCaster = classStates.some(cs => cs.model === 'fixed');

  const primaryMode: 'prepared' | 'known' | 'hybrid' =
    hasPreparedCaster && hasKnownCaster
      ? 'hybrid'
      : hasPreparedCaster
        ? 'prepared'
        : 'known';

  const totalMaxPrepared = classStates
    .filter(cs => cs.model !== 'fixed')
    .reduce((sum, cs) => sum + cs.maxPrepared, 0);

  const allAlwaysPrepared = Array.from(new Set(classStates.flatMap(cs => cs.alwaysPreparedSpells)));
  const alwaysPrepSet = new Set(allAlwaysPrepared.map(s => s.toLowerCase()));

  const knownSpells = character.known_spells || [];
  const cantrips = knownSpells.filter(isSpellCantrip);

  const rawPrepared = character.prepared_spells || [];
  const countingPrepared = rawPrepared.filter(sp => {
    if (isSpellCantrip(sp)) return false;
    return !alwaysPrepSet.has(sp.toLowerCase());
  });

  const currentPreparedCount = countingPrepared.length;
  const canPrepareMore = hasPreparedCaster ? currentPreparedCount < totalMaxPrepared : true;

  const formulaDescriptions = classStates
    .filter(cs => cs.model !== 'fixed')
    .map(cs => cs.formulaDescription);

  const formulaDescription = formulaDescriptions.length > 0
    ? formulaDescriptions.join(' + ')
    : classStates.length > 0
      ? classStates.map(cs => cs.formulaDescription).join(' | ')
      : 'Personaje sin Lanzamiento de Conjuros';

  const canCastRitualsUnprepared = classStates.some(cs => cs.canCastRitualsUnprepared);

  return {
    isPreparedCaster: hasPreparedCaster,
    primaryPreparationMode: primaryMode,
    maxPreparedSpells: totalMaxPrepared,
    currentPreparedCount,
    alwaysPreparedSpells: allAlwaysPrepared,
    cantrips,
    canCastRitualsUnprepared,
    formulaDescription,
    canPrepareMore,
    classes: classStates
  };
}

export interface SpellActionExecutionResult {
  success: boolean;
  character: Character;
  error?: string;
  actionMessage?: string;
}

/**
 * Prepara un conjuro de forma inmutable respetando el modelo canónico de la clase del personaje:
 * - Preparadores Universales: el conjuro debe pertenecer a su lista y ser de nivel <= maxCastableSpellLevel.
 * - Preparadores de Grimorio (Mago): el conjuro debe estar en su libro (known_spells).
 * - Lanzadores Fijos: sus conjuros son fijos; no se preparan diariamente.
 */
export function prepareSpell(
  character: Character,
  spellName: string,
  targetClassName?: string
): SpellActionExecutionResult {
  if (isSpellCantrip(spellName)) {
    return {
      success: true,
      character,
      actionMessage: `"${spellName}" es un truco y siempre está preparado a voluntad.`
    };
  }

  const prepRules = getSpellPreparationRules(character);
  const states = prepRules.classes;

  if (states.length === 0) {
    return { success: false, character, error: 'El personaje no posee ninguna clase con lanzamiento de conjuros.' };
  }

  // Identificar la clase adecuada
  let targetState: ClassSpellcastingState | undefined;
  if (targetClassName) {
    const normTarget = normalize(targetClassName);
    targetState = states.find(s => normalize(s.className).includes(normTarget) || normTarget.includes(normalize(s.className)));
  } else {
    // Si no se especifica, buscar la primera clase que admita este conjuro
    const lowerName = spellName.toLowerCase();
    targetState = states.find(s => {
      if (s.alwaysPreparedSpells.some(ap => ap.toLowerCase() === lowerName)) return true;
      if (s.model === 'spellbook') return s.currentKnownSpells.some(k => k.toLowerCase() === lowerName);
      if (s.model === 'universal') return s.availableClassSpells.some(sp => sp.name.toLowerCase() === lowerName);
      return false;
    }) || states[0];
  }

  if (!targetState) {
    return { success: false, character, error: `Clase "${targetClassName}" no encontrada en el personaje.` };
  }

  // 1. Si es de repertorio fijo, no se prepara
  if (targetState.model === 'fixed') {
    return {
      success: false,
      character,
      error: `${targetState.className} usa Repertorio Fijo: sus conjuros conocidos están siempre listos y no se preparan diariamente.`
    };
  }

  // 2. Comprobar si ya está siempre preparado por subclase
  if (targetState.alwaysPreparedSpells.some(ap => ap.toLowerCase() === spellName.toLowerCase())) {
    return {
      success: true,
      character,
      actionMessage: `"${spellName}" es un conjuro de subclase y está siempre preparado automáticamente.`
    };
  }

  // 3. Comprobar si ya está en prepared_spells
  const existingPrep = (character.prepared_spells || []).map(s => s.toLowerCase());
  if (existingPrep.includes(spellName.toLowerCase())) {
    return { success: true, character, actionMessage: `"${spellName}" ya está preparado.` };
  }

  // 4. Validar límite de preparación de la clase
  if (!targetState.canPrepareMore) {
    return {
      success: false,
      character,
      error: `Límite de preparación alcanzado para ${targetState.className} (${targetState.currentPreparedCount}/${targetState.maxPrepared}). Desprepara otro conjuro primero.`
    };
  }

  // 5. Validaciones según modelo
  const canonical = getCanonicalSpellBySlugOrName(spellName);
  const spellLevel = canonical?.level ?? 1;

  if (targetState.model === 'spellbook') {
    // Mago: debe estar en su libro (known_spells)
    const inBook = (character.known_spells || []).some(k => k.toLowerCase() === spellName.toLowerCase());
    if (!inBook) {
      return {
        success: false,
        character,
        error: `"${spellName}" no está en el Libro de Conjuros de ${targetState.className}. Debe transcribirse primero.`
      };
    }
  } else if (targetState.model === 'universal') {
    // Clérigo, Druida, Paladín, Artífice: debe pertenecer a su lista y nivel <= maxCastableSpellLevel
    if (canonical && spellLevel > targetState.maxCastableSpellLevel) {
      return {
        success: false,
        character,
        error: `"${spellName}" es de Nivel ${spellLevel}, pero ${targetState.className} Nv.${targetState.classLevel} solo puede preparar hasta Nivel ${targetState.maxCastableSpellLevel}.`
      };
    }
  }

  const updatedPrepared = [...(character.prepared_spells || []), spellName];

  return {
    success: true,
    character: {
      ...character,
      prepared_spells: updatedPrepared
    },
    actionMessage: `"${spellName}" ha sido preparado exitosamente para ${targetState.className}.`
  };
}

/**
 * Desprepara un conjuro de forma inmutable.
 * Rechaza despreparar conjuros automáticos de subclase o trucos a voluntad.
 */
export function unprepareSpell(
  character: Character,
  spellName: string,
  targetClassName?: string
): SpellActionExecutionResult {
  if (isSpellCantrip(spellName)) {
    return { success: false, character, error: `"${spellName}" es un truco a voluntad y no puede desprepararse.` };
  }

  const prepRules = getSpellPreparationRules(character);

  // Comprobar si es un conjuro de subclase siempre preparado
  if (prepRules.alwaysPreparedSpells.some(ap => ap.toLowerCase() === spellName.toLowerCase())) {
    return {
      success: false,
      character,
      error: `"${spellName}" es un conjuro otorgado por tu subclase (Dominio/Círculo/Juramento) y no puede ser desmarcado.`
    };
  }

  const current = character.prepared_spells || [];
  const lowerTarget = spellName.toLowerCase();
  const nextPrepared = current.filter(s => s.toLowerCase() !== lowerTarget);

  if (nextPrepared.length === current.length) {
    return { success: true, character, actionMessage: `"${spellName}" no figuraba en la lista de preparados.` };
  }

  return {
    success: true,
    character: {
      ...character,
      prepared_spells: nextPrepared
    },
    actionMessage: `"${spellName}" ha sido desmarcado de los conjuros preparados.`
  };
}

/**
 * Añade un conjuro a los conocidos (known_spells) del personaje (ej. Grimorio de Mago o aprendizaje de Bardo/Hechicero).
 */
export function learnSpell(
  character: Character,
  spellName: string,
  targetClassName: string
): SpellActionExecutionResult {
  const normTarget = normalize(targetClassName);
  const prepRules = getSpellPreparationRules(character);
  const targetState = prepRules.classes.find(s => normalize(s.className).includes(normTarget));

  if (!targetState) {
    return { success: false, character, error: `Clase "${targetClassName}" no encontrada en el personaje.` };
  }

  const canonical = getCanonicalSpellBySlugOrName(spellName);
  const spellLevel = canonical?.level ?? 1;

  if (spellLevel > targetState.maxCastableSpellLevel && spellLevel > 0) {
    return {
      success: false,
      character,
      error: `"${spellName}" es de Nivel ${spellLevel}, pero ${targetState.className} Nv.${targetState.classLevel} solo puede acceder a conjuros hasta Nivel ${targetState.maxCastableSpellLevel}.`
    };
  }

  if (targetState.model === 'fixed' && !targetState.canLearnMore) {
    return {
      success: false,
      character,
      error: `Has alcanzado el límite de conjuros conocidos para ${targetState.className} (${targetState.currentKnownCount}/${targetState.maxKnown}). Debes sustituir uno al subir de nivel.`
    };
  }

  const known = character.known_spells || [];
  if (known.some(s => s.toLowerCase() === spellName.toLowerCase())) {
    return { success: true, character, actionMessage: `"${spellName}" ya está registrado en la lista.` };
  }

  return {
    success: true,
    character: {
      ...character,
      known_spells: [...known, spellName]
    },
    actionMessage: `"${spellName}" ha sido añadido a los conjuros conocidos / grimorio de ${targetState.className}.`
  };
}

/**
 * Olvida o elimina un conjuro de known_spells y prepared_spells.
 */
export function forgetSpell(
  character: Character,
  spellName: string,
  targetClassName?: string
): SpellActionExecutionResult {
  const lower = spellName.toLowerCase();
  const nextKnown = (character.known_spells || []).filter(s => s.toLowerCase() !== lower);
  const nextPrepared = (character.prepared_spells || []).filter(s => s.toLowerCase() !== lower);

  return {
    success: true,
    character: {
      ...character,
      known_spells: nextKnown,
      prepared_spells: nextPrepared
    },
    actionMessage: `"${spellName}" ha sido eliminado de los conjuros registrados.`
  };
}

/**
 * Calcula el coste oficial de oro (po) y tiempo (horas) para transcribir un conjuro al Grimorio del Mago
 * (SRD 5.2.1 pág. 73 / Adquisicion_y_Preparacion_de_Conjuros.md § 3.C).
 */
export function calculateCopySpellCost(
  spellLevel: number,
  isEvocationSavant = false,
  isBackupCopy = false
): { goldGp: number; hours: number } {
  const lvl = Math.max(1, Math.floor(spellLevel));

  if (isBackupCopy) {
    return {
      goldGp: lvl * 10,
      hours: lvl * 1
    };
  }

  if (isEvocationSavant) {
    return {
      goldGp: lvl * 25,
      hours: lvl * 1
    };
  }

  return {
    goldGp: lvl * 50,
    hours: lvl * 2
  };
}
