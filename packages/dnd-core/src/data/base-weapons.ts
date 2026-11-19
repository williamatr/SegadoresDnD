import type { WeaponCategory, WeaponMetadata } from '../types/character.ts';
import type { WeaponMasteryPropertyId } from '../rules/weapon-mastery.ts';

export interface BaseWeaponSpec {
  id: string;
  name: string;
  aliases: string[];
  weaponCategory: WeaponCategory;
  damageDice: string;
  damageType: string;
  versatileDice?: string;
  finesse?: boolean;
  ranged?: boolean;
  light?: boolean;
  heavy?: boolean;
  twoHanded?: boolean;
  thrownRange?: string;
  range?: string;
  masteryProperty?: WeaponMasteryPropertyId;
}

export const BASE_WEAPONS_CATALOG: Record<string, BaseWeaponSpec> = {
  // === ARMAS SIMPLES CUERPO A CUERPO ===
  garrote: {
    id: 'garrote',
    name: 'Garrote',
    aliases: ['club', 'clava'],
    weaponCategory: 'simple',
    damageDice: '1d4',
    damageType: 'contundente',
    light: true,
    masteryProperty: 'slow'
  },
  daga: {
    id: 'daga',
    name: 'Daga',
    aliases: ['dagger', 'cuchillo', 'cuchillo pequeño', 'cuchillo-pequeno'],
    weaponCategory: 'simple',
    damageDice: '1d4',
    damageType: 'perforante',
    finesse: true,
    light: true,
    thrownRange: '20/60',
    masteryProperty: 'nick'
  },
  'gran-garrote': {
    id: 'gran-garrote',
    name: 'Gran garrote',
    aliases: ['greatclub', 'garrote grande'],
    weaponCategory: 'simple',
    damageDice: '1d8',
    damageType: 'contundente',
    twoHanded: true,
    masteryProperty: 'push'
  },
  'hacha-de-mano': {
    id: 'hacha-de-mano',
    name: 'Hacha de mano',
    aliases: ['handaxe', 'hachuela'],
    weaponCategory: 'simple',
    damageDice: '1d6',
    damageType: 'cortante',
    light: true,
    thrownRange: '20/60',
    masteryProperty: 'vex'
  },
  jabalina: {
    id: 'jabalina',
    name: 'Jabalina',
    aliases: ['javelin'],
    weaponCategory: 'simple',
    damageDice: '1d6',
    damageType: 'perforante',
    thrownRange: '30/120',
    masteryProperty: 'slow'
  },
  'martillo-ligero': {
    id: 'martillo-ligero',
    name: 'Martillo ligero',
    aliases: ['light hammer', 'light-hammer'],
    weaponCategory: 'simple',
    damageDice: '1d4',
    damageType: 'contundente',
    light: true,
    thrownRange: '20/60',
    masteryProperty: 'nick'
  },
  maza: {
    id: 'maza',
    name: 'Maza',
    aliases: ['mace'],
    weaponCategory: 'simple',
    damageDice: '1d6',
    damageType: 'contundente',
    masteryProperty: 'sap'
  },
  baston: {
    id: 'baston',
    name: 'Bastón',
    aliases: ['quarterstaff', 'vara', 'cayado', 'baston arcano', 'baston-arcano'],
    weaponCategory: 'simple',
    damageDice: '1d6',
    damageType: 'contundente',
    versatileDice: '1d8',
    masteryProperty: 'topple'
  },
  hoz: {
    id: 'hoz',
    name: 'Hoz',
    aliases: ['sickle'],
    weaponCategory: 'simple',
    damageDice: '1d4',
    damageType: 'cortante',
    light: true,
    masteryProperty: 'nick'
  },
  lanza: {
    id: 'lanza',
    name: 'Lanza',
    aliases: ['spear', 'pica corta'],
    weaponCategory: 'simple',
    damageDice: '1d6',
    damageType: 'perforante',
    versatileDice: '1d8',
    thrownRange: '20/60',
    masteryProperty: 'sap'
  },

  // === ARMAS SIMPLES A DISTANCIA ===
  'ballesta-ligera': {
    id: 'ballesta-ligera',
    name: 'Ballesta ligera',
    aliases: ['light crossbow', 'light-crossbow'],
    weaponCategory: 'simple',
    damageDice: '1d8',
    damageType: 'perforante',
    ranged: true,
    twoHanded: true,
    range: '80/320 pies',
    masteryProperty: 'slow'
  },
  dardo: {
    id: 'dardo',
    name: 'Dardo',
    aliases: ['dart'],
    weaponCategory: 'simple',
    damageDice: '1d4',
    damageType: 'perforante',
    finesse: true,
    ranged: true,
    thrownRange: '20/60',
    masteryProperty: 'vex'
  },
  'arco-corto': {
    id: 'arco-corto',
    name: 'Arco corto',
    aliases: ['shortbow'],
    weaponCategory: 'simple',
    damageDice: '1d6',
    damageType: 'perforante',
    ranged: true,
    twoHanded: true,
    range: '80/320 pies',
    masteryProperty: 'vex'
  },
  honda: {
    id: 'honda',
    name: 'Honda',
    aliases: ['sling'],
    weaponCategory: 'simple',
    damageDice: '1d4',
    damageType: 'contundente',
    ranged: true,
    range: '30/120 pies',
    masteryProperty: 'slow'
  },

  // === ARMAS MARCIALES CUERPO A CUERPO ===
  'hacha-de-batalla': {
    id: 'hacha-de-batalla',
    name: 'Hacha de batalla',
    aliases: ['battleaxe'],
    weaponCategory: 'martial',
    damageDice: '1d8',
    damageType: 'cortante',
    versatileDice: '1d10',
    masteryProperty: 'topple'
  },
  mangual: {
    id: 'mangual',
    name: 'Mangual',
    aliases: ['flail'],
    weaponCategory: 'martial',
    damageDice: '1d8',
    damageType: 'contundente',
    masteryProperty: 'sap'
  },
  guja: {
    id: 'guja',
    name: 'Guja',
    aliases: ['glaive'],
    weaponCategory: 'martial',
    damageDice: '1d10',
    damageType: 'cortante',
    heavy: true,
    twoHanded: true,
    masteryProperty: 'graze'
  },
  'hacha-a-dos-manos': {
    id: 'hacha-a-dos-manos',
    name: 'Hacha a dos manos',
    aliases: ['greataxe', 'gran hacha'],
    weaponCategory: 'martial',
    damageDice: '1d12',
    damageType: 'cortante',
    heavy: true,
    twoHanded: true,
    masteryProperty: 'cleave'
  },
  espadon: {
    id: 'espadon',
    name: 'Espadón',
    aliases: ['greatsword', 'mandoble'],
    weaponCategory: 'martial',
    damageDice: '2d6',
    damageType: 'cortante',
    heavy: true,
    twoHanded: true,
    masteryProperty: 'graze'
  },
  alabarda: {
    id: 'alabarda',
    name: 'Alabarda',
    aliases: ['halberd'],
    weaponCategory: 'martial',
    damageDice: '1d10',
    damageType: 'cortante',
    heavy: true,
    twoHanded: true,
    masteryProperty: 'cleave'
  },
  'lanza-de-caballeria': {
    id: 'lanza-de-caballeria',
    name: 'Lanza de caballería',
    aliases: ['lance'],
    weaponCategory: 'martial',
    damageDice: '1d10',
    damageType: 'perforante',
    heavy: true,
    masteryProperty: 'topple'
  },
  'espada-larga': {
    id: 'espada-larga',
    name: 'Espada larga',
    aliases: ['longsword'],
    weaponCategory: 'martial',
    damageDice: '1d8',
    damageType: 'cortante',
    versatileDice: '1d10',
    masteryProperty: 'topple'
  },
  'maza-a-dos-manos': {
    id: 'maza-a-dos-manos',
    name: 'Maza a dos manos',
    aliases: ['maul', 'martillo a dos manos'],
    weaponCategory: 'martial',
    damageDice: '2d6',
    damageType: 'contundente',
    heavy: true,
    twoHanded: true,
    masteryProperty: 'topple'
  },
  'lucero-del-alba': {
    id: 'lucero-del-alba',
    name: 'Lucero del alba',
    aliases: ['morningstar', 'estrella del alba'],
    weaponCategory: 'martial',
    damageDice: '1d8',
    damageType: 'perforante',
    masteryProperty: 'sap'
  },
  pica: {
    id: 'pica',
    name: 'Pica',
    aliases: ['pike'],
    weaponCategory: 'martial',
    damageDice: '1d10',
    damageType: 'perforante',
    heavy: true,
    twoHanded: true,
    masteryProperty: 'push'
  },
  estoque: {
    id: 'estoque',
    name: 'Estoque',
    aliases: ['rapier', 'ropera'],
    weaponCategory: 'martial',
    damageDice: '1d8',
    damageType: 'perforante',
    finesse: true,
    masteryProperty: 'vex'
  },
  cimitarra: {
    id: 'cimitarra',
    name: 'Cimitarra',
    aliases: ['scimitar'],
    weaponCategory: 'martial',
    damageDice: '1d6',
    damageType: 'cortante',
    finesse: true,
    light: true,
    masteryProperty: 'nick'
  },
  'espada-corta': {
    id: 'espada-corta',
    name: 'Espada corta',
    aliases: ['shortsword'],
    weaponCategory: 'martial',
    damageDice: '1d6',
    damageType: 'perforante',
    finesse: true,
    light: true,
    masteryProperty: 'vex'
  },
  tridente: {
    id: 'tridente',
    name: 'Tridente',
    aliases: ['trident'],
    weaponCategory: 'martial',
    damageDice: '1d8',
    damageType: 'perforante',
    versatileDice: '1d10',
    thrownRange: '20/60',
    masteryProperty: 'topple'
  },
  'martillo-de-guerra': {
    id: 'martillo-de-guerra',
    name: 'Martillo de guerra',
    aliases: ['warhammer'],
    weaponCategory: 'martial',
    damageDice: '1d8',
    damageType: 'contundente',
    versatileDice: '1d10',
    masteryProperty: 'push'
  },
  'pico-de-guerra': {
    id: 'pico-de-guerra',
    name: 'Pico de guerra',
    aliases: ['war pick', 'war-pick'],
    weaponCategory: 'martial',
    damageDice: '1d8',
    damageType: 'perforante',
    versatileDice: '1d10',
    masteryProperty: 'sap'
  },
  latigo: {
    id: 'latigo',
    name: 'Látigo',
    aliases: ['whip'],
    weaponCategory: 'martial',
    damageDice: '1d4',
    damageType: 'cortante',
    finesse: true,
    masteryProperty: 'slow'
  },

  // === ARMAS MARCIALES A DISTANCIA ===
  cerbatana: {
    id: 'cerbatana',
    name: 'Cerbatana',
    aliases: ['blowgun'],
    weaponCategory: 'martial',
    damageDice: '1',
    damageType: 'perforante',
    ranged: true,
    range: '25/100 pies',
    masteryProperty: 'vex'
  },
  'ballesta-de-mano': {
    id: 'ballesta-de-mano',
    name: 'Ballesta de mano',
    aliases: ['hand crossbow', 'hand-crossbow'],
    weaponCategory: 'martial',
    damageDice: '1d6',
    damageType: 'perforante',
    light: true,
    ranged: true,
    range: '30/120 pies',
    masteryProperty: 'vex'
  },
  'ballesta-pesada': {
    id: 'ballesta-pesada',
    name: 'Ballesta pesada',
    aliases: ['heavy crossbow', 'heavy-crossbow'],
    weaponCategory: 'martial',
    damageDice: '1d10',
    damageType: 'perforante',
    heavy: true,
    ranged: true,
    twoHanded: true,
    range: '100/400 pies',
    masteryProperty: 'push'
  },
  'arco-largo': {
    id: 'arco-largo',
    name: 'Arco largo',
    aliases: ['longbow'],
    weaponCategory: 'martial',
    damageDice: '1d8',
    damageType: 'perforante',
    heavy: true,
    ranged: true,
    twoHanded: true,
    range: '150/600 pies',
    masteryProperty: 'slow'
  },

  // === ARMAS DE FUEGO (SRD / DMG) ===
  pistola: {
    id: 'pistola',
    name: 'Pistola',
    aliases: ['pistol'],
    weaponCategory: 'firearm',
    damageDice: '1d10',
    damageType: 'perforante',
    ranged: true,
    range: '30/90 pies',
    masteryProperty: 'vex'
  },
  mosquete: {
    id: 'mosquete',
    name: 'Mosquete',
    aliases: ['musket'],
    weaponCategory: 'firearm',
    damageDice: '1d12',
    damageType: 'perforante',
    ranged: true,
    twoHanded: true,
    range: '40/120 pies',
    masteryProperty: 'slow'
  }
};

function normalizeLookup(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function slugifyLookup(value: string): string {
  return normalizeLookup(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const ORDERED_WEAPON_KEYS = Object.keys(BASE_WEAPONS_CATALOG).sort((a, b) => b.length - a.length);

/**
 * Resuelve la especificación base SRD de un arma a partir de su `weaponType`, nombre, slug o subtítulo.
 */
export function resolveBaseWeaponSpec(input?: string | null): BaseWeaponSpec | undefined {
  if (!input) return undefined;
  const slug = slugifyLookup(input);
  if (!slug) return undefined;

  if (BASE_WEAPONS_CATALOG[slug]) {
    return BASE_WEAPONS_CATALOG[slug];
  }

  // Coincidencia exacta con aliases
  for (const key of ORDERED_WEAPON_KEYS) {
    const spec = BASE_WEAPONS_CATALOG[key];
    for (const alias of spec.aliases) {
      if (slug === slugifyLookup(alias)) {
        return spec;
      }
    }
  }

  // Coincidencia por inclusión ordenada de mayor a menor longitud (evita que "espada" colisione mal o "maza" gane a "maza-a-dos-manos")
  const norm = normalizeLookup(input);
  for (const key of ORDERED_WEAPON_KEYS) {
    const spec = BASE_WEAPONS_CATALOG[key];
    const candidates = [key, spec.name, ...spec.aliases];
    for (const candidate of candidates) {
      const candNorm = normalizeLookup(candidate);
      const candSlug = slugifyLookup(candidate);
      if (
        (candSlug && (slug === candSlug || slug.includes(candSlug))) ||
        (candNorm && norm.includes(candNorm))
      ) {
        return spec;
      }
    }
  }

  return undefined;
}

/**
 * Combina metadatos parciales de arma con su definición base SRD del catálogo.
 */
export function enrichWeaponMetadataWithBase(
  weapon: Partial<WeaponMetadata> | undefined,
  fallbackNameOrSlug?: string
): WeaponMetadata | undefined {
  const base =
    resolveBaseWeaponSpec(weapon?.weaponType) ||
    resolveBaseWeaponSpec(fallbackNameOrSlug);

  if (!weapon && !base) return undefined;

  return {
    weaponCategory: weapon?.weaponCategory ?? base?.weaponCategory,
    weaponType: weapon?.weaponType ?? base?.id,
    masteryProperty: weapon?.masteryProperty ?? base?.masteryProperty,
    damageDice: weapon?.damageDice || base?.damageDice || '1d6',
    damageType: weapon?.damageType || base?.damageType || 'cortante',
    versatileDice: weapon?.versatileDice ?? base?.versatileDice,
    finesse: weapon?.finesse ?? base?.finesse,
    ranged: weapon?.ranged ?? base?.ranged,
    light: weapon?.light ?? base?.light,
    heavy: weapon?.heavy ?? base?.heavy,
    twoHanded: weapon?.twoHanded ?? base?.twoHanded,
    thrownRange: weapon?.thrownRange ?? base?.thrownRange,
    range: weapon?.range ?? base?.range,
    magicalBonus: weapon?.magicalBonus,
    extraDamage: weapon?.extraDamage,
    activation: weapon?.activation,
    conditionalDamage: weapon?.conditionalDamage,
    onHitEffect: weapon?.onHitEffect,
    onHitEffects: weapon?.onHitEffects,
    setBonus: weapon?.setBonus
  };
}
