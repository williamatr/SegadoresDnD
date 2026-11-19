import type { ArmorMetadata, WeaponMetadata } from '@segadores/dnd-core';
import type { NoteVisibility } from './frontmatter.ts';
import type { ParsedGearData, ParsedGearSpellData } from '../parser/gear-parser.ts';

export interface SpellComponentsInfo {
  verbal: boolean;
  somatic: boolean;
  material: boolean;
  materialDescription?: string;
}

export interface SpellEntry {
  slug: string;
  name: string;
  level: number;
  levelLabel: string;
  school: string;
  castingTime: string;
  range: string;
  components: SpellComponentsInfo;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  classes: string[];
  description: string;
  higherLevels?: string;
  sourcePath?: string;
  visibility: NoteVisibility;
  tags: string[];
  gearSpell?: ParsedGearSpellData;
}

export type ItemCategory =
  | 'weapon'
  | 'armor'
  | 'shield'
  | 'magic_item'
  | 'gear'
  | 'consumable'
  | 'general';

export interface ItemEntry {
  slug: string;
  name: string;
  category: ItemCategory;
  rarity?: string;
  requiresAttunement: boolean;
  attunementDetails?: string;
  properties?: string[];
  description: string;
  sourcePath?: string;
  visibility: NoteVisibility;
  tags: string[];
  charges?: number;
  maxCharges?: number;
  rechargeRule?: string;
  riskOnEmpty?: string;
  weapon?: WeaponMetadata;
  armor?: ArmorMetadata;
  gearData?: ParsedGearData;
}
