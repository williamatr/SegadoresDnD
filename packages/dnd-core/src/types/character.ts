import type { ActiveEffect } from './effects.ts';
import type { SpellSlotPool } from './spells.ts';
import type { WeaponMasteryPropertyId } from '../rules/weapon-mastery.ts';

export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export type AbilityCodeEs = 'FUE' | 'DES' | 'CON' | 'INT' | 'SAB' | 'CAR';

export interface AbilityScores {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export type ProficiencyLevel = 'none' | 'half' | 'proficient' | 'expertise';

export interface SkillEntry {
  bonus: number;
  base_bonus?: number;
  proficiency: ProficiencyLevel;
}

export type SkillsMap = Record<string, SkillEntry | number>;

export interface MulticlassEntry {
  class: string;
  subclass?: string;
  level: number;
}

export interface SpellcastingStat {
  source: string;
  ability: AbilityCodeEs | string;
  ability_en: 'INT' | 'WIS' | 'CHA' | string;
  save_dc: number | null;
  attack_bonus: number | null;
}

export type RestRechargeType = 'short_rest' | 'long_rest' | 'passive' | 'dawn';

export interface ClassResource {
  id: string;
  name: string;
  max: number;
  used: number;
  recharge: RestRechargeType;
  notes?: string;
  description?: string;
}

export type InventoryCategory = 'weapon' | 'armor' | 'shield' | 'magic_item' | 'gear' | 'consumable' | 'general';

export type WeaponCategory = 'simple' | 'martial' | 'firearm' | 'unarmed';

export type FightingStyleId =
  | 'archery'
  | 'defense'
  | 'dueling'
  | 'great_weapon_fighting'
  | 'two_weapon_fighting'
  | 'thrown_weapon_fighting';

export interface WeaponExtraDamageComponent {
  dice: string;
  type: string;
}

export interface WeaponActivationSpec {
  actionType: 'bonus_action' | 'action' | 'free';
  label: string;
  extraDamage?: WeaponExtraDamageComponent[];
  unlocksOnHitIds?: string[];
}

export interface WeaponConditionalDamageSpec {
  id: string;
  label: string;
  conditionText: string;
  dice: string;
  type: string;
}

export interface WeaponOnHitEffectSpec {
  id: string;
  name: string;
  requiresActivation?: boolean;
  saveAbility?: AbilityCodeEs;
  saveDc?: number;
  conditionApplied?: string;
  durationDice?: string;
  durationText?: string;
  recurringDamage?: {
    dice: string;
    type: string;
    timing?: 'start_of_turn' | 'end_of_turn';
  };
  requiresComboPartnerSlug?: string;
  description: string;
}

export interface WeaponSetBonusSpec {
  setId: string;
  name: string;
  rangeFeet?: number;
  grantsImmunities?: string[];
  description?: string;
}

export interface WeaponTacticalState {
  grip?: 'one_handed' | 'two_handed';
  abilityChoice?: 'str' | 'dex';
  magicActive?: boolean;
  activeConditionalIds?: string[];
}

export interface WeaponMetadata {
  weaponCategory?: WeaponCategory; // ej. 'simple', 'martial'
  weaponType?: string; // ej. 'espada-larga', 'estoque', 'cimitarra', 'daga'
  masteryProperty?: WeaponMasteryPropertyId;
  damageDice: string; // ej. '1d8'
  damageType: string; // ej. 'cortante', 'perforante', 'contundente'
  versatileDice?: string; // ej. '1d10'
  finesse?: boolean; // Propiedad Sutil / Precisión
  ranged?: boolean;
  light?: boolean;
  heavy?: boolean;
  twoHanded?: boolean;
  thrownRange?: string;
  range?: string; // ej. '80/320 pies'
  magicalBonus?: number; // ej. +1, +2
  extraDamage?: WeaponExtraDamageComponent[]; // ej. [{ dice: '2d6', type: 'eléctrico' }] (pasivo siempre activo)
  activation?: WeaponActivationSpec; // ej. Palabra de mando (Acción adicional)
  conditionalDamage?: WeaponConditionalDamageSpec[]; // ej. +3d6 cortante contra Dragones
  onHitEffect?: string;
  onHitEffects?: WeaponOnHitEffectSpec[];
  setBonus?: WeaponSetBonusSpec;
}

export interface ArmorMetadata {
  armorType: 'light' | 'medium' | 'heavy' | 'shield';
  baseAc: number; // ej. 18 para placas, 16 para cota de malla de mithral, 2 para escudo
  magicalBonus?: number;
  maxDexBonus?: number | null; // null = sin límite, 2 = armadura media, 0 = pesada
  stealthDisadvantage?: boolean;
  isMithral?: boolean;
}

export interface InventoryItem {
  slug: string;
  name: string;
  category: InventoryCategory;
  qty: number;
  equipped: boolean;
  requires_attunement: boolean;
  attuned: boolean;
  notes?: string;
  weapon?: WeaponMetadata;
  armor?: ArmorMetadata;
  tacticalState?: WeaponTacticalState;
  // Capacidades dinámicas de cargas y consumibles:
  charges?: number;
  maxCharges?: number;
  rechargeRule?: string; // ej. "Recupera 1d6+1 cargas cada día al amanecer"
  riskOnEmpty?: string;  // ej. "Si gastas la última carga tira 1d20: con un 1 se destruye"
  tags?: string[];
}

export interface CurrencyPurse {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
}

export interface CharacterPersonality {
  traits: string;
  ideals: string;
  bonds: string;
  flaws: string;
}

export interface DeathSaves {
  successes: number;
  failures: number;
}

/**
 * Contrato canónico 1:1 con public.characters y public.demo_characters en PostgreSQL.
 */
export interface Character {
  id?: string;
  player_id?: string | null;
  name: string;
  slug: string;
  character_class: string;
  level: number;
  race: string;
  background: string;
  alignment: string;
  experience_points: number;
  max_hp: number;
  current_hp: number;
  temp_hp: number;
  hit_dice_total: string;
  hit_dice_current: number;
  armor_class: number;
  speed: number;
  proficiency_bonus: number;
  passive_perception: number;
  initiative_modifier: number;
  spellcasting_ability: string | null;
  spell_save_dc: number | null;
  spell_attack_bonus: number | null;
  spellcasting_stats: SpellcastingStat[];
  ability_scores: AbilityScores;
  saving_throws_prof: AbilityCodeEs[];
  skills: SkillsMap;
  multiclass: MulticlassEntry[];
  weapon_proficiencies?: string[];
  fighting_styles?: FightingStyleId[];
  spell_slots: SpellSlotPool;
  prepared_spells: string[];
  known_spells: string[];
  inventory: InventoryItem[];
  currency: CurrencyPurse;
  class_resources: ClassResource[];
  personality: CharacterPersonality;
  appearance: string;
  backstory: string;
  player_notes: string;
  active_effects: ActiveEffect[];
  death_saves: DeathSaves;
  inspiration: boolean;
  exhaustion: number;
  concentrating_on: string | null;
  attunement_slots: number;
  source_file?: string | null;
  last_synced_at?: string;
  created_at?: string;
  updated_at?: string;
}
