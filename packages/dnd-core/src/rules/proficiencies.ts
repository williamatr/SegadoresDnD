import type {
  Character,
  InventoryItem,
  MulticlassEntry,
  WeaponCategory,
  WeaponMetadata
} from '../types/character.ts';
import { enrichWeaponMetadataWithBase, resolveBaseWeaponSpec } from '../data/base-weapons.ts';

export interface CharacterWeaponProficienciesSummary {
  primaryClass: string;
  secondaryClasses: string[];
  hasAllSimple: boolean;
  hasAllMartial: boolean;
  hasMartialFinesseOrLight: boolean;
  hasMartialLight: boolean;
  hasFirearms: boolean;
  specificWeapons: string[]; // Slugs normalizados (ej. 'arco-corto', 'arco-largo', 'cimitarra')
  hasWeaponMasteryFeature: boolean;
  sources: string[];
}

export interface WeaponProficiencyResolution {
  isProficient: boolean;
  masteryEligible: boolean;
  weaponCategory: WeaponCategory | 'unknown';
  weaponType?: string;
  sources: string[];
  reason: string;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function slugify(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function parseClassesOrdered(character: Character): MulticlassEntry[] {
  if (character.multiclass && character.multiclass.length > 0) {
    return character.multiclass;
  }

  const raw = (character.character_class || '').trim();
  if (!raw) return [];

  return raw
    .split('/')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const parenMatch = part.match(/^([^(]+)\(([^)]+)\)$/);
      if (parenMatch) {
        const inner = parenMatch[2].trim();
        const lvlMatch = inner.match(/^(.*?)\s*Nivel\s+(\d+)$/i);
        return {
          class: parenMatch[1].trim(),
          subclass: lvlMatch ? lvlMatch[1].trim() || undefined : inner,
          level: lvlMatch ? parseInt(lvlMatch[2], 10) : character.level || 1
        };
      }
      const spaceLvlMatch = part.match(/^([^\d]+?)\s+(\d+)$/);
      if (spaceLvlMatch) {
        return {
          class: spaceLvlMatch[1].trim(),
          level: parseInt(spaceLvlMatch[2], 10)
        };
      }
      return {
        class: part,
        level: character.level || 1
      };
    });
}

function matchesClass(clsNorm: string, ...targets: string[]): boolean {
  return targets.some(t => clsNorm.includes(t));
}

function hasMartialSubclass(clsNorm: string, subNorm: string, extraText: string): boolean {
  if (matchesClass(clsNorm, 'clerigo', 'cleric')) {
    return /protector|guerra|war\b|crepusculo|twilight|tempestad|tempest|forja|forge|muerte|death/.test(
      `${subNorm} ${extraText}`
    );
  }
  if (matchesClass(clsNorm, 'druida', 'druid')) {
    return /guardian|warden/.test(`${subNorm} ${extraText}`);
  }
  if (matchesClass(clsNorm, 'bardo', 'bard')) {
    return /valor|espadas|swords/.test(subNorm);
  }
  if (matchesClass(clsNorm, 'brujo', 'warlock')) {
    return /filo malefico|hexblade|pacto de la hoja|pact of the blade/.test(subNorm);
  }
  if (matchesClass(clsNorm, 'artific')) {
    return /herrero de batalla|battle smith/.test(subNorm);
  }
  return false;
}

/**
 * Calcula el resumen completo de competencias con armas de un personaje
 * aplicando las reglas de D&D 5.5e (PHB 2024 / SRD 5.2.1) tanto para la clase primaria
 * como para las multiclases secundarias (Reglas_de_Multiclase.md §2), subclases, objetos y concesiones.
 */
export function resolveCharacterWeaponProficienciesSummary(
  character: Character
): CharacterWeaponProficienciesSummary {
  const ordered = parseClassesOrdered(character);
  const primary = ordered[0];
  const secondary = ordered.slice(1);
  const notesNorm = normalizeText(`${character.character_class || ''} ${character.player_notes || ''}`);

  let hasAllSimple = false;
  let hasAllMartial = false;
  let hasMartialFinesseOrLight = false;
  let hasMartialLight = false;
  let hasFirearms = false;
  let hasWeaponMasteryFeature = false;
  const specificWeapons = new Set<string>();
  const sources: string[] = [];

  if (primary) {
    const cls = normalizeText(primary.class || '');
    const sub = normalizeText(primary.subclass || '');

    if (matchesClass(cls, 'guerrero', 'fighter', 'barbaro', 'barbarian', 'paladin', 'explorador', 'ranger', 'guardabosques')) {
      hasAllSimple = true;
      hasAllMartial = true;
      hasWeaponMasteryFeature = true;
      sources.push(`${primary.class} (armas simples y marciales)`);
    } else if (matchesClass(cls, 'picaro', 'rogue')) {
      hasAllSimple = true;
      hasMartialFinesseOrLight = true;
      hasWeaponMasteryFeature = true;
      sources.push(`${primary.class} (simples + marciales Sutil/Ligera)`);
    } else if (matchesClass(cls, 'monje', 'monk')) {
      hasAllSimple = true;
      hasMartialLight = true;
      sources.push(`${primary.class} (simples + marciales Ligeras)`);
    } else if (matchesClass(cls, 'artific')) {
      hasAllSimple = true;
      hasFirearms = true;
      sources.push(`${primary.class} (armas simples y de fuego)`);
      if (hasMartialSubclass(cls, sub, notesNorm)) {
        hasAllMartial = true;
        sources.push(`${primary.class} (${primary.subclass}: armas marciales)`);
      }
    } else if (matchesClass(cls, 'bardo', 'bard', 'brujo', 'warlock', 'clerigo', 'cleric', 'druida', 'druid', 'mago', 'wizard', 'hechicero', 'sorcerer')) {
      hasAllSimple = true;
      sources.push(`${primary.class} (armas simples)`);
      if (hasMartialSubclass(cls, sub, notesNorm)) {
        hasAllMartial = true;
        sources.push(`${primary.class} (${primary.subclass || 'Orden Marcial'}: armas marciales)`);
      }
    } else {
      // Fallback conservador para clases personalizadas desconocidas
      hasAllSimple = true;
      sources.push(`${primary.class || 'Aventurero'} (armas simples)`);
    }
  } else {
    hasAllSimple = true;
  }

  // Multiclases secundarias (Regla oficial SRD 5.2.1 / Reglas_de_Multiclase.md §2)
  for (const sec of secondary) {
    const cls = normalizeText(sec.class || '');
    const sub = normalizeText(sec.subclass || '');

    if (matchesClass(cls, 'guerrero', 'fighter', 'barbaro', 'barbarian', 'paladin', 'explorador', 'ranger', 'guardabosques')) {
      hasAllMartial = true;
      if (sec.level >= 1) hasWeaponMasteryFeature = true;
      sources.push(`Multiclase ${sec.class} (armas marciales)`);
    } else if (matchesClass(cls, 'brujo', 'warlock')) {
      hasAllSimple = true;
      sources.push(`Multiclase ${sec.class} (armas simples)`);
      if (hasMartialSubclass(cls, sub, '')) {
        hasAllMartial = true;
        sources.push(`Multiclase ${sec.class} (${sec.subclass}: armas marciales)`);
      }
    } else if (hasMartialSubclass(cls, sub, '')) {
      hasAllMartial = true;
      sources.push(`Multiclase ${sec.class} (${sec.subclass}: armas marciales)`);
    } else if (matchesClass(cls, 'picaro', 'rogue') && sec.level >= 1) {
      hasWeaponMasteryFeature = true;
    }
    // Bardo, Clérigo, Druida, Hechicero, Mago, Monje y Pícaro NO añaden nuevas competencias con armas al entrar por multiclase en 5.5e.
  }

  // Objetos equipados/sintonizados que otorgan competencias (ej. Brazales de arquería)
  for (const item of character.inventory || []) {
    const isActive = item.equipped && (!item.requires_attunement || item.attuned);
    if (!isActive) continue;
    const itemNorm = normalizeText(`${item.slug} ${item.name}`);
    if (itemNorm.includes('brazales de arqueria') || itemNorm.includes('bracers of archery')) {
      specificWeapons.add('arco-corto');
      specificWeapons.add('arco-largo');
      sources.push(`${item.name} (arco corto y arco largo)`);
    }
  }

  // Competencias explícitas declaradas en la ficha (dotes como Maestro de Armas, concesiones de mesa, etc.)
  for (const rawProf of character.weapon_proficiencies || []) {
    const norm = normalizeText(rawProf);
    if (!norm) continue;
    if (norm === 'simple' || norm === 'simples' || norm === 'armas simples' || norm === 'armas sencillas') {
      hasAllSimple = true;
      sources.push('Competencia explícita: armas simples');
    } else if (norm === 'martial' || norm === 'marcial' || norm === 'marciales' || norm === 'armas marciales') {
      hasAllMartial = true;
      sources.push('Competencia explícita: armas marciales');
    } else if (norm === 'firearm' || norm === 'armas de fuego') {
      hasFirearms = true;
      sources.push('Competencia explícita: armas de fuego');
    } else {
      const base = resolveBaseWeaponSpec(rawProf);
      const weaponSlug = base?.id ?? slugify(rawProf);
      if (weaponSlug) {
        specificWeapons.add(weaponSlug);
        sources.push(`Competencia explícita: ${base?.name || rawProf}`);
      }
    }
  }

  // Dote de Maestro de Armas si existe en player_notes
  if (notesNorm.includes('maestro de armas') || notesNorm.includes('weapon mastery')) {
    hasWeaponMasteryFeature = true;
  }

  return {
    primaryClass: primary?.class || '',
    secondaryClasses: secondary.map(s => s.class),
    hasAllSimple,
    hasAllMartial,
    hasMartialFinesseOrLight,
    hasMartialLight,
    hasFirearms,
    specificWeapons: Array.from(specificWeapons),
    hasWeaponMasteryFeature,
    sources
  };
}

function inferCategoryFromNotes(item: InventoryItem): WeaponCategory | undefined {
  const txt = normalizeText(`${item.name} ${item.notes || ''} ${(item.tags || []).join(' ')}`);
  if (txt.includes('arma de fuego') || txt.includes('firearm')) return 'firearm';
  if (txt.includes('arma marcial') || txt.includes('marcial')) return 'martial';
  if (txt.includes('arma simple') || txt.includes('arma sencilla') || txt.includes('simple') || txt.includes('sencilla')) {
    return 'simple';
  }
  return undefined;
}

/**
 * Determina si un personaje es competente con un arma concreta de su inventario
 * y explica las fuentes o el motivo de falta de competencia.
 */
export function resolveWeaponProficiency(
  character: Character,
  itemOrWeapon: InventoryItem | WeaponMetadata
): WeaponProficiencyResolution {
  const summary = resolveCharacterWeaponProficienciesSummary(character);
  const isInventoryItem = 'slug' in itemOrWeapon && 'name' in itemOrWeapon;

  const rawWeapon: Partial<WeaponMetadata> | undefined = isInventoryItem
    ? itemOrWeapon.weapon
    : itemOrWeapon;
  const fallbackName = isInventoryItem ? itemOrWeapon.name : rawWeapon?.weaponType;

  const enriched = enrichWeaponMetadataWithBase(rawWeapon, fallbackName);
  const weaponType = enriched?.weaponType ?? resolveBaseWeaponSpec(fallbackName)?.id;
  const weaponCategory: WeaponCategory | 'unknown' =
    enriched?.weaponCategory ??
    (isInventoryItem ? inferCategoryFromNotes(itemOrWeapon) : undefined) ??
    'unknown';

  const isFinesse = Boolean(enriched?.finesse);
  const isLight = Boolean(enriched?.light);

  // 1. Armas sin clasificar / ataque natural / desarmado
  if (weaponCategory === 'unarmed') {
    return {
      isProficient: true,
      masteryEligible: false,
      weaponCategory,
      weaponType,
      sources: ['Ataque desarmado universal (5.5e)'],
      reason: 'Todo personaje es competente con sus ataques desarmados.'
    };
  }

  // 2. Competencia específica por arma concreta (ej. Brazales de arquería o concesión de ficha)
  if (
    weaponType &&
    summary.specificWeapons.includes(weaponType)
  ) {
    return {
      isProficient: true,
      masteryEligible: summary.hasWeaponMasteryFeature,
      weaponCategory,
      weaponType,
      sources: summary.sources,
      reason: `Competente específicamente con ${resolveBaseWeaponSpec(weaponType)?.name || weaponType}.`
    };
  }

  if (isInventoryItem && summary.specificWeapons.includes(slugify(itemOrWeapon.name))) {
    return {
      isProficient: true,
      masteryEligible: summary.hasWeaponMasteryFeature,
      weaponCategory,
      weaponType,
      sources: summary.sources,
      reason: `Competente específicamente con ${itemOrWeapon.name}.`
    };
  }

  // 3. Armas Simples
  if (weaponCategory === 'simple') {
    const ok = summary.hasAllSimple;
    return {
      isProficient: ok,
      masteryEligible: ok && summary.hasWeaponMasteryFeature,
      weaponCategory,
      weaponType,
      sources: summary.sources,
      reason: ok
        ? 'Competente con armas simples.'
        : 'Tu clase actual no otorga competencia con armas simples.'
    };
  }

  // 4. Armas de Fuego
  if (weaponCategory === 'firearm') {
    const ok = summary.hasFirearms;
    return {
      isProficient: ok,
      masteryEligible: ok && summary.hasWeaponMasteryFeature,
      weaponCategory,
      weaponType,
      sources: summary.sources,
      reason: ok
        ? 'Competente con armas de fuego.'
        : 'Requiere competencia con armas de fuego (ej. Artífice).'
    };
  }

  // 5. Armas Marciales (evaluando subcategorías de Pícaro y Monje)
  if (weaponCategory === 'martial') {
    if (summary.hasAllMartial) {
      return {
        isProficient: true,
        masteryEligible: summary.hasWeaponMasteryFeature,
        weaponCategory,
        weaponType,
        sources: summary.sources,
        reason: 'Competente con todas las armas marciales.'
      };
    }
    if (summary.hasMartialFinesseOrLight && (isFinesse || isLight)) {
      return {
        isProficient: true,
        masteryEligible: summary.hasWeaponMasteryFeature,
        weaponCategory,
        weaponType,
        sources: summary.sources,
        reason: `Competente como Pícaro (arma marcial con propiedad ${isFinesse ? 'Sutil/Precisión' : 'Ligera'}).`
      };
    }
    if (summary.hasMartialLight && isLight) {
      return {
        isProficient: true,
        masteryEligible: summary.hasWeaponMasteryFeature,
        weaponCategory,
        weaponType,
        sources: summary.sources,
        reason: 'Competente como Monje (arma marcial con propiedad Ligera).'
      };
    }

    const secondaryMonkHint =
      summary.secondaryClasses.some(c => normalizeText(c).includes('monje') || normalizeText(c).includes('monk')) &&
      isLight
        ? ' En D&D 5.5e, hacer multiclase a Monje no otorga competencias adicionales con armas marciales Ligeras.'
        : '';

    return {
      isProficient: false,
      masteryEligible: false,
      weaponCategory,
      weaponType,
      sources: summary.sources,
      reason: `Sin competencia con armas marciales (${resolveBaseWeaponSpec(weaponType || '')?.name || (isInventoryItem ? itemOrWeapon.name : 'arma marcial')}). No suma bonificador de competencia (+PB) al ataque.${secondaryMonkHint}`
    };
  }

  // 6. Categoría desconocida: asumir simple si hay competencia básica y advertir que falta clasificar
  return {
    isProficient: summary.hasAllSimple,
    masteryEligible: false,
    weaponCategory: 'unknown',
    weaponType,
    sources: summary.sources,
    reason: 'Categoría de arma no especificada; se asume arma simple estándar.'
  };
}
