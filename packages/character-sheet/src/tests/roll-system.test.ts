import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CANONICAL_SPELLS_CATALOG,
  getCanonicalSpellBySlugOrName,
  getInjuryDetails,
  type Character
} from '@segadores/dnd-core';
import {
  buildSpellRollSpec,
  buildTabletopD20Result,
  buildTabletopSpellResult,
  buildTabletopWeaponResult,
  calculateHitDieHealing,
  combineDamageExpressions,
  evaluateDeathSaveOutcome,
  executeDigitalD20Roll,
  executeDigitalFormulaRoll,
  executeDigitalSpellRoll,
  executeDigitalWeaponRoll,
  formatCompactRollSummary,
  parseDiceExpression,
  resolveCharacterSpellcastingContext,
  rollParsedDiceExpression,
  scaleParsedDiceForCrit,
  validateTabletopD20Input,
  validateTabletopDiceInput
} from '../utils/rollUtils.ts';
import { TabletopRollModal } from '../components/TabletopRollModal.ts';
import { FloatingRollToast } from '../components/FloatingRollToast.ts';
import { InlineRollBadge } from '../components/InlineRollBadge.ts';
import { RollProvider, RollBoundary } from '../context/RollProvider.ts';
import type { TabletopRollRequest } from '../context/RollContext.ts';

function sequenceRng(values: number[]): () => number {
  let idx = 0;
  return () => {
    const val = values[idx % values.length];
    idx += 1;
    return val;
  };
}

function createCasterFixture(overrides: Partial<Character> = {}): Character {
  return {
    name: 'Lyra Arcana',
    slug: 'lyra-arcana',
    character_class: 'Mago',
    level: 5,
    race: 'Alto Elfo',
    background: 'Erudito',
    alignment: 'Neutral Bueno',
    experience_points: 6500,
    max_hp: 32,
    current_hp: 20,
    temp_hp: 0,
    hit_dice_total: '5d6',
    hit_dice_current: 5,
    armor_class: 15,
    speed: 30,
    proficiency_bonus: 3,
    passive_perception: 12,
    initiative_modifier: 2,
    spellcasting_ability: 'INT',
    spell_save_dc: 15,
    spell_attack_bonus: 7,
    spellcasting_stats: [
      {
        source: 'Mago',
        ability: 'INT',
        ability_en: 'INT',
        save_dc: 15,
        attack_bonus: 7
      }
    ],
    ability_scores: { str: 8, dex: 14, con: 12, int: 18, wis: 12, cha: 10 },
    saving_throws_prof: ['INT', 'SAB'],
    skills: {},
    multiclass: [{ class: 'Mago', level: 5 }],
    spell_slots: {
      '1': { total: 4, used: 0 },
      '2': { total: 3, used: 0 },
      '3': { total: 2, used: 0 }
    },
    prepared_spells: ['Bola de fuego', 'Proyectil mágico', 'Armadura de mago', 'Falsa vida'],
    known_spells: ['Rayo de escarcha', 'Bola de fuego', 'Proyectil mágico', 'Armadura de mago', 'Falsa vida', 'Contrahechizo'],
    inventory: [],
    currency: { cp: 0, sp: 0, ep: 0, gp: 50, pp: 0 },
    class_resources: [],
    personality: { traits: '', ideals: '', bonds: '', flaws: '' },
    appearance: '',
    backstory: '',
    player_notes: '',
    active_effects: [],
    death_saves: { successes: 0, failures: 0 },
    inspiration: false,
    exhaustion: 0,
    concentrating_on: null,
    attunement_slots: 3,
    ...overrides
  };
}

describe('@segadores/character-sheet - Sistema Unificado de Tiradas (Digital y En Mesa)', () => {
  describe('Parser y Motor Matemático de Dados (parseDiceExpression & rollParsedDiceExpression)', () => {
    it('soporta modificadores positivos, negativos (incluido 1d6+-1), multi-dado y valores planos', () => {
      const neg = parseDiceExpression('1d6-1 contundente');
      assert.ok(neg);
      assert.deepEqual(neg.terms, [{ count: 1, sides: 6 }]);
      assert.equal(neg.flatBonus, -1);
      assert.equal(neg.normalizedFormula, '1d6 - 1');
      assert.equal(neg.minTotal, 0);
      assert.equal(neg.avgTotal, 2);
      assert.equal(neg.maxTotal, 5);

      const legacyNeg = parseDiceExpression('1d6+-1');
      assert.ok(legacyNeg);
      assert.equal(legacyNeg.flatBonus, -1);
      assert.equal(legacyNeg.normalizedFormula, '1d6 - 1');

      const magicMissile = parseDiceExpression('3d4+3');
      assert.ok(magicMissile);
      assert.deepEqual(magicMissile.terms, [{ count: 3, sides: 4 }]);
      assert.equal(magicMissile.flatBonus, 3);
      assert.equal(magicMissile.minTotal, 6);
      assert.equal(magicMissile.avgTotal, 10);
      assert.equal(magicMissile.maxTotal, 15);

      const iceStorm = parseDiceExpression('2d8 + 4d6');
      assert.ok(iceStorm);
      assert.deepEqual(iceStorm.terms, [
        { count: 2, sides: 8 },
        { count: 4, sides: 6 }
      ]);
      assert.equal(iceStorm.minTotal, 6);
      assert.equal(iceStorm.avgTotal, 23);
      assert.equal(iceStorm.maxTotal, 40);

      const flat = parseDiceExpression('1 contundente');
      assert.ok(flat);
      assert.equal(flat.terms.length, 0);
      assert.equal(flat.flatBonus, 1);
      assert.equal(flat.minTotal, 1);
      assert.equal(flat.maxTotal, 1);

      assert.equal(parseDiceExpression(''), null);
      assert.equal(parseDiceExpression('sin dados'), null);
    });

    it('calcula rangos exactos de dados y escala críticos (×2 dados) respetando el modificador plano', () => {
      const unarmed = parseDiceExpression('1d6-1 daño')!;
      assert.equal(unarmed.minDiceSum, 1);
      assert.equal(unarmed.maxDiceSum, 6);
      assert.equal(unarmed.minTotal, 0);
      assert.equal(unarmed.maxTotal, 5);

      const unarmedCrit = scaleParsedDiceForCrit(unarmed, true);
      assert.equal(unarmedCrit.diceFormulaPart, '2d6');
      assert.equal(unarmedCrit.normalizedFormula, '2d6 - 1');
      assert.equal(unarmedCrit.flatBonus, -1, 'El crítico no duplica el modificador plano');
      assert.equal(unarmedCrit.minDiceSum, 2);
      assert.equal(unarmedCrit.maxDiceSum, 12);
      assert.equal(unarmedCrit.minTotal, 1);
      assert.equal(unarmedCrit.maxTotal, 11);

      // Arma con daño extra combinado (1d8 + 4 + 2d6)
      const normalCombined = combineDamageExpressions('1d8+4 cortante', ['2d6 eléctrico'], false)!;
      assert.equal(normalCombined.diceFormulaPart, '1d8 + 2d6');
      assert.equal(normalCombined.minDiceSum, 3);
      assert.equal(normalCombined.maxDiceSum, 20);
      assert.equal(normalCombined.minTotal, 7);
      assert.equal(normalCombined.maxTotal, 24);

      const critCombined = combineDamageExpressions('1d8+4 cortante', ['2d6 eléctrico'], true)!;
      assert.equal(critCombined.diceFormulaPart, '2d8 + 4d6');
      assert.equal(critCombined.minDiceSum, 6);
      assert.equal(critCombined.maxDiceSum, 40);
      assert.equal(critCombined.minTotal, 10);
      assert.equal(critCombined.maxTotal, 44);
    });

    it('rechaza valores fuera de rango o sin sentido en tiradas en mesa (Boundary Testing)', () => {
      const normal1d6 = combineDamageExpressions('1d6-1 daño', undefined, false)!;
      // Casos negativos: valores imposibles como 2134, 213, 7, 0, decimales, texto
      assert.equal(validateTabletopDiceInput('2134', normal1d6, true).valid, false);
      assert.equal(validateTabletopDiceInput('213', normal1d6, true).valid, false);
      assert.equal(validateTabletopDiceInput('7', normal1d6, true).valid, false);
      assert.equal(validateTabletopDiceInput('0', normal1d6, true).valid, false);
      assert.equal(validateTabletopDiceInput('-1', normal1d6, true).valid, false);
      assert.equal(validateTabletopDiceInput('3.5', normal1d6, true).valid, false);
      assert.equal(validateTabletopDiceInput('abc', normal1d6, true).valid, false);

      // Vacío permitido cuando es ataque opcional (falló), rechazado en daño obligatorio (Bola de fuego)
      assert.equal(validateTabletopDiceInput('', normal1d6, true).valid, true);
      assert.equal(validateTabletopDiceInput('', normal1d6, false).valid, false);

      // Casos válidos con cálculo automático de modificador (-1)
      const minCase = validateTabletopDiceInput('1', normal1d6, true);
      assert.equal(minCase.valid, true);
      assert.equal(minCase.diceSum, 1);
      assert.equal(minCase.total, 0);

      const maxCase = validateTabletopDiceInput('6', normal1d6, true);
      assert.equal(maxCase.valid, true);
      assert.equal(maxCase.diceSum, 6);
      assert.equal(maxCase.total, 5);

      // Escala crítica 2d6 - 1: rechaza 1 (menor que mínimo 2) y 13 (mayor que 12)
      const crit2d6 = combineDamageExpressions('1d6-1 daño', undefined, true)!;
      assert.equal(validateTabletopDiceInput('1', crit2d6, true).valid, false);
      assert.equal(validateTabletopDiceInput('13', crit2d6, true).valid, false);
      assert.equal(validateTabletopDiceInput('2134', crit2d6, true).valid, false);
      const critValid = validateTabletopDiceInput('10', crit2d6, true);
      assert.equal(critValid.valid, true);
      assert.equal(critValid.diceSum, 10);
      assert.equal(critValid.total, 9);

      // Daño fijo sin dados (1 contundente): solo acepta exactamente 1 (o vacío si falló)
      const flatBounds = combineDamageExpressions('1 contundente', undefined, false)!;
      assert.equal(flatBounds.hasDice, false);
      assert.equal(validateTabletopDiceInput('5', flatBounds, true).valid, false);
      assert.equal(validateTabletopDiceInput('1', flatBounds, true).total, 1);

      // Validación estricta de d20 (1..20)
      assert.equal(validateTabletopD20Input('0').valid, false);
      assert.equal(validateTabletopD20Input('21').valid, false);
      assert.equal(validateTabletopD20Input('10.5').valid, false);
      assert.equal(validateTabletopD20Input('').valid, false);
      assert.equal(validateTabletopD20Input('20').d20, 20);
    });

    it('ejecuta tiradas deterministas con desglose individual y tope mínimo 0 en daño', () => {
      const parsedNeg = parseDiceExpression('1d6-1')!;
      // rng=0 -> saca 1 en d6; 1 - 1 = 0
      const minRoll = rollParsedDiceExpression(parsedNeg, sequenceRng([0]), true);
      assert.deepEqual(minRoll.rolls, [1]);
      assert.equal(minRoll.total, 0);

      // rng=0.999 -> saca 6 en d6; 6 - 1 = 5
      const maxRoll = rollParsedDiceExpression(parsedNeg, sequenceRng([0.999]), true);
      assert.deepEqual(maxRoll.rolls, [6]);
      assert.equal(maxRoll.total, 5);

      const fireball = parseDiceExpression('8d6')!;
      const fbRoll = rollParsedDiceExpression(fireball, sequenceRng([0, 0.5, 0.999, 0.2]), true);
      // Valores en d6 para [0, 0.5, 0.999, 0.2] repetidos 2 veces: [1, 4, 6, 2, 1, 4, 6, 2] = 26
      assert.deepEqual(fbRoll.rolls, [1, 4, 6, 2, 1, 4, 6, 2]);
      assert.equal(fbRoll.total, 26);
    });
  });

  describe('Clasificación Canónica y Ejecución de Conjuros (buildSpellRollSpec & executeDigitalSpellRoll)', () => {
    it('clasifica correctamente Ataque+Daño, Salvación+Daño, Impacto Automático, Curación, Prueba D20 y Utilitarios', () => {
      const wizard = createCasterFixture();

      // 1. Ataque + Daño: Rayo de escarcha
      const frostRay = getCanonicalSpellBySlugOrName('Rayo de escarcha')!;
      const frostSpec = buildSpellRollSpec(frostRay, wizard);
      assert.equal(frostSpec.tabletopKind, 'attack_damage');
      assert.equal(frostSpec.hasAttackRoll, true);
      assert.equal(frostSpec.spellAttackBonus, 7);
      assert.equal(frostSpec.damageFormula, '2d8 frío');

      // 2. Salvación + Daño: Bola de fuego (NO debe pedir d20 de ataque del lanzador)
      const fireball = getCanonicalSpellBySlugOrName('Bola de fuego')!;
      const fbSpec = buildSpellRollSpec(fireball, wizard);
      assert.equal(fbSpec.tabletopKind, 'damage_or_effect');
      assert.equal(fbSpec.hasAttackRoll, false);
      assert.equal(fbSpec.damageFormula, '8d6 fuego');
      assert.equal(fbSpec.saveDcLabel, 'Salvación de DES · CD 15');

      // 3. Impacto Automático: Proyectil mágico (debe extraer el total 3d4 + 3, NO 1d4+1)
      const magicMissile = getCanonicalSpellBySlugOrName('Proyectil mágico')!;
      const mmSpec = buildSpellRollSpec(magicMissile, wizard);
      assert.equal(mmSpec.tabletopKind, 'damage_or_effect');
      assert.equal(mmSpec.hasAttackRoll, false);
      assert.equal(mmSpec.damageFormula, '3d4 + 3 fuerza');

      // 4. PG Temporales: Falsa vida (1d4 + 4)
      const falseLife = getCanonicalSpellBySlugOrName('Falsa vida')!;
      const flSpec = buildSpellRollSpec(falseLife, wizard);
      assert.equal(flSpec.tabletopKind, 'damage_or_effect');
      assert.equal(flSpec.category, 'healing');
      assert.equal(flSpec.damageLabel, 'PG Temporales');
      assert.equal(flSpec.damageFormula, '1d4 + 4 PG temp.');

      // 5. Curación con modificador mágico: Curar heridas (Clérigo SAB 18 -> +4)
      const cleric = createCasterFixture({
        character_class: 'Clérigo',
        ability_scores: { str: 14, dex: 10, con: 14, int: 10, wis: 18, cha: 12 },
        spellcasting_ability: 'SAB',
        spellcasting_stats: [{ source: 'Clérigo', ability: 'SAB', ability_en: 'WIS', save_dc: 15, attack_bonus: 7 }]
      });
      const cureWounds = getCanonicalSpellBySlugOrName('Curar heridas')!;
      const cwSpec = buildSpellRollSpec(cureWounds, cleric);
      assert.equal(cwSpec.tabletopKind, 'damage_or_effect');
      assert.equal(cwSpec.damageLabel, 'Curación');
      assert.equal(cwSpec.damageFormula, '1d8 + 4 PG');

      // 6. Prueba de Característica Mágica: Contrahechizo
      const counterspell = getCanonicalSpellBySlugOrName('Contrahechizo')!;
      const csSpec = buildSpellRollSpec(counterspell, wizard);
      assert.equal(csSpec.tabletopKind, 'd20_check');
      assert.equal(csSpec.hasAbilityCheck, true);
      assert.equal(csSpec.spellAbilityMod, 4);

      // 7. Utilitario puro sin tirada: Armadura de mago
      const mageArmor = getCanonicalSpellBySlugOrName('Armadura de mago')!;
      const maSpec = buildSpellRollSpec(mageArmor, wizard);
      assert.equal(maSpec.tabletopKind, 'utility_action');
      assert.equal(maSpec.hasAttackRoll, false);
      assert.equal(maSpec.damageFormula, undefined);

      // 8. Flecha ácida de Melf: no debe sumar el daño retrasado del siguiente turno al impacto inicial
      const acidArrow = getCanonicalSpellBySlugOrName('Flecha ácida de Melf')!;
      const aaSpec = buildSpellRollSpec(acidArrow, wizard);
      assert.equal(aaSpec.tabletopKind, 'attack_damage');
      assert.equal(aaSpec.damageFormula, '4d4 ácido');
      assert.ok(aaSpec.extraNotes.some(n => n.includes('2d4')));
    });

    it('aplica Agotamiento 5.5e exactamente una sola vez a ataque y CD de conjuros', () => {
      const exhaustedWizard = createCasterFixture({ exhaustion: 2 });
      const ctx = resolveCharacterSpellcastingContext(exhaustedWizard);
      // Base attack 7 - (2 * 2) = 3; Base DC 15 - (2 * 2) = 11
      assert.equal(ctx.attackBonus, 3);
      assert.equal(ctx.saveDc, 11);

      const frostRay = getCanonicalSpellBySlugOrName('Rayo de escarcha')!;
      // Primer valor rng=0.95 -> d20 = 20 (Crítico), siguientes para 2d8 = [0.5 -> 5, 0.5 -> 5]
      const roll = executeDigitalSpellRoll(frostRay, exhaustedWizard, 'Truco', sequenceRng([0.95, 0.5, 0.5]));
      assert.equal(roll.d20, 20);
      assert.equal(roll.modifier, 3);
      assert.equal(roll.total, 23);
      assert.equal(roll.isCrit, true);
      assert.deepEqual(roll.damageDiceRolls, [5, 5]);
      assert.equal(roll.damageTotal, 10);
    });

    it('en conjuros de salvación y utilitarios no genera un d20=20 ficticio', () => {
      const wizard = createCasterFixture();
      const fireball = getCanonicalSpellBySlugOrName('Bola de fuego')!;
      const fbDigital = executeDigitalSpellRoll(fireball, wizard, 'Ranura Nv.3 (1/2)', sequenceRng([0.5]));
      assert.equal(fbDigital.d20, undefined);
      assert.equal(fbDigital.diceRolls?.length, 8);
      assert.equal(fbDigital.damageTotal, 32); // 8 * 4
      assert.equal(fbDigital.saveDcLabel, 'Salvación de DES · CD 15');

      const mageArmor = getCanonicalSpellBySlugOrName('Armadura de mago')!;
      const maDigital = executeDigitalSpellRoll(mageArmor, wizard, 'Ranura Nv.1 (1/4)');
      assert.equal(maDigital.d20, undefined);
      assert.equal(maDigital.total, undefined);
      assert.equal(maDigital.category, 'utility');
      assert.equal(maDigital.slotInfo, 'Ranura Nv.1 (1/4)');

      // Modo mesa para Bola de fuego
      const fbSpec = buildSpellRollSpec(fireball, wizard);
      const fbTabletop = buildTabletopSpellResult({
        spell: fireball,
        spec: fbSpec,
        slotInfo: 'Ranura Nv.3 (2/2)',
        damageTotal: 34
      });
      assert.equal(fbTabletop.mode, 'tabletop');
      assert.equal(fbTabletop.d20, undefined);
      assert.equal(fbTabletop.damageTotal, 34);
      assert.equal(fbTabletop.saveDcLabel, 'Salvación de DES · CD 15');
    });
  });

  describe('Armas, Ataque Desarmado, Dados de Golpe y Salvaciones contra la Muerte', () => {
    it('ejecuta ataques digitales y en mesa con modificadores negativos (1d6-1), duplicación real en críticos (×2) y desglose por tipo de daño', () => {
      const digCrit = executeDigitalWeaponRoll({
        sourceId: 'weapon-action-unarmed',
        title: 'Ataque Desarmado',
        attackBonus: 2,
        damageFormula: '1d6-1 contundente',
        rng: sequenceRng([0.99, 0.99, 0.99]) // d20=20 (Crítico), 2d6=[6,6] -> daño 12-1=11
      });
      assert.equal(digCrit.d20, 20);
      assert.equal(digCrit.total, 22);
      assert.equal(digCrit.isCrit, true);
      assert.equal(digCrit.damageFormula, '2d6 - 1 contundente');
      assert.deepEqual(digCrit.damageDiceRolls, [6, 6]);
      assert.equal(digCrit.damageTotal, 11);

      // Ataque multi-daño digital en crítico (espada rúnica + daño elemental activo)
      const digMultiCrit = executeDigitalWeaponRoll({
        sourceId: 'weapon-multi',
        title: 'Hoja Elemental SRD',
        attackBonus: 8,
        damageFormula: '1d8+4 cortante',
        extraDamage: [
          { dice: '1d6', type: 'eléctrico' },
          { dice: '1d6', type: 'fuego' }
        ],
        // d20=20 (0.99), base 2d8=[5,5] (0.5 -> 5), eléctrico 2d6=[4,4] (0.5 -> 4), fuego 2d6=[4,4]
        rng: sequenceRng([0.99, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5])
      });
      assert.equal(digMultiCrit.isCrit, true);
      assert.deepEqual(digMultiCrit.damageDiceRolls, [5, 5]);
      assert.equal(digMultiCrit.damageTotal, 14);
      assert.equal(digMultiCrit.extraDamageBreakdown?.length, 2);
      assert.equal(digMultiCrit.extraDamageBreakdown?.[0].formula, '2d6');
      assert.equal(digMultiCrit.extraDamageBreakdown?.[0].total, 8);
      assert.equal(digMultiCrit.extraDamageBreakdown?.[1].formula, '2d6');
      assert.equal(digMultiCrit.extraDamageBreakdown?.[1].total, 8);
      assert.ok(formatCompactRollSummary(digMultiCrit).includes('(= 30)'));

      // Fórmula auxiliar 1d4 fuego
      const burn = executeDigitalFormulaRoll({
        sourceId: 'burn-1',
        title: 'Llama',
        formula: '1d4 fuego',
        rng: sequenceRng([0.99])
      });
      assert.deepEqual(burn.diceRolls, [4]);
      assert.equal(burn.damageTotal, 4);

      const tblMiss = buildTabletopWeaponResult({
        sourceId: 'weapon-action-daga',
        title: 'Daga',
        attackBonus: 5,
        damageFormula: '1d4+2 perforante',
        d20: 1,
        damageTotal: undefined
      });
      assert.equal(tblMiss.mode, 'tabletop');
      assert.equal(tblMiss.d20, 1);
      assert.equal(tblMiss.total, 6);
      assert.equal(tblMiss.isFumble, true);
      assert.equal(tblMiss.damageTotal, undefined);
    });

    it('calcula curación exacta de Dado de Golpe (mínimo 1 PG y tope maxHp)', () => {
      // CON -2, tiró 1 en d6 -> curación mínima 1 PG
      const minHeal = calculateHitDieHealing(1, 6, -2, 10, 20);
      assert.equal(minHeal.clampedRoll, 1);
      assert.equal(minHeal.healing, 1);
      assert.equal(minHeal.newHp, 11);

      // CON +3, tiró 8 en d8, estaba en 30/32 -> topado a 32
      const cappedHeal = calculateHitDieHealing(8, 8, 3, 30, 32);
      assert.equal(cappedHeal.healing, 11);
      assert.equal(cappedHeal.newHp, 32);
    });

    it('evalúa correctamente todos los umbrales de Salvación contra la Muerte (1, 2-9, 10-19, 20)', () => {
      const start = { successes: 1, failures: 2 };

      const fumble = evaluateDeathSaveOutcome(start, 1);
      assert.equal(fumble.isFumble, true);
      assert.deepEqual(fumble.nextDeathSaves, { successes: 1, failures: 3 });

      const fail = evaluateDeathSaveOutcome({ successes: 0, failures: 0 }, 9);
      assert.deepEqual(fail.nextDeathSaves, { successes: 0, failures: 1 });

      const success = evaluateDeathSaveOutcome({ successes: 0, failures: 0 }, 10);
      assert.deepEqual(success.nextDeathSaves, { successes: 1, failures: 0 });

      const crit = evaluateDeathSaveOutcome({ successes: 1, failures: 2 }, 20);
      assert.equal(crit.isCrit, true);
      assert.deepEqual(crit.nextDeathSaves, { successes: 3, failures: 2 });
    });

    it('soporta tiradas puras D20 (Iniciativa / Habilidades / Salvaciones)', () => {
      const dig = executeDigitalD20Roll({
        sourceId: 'core:skills',
        title: 'Sigilo',
        subtitle: 'DES · Pericia',
        category: 'check',
        modifier: 8,
        rng: sequenceRng([0.7]) // floor(0.7*20)+1 = 15
      });
      assert.equal(dig.d20, 15);
      assert.equal(dig.modifier, 8);
      assert.equal(dig.total, 23);

      const tbl = buildTabletopD20Result({
        sourceId: 'core:initiative',
        title: 'Iniciativa',
        category: 'check',
        d20: 18,
        modifier: 2
      });
      assert.equal(tbl.mode, 'tabletop');
      assert.equal(tbl.total, 20);
    });
  });

  describe('Renderizado Real de UI Unificada (TabletopRollModal, FloatingRollToast, InlineRollBadge)', () => {
    it('TabletopRollModal no renderiza nada cuando request es null y renderiza todos los modos accesibles cuando está abierto', () => {
      const emptyHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: null })
      );
      assert.equal(emptyHtml, '');

      // Modo Ataque + Daño
      const atkRequest: TabletopRollRequest = {
        sourceId: 'weapon-1',
        title: 'Espada Larga',
        subtitle: 'Cuerpo a cuerpo',
        badge: '+7 al impacto',
        kind: 'attack_damage',
        category: 'attack',
        d20Modifier: 7,
        damageFormula: '1d8+4 cortante',
        onConfirm: () => {}
      };
      const atkHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: atkRequest })
      );
      assert.ok(atkHtml.includes('role="dialog"'));
      assert.ok(atkHtml.includes('aria-modal="true"'));
      assert.ok(atkHtml.includes('Tirada en Mesa: Espada Larga'));
      assert.ok(atkHtml.includes('Dados de Daño (1d8)'));
      assert.ok(atkHtml.includes('Dados 1–8 (1d8 + 4)'));
      assert.ok(atkHtml.includes('min="1" max="8"'));
      assert.ok(atkHtml.includes('Sin daño'));
      assert.ok(atkHtml.includes('20★'));

      // Ataque con daño fijo sin dados (1 contundente): no debe permitir input numérico libre
      const flatRequest: TabletopRollRequest = {
        sourceId: 'weapon-unarmed-flat',
        title: 'Ataque Desarmado',
        kind: 'attack_damage',
        category: 'attack',
        d20Modifier: 3,
        damageFormula: '1 contundente',
        onConfirm: () => {}
      };
      const flatHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: flatRequest })
      );
      assert.ok(flatHtml.includes('Daño fijo'));
      assert.ok(flatHtml.includes('Aplicar 1 de daño'));
      assert.ok(flatHtml.includes('Sin daño (falló)'));
      assert.equal(flatHtml.includes('type="number" min="1" max="1"'), false);

      // Modo Solo Daño (Bola de fuego) - NO debe renderizar la rejilla de 1d20
      const dmgRequest: TabletopRollRequest = {
        sourceId: 'spell-bola-de-fuego',
        title: 'Bola de fuego',
        kind: 'damage_or_effect',
        category: 'damage',
        damageFormula: '8d6 fuego',
        damageLabel: 'Daño',
        saveDcLabel: 'Salvación de DES · CD 15',
        slotConsumptionWarning: 'Consumirá 1 ranura de Nivel 3',
        onConfirm: () => {}
      };
      const dmgHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: dmgRequest })
      );
      assert.ok(dmgHtml.includes('Tirada en Mesa: Bola de fuego'));
      assert.ok(dmgHtml.includes('Salvación de DES · CD 15'));
      assert.ok(dmgHtml.includes('Consumirá 1 ranura de Nivel 3'));
      assert.ok(dmgHtml.includes('min="8" max="48"'));
      assert.ok(dmgHtml.includes('Prom 28'));
      assert.equal(dmgHtml.includes('20★'), false, 'Bola de fuego no debe mostrar selector de d20');

      // Modo Dado de Golpe
      const hdRequest: TabletopRollRequest = {
        sourceId: 'core:hit-dice',
        title: 'Dado de Golpe',
        kind: 'hit_die',
        category: 'healing',
        dieSides: 10,
        conModifier: 3,
        currentHp: 20,
        maxHp: 44,
        onConfirm: () => {}
      };
      const hdHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: hdRequest })
      );
      assert.ok(hdHtml.includes('Selecciona tu dado físico (1d10)'));
      assert.ok(hdHtml.includes('+8 PG')); // default hitDieValue=5 + CON 3 = 8
      assert.ok(hdHtml.includes('Vida: 20 → 28/44'));
    });

    it('FloatingRollToast renderiza desglose completo, historial y se oculta si visible=false', () => {
      const hiddenHtml = renderToStaticMarkup(
        React.createElement(FloatingRollToast, { roll: null, visible: true })
      );
      assert.equal(hiddenHtml, '');

      const wizard = createCasterFixture();
      const fireball = getCanonicalSpellBySlugOrName('Bola de fuego')!;
      const roll1 = executeDigitalSpellRoll(fireball, wizard, 'Ranura Nv.3 (1/2)', sequenceRng([0.5]));
      const roll2 = executeDigitalD20Roll({
        sourceId: 'core:initiative',
        title: 'Iniciativa',
        category: 'check',
        modifier: 2,
        rng: sequenceRng([0.95]) // 20
      });

      const toastHtml = renderToStaticMarkup(
        React.createElement(FloatingRollToast, {
          roll: roll1,
          history: [roll1, roll2],
          visible: true
        })
      );
      assert.ok(toastHtml.includes('role="status"'));
      assert.ok(toastHtml.includes('Conjuro: Bola de fuego'));
      assert.ok(toastHtml.includes('💻 Digital'));
      assert.ok(toastHtml.includes('[4 + 4 + 4 + 4 + 4 + 4 + 4 + 4]'));
      assert.ok(toastHtml.includes('32'));
      assert.ok(toastHtml.includes('Salvación de DES · CD 15'));
      assert.ok(toastHtml.includes('Ranura Nv.3 (1/2)'));
      assert.ok(toastHtml.includes('aria-label="Cerrar notificación de tirada"'));
      assert.ok(toastHtml.includes('2')); // botón historial con contador 2
    });

    it('InlineRollBadge muestra feedback compacto contextual y RollBoundary resuelve sin error en SSR', () => {
      const emptyBadge = renderToStaticMarkup(
        React.createElement(InlineRollBadge, { sourceId: 'weapon-1', result: null })
      );
      assert.equal(emptyBadge, '');

      const result = executeDigitalWeaponRoll({
        sourceId: 'weapon-1',
        title: 'Espada Larga',
        attackBonus: 7,
        damageFormula: '1d8+4 cortante',
        rng: sequenceRng([0.5, 0.5]) // d20=11, 1d8=5 -> atk 18, dmg 9
      });
      assert.equal(formatCompactRollSummary(result), 'd20 (11) +7 = 18 · Daño: 9');

      const badgeHtml = renderToStaticMarkup(
        React.createElement(
          RollProvider,
          { scopeKey: 'test' },
          React.createElement(
            RollBoundary,
            null,
            React.createElement(InlineRollBadge, {
              sourceId: 'weapon-1',
              result,
              showTitle: true
            })
          )
        )
      );
      assert.equal(badgeHtml.includes('Espada Larga:'), true);
      assert.ok(badgeHtml.includes('d20 (11) +7 = 18 · Daño: 9'));
      assert.ok(badgeHtml.includes('💻'));
    });

    it('TabletopRollModal renderiza modos d20_check, rawD20Only (Heridas), death_save y utility_action', () => {
      // 1. d20_check estándar (Habilidad / Iniciativa)
      const skillReq: TabletopRollRequest = {
        sourceId: 'core:skills',
        title: 'Sigilo',
        subtitle: 'DES · Pericia',
        kind: 'd20_check',
        category: 'check',
        d20Modifier: 8,
        onConfirm: () => {}
      };
      const skillHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: skillReq })
      );
      assert.ok(skillHtml.includes('Tirada en Mesa: Sigilo'));
      assert.ok(skillHtml.includes('d20 (10) +8 ='));
      assert.ok(skillHtml.includes('>18<'));

      // 2. d20_check rawD20Only con d20PreviewFormatter (Tabla A de Heridas)
      const injuryReq: TabletopRollRequest = {
        sourceId: 'effects:injury-table',
        title: 'Herida de Combate (Tabla A)',
        kind: 'd20_check',
        category: 'injury_table',
        rawD20Only: true,
        showCritBadges: false,
        d20PreviewFormatter: d20 => ({ label: getInjuryDetails('A', d20).name, tone: 'danger' }),
        onConfirm: () => {}
      };
      const injuryHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: injuryReq })
      );
      assert.ok(injuryHtml.includes('1d20: 10'));
      assert.ok(injuryHtml.includes(getInjuryDetails('A', 10).name));

      // 3. death_save
      const dsReq: TabletopRollRequest = {
        sourceId: 'core:death-saves',
        title: 'Salvación contra la Muerte',
        kind: 'death_save',
        category: 'death_save',
        onConfirm: () => {}
      };
      const dsHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: dsReq })
      );
      assert.ok(dsHtml.includes('Dado d20 de Salvación'));
      assert.ok(dsHtml.includes('Éxito'));

      // 4. utility_action (Armadura de mago)
      const utilReq: TabletopRollRequest = {
        sourceId: 'spell-armadura-de-mago',
        title: 'Armadura de mago',
        kind: 'utility_action',
        category: 'utility',
        slotConsumptionWarning: 'Consumirá 1 ranura de Nivel 1',
        effectDescription: 'CA base 13 + DES.',
        confirmButtonLabel: 'Confirmar Lanzamiento',
        onConfirm: () => {}
      };
      const utilHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: utilReq })
      );
      assert.ok(utilHtml.includes('Confirmar Lanzamiento'));
      assert.ok(utilHtml.includes('Consumirá 1 ranura de Nivel 1'));
      assert.equal(utilHtml.includes('20★'), false, 'Utilitario no debe mostrar rejilla d20');
    });

    it('FloatingRollToast renderiza variantes En Mesa, Crítico, Pifia y Utilitario', () => {
      const critWeapon = buildTabletopWeaponResult({
        sourceId: 'weapon-espada',
        title: 'Espada Larga',
        attackBonus: 7,
        damageFormula: '1d8+4 cortante',
        d20: 20,
        damageTotal: 15
      });
      const critHtml = renderToStaticMarkup(
        React.createElement(FloatingRollToast, { roll: critWeapon, visible: true })
      );
      assert.ok(critHtml.includes('🎲 En Mesa'));
      assert.ok(critHtml.includes('¡Crítico!'));
      assert.ok(critHtml.includes('1d20 (20)'));
      assert.ok(critHtml.includes('>27<'));
      assert.ok(critHtml.includes('>15<'));

      const wizard = createCasterFixture();
      const mageArmor = getCanonicalSpellBySlugOrName('Armadura de mago')!;
      const utilResult = executeDigitalSpellRoll(mageArmor, wizard, 'Ranura Nv.1 (1/4)');
      const utilToastHtml = renderToStaticMarkup(
        React.createElement(FloatingRollToast, { roll: utilResult, visible: true })
      );
      assert.ok(utilToastHtml.includes('Conjuro: Armadura de mago'));
      assert.ok(utilToastHtml.includes('Conjuro lanzado'));
      assert.equal(utilToastHtml.includes('Dado 1d20 = 20'), false);
    });

    it('clasifica íntegro el catálogo oficial completo de conjuros sin lanzar excepciones ni inconsistencias', () => {
      const wizard = createCasterFixture();
      assert.ok(CANONICAL_SPELLS_CATALOG.length >= 90);

      for (const spell of CANONICAL_SPELLS_CATALOG) {
        const spec = buildSpellRollSpec(spell, wizard);
        if (/ataque(?:s)? de conjuro/i.test(spell.attackOrSave || '')) {
          assert.equal(spec.hasAttackRoll, true, `${spell.name} debe marcar hasAttackRoll`);
        }
        if (/salvaci[oó]n de/i.test(spell.attackOrSave || '') && !spec.hasAttackRoll) {
          assert.equal(spec.hasAttackRoll, false, `${spell.name} no debe pedir d20 de ataque`);
          assert.ok(spec.saveDcLabel?.includes('CD 15'), `${spell.name} debe incluir CD 15`);
        }
      }
    });

    it('TabletopRollModal y FloatingRollToast soportan múltiples componentes de daño desglosados por tipo', () => {
      const multiRequest: TabletopRollRequest = {
        sourceId: 'weapon-action-solar',
        title: 'Espada Solar SRD',
        kind: 'attack_damage',
        category: 'attack',
        d20Modifier: 8,
        damageFormula: '1d8 + 5 cortante',
        extraDamageComponents: [
          { id: 'elec-0', label: 'eléctrico', formula: '1d6' },
          { id: 'fuego-1', label: 'fuego', formula: '1d6' }
        ],
        damageOptional: true,
        onConfirm: () => {}
      };
      const modalHtml = renderToStaticMarkup(
        React.createElement(TabletopRollModal, { request: multiRequest })
      );
      assert.ok(modalHtml.includes('Dados de Daño (1d8)'));
      assert.ok(modalHtml.includes('+ Daño eléctrico (1d6)'));
      assert.ok(modalHtml.includes('+ Daño fuego (1d6)'));
      assert.ok(modalHtml.includes('Omitir'));

      const tblResult = buildTabletopWeaponResult({
        sourceId: 'weapon-action-solar',
        title: 'Espada Solar SRD',
        attackBonus: 8,
        damageFormula: '1d8 + 5 cortante',
        d20: 17,
        damageDiceSum: 7,
        damageTotal: 12,
        extraDamageResults: [
          { id: 'elec-0', label: 'eléctrico', formula: '1d6', diceSum: 5, total: 5 },
          { id: 'fuego-1', label: 'fuego', formula: '1d6', diceSum: 4, total: 4 }
        ]
      });
      const toastHtml = renderToStaticMarkup(
        React.createElement(FloatingRollToast, { roll: tblResult, visible: true })
      );
      assert.ok(toastHtml.includes('+5 eléctrico (1d6)'));
      assert.ok(toastHtml.includes('+4 fuego (1d6)'));
      assert.ok(toastHtml.includes('Total: 21'));
    });
  });
});
