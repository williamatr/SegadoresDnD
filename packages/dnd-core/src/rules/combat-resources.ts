import type { Character, RestRechargeType } from '../types/character.ts';
import type { SpellSlotPool } from '../types/spells.ts';

export interface CombatSpellSlotRow {
  level: number;
  total: number;
  used: number;
  remaining: number;
  recharge: RestRechargeType;
  description?: string;
}

export interface PactMagicSlotRow {
  slotLevel: number;
  total: number;
  used: number;
  remaining: number;
  recharge: RestRechargeType;
  description?: string;
}

export interface CombatClassResourceRow {
  id: string;
  name: string;
  className: string;
  max: number;
  used: number;
  remaining: number;
  recharge: RestRechargeType;
  notes?: string;
  description?: string;
  actionType?: 'action' | 'bonus_action' | 'reaction' | 'special';
  dieSize?: string;
}

export interface CombatResourcesOverview {
  hasAnyResources: boolean;
  hasStandardSpellSlots: boolean;
  hasPactMagic: boolean;
  hasSpecificClassResources: boolean;
  standardSpellSlots: CombatSpellSlotRow[];
  pactMagic: PactMagicSlotRow | null;
  classResources: CombatClassResourceRow[];
  resourcesByClass: Record<string, CombatClassResourceRow[]>;
}

/**
 * Catálogo canónico de descripciones SRD 5.1/5.2.1 y rasgos estándar en combate.
 */
interface ResourceMetadata {
  description: string;
  actionType: 'action' | 'bonus_action' | 'reaction' | 'special';
}

const CANONICAL_RESOURCE_DESCRIPTIONS: Record<string, ResourceMetadata> = {
  // Mago (SRD 5.1)
  arcane_recovery: {
    description: 'Una vez al día tras un Descanso Corto, recuperas ranuras de conjuro gastadas con un nivel combinado igual o menor a la mitad de tu nivel de mago (redondeado hacia arriba), ninguna de nivel 6 o superior.',
    actionType: 'special'
  },
  // Monje (SRD 5.1 / D&D 5.5e)
  ki_points: {
    description: 'Energía mística para maniobras de combate: Ráfaga de Golpes (1 Ki, 2 ataques desarmados adicionales), Defensa Paciente (1 Ki, Esquivar como acción adicional) o Paso del Viento (1 Ki, Destrabarse o Correr y x2 salto).',
    actionType: 'bonus_action'
  },
  uncanny_metabolism: {
    description: 'Al tirar iniciativa o como acción adicional, recuperas todos tus puntos de Ki/Concentración gastados y recuperas PG equivalentes a tu dado de artes marciales + tu nivel de monje.',
    actionType: 'bonus_action'
  },
  // Druida (SRD 5.1 / Círculo de las Esporas)
  wild_shape: {
    description: 'Como acción, te transformas mágicamente en una bestia que hayas visto antes, adoptando sus puntos de golpe y estadísticas físicas según las restricciones de tu nivel de druida.',
    actionType: 'action'
  },
  fungal_infestation: {
    description: 'Como reacción al morir una criatura humanoide o bestia a 10 pies de ti, liberas esporas fúngicas que animan el cadáver temporalmente como un zombi bajo tus órdenes durante 1 hora.',
    actionType: 'reaction'
  },
  // Hechicero (SRD 5.1)
  sorcery_points: {
    description: 'Puntos de hechicería para aplicar opciones de Metamagia a tus conjuros (Acelerar, Duplicar, Sutil, etc.) o transformar puntos en ranuras de conjuro y viceversa mediante Fuente de Magia.',
    actionType: 'special'
  },
  // Bardo (SRD 5.1)
  bardic_inspiration: {
    description: 'Como acción adicional, otorgas un dado de Inspiración Bárdica a un aliado a 60 pies. Durante 10 minutos, puede sumarlo a una tirada de ataque, prueba de característica o salvación.',
    actionType: 'bonus_action'
  },
  // Guerrero (SRD 5.1)
  second_wind: {
    description: 'Como acción adicional en tu turno, puedes recuperar una cantidad de puntos de golpe igual a 1d10 + tu nivel de guerrero.',
    actionType: 'bonus_action'
  },
  action_surge: {
    description: 'En tu turno, puedes realizar una acción adicional además de tu acción regular y cualquier posible acción adicional.',
    actionType: 'special'
  },
  indomitable: {
    description: 'Puedes repetir una tirada de salvación que hayas fallado. Si lo haces, debes quedarte obligatoriamente con el nuevo resultado.',
    actionType: 'special'
  },
  // Bárbaro (SRD 5.1)
  rage: {
    description: 'Como acción adicional entras en furia: obtienes ventaja en pruebas y salvaciones de Fuerza, bonificador de daño en ataques cuerpo a cuerpo con Fuerza, y resistencia a daño contundente, perforante y cortante.',
    actionType: 'bonus_action'
  },
  // Paladín (SRD 5.1 / D&D 5.5e)
  lay_on_hands: {
    description: 'En 5.5e, como acción adicional (o acción en 5e), tocas a una criatura y restauras PG de tu reserva (nivel × 5 PG) o gastas 5 PG para neutralizar el estado Envenenado.',
    actionType: 'bonus_action'
  },
  divine_sense: {
    description: 'Como acción, detectas la presencia y ubicación exacta de celestiales, infernales o muertos vivientes a 60 pies que no posean cobertura total hasta el final de tu próximo turno.',
    actionType: 'action'
  },
  channel_divinity_paladin: {
    description: 'Canalizas energía sagrada conferida por tu juramento sagrado para activar efectos de combate divinos.',
    actionType: 'action'
  },
  // Clérigo (SRD 5.1)
  channel_divinity: {
    description: 'Canalizas energía divina para activar Expulsar Muertos Vivientes u opciones mágicas sagradas de tu dominio divino.',
    actionType: 'action'
  },
  // Brujo (SRD 5.1)
  pact_magic: {
    description: 'Ranuras mágicas concedidas por tu patrón de otro mundo. Siempre se lanzan a su potencia máxima y se recargan por completo al finalizar un Descanso Corto o Largo.',
    actionType: 'special'
  },
  // Artificiero (No-SRD / Suplemento Oficial)
  flash_of_genius: {
    description: 'Como reacción cuando tú o un aliado a 30 pies hagáis una tirada de salvación o prueba de habilidad, sumas tu modificador de Inteligencia al resultado.',
    actionType: 'reaction'
  },
  infusions: {
    description: 'Imbuyes objetos mundanos con magia para concederles propiedades mágicas y bonificadores de combate.',
    actionType: 'special'
  }
};

export function resolveResourceMetadata(
  id: string,
  name: string,
  className: string,
  recharge: RestRechargeType
): ResourceMetadata {
  const normId = normalizeText(id);
  const normName = normalizeText(name);

  // 1. Coincidencia directa por ID
  if (CANONICAL_RESOURCE_DESCRIPTIONS[normId]) {
    return CANONICAL_RESOURCE_DESCRIPTIONS[normId];
  }

  // 2. Coincidencia contextual por palabras clave
  if (normId.includes('ki') || normName.includes('ki') || normName.includes('concentracion')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.ki_points;
  }
  if (normId.includes('metabol') || normName.includes('metabol')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.uncanny_metabolism;
  }
  if (normId.includes('arcane_recovery') || normName.includes('recuperacion arcana')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.arcane_recovery;
  }
  if (normId.includes('wild_shape') || normName.includes('forma salvaje')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.wild_shape;
  }
  if (normId.includes('fungal') || normName.includes('infeccion fungica') || normName.includes('espora')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.fungal_infestation;
  }
  if (normId.includes('sorcery') || normName.includes('hechiceria')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.sorcery_points;
  }
  if (normId.includes('bardic') || normName.includes('inspiracion')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.bardic_inspiration;
  }
  if (normId.includes('second_wind') || normName.includes('segundo aliento') || normName.includes('nuevas energias')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.second_wind;
  }
  if (normId.includes('action_surge') || normName.includes('accion subita')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.action_surge;
  }
  if (normId.includes('indomitable') || normName.includes('indomable')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.indomitable;
  }
  if (normId.includes('rage') || normName.includes('furia')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.rage;
  }
  if (normId.includes('lay_on_hands') || normName.includes('imposicion')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.lay_on_hands;
  }
  if (normId.includes('divine_sense') || normName.includes('sentido divino')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.divine_sense;
  }
  if (normId.includes('channel_divinity') || normName.includes('canalizar divinidad')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.channel_divinity;
  }
  if (normId.includes('flash_of_genius') || normName.includes('destello')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.flash_of_genius;
  }
  if (normId.includes('infusion') || normName.includes('infusion')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.infusions;
  }
  if (normId.includes('pact') || normName.includes('pacto')) {
    return CANONICAL_RESOURCE_DESCRIPTIONS.pact_magic;
  }

  // Fallback genérico garantizado no vacío
  const rechargeText = recharge === 'short_rest' ? 'Descanso Corto o Largo' : 'Descanso Largo';
  return {
    description: `Reserva táctica de ${className || 'clase'}: gasta usos para activar habilidades o maniobras de combate. Se recupera tras completar un ${rechargeText}.`,
    actionType: 'special'
  };
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Tabla canónica de Ranuras y Nivel de Ranura de Magia de Pacto de Brujo (D&D 5e / 5.5e).
 */
const PACT_MAGIC_BY_WARLOCK_LEVEL: Record<number, { slots: number; slotLevel: number }> = {
  1: { slots: 1, slotLevel: 1 },
  2: { slots: 2, slotLevel: 1 },
  3: { slots: 2, slotLevel: 2 },
  4: { slots: 2, slotLevel: 2 },
  5: { slots: 2, slotLevel: 3 },
  6: { slots: 2, slotLevel: 3 },
  7: { slots: 2, slotLevel: 4 },
  8: { slots: 2, slotLevel: 4 },
  9: { slots: 2, slotLevel: 5 },
  10: { slots: 2, slotLevel: 5 },
  11: { slots: 3, slotLevel: 5 },
  12: { slots: 3, slotLevel: 5 },
  13: { slots: 3, slotLevel: 5 },
  14: { slots: 3, slotLevel: 5 },
  15: { slots: 3, slotLevel: 5 },
  16: { slots: 3, slotLevel: 5 },
  17: { slots: 4, slotLevel: 5 },
  18: { slots: 4, slotLevel: 5 },
  19: { slots: 4, slotLevel: 5 },
  20: { slots: 4, slotLevel: 5 }
};

/**
 * Extrae todas las clases y sus niveles para un personaje, soportando
 * multiclass explícito y parsing de cadenas de clase compuestas.
 */
export function getCharacterClassLevels(character: Character): Record<string, number> {
  const result: Record<string, number> = {};

  // 1. Multiclass estructurado
  if (Array.isArray(character.multiclass) && character.multiclass.length > 0) {
    for (const m of character.multiclass) {
      if (!m.class) continue;
      const key = normalizeText(m.class);
      result[key] = (result[key] || 0) + (m.level || 1);
    }
    return result;
  }

  // 2. Parseo de character_class textual (ej. "Mago (Nivel 7) / Monje (Nivel 2)" o "Guerrero / Paladín")
  const classStr = character.character_class || '';
  const segments = classStr.split(/[/,;+]/).map(s => s.trim()).filter(Boolean);

  if (segments.length > 0) {
    for (const seg of segments) {
      const match = seg.match(/^([^(0-9]+)(?:(?:\(|nivel\s*)(\d+)\)?)?/i);
      if (match) {
        const className = normalizeText(match[1].trim());
        const level = match[2] ? parseInt(match[2], 10) : (segments.length === 1 ? character.level : 1);
        result[className] = level;
      }
    }
  }

  if (Object.keys(result).length === 0 && character.character_class) {
    result[normalizeText(character.character_class)] = character.level || 1;
  }

  return result;
}

/**
 * Clasifica a qué clase pertenece un recurso de clase por su ID o nombre.
 */
function assignResourceClass(resId: string, resName: string, knownClasses: string[]): string {
  const normId = normalizeText(resId);
  const normName = normalizeText(resName);
  const combined = `${normId} ${normName}`;

  if (combined.includes('ki') || combined.includes('metabolismo') || combined.includes('disciplina')) {
    return 'Monje';
  }
  if (combined.includes('salvaje') || combined.includes('wild_shape') || combined.includes('espora') || combined.includes('fungic') || combined.includes('fungal')) {
    return 'Druida';
  }
  if (combined.includes('hechiceria') || combined.includes('sorcery') || combined.includes('metamagia')) {
    return 'Hechicero';
  }
  if (combined.includes('bardo') || combined.includes('bardic') || combined.includes('inspiracion')) {
    return 'Bardo';
  }
  if (combined.includes('second_wind') || combined.includes('nuevas energias') || combined.includes('action_surge') || combined.includes('accion subita')) {
    return 'Guerrero';
  }
  if (combined.includes('imposicion') || combined.includes('lay_on_hands') || combined.includes('divine_sense') || combined.includes('sentido divino')) {
    return 'Paladín';
  }
  if (combined.includes('canalizar') || combined.includes('divinidad') || combined.includes('channel_divinity')) {
    return 'Clérigo';
  }
  if (combined.includes('furia') || combined.includes('rage')) {
    return 'Bárbaro';
  }
  if (combined.includes('arcane_recovery') || combined.includes('recuperacion arcana')) {
    return 'Mago';
  }
  if (combined.includes('destello') || combined.includes('infusion') || combined.includes('alquimi') || combined.includes('elixir')) {
    return 'Artificiero';
  }
  if (combined.includes('pacto') || combined.includes('pact')) {
    return 'Brujo';
  }

  // Si no coincide con palabras clave conocidas, asignar a la clase principal si sólo tiene una
  if (knownClasses.length === 1) {
    const first = knownClasses[0];
    return first.charAt(0).toUpperCase() + first.slice(1);
  }

  return 'General';
}

/**
 * Motor extensible de recursos de combate y espacios mágicos.
 * Analiza de forma canónica las clases, multiclases y reservas del personaje
 * según las reglas oficiales D&D 5e / 5.5e (SRD 5.2.1).
 */
export function getCombatResourcesOverview(character: Character): CombatResourcesOverview {
  const classLevels = getCharacterClassLevels(character);
  const classNames = Object.keys(classLevels);
  const rawSpellSlots = character.spell_slots || {};
  const rawClassResources = character.class_resources || [];

  // --- 1. Ranuras de Conjuro Estándar (Niveles 1 a 9) ---
  const standardSpellSlots: CombatSpellSlotRow[] = [];
  for (let lvl = 1; lvl <= 9; lvl++) {
    const pool = rawSpellSlots[String(lvl)] || rawSpellSlots[lvl];
    if (pool && pool.total > 0) {
      const used = Math.max(0, Math.min(pool.total, pool.used || 0));
      standardSpellSlots.push({
        level: lvl,
        total: pool.total,
        used,
        remaining: pool.total - used,
        recharge: 'long_rest',
        description: `Ranura de conjuro de Nivel ${lvl} para lanzar conjuros conocidos o preparados de ese nivel o superior. Se recupera tras completar un Descanso Largo.`
      });
    }
  }

  // --- 2. Magia de Pacto de Brujo (Pact Magic) ---
  let pactMagic: PactMagicSlotRow | null = null;
  const isWarlock = classNames.some(c => c.includes('brujo') || c.includes('warlock'));
  const pactPool = rawSpellSlots['pact'];

  if (pactPool && pactPool.total > 0) {
    const used = Math.max(0, Math.min(pactPool.total, pactPool.used || 0));
    // Buscar nivel de ranura en Brujo o por defecto Nivel 1
    const warlockLvl = Object.entries(classLevels).find(([c]) => c.includes('brujo') || c.includes('warlock'))?.[1] || 1;
    const tableInfo = PACT_MAGIC_BY_WARLOCK_LEVEL[Math.min(20, Math.max(1, warlockLvl))] || { slots: pactPool.total, slotLevel: 1 };
    pactMagic = {
      slotLevel: tableInfo.slotLevel,
      total: pactPool.total,
      used,
      remaining: pactPool.total - used,
      recharge: 'short_rest',
      description: `Ranuras de Magia de Pacto de Brujo que se lanzan siempre a su potencia máxima (Nivel ${tableInfo.slotLevel}). Se restablecen por completo tras finalizar un Descanso Corto o Largo.`
    };
  } else if (isWarlock) {
    const warlockLvl = Object.entries(classLevels).find(([c]) => c.includes('brujo') || c.includes('warlock'))?.[1] || 1;
    const tableInfo = PACT_MAGIC_BY_WARLOCK_LEVEL[Math.min(20, Math.max(1, warlockLvl))] || { slots: 1, slotLevel: 1 };
    // Verificar si hay un class_resource asociado
    const pactResource = rawClassResources.find(r => r.id === 'pact_magic' || r.id === 'pact_slots');
    const used = pactResource ? Math.max(0, Math.min(tableInfo.slots, pactResource.used || 0)) : 0;
    pactMagic = {
      slotLevel: tableInfo.slotLevel,
      total: tableInfo.slots,
      used,
      remaining: tableInfo.slots - used,
      recharge: 'short_rest',
      description: `Ranuras de Magia de Pacto de Brujo que se lanzan siempre a su potencia máxima (Nivel ${tableInfo.slotLevel}). Se restablecen por completo tras finalizar un Descanso Corto o Largo.`
    };
  }

  // --- 3. Recursos de Clase Específicos por Clase y Multiclase ---
  const classResources: CombatClassResourceRow[] = [];
  const registeredIds = new Set<string>();

  // A. Mapear recursos existentes en character.class_resources
  for (const res of rawClassResources) {
    if (res.id === 'pact_magic' || res.id === 'pact_slots') {
      // Ya manejado en Magia de Pacto si corresponde
      continue;
    }
    const max = res.max || 0;
    if (max <= 0) continue;

    const used = Math.max(0, Math.min(max, res.used || 0));
    const assignedClass = assignResourceClass(res.id, res.name, classNames);
    const meta = resolveResourceMetadata(res.id, res.name, assignedClass, res.recharge || 'long_rest');

    classResources.push({
      id: res.id,
      name: res.name,
      className: assignedClass,
      max,
      used,
      remaining: max - used,
      recharge: res.recharge || 'long_rest',
      notes: res.notes,
      description: res.description || meta.description,
      actionType: meta.actionType
    });
    registeredIds.add(res.id);
  }

  // B. Derivaciones condicionales para clases sin entrada explícita previa

  // Monje: Puntos de Concentración / Ki (escalan con nivel de monje, descanso corto)
  const isMonk = classNames.some(c => c.includes('monje') || c.includes('monk'));
  if (isMonk && !registeredIds.has('ki_points')) {
    const monkLvl = Object.entries(classLevels).find(([c]) => c.includes('monje') || c.includes('monk'))?.[1] || 1;
    if (monkLvl >= 2) {
      const monkMeta = CANONICAL_RESOURCE_DESCRIPTIONS.ki_points;
      classResources.push({
        id: 'ki_points',
        name: 'Puntos de Concentración (Ki)',
        className: 'Monje',
        max: monkLvl,
        used: 0,
        remaining: monkLvl,
        recharge: 'short_rest',
        notes: 'Gástalos en Ráfaga de Golpes, Defensa Paciente o Paso del Viento.',
        description: monkMeta.description,
        actionType: monkMeta.actionType
      });
      registeredIds.add('ki_points');
    }
  }

  // Druida: Forma Salvaje (2 cargas a nivel >= 2, descanso corto)
  const isDruid = classNames.some(c => c.includes('druida') || c.includes('druid'));
  if (isDruid && !registeredIds.has('wild_shape')) {
    const druidLvl = Object.entries(classLevels).find(([c]) => c.includes('druida') || c.includes('druid'))?.[1] || 1;
    if (druidLvl >= 2) {
      const maxCharges = druidLvl >= 20 ? 3 : 2;
      const druidMeta = CANONICAL_RESOURCE_DESCRIPTIONS.wild_shape;
      classResources.push({
        id: 'wild_shape',
        name: 'Forma Salvaje / Cargas Naturales',
        className: 'Druida',
        max: maxCharges,
        used: 0,
        remaining: maxCharges,
        recharge: 'short_rest',
        notes: 'Recarga en Descanso Corto o Largo.',
        description: druidMeta.description,
        actionType: druidMeta.actionType
      });
      registeredIds.add('wild_shape');
    }
  }

  // Hechicero: Puntos de Hechicería (nivel de hechicero a nivel >= 2, descanso largo)
  const isSorcerer = classNames.some(c => c.includes('hechicero') || c.includes('sorcerer'));
  if (isSorcerer && !registeredIds.has('sorcery_points')) {
    const sorcLvl = Object.entries(classLevels).find(([c]) => c.includes('hechicero') || c.includes('sorcerer'))?.[1] || 1;
    if (sorcLvl >= 2) {
      const sorcMeta = CANONICAL_RESOURCE_DESCRIPTIONS.sorcery_points;
      classResources.push({
        id: 'sorcery_points',
        name: 'Puntos de Hechicería',
        className: 'Hechicero',
        max: sorcLvl,
        used: 0,
        remaining: sorcLvl,
        recharge: 'long_rest',
        notes: 'Recarga en Descanso Largo.',
        description: sorcMeta.description,
        actionType: sorcMeta.actionType
      });
      registeredIds.add('sorcery_points');
    }
  }

  // Bardo: Inspiración Bárdica (modificador CAR a nivel >= 1)
  const isBard = classNames.some(c => c.includes('bardo') || c.includes('bard'));
  if (isBard && !registeredIds.has('bardic_inspiration')) {
    const chaScore = character.ability_scores?.cha || 10;
    const chaMod = Math.floor((chaScore - 10) / 2);
    const bardUses = Math.max(1, chaMod);
    const bardLvl = Object.entries(classLevels).find(([c]) => c.includes('bardo') || c.includes('bard'))?.[1] || 1;
    const bardMeta = CANONICAL_RESOURCE_DESCRIPTIONS.bardic_inspiration;
    classResources.push({
      id: 'bardic_inspiration',
      name: 'Inspiración Bárdica',
      className: 'Bardo',
      max: bardUses,
      used: 0,
      remaining: bardUses,
      recharge: bardLvl >= 5 ? 'short_rest' : 'long_rest',
      dieSize: bardLvl >= 15 ? '1d12' : bardLvl >= 10 ? '1d10' : bardLvl >= 5 ? '1d8' : '1d6',
      notes: bardLvl >= 5 ? 'Recarga en Descanso Corto o Largo (Fuente de Inspiración).' : 'Recarga en Descanso Largo.',
      description: bardMeta.description,
      actionType: bardMeta.actionType
    });
    registeredIds.add('bardic_inspiration');
  }

  // Agrupación de recursos por clase para presentación editorial limpia
  const resourcesByClass: Record<string, CombatClassResourceRow[]> = {};
  for (const r of classResources) {
    if (!resourcesByClass[r.className]) {
      resourcesByClass[r.className] = [];
    }
    resourcesByClass[r.className].push(r);
  }

  const hasStandardSpellSlots = standardSpellSlots.length > 0;
  const hasPactMagic = pactMagic !== null;
  const hasSpecificClassResources = classResources.length > 0;
  const hasAnyResources = hasStandardSpellSlots || hasPactMagic || hasSpecificClassResources;

  return {
    hasAnyResources,
    hasStandardSpellSlots,
    hasPactMagic,
    hasSpecificClassResources,
    standardSpellSlots,
    pactMagic,
    classResources,
    resourcesByClass
  };
}

/**
 * Aplica el consumo de un recurso de clase de forma inmutable.
 */
export function consumeClassResource(
  character: Character,
  resourceId: string,
  amount = 1
): Character {
  const existing = character.class_resources || [];
  const target = existing.find(r => r.id === resourceId);

  if (!target) {
    // Si no está registrado en el array, verificar si es un recurso derivado estándar (ej. ki_points)
    const overview = getCombatResourcesOverview(character);
    const derived = overview.classResources.find(r => r.id === resourceId);
    if (!derived) return character;

    const newUsed = Math.min(derived.max, amount);
    return {
      ...character,
      class_resources: [
        ...existing,
        {
          id: derived.id,
          name: derived.name,
          max: derived.max,
          used: newUsed,
          recharge: derived.recharge,
          notes: derived.notes,
          description: derived.description
        }
      ]
    };
  }

  return {
    ...character,
    class_resources: existing.map(r => {
      if (r.id !== resourceId) return r;
      return {
        ...r,
        used: Math.min(r.max, (r.used || 0) + amount)
      };
    })
  };
}

/**
 * Aplica la recuperación de un recurso de clase de forma inmutable.
 */
export function recoverClassResource(
  character: Character,
  resourceId: string,
  amount = 1
): Character {
  const existing = character.class_resources || [];
  const target = existing.find(r => r.id === resourceId);
  if (!target) return character;

  return {
    ...character,
    class_resources: existing.map(r => {
      if (r.id !== resourceId) return r;
      return {
        ...r,
        used: Math.max(0, (r.used || 0) - amount)
      };
    })
  };
}

/**
 * Aplica el consumo de una ranura de conjuro de forma inmutable.
 */
export function consumeSpellSlot(
  character: Character,
  level: string | number
): Character {
  const lvlStr = String(level);
  const currentSlots = character.spell_slots || {};
  const currentPool = currentSlots[lvlStr];
  if (!currentPool) return character;

  return {
    ...character,
    spell_slots: {
      ...currentSlots,
      [lvlStr]: {
        ...currentPool,
        used: Math.min(currentPool.total, (currentPool.used || 0) + 1)
      }
    }
  };
}

/**
 * Aplica la recuperación de una ranura de conjuro de forma inmutable.
 */
export function recoverSpellSlot(
  character: Character,
  level: string | number
): Character {
  const lvlStr = String(level);
  const currentSlots = character.spell_slots || {};
  const currentPool = currentSlots[lvlStr];
  if (!currentPool) return character;

  return {
    ...character,
    spell_slots: {
      ...currentSlots,
      [lvlStr]: {
        ...currentPool,
        used: Math.max(0, (currentPool.used || 0) - 1)
      }
    }
  };
}
