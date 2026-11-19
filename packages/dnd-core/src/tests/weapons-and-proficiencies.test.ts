import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_WEAPONS_CATALOG,
  calculateWeaponAttack,
  enrichWeaponMetadataWithBase,
  getContextualRules,
  resolveBaseWeaponSpec,
  resolveCharacterWeaponAttack,
  resolveCharacterWeaponProficienciesSummary,
  resolveWeaponProficiency,
  type Character,
  type InventoryItem
} from '../../index.ts';

function createSrdCharacter(overrides: Partial<Character> = {}): Character {
  return {
    name: 'Aventurero SRD',
    slug: 'aventurero-srd',
    character_class: 'Guerrero',
    level: 5,
    race: 'Humano',
    background: 'Soldado',
    alignment: 'Neutral',
    experience_points: 6500,
    max_hp: 44,
    current_hp: 44,
    temp_hp: 0,
    hit_dice_total: '5d10',
    hit_dice_current: 5,
    armor_class: 16,
    speed: 30,
    proficiency_bonus: 3,
    passive_perception: 12,
    initiative_modifier: 1,
    spellcasting_ability: null,
    spell_save_dc: null,
    spell_attack_bonus: null,
    spellcasting_stats: [],
    ability_scores: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
    saving_throws_prof: ['FUE', 'CON'],
    skills: {},
    multiclass: overrides.multiclass ?? [{ class: overrides.character_class || 'Guerrero', level: overrides.level ?? 5 }],
    spell_slots: {},
    prepared_spells: [],
    known_spells: [],
    inventory: [],
    currency: { cp: 0, sp: 0, ep: 0, gp: 50, pp: 0 },
    class_resources: [],
    personality: { traits: '', ideals: '', bonds: '', flaws: '' },
    appearance: '',
    backstory: '',
    active_effects: [],
    death_saves: { successes: 0, failures: 0 },
    inspiration: false,
    exhaustion: 0,
    concentrating_on: null,
    attunement_slots: 3,
    ...overrides
  };
}

const longswordItem: InventoryItem = {
  slug: 'espada-larga-srd',
  name: 'Espada Larga',
  category: 'weapon',
  qty: 1,
  equipped: true,
  requires_attunement: false,
  attuned: false,
  weapon: {
    weaponCategory: 'martial',
    weaponType: 'espada-larga',
    damageDice: '1d8',
    versatileDice: '1d10',
    damageType: 'cortante',
    masteryProperty: 'topple'
  }
};

const scimitarItem: InventoryItem = {
  slug: 'cimitarra-srd',
  name: 'Cimitarra',
  category: 'weapon',
  qty: 1,
  equipped: true,
  requires_attunement: false,
  attuned: false,
  weapon: {
    weaponCategory: 'martial',
    weaponType: 'cimitarra',
    damageDice: '1d6',
    damageType: 'cortante',
    finesse: true,
    light: true,
    masteryProperty: 'nick'
  }
};

const quarterstaffItem: InventoryItem = {
  slug: 'baston-srd',
  name: 'Bastón',
  category: 'weapon',
  qty: 1,
  equipped: true,
  requires_attunement: false,
  attuned: false,
  weapon: {
    weaponCategory: 'simple',
    weaponType: 'baston',
    damageDice: '1d6',
    versatileDice: '1d8',
    damageType: 'contundente'
  }
};

const longbowItem: InventoryItem = {
  slug: 'arco-largo-srd',
  name: 'Arco Largo',
  category: 'weapon',
  qty: 1,
  equipped: true,
  requires_attunement: false,
  attuned: false,
  weapon: {
    weaponCategory: 'martial',
    weaponType: 'arco-largo',
    damageDice: '1d8',
    damageType: 'perforante',
    ranged: true,
    twoHanded: true,
    range: '150/600 pies'
  }
};

describe('@segadores/dnd-core - Competencia con Armas, Catálogo SRD y Combate Táctico', () => {
  it('resuelve armas del catálogo SRD 5.2.1 y enriquece metadatos respetando overrides', () => {
    assert.ok(Object.keys(BASE_WEAPONS_CATALOG).length >= 25);
    const greatsword = resolveBaseWeaponSpec('mandoble');
    assert.equal(greatsword?.id, 'espadon');
    assert.equal(greatsword?.weaponCategory, 'martial');
    assert.equal(greatsword?.damageDice, '2d6');
    assert.equal(greatsword?.twoHanded, true);

    const enriched = enrichWeaponMetadataWithBase(
      {
        damageDice: '1d8',
        damageType: 'cortante',
        magicalBonus: 2
      },
      'Espada Larga de Hierro Frío'
    );
    assert.ok(enriched);
    assert.equal(enriched?.weaponType, 'espada-larga');
    assert.equal(enriched?.weaponCategory, 'martial');
    assert.equal(enriched?.versatileDice, '1d10');
    assert.equal(enriched?.magicalBonus, 2);

    assert.equal(enrichWeaponMetadataWithBase(undefined, 'Poción de Curación'), undefined);
  });

  it('determina competencias de armas por clase primaria según D&D 5.5e (Guerrero, Mago, Pícaro, Monje)', () => {
    const fighter = createSrdCharacter({
      character_class: 'Guerrero',
      multiclass: [{ class: 'Guerrero', level: 5 }]
    });
    assert.equal(resolveWeaponProficiency(fighter, longswordItem).isProficient, true);
    assert.equal(resolveWeaponProficiency(fighter, longswordItem).masteryEligible, true);

    const wizard = createSrdCharacter({
      character_class: 'Mago',
      multiclass: [{ class: 'Mago', level: 5 }],
      ability_scores: { str: 10, dex: 14, con: 12, int: 18, wis: 12, cha: 10 }
    });
    assert.equal(resolveWeaponProficiency(wizard, quarterstaffItem).isProficient, true);
    assert.equal(resolveWeaponProficiency(wizard, longswordItem).isProficient, false);
    assert.equal(resolveWeaponProficiency(wizard, scimitarItem).isProficient, false);
    assert.equal(resolveWeaponProficiency(wizard, longbowItem).isProficient, false);

    const rogue = createSrdCharacter({
      character_class: 'Pícaro',
      multiclass: [{ class: 'Pícaro', level: 5 }]
    });
    const rapier: InventoryItem = { ...longswordItem, name: 'Estoque', slug: 'estoque', weapon: { weaponCategory: 'martial', weaponType: 'estoque', damageDice: '1d8', damageType: 'perforante', finesse: true } };
    assert.equal(resolveWeaponProficiency(rogue, rapier).isProficient, true);
    assert.equal(resolveWeaponProficiency(rogue, scimitarItem).isProficient, true);
    assert.equal(resolveWeaponProficiency(rogue, longswordItem).isProficient, false);

    const monk = createSrdCharacter({
      character_class: 'Monje',
      multiclass: [{ class: 'Monje', level: 5 }]
    });
    assert.equal(resolveWeaponProficiency(monk, scimitarItem).isProficient, true);
    assert.equal(resolveWeaponProficiency(monk, rapier).isProficient, false);
  });

  it('aplica la tabla oficial de multiclase 5.5e (Mago/Monje NO hereda marciales; Mago/Guerrero SÍ; subclases marciales y Brazales de Arquería)', () => {
    // Mago 5 / Monje 2: Monje secundario no da competencias de armas en la tabla oficial de multiclase
    const wizardMonk = createSrdCharacter({
      character_class: 'Mago / Monje',
      level: 7,
      multiclass: [
        { class: 'Mago', level: 5 },
        { class: 'Monje', level: 2 }
      ]
    });
    assert.equal(resolveWeaponProficiency(wizardMonk, quarterstaffItem).isProficient, true);
    assert.equal(resolveWeaponProficiency(wizardMonk, scimitarItem).isProficient, false);

    // Mago 5 / Guerrero 1: Guerrero multiclase otorga armas marciales
    const wizardFighter = createSrdCharacter({
      character_class: 'Mago / Guerrero',
      level: 6,
      multiclass: [
        { class: 'Mago', level: 5 },
        { class: 'Guerrero', level: 1 }
      ]
    });
    assert.equal(resolveWeaponProficiency(wizardFighter, longswordItem).isProficient, true);

    // Clérigo Protector sí gana armas marciales; Clérigo Vida solo sencillas
    const protectorCleric = createSrdCharacter({
      character_class: 'Clérigo (Protector)',
      multiclass: [{ class: 'Clérigo', subclass: 'Protector', level: 3 }]
    });
    const lifeCleric = createSrdCharacter({
      character_class: 'Clérigo (Vida)',
      multiclass: [{ class: 'Clérigo', subclass: 'Vida', level: 3 }]
    });
    assert.equal(resolveWeaponProficiency(protectorCleric, longswordItem).isProficient, true);
    assert.equal(resolveWeaponProficiency(lifeCleric, longswordItem).isProficient, false);

    // Brazales de arquería solo otorgan competencia en arcos cuando están sintonizados
    const bracersUnattuned: InventoryItem = {
      slug: 'brazales-de-arqueria',
      name: 'Brazales de arquería',
      category: 'magic_item',
      qty: 1,
      equipped: true,
      requires_attunement: true,
      attuned: false
    };
    const wizardWithUnattunedBracers = createSrdCharacter({
      character_class: 'Mago',
      multiclass: [{ class: 'Mago', level: 5 }],
      inventory: [bracersUnattuned, longbowItem]
    });
    assert.equal(resolveWeaponProficiency(wizardWithUnattunedBracers, longbowItem).isProficient, false);

    const wizardWithAttunedBracers = createSrdCharacter({
      ...wizardWithUnattunedBracers,
      inventory: [{ ...bracersUnattuned, attuned: true }, longbowItem]
    });
    assert.equal(resolveWeaponProficiency(wizardWithAttunedBracers, longbowItem).isProficient, true);

    // Override explícito weapon_proficiencies
    const elfWizard = createSrdCharacter({
      character_class: 'Mago',
      multiclass: [{ class: 'Mago', level: 5 }],
      weapon_proficiencies: ['espada-larga']
    });
    assert.equal(resolveWeaponProficiency(elfWizard, longswordItem).isProficient, true);
  });

  it('impide sumar +PB al impacto si el personaje NO es competente con el arma equipada', () => {
    const wizard = createSrdCharacter({
      character_class: 'Mago',
      level: 5,
      proficiency_bonus: 3,
      multiclass: [{ class: 'Mago', level: 5 }],
      ability_scores: { str: 12, dex: 14, con: 12, int: 18, wis: 10, cha: 10 }, // FUE +1
      inventory: [longswordItem, quarterstaffItem]
    });

    const swordEval = resolveCharacterWeaponAttack(wizard, longswordItem);
    assert.equal(swordEval.proficiency.isProficient, false);
    assert.equal(swordEval.attack.attackBonus, 1, 'Sin competencia: solo FUE (+1), +0 de PB');

    const staffEval = resolveCharacterWeaponAttack(wizard, quarterstaffItem);
    assert.equal(staffEval.proficiency.isProficient, true);
    assert.equal(staffEval.attack.attackBonus, 4, 'Bastón competente: FUE (+1) + PB (+3) = +4');
  });

  it('aplica sintonización estricta, toggle versátil (1M/2M + aviso de escudo), palabra de mando y estilos de combate', () => {
    const stormBlade: InventoryItem = {
      slug: 'hoja-elemental-srd',
      name: 'Hoja Elemental SRD',
      category: 'weapon',
      qty: 1,
      equipped: true,
      requires_attunement: true,
      attuned: false,
      weapon: {
        weaponCategory: 'martial',
        weaponType: 'espada-larga',
        damageDice: '1d8',
        versatileDice: '1d10',
        damageType: 'cortante',
        magicalBonus: 2,
        activation: {
          actionType: 'bonus_action',
          label: 'Palabra de mando elemental',
          extraDamage: [{ dice: '1d6', type: 'fuego' }]
        },
        onHitEffects: [
          {
            id: 'burn',
            name: 'Llama Persistente',
            saveAbility: 'CON',
            saveDc: 15,
            recurringDamage: { dice: '1d4', type: 'fuego', timing: 'start_of_turn' },
            description: 'TS CON CD 15 o arde 1d4 fuego por turno.'
          },
          {
            id: 'flash',
            name: 'Destello Activado',
            requiresActivation: true,
            saveAbility: 'CON',
            saveDc: 14,
            conditionApplied: 'Cegado',
            description: 'TS CON CD 14 o Cegado.'
          }
        ],
        setBonus: {
          setId: 'pacto-elemental',
          name: 'Pacto Elemental',
          rangeFeet: 30,
          grantsImmunities: ['fuego'],
          description: 'Resistencia al fuego'
        }
      }
    };

    const shield: InventoryItem = {
      slug: 'escudo-srd',
      name: 'Escudo',
      category: 'shield',
      qty: 1,
      equipped: true,
      requires_attunement: false,
      attuned: false,
      armor: { armorType: 'shield', baseAc: 2 }
    };

    const fighter = createSrdCharacter({
      character_class: 'Guerrero',
      level: 5,
      proficiency_bonus: 3,
      ability_scores: { str: 18, dex: 12, con: 14, int: 10, wis: 10, cha: 10 }, // FUE +4
      fighting_styles: ['dueling', 'archery'],
      inventory: [stormBlade, shield, longbowItem]
    });

    // 1. Sin sintonizar: debe bloquear bono mágico +2, palabra de mando, efectos y setBonus aunque magicActive sea true
    const unattunedEval = resolveCharacterWeaponAttack(fighter, stormBlade, {
      grip: 'one_handed',
      magicActive: true
    });
    assert.equal(unattunedEval.attack.isAttunementBlocked, true);
    assert.equal(unattunedEval.attack.isMagicActive, false);
    assert.equal(unattunedEval.attack.attackBonus, 7, 'Sin sintonizar: FUE +4 + PB +3 = +7 (sin +2 mágico)');
    assert.equal(unattunedEval.attack.baseDamageFormula, '1d8 + 6 cortante', 'Sin +2 mágico pero con Estilo Duelo +2');
    assert.equal(unattunedEval.attack.activeExtraDamage.length, 0);
    assert.equal(unattunedEval.attack.activeOnHitEffects.length, 0);
    assert.equal(unattunedEval.attack.activeSetBonus, undefined);

    // 2. Sintonizada pero palabra de mando apagada (solo daño físico +2 mágico + efecto siempre activo)
    const attunedFighter: Character = {
      ...fighter,
      inventory: [{ ...stormBlade, attuned: true }, shield, longbowItem]
    };
    const offEval = resolveCharacterWeaponAttack(attunedFighter, attunedFighter.inventory[0], {
      grip: 'one_handed',
      magicActive: false
    });
    assert.equal(offEval.attack.isAttunementBlocked, false);
    assert.equal(offEval.attack.isMagicActive, false);
    assert.equal(offEval.attack.attackBonus, 9, 'FUE +4 + PB +3 + Mágico +2 = +9');
    assert.equal(offEval.attack.baseDamageFormula, '1d8 + 8 cortante', 'FUE +4 + Mágico +2 + Duelo +2 = +8');
    assert.equal(offEval.attack.activeExtraDamage.length, 0);
    assert.equal(offEval.attack.activeOnHitEffects.length, 1, 'Solo efecto que no requiere activación');
    assert.equal(offEval.attack.activeSetBonus?.name, 'Pacto Elemental');

    // 3. Empuñadura 2M con escudo equipado + Palabra de mando encendida
    const twoHandActiveEval = resolveCharacterWeaponAttack(
      attunedFighter,
      attunedFighter.inventory[0],
      { grip: 'two_handed', magicActive: true }
    );
    assert.equal(twoHandActiveEval.attack.gripUsed, 'two_handed');
    assert.equal(twoHandActiveEval.attack.baseDiceUsed, '1d10');
    assert.equal(twoHandActiveEval.attack.isMagicActive, true);
    assert.equal(
      twoHandActiveEval.attack.baseDamageFormula,
      '1d10 + 6 cortante',
      'A 2 manos ya no aplica Estilo Duelo (+2)'
    );
    assert.equal(
      twoHandActiveEval.attack.fullDamageFormula,
      '1d10 + 6 cortante + 1d6 fuego'
    );
    assert.equal(twoHandActiveEval.attack.activeOnHitEffects.length, 2, 'Desbloquea el efecto que requiere activación');
    assert.ok(
      twoHandActiveEval.attack.warnings.some(w => w.toLowerCase().includes('escudo')),
      'Debe advertir conflicto de 2 manos con escudo equipado'
    );

    // 4. Estilo Arquería (+2 ataque a distancia)
    const bowEval = resolveCharacterWeaponAttack(attunedFighter, longbowItem);
    assert.equal(bowEval.attack.attackBonus, 6, 'DES +1 + PB +3 + Arquería +2 = +6');
  });

  it('soporta armas Sutiles (FUE vs DES manual) y Ataque Furtivo con FUE y regla contextual de competencias', () => {
    const rogueWithGauntlets = createSrdCharacter({
      character_class: 'Pícaro',
      level: 5,
      proficiency_bonus: 3,
      multiclass: [{ class: 'Pícaro', level: 5 }],
      ability_scores: { str: 10, dex: 14, con: 12, int: 12, wis: 10, cha: 10 }, // DES +2, FUE efectiva 19 (+4)
      inventory: [
        {
          slug: 'guanteletes-de-fuerza-de-ogro',
          name: 'Guanteletes de fuerza de ogro',
          category: 'magic_item',
          qty: 1,
          equipped: true,
          requires_attunement: true,
          attuned: true
        },
        scimitarItem,
        longswordItem
      ]
    });

    const strEval = resolveCharacterWeaponAttack(rogueWithGauntlets, scimitarItem);
    assert.equal(strEval.attack.abilityUsed, 'FUE');
    assert.equal(strEval.attack.attackBonus, 7, 'FUE 19 (+4) + PB (+3) = +7');
    assert.equal(strEval.attack.sneakAttackEligible, true);
    assert.equal(strEval.attack.sneakAttackDice, '3d6');

    const dexEval = resolveCharacterWeaponAttack(rogueWithGauntlets, scimitarItem, {
      abilityChoice: 'dex'
    });
    assert.equal(dexEval.attack.abilityUsed, 'DES');
    assert.equal(dexEval.attack.attackBonus, 5, 'DES 14 (+2) + PB (+3) = +5');
    assert.equal(dexEval.attack.sneakAttackEligible, true);

    const summary = resolveCharacterWeaponProficienciesSummary(rogueWithGauntlets);
    assert.equal(summary.hasAllSimple, true);
    assert.equal(summary.hasMartialFinesseOrLight, true);
    assert.equal(summary.hasAllMartial, false);

    const rules = getContextualRules(rogueWithGauntlets);
    const profRule = rules.find(r => r.id === 'weapon-proficiencies-audit');
    assert.ok(profRule, 'Debe generar tarjeta contextual weapon-proficiencies-audit');
    assert.ok(profRule?.description.includes('Marciales Sutiles o Ligeras'));
    assert.ok(profRule?.description.includes('Espada Larga'));

    // Boundary: calculateWeaponAttack directo mantiene retrocompatibilidad con 0 ataques negativos inesperados
    const directRes = calculateWeaponAttack({
      abilityScores: { str: 8, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      proficiencyBonus: 2,
      weapon: { damageDice: '1d4', damageType: 'contundente' },
      isProficient: false
    });
    assert.equal(directRes.attackBonus, -1);
  });
});
