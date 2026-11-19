/**
 * @segadores/dnd-core - Motor de Dominio de Armas (Weapon Mastery - D&D 5.5e / 2024)
 * Fuente Oficial Canónica:
 * - Player's Handbook (2024 / 5.5e): Capítulo 6 (Weapons).
 * - SRD 5.2.1 en Español: Dominio de armas (págs. 90–92).
 * - Dominio de Armas.md en la bóveda de Obsidian.
 */

export type WeaponMasteryPropertyId =
  | 'cleave'
  | 'graze'
  | 'nick'
  | 'push'
  | 'sap'
  | 'slow'
  | 'topple'
  | 'vex';

export interface WeaponMasteryDefinition {
  id: WeaponMasteryPropertyId;
  name: string;
  nameEn: string;
  trigger: 'on_hit' | 'on_miss' | 'on_attack';
  typicalWeapons: string[];
  description: string;
  tacticalEffect: string;
}

export const WEAPON_MASTERY_PROPERTIES: Record<WeaponMasteryPropertyId, WeaponMasteryDefinition> = {
  cleave: {
    id: 'cleave',
    name: 'Hendedura',
    nameEn: 'Cleave',
    trigger: 'on_hit',
    typicalWeapons: ['Hacha a dos manos', 'Alabarda'],
    description: 'Al impactar a una criatura con un ataque cuerpo a cuerpo, puedes realizar un segundo ataque contra otra criatura a 5 pies de ella que esté a tu alcance.',
    tacticalEffect: 'El segundo ataque inflige solo el daño base del arma, sin sumar tu modificador de característica.'
  },
  graze: {
    id: 'graze',
    name: 'Rozar',
    nameEn: 'Graze',
    trigger: 'on_miss',
    typicalWeapons: ['Espadón', 'Guja'],
    description: 'Si fallas una tirada de ataque contra una criatura, el arma aún le roza provocándole daño.',
    tacticalEffect: 'Inflige daño igual al modificador de la característica usada en el ataque (mínimo 1 de daño garantizado al fallar).'
  },
  nick: {
    id: 'nick',
    name: 'Muesca',
    nameEn: 'Nick',
    trigger: 'on_attack',
    typicalWeapons: ['Daga', 'Cimitarra', 'Hoz'],
    description: 'Te permite realizar el ataque adicional del combate con dos armas ligeras como parte de la propia acción de Atacar.',
    tacticalEffect: 'Libera por completo tu Acción Adicional para otros usos tácticos en el turno.'
  },
  push: {
    id: 'push',
    name: 'Empujar',
    nameEn: 'Push',
    trigger: 'on_hit',
    typicalWeapons: ['Pica', 'Lanza de caballería', 'Maza a dos manos', 'Bastón pesado'],
    description: 'Al impactar a una criatura de tamaño Grande o menor, puedes desplazarla físicamente.',
    tacticalEffect: 'Empuja al objetivo en línea recta hasta 10 pies lejos de ti sin tirada de salvación.'
  },
  sap: {
    id: 'sap',
    name: 'Debilitar',
    nameEn: 'Sap',
    trigger: 'on_hit',
    typicalWeapons: ['Maza', 'Mangual', 'Lucero del alba', 'Pica corta'],
    description: 'Al impactar a una criatura, le provocas un aturdimiento momentáneo.',
    tacticalEffect: 'El primer ataque que realice la criatura antes del inicio de tu siguiente turno tiene Desventaja.'
  },
  slow: {
    id: 'slow',
    name: 'Frenar',
    nameEn: 'Slow',
    trigger: 'on_hit',
    typicalWeapons: ['Ballesta ligera', 'Arco largo', 'Látigo', 'Garrote'],
    description: 'Al impactar e infligir daño a una criatura, entorpeces su movilidad.',
    tacticalEffect: 'La velocidad de movimiento del objetivo se reduce en 10 pies hasta el inicio de tu siguiente turno (no acumulable).'
  },
  topple: {
    id: 'topple',
    name: 'Derribar',
    nameEn: 'Topple',
    trigger: 'on_hit',
    typicalWeapons: ['Espada larga', 'Hacha de batalla', 'Tridente', 'Martillo de guerra'],
    description: 'Al impactar a una criatura, intentas hacerla perder el equilibrio y caer al suelo.',
    tacticalEffect: 'Fuerza a la criatura a superar una salvación de Constitución (CD = 8 + competencia + mod. característica de ataque) o caer Derribada (Prone).'
  },
  vex: {
    id: 'vex',
    name: 'Hostigar',
    nameEn: 'Vex',
    trigger: 'on_hit',
    typicalWeapons: ['Estoque', 'Espada corta', 'Arco corto', 'Dardo', 'Cerbatana'],
    description: 'Al impactar e infligir daño a una criatura, anticipas sus movimientos y encuentras un hueco en su defensa.',
    tacticalEffect: 'Obtienes Ventaja en tu siguiente tirada de ataque contra esa misma criatura antes del final de tu siguiente turno.'
  }
};

/**
 * Calcula la Clase de Dificultad (CD) para la propiedad Derribar (Topple):
 * CD = 8 + Bonificador de Competencia + Modificador de Característica del ataque.
 */
export function calculateToppleSaveDC(abilityModifier: number, proficiencyBonus: number): number {
  return 8 + abilityModifier + proficiencyBonus;
}

/**
 * Obtiene la definición canónica de una propiedad de maestría de arma.
 */
export function getWeaponMasteryDefinition(property: string): WeaponMasteryDefinition | undefined {
  const norm = property.toLowerCase().trim() as WeaponMasteryPropertyId;
  return WEAPON_MASTERY_PROPERTIES[norm];
}
