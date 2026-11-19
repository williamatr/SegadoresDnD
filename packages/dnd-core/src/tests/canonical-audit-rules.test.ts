import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getSpellPreparationRules,
  checkMulticlassPrerequisites,
  validateLevelUp,
  getCantripDiceCount,
  calculateRetroactiveHpFromConstitution,
  validateOneSpellSlotPerTurnRule,
  validateSpellComponents,
  getTacticalActions,
  isBloodied,
  isInstantDeath,
  calculateDamageWithResistances,
  calculateToppleSaveDC,
  getWeaponMasteryDefinition,
  WEAPON_MASTERY_PROPERTIES,
  CLASS_FEATURES_BY_LEVEL,
  getClassFeatures,
  type Character,
  type SpellCastAttempt
} from '../../index.ts';

describe('@segadores/dnd-core - Auditoría Canónica y Nuevos Motores de Reglas (D&D 5.5e / SRD 5.2.1)', () => {

  describe('1. Preparación de Conjuros de Clérigo (Reglas_de_Lanzamiento_de_Conjuros / Clérigo.md)', () => {
    it('calcula la preparación del Clérigo (Mod. SAB + Nivel) y trata los conjuros de dominio como gratuitos', () => {
      // Clérigo de Nivel 5 del Dominio de la Vida con Sabiduría 16 (+3)
      // Fórmula canónica: 5 (Nivel) + 3 (Mod. SAB) = 8 conjuros preparados máximos
      const clericCharacter: Character = {
        name: 'Hermano Aldous',
        slug: 'aldous',
        character_class: 'Clérigo (Dominio de la Vida)',
        level: 5,
        race: 'Humano',
        background: 'Acólito',
        alignment: 'Legal Bueno',
        experience_points: 6500,
        max_hp: 38,
        current_hp: 38,
        temp_hp: 0,
        hit_dice_total: '5d8',
        hit_dice_current: 5,
        armor_class: 18,
        speed: 30,
        proficiency_bonus: 3,
        passive_perception: 16,
        initiative_modifier: 0,
        spellcasting_ability: 'SAB',
        spell_save_dc: 14,
        spell_attack_bonus: 6,
        spellcasting_stats: [
          {
            source: 'Clérigo (Dominio de la Vida)',
            ability: 'SAB',
            ability_en: 'WIS',
            save_dc: 14,
            attack_bonus: 6
          }
        ],
        ability_scores: { str: 14, dex: 10, con: 14, int: 10, wis: 16, cha: 12 },
        saving_throws_prof: ['SAB', 'CAR'],
        skills: {
          'Religión': { bonus: 3, proficiency: 'proficient' },
          'Medicina': { bonus: 6, proficiency: 'proficient' }
        },
        multiclass: [
          { class: 'Clérigo', subclass: 'Dominio de la Vida', level: 5 }
        ],
        spell_slots: {
          '1': { total: 4, used: 0 },
          '2': { total: 3, used: 0 },
          '3': { total: 2, used: 0 }
        },
        // Conjuros conocidos: incluye trucos, conjuros de dominio y opciones tácticas
        known_spells: [
          'Guía', 'Luz', 'Fuego sagrado', // 3 trucos
          'Bendición', 'Curar heridas', 'Restablecimiento menor', 'Arma espiritual', 'Faro de esperanza', 'Revivir', // 6 conjuros de dominio
          'Saeta guía', 'Detectar magia', 'Santuario', 'Plegaria de curación', 'Espíritus guardianes' // 5 conjuros de lista
        ],
        // Lleva preparados: 3 trucos + 2 de dominio + 3 de lista normal
        prepared_spells: [
          'Guía', 'Luz', 'Fuego sagrado',
          'Bendición', 'Curar heridas', // De Dominio (deben ser gratuitos)
          'Saeta guía', 'Detectar magia', 'Espíritus guardianes' // De lista regular (3 que cuentan al tope)
        ],
        inventory: [],
        currency: { cp: 0, sp: 0, ep: 0, gp: 50, pp: 0 },
        class_resources: [
          { id: 'channel_divinity', name: 'Canalizar Divinidad', max: 2, used: 0, recharge: 'short_rest' }
        ],
        personality: { traits: '', ideals: '', bonds: '', flaws: '' },
        appearance: '',
        backstory: '',
        player_notes: '',
        active_effects: [],
        death_saves: { successes: 0, failures: 0 },
        inspiration: false,
        exhaustion: 0,
        concentrating_on: null,
        attunement_slots: 3
      };

      const rules = getSpellPreparationRules(clericCharacter);

      // 1. Estado y clasificación
      assert.equal(rules.isPreparedCaster, true, 'Debe ser detectado como lanzador que prepara');
      assert.equal(rules.primaryPreparationMode, 'prepared');
      assert.equal(rules.classes.length, 1);
      assert.equal(rules.classes[0].className, 'Clérigo');
      assert.equal(rules.classes[0].keyAbility, 'WIS');
      assert.equal(rules.classes[0].abilityModifier, 3);

      // 2. Cálculo exacto del tope: Nivel 5 + Mod. SAB 3 = 8
      assert.equal(rules.maxPreparedSpells, 8, 'Clérigo 5 + SAB 3 = 8 conjuros preparados');

      // 3. Conjuros de dominio: verificados como siempre preparados
      assert.ok(rules.alwaysPreparedSpells.includes('Bendición'));
      assert.ok(rules.alwaysPreparedSpells.includes('Curar heridas'));
      assert.ok(rules.alwaysPreparedSpells.includes('Revivir'));

      // 4. Verificación de conteo (State Diff):
      // prepared_spells tiene: 3 trucos (0) + 2 de dominio (0) + 3 normales (3) = 3 contando al tope
      assert.equal(rules.cantrips.length, 3, 'Los 3 trucos deben ser detectados');
      assert.equal(rules.currentPreparedCount, 3, 'Solo los 3 conjuros que no son trucos ni de dominio deben contar');
      assert.equal(rules.canPrepareMore, true, 'Con 3/8 aún puede preparar más conjuros');
    });

    it('respeta límites y rechaza preparar más cuando se alcanza el tope máximo de clérigo', () => {
      // Clérigo nivel 3 con Sabiduría 14 (+2) -> Máximo = 3 + 2 = 5
      const smallCleric: Character = {
        name: 'Hermana Selene',
        slug: 'selene',
        character_class: 'Clérigo',
        level: 3,
        race: 'Elfo',
        background: 'Acólito',
        alignment: 'Neutral Bueno',
        experience_points: 900,
        max_hp: 24,
        current_hp: 24,
        temp_hp: 0,
        hit_dice_total: '3d8',
        hit_dice_current: 3,
        armor_class: 16,
        speed: 30,
        proficiency_bonus: 2,
        passive_perception: 14,
        initiative_modifier: 1,
        spellcasting_ability: 'SAB',
        spell_save_dc: 12,
        spell_attack_bonus: 4,
        spellcasting_stats: [],
        ability_scores: { str: 10, dex: 12, con: 12, int: 10, wis: 14, cha: 13 },
        saving_throws_prof: ['SAB', 'CAR'],
        skills: {},
        multiclass: [{ class: 'Clérigo', level: 3 }],
        spell_slots: { '1': { total: 4, used: 0 }, '2': { total: 2, used: 0 } },
        known_spells: ['Luz', 'Saeta guía', 'Detectar magia', 'Santuario', 'Plegaria de curación', 'Auxilio divino'],
        // 5 conjuros preparados normales (alcanza el tope exacto)
        prepared_spells: ['Saeta guía', 'Detectar magia', 'Santuario', 'Plegaria de curación', 'Auxilio divino'],
        inventory: [],
        currency: { cp: 0, sp: 0, ep: 0, gp: 10, pp: 0 },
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
        attunement_slots: 3
      };

      const rules = getSpellPreparationRules(smallCleric);
      assert.equal(rules.maxPreparedSpells, 5);
      assert.equal(rules.currentPreparedCount, 5);
      assert.equal(rules.canPrepareMore, false, 'No debe permitir preparar más al alcanzar 5/5');
    });
  });

  describe('2. Prerrequisitos de Multiclase Oficiales (Reglas_de_Multiclase.md pág. 43)', () => {
    it('comprueba y acepta combinaciones de características válidas (>= 13)', () => {
      // Zuma: Mago (INT 18 >= 13) quiere tomar Pícaro (DES 14 >= 13)
      const scores = { str: 10, dex: 14, con: 14, int: 18, wis: 10, cha: 8 };
      const result = checkMulticlassPrerequisites(scores, ['Mago'], 'Pícaro');

      assert.equal(result.meetsPrerequisites, true);
      assert.equal(result.missingRequirements.length, 0);
    });

    it('rechaza adoptar multiclase cuando la clase actual o la nueva no alcanzan 13 en su característica', () => {
      // Personaje con Fuerza 10, Inteligencia 16 (Mago) intentando tomar Bárbaro (requiere Fuerza 13)
      const scores = { str: 10, dex: 12, con: 14, int: 16, wis: 10, cha: 8 };
      const result = checkMulticlassPrerequisites(scores, ['Mago'], 'Bárbaro');

      assert.equal(result.meetsPrerequisites, false);
      assert.ok(result.missingRequirements.some(r => r.includes('Fuerza 13')));
    });

    it('rechaza multiclase si la clase actual no tiene al menos 13 (requisito bidireccional)', () => {
      // Personaje que por alguna razón tiene INT 11 en su clase actual Mago, intentando tomar Pícaro (DES 16)
      const scores = { str: 10, dex: 16, con: 14, int: 11, wis: 10, cha: 8 };
      const result = checkMulticlassPrerequisites(scores, ['Mago'], 'Pícaro');

      assert.equal(result.meetsPrerequisites, false);
      assert.ok(result.missingRequirements.some(r => r.includes('Clase actual') && r.includes('Inteligencia 13')));
    });

    it('maneja clases con requisitos duales conjuntivos (Monje, Paladín, Explorador: ambos >= 13)', () => {
      // Paladín requiere Fuerza 13 Y Carisma 13
      const scoresOnlyStr = { str: 16, dex: 10, con: 14, int: 14, wis: 10, cha: 8 };
      const resPaladinFail = checkMulticlassPrerequisites(scoresOnlyStr, ['Mago'], 'Paladín');
      assert.equal(resPaladinFail.meetsPrerequisites, false);
      assert.ok(resPaladinFail.missingRequirements.some(r => r.includes('Fuerza 13 y Carisma 13')));

      const scoresBoth = { str: 14, dex: 10, con: 14, int: 14, wis: 10, cha: 13 };
      const resPaladinSuccess = checkMulticlassPrerequisites(scoresBoth, ['Mago'], 'Paladín');
      assert.equal(resPaladinSuccess.meetsPrerequisites, true);
    });

    it('maneja clases con requisitos disyuntivos (Guerrero: Fuerza 13 O Destreza 13)', () => {
      // Guerrero: cumple con DES 14 aunque FUE sea 10
      const scoresDex = { str: 10, dex: 14, con: 14, int: 14, wis: 10, cha: 8 };
      const resFighter = checkMulticlassPrerequisites(scoresDex, ['Mago'], 'Guerrero');
      assert.equal(resFighter.meetsPrerequisites, true);

      // Si ninguna de las dos es 13, rechaza
      const scoresNeither = { str: 11, dex: 12, con: 14, int: 14, wis: 10, cha: 8 };
      const resFighterFail = checkMulticlassPrerequisites(scoresNeither, ['Mago'], 'Guerrero');
      assert.equal(resFighterFail.meetsPrerequisites, false);
    });

    it('integra la validación en validateLevelUp bloqueando subidas no autorizadas por falta de características', () => {
      const heroLowStr: Character = {
        name: 'Honiel Test',
        slug: 'honiel',
        character_class: 'Mago 7',
        level: 7,
        race: 'Elfo',
        background: 'Sabio',
        alignment: 'Legal Bueno',
        experience_points: 30000,
        max_hp: 40,
        current_hp: 40,
        temp_hp: 0,
        hit_dice_total: '7d6',
        hit_dice_current: 7,
        armor_class: 12,
        speed: 30,
        proficiency_bonus: 3,
        passive_perception: 13,
        initiative_modifier: 2,
        spellcasting_ability: 'INT',
        spell_save_dc: 15,
        spell_attack_bonus: 7,
        spellcasting_stats: [],
        ability_scores: { str: 9, dex: 14, con: 14, int: 18, wis: 10, cha: 8 }, // FUE 9 (< 13)
        saving_throws_prof: ['INT', 'SAB'],
        skills: {},
        multiclass: [{ class: 'Mago', level: 7 }],
        spell_slots: {},
        known_spells: [],
        prepared_spells: [],
        inventory: [],
        currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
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
        attunement_slots: 3
      };

      // Intentar añadir Bárbaro (requiere FUE 13)
      const validation = validateLevelUp(heroLowStr, 'Bárbaro');
      assert.equal(validation.canLevelUp, false, 'Debe rechazar por no cumplir FUE 13');
      assert.ok(validation.reason?.includes('prerrequisitos oficiales de multiclase'));
      assert.ok(validation.reason?.includes('Fuerza 13'));
    });
  });

  describe('3. Escalamiento de Trucos y Modificadores de Características (Reglas_de_Subir_de_Nivel.md)', () => {
    it('calcula la cantidad exacta de dados de truco según el nivel total de personaje (1 a 20)', () => {
      // Escalón 1: Niveles 1 al 4 -> 1 dado
      assert.equal(getCantripDiceCount(1), 1);
      assert.equal(getCantripDiceCount(4), 1);

      // Escalón 2: Niveles 5 al 10 -> 2 dados
      assert.equal(getCantripDiceCount(5), 2);
      assert.equal(getCantripDiceCount(7), 2);
      assert.equal(getCantripDiceCount(10), 2);

      // Escalón 3: Niveles 11 al 16 -> 3 dados
      assert.equal(getCantripDiceCount(11), 3);
      assert.equal(getCantripDiceCount(14), 3);
      assert.equal(getCantripDiceCount(16), 3);

      // Escalón 4: Niveles 17 al 20 -> 4 dados
      assert.equal(getCantripDiceCount(17), 4);
      assert.equal(getCantripDiceCount(20), 4);

      // Fronteras anómalas
      assert.equal(getCantripDiceCount(0), 1);
      assert.equal(getCantripDiceCount(99), 4);
    });

    it('calcula el incremento retroactivo de PG por aumento de Constitución', () => {
      // Personaje de Nivel 8 sube Constitución de 14 (+2) a 16 (+3):
      // Gana +1 PG por cada uno de los 8 niveles = +8 PG retroactivos
      const gainedHp = calculateRetroactiveHpFromConstitution(8, 14, 16);
      assert.equal(gainedHp, 8);

      // Si sube de 13 (+1) a 14 (+2) a Nivel 12: +12 PG
      assert.equal(calculateRetroactiveHpFromConstitution(12, 13, 14), 12);

      // Si el aumento no cambia el modificador (ej. de 14 a 15, ambos +2): 0 PG
      assert.equal(calculateRetroactiveHpFromConstitution(8, 14, 15), 0);

      // Si la puntuación no aumenta o es menor: 0 PG
      assert.equal(calculateRetroactiveHpFromConstitution(8, 16, 14), 0);
    });
  });

  describe('4. Regla de Oro de Lanzamiento: Un Espacio de Conjuro por Turno (PHB 2024 / SRD 5.2.1 p. 115)', () => {
    it('permite lanzar un conjuro con espacio como Acción Adicional y un Truco como Acción en el mismo turno', () => {
      const history: SpellCastAttempt[] = [
        {
          spellName: 'Paso brumoso',
          isCantrip: false,
          spendsSpellSlot: true,
          spellLevel: 2,
          actionType: 'bonus_action',
          isCurrentTurn: true
        }
      ];

      // Intento: Descarga de fuego (Truco, no gasta espacio) como Acción
      const cantripAttempt: SpellCastAttempt = {
        spellName: 'Descarga de fuego',
        isCantrip: true,
        spendsSpellSlot: false,
        spellLevel: 0,
        actionType: 'action',
        isCurrentTurn: true
      };

      const result = validateOneSpellSlotPerTurnRule(history, cantripAttempt);
      assert.equal(result.isLegal, true, 'Es 100% legal combinar conjuro con espacio (acción adicional) + truco (acción)');
    });

    it('permite lanzar un conjuro con espacio y un conjuro gratuito de objeto mágico o dote en el mismo turno', () => {
      const history: SpellCastAttempt[] = [
        {
          spellName: 'Bola de fuego',
          isCantrip: false,
          spendsSpellSlot: true,
          spellLevel: 3,
          actionType: 'action',
          isCurrentTurn: true
        }
      ];

      // Intento: conjuro desde Varita / Dote gratuita (spendsSpellSlot = false)
      const freeAttempt: SpellCastAttempt = {
        spellName: 'Escudo',
        isCantrip: false,
        spendsSpellSlot: false,
        spellLevel: 1,
        actionType: 'reaction',
        isCurrentTurn: true,
        source: 'magic_item'
      };

      const result = validateOneSpellSlotPerTurnRule(history, freeAttempt);
      assert.equal(result.isLegal, true, 'Lanzar sin gastar espacio de conjuro propio no viola la regla');
    });

    it('bloquea gastar un segundo espacio de conjuro en el mismo turno (ej. dos conjuros de nivel)', () => {
      const history: SpellCastAttempt[] = [
        {
          spellName: 'Paso brumoso',
          isCantrip: false,
          spendsSpellSlot: true,
          spellLevel: 2,
          actionType: 'bonus_action',
          isCurrentTurn: true
        }
      ];

      // Intento ilegal: Curar heridas gastando espacio de nivel 1 en el mismo turno
      const illegalAttempt: SpellCastAttempt = {
        spellName: 'Curar heridas',
        isCantrip: false,
        spendsSpellSlot: true,
        spellLevel: 1,
        actionType: 'action',
        isCurrentTurn: true
      };

      const result = validateOneSpellSlotPerTurnRule(history, illegalAttempt);
      assert.equal(result.isLegal, false, 'No se pueden gastar dos espacios de conjuro en el mismo turno');
      assert.ok(result.reason?.includes('Regla de Oro (5.5e)'));
      assert.ok(result.reason?.includes('Paso brumoso'));
    });

    it('bloquea lanzar Contrahechizo con espacio durante tu propio turno si ya gastaste un espacio en ese turno', () => {
      // Ejemplo oficial: el lanzador lanza Bola de Fuego (gasta espacio). El enemigo usa Contrahechizo.
      // El lanzador NO puede reaccionar con su propio Contrahechizo gastando espacio en ese mismo turno.
      const history: SpellCastAttempt[] = [
        {
          spellName: 'Bola de fuego',
          isCantrip: false,
          spendsSpellSlot: true,
          spellLevel: 3,
          actionType: 'action',
          isCurrentTurn: true
        }
      ];

      const counterspellAttempt: SpellCastAttempt = {
        spellName: 'Contrahechizo',
        isCantrip: false,
        spendsSpellSlot: true,
        spellLevel: 3,
        actionType: 'reaction',
        isCurrentTurn: true // Ocurre durante el turno del propio lanzador
      };

      const result = validateOneSpellSlotPerTurnRule(history, counterspellAttempt);
      assert.equal(result.isLegal, false, 'No puede reaccionar con espacio en su propio turno si ya gastó uno');
      assert.ok(result.reason?.includes('Reacción'));
    });

    it('permite usar Reacción con espacio en un turno ajeno (fuera de tu turno) aunque hayas gastado espacio en el tuyo', () => {
      // En tu turno gastaste espacio para Bola de fuego.
      // Llega el turno del enemigo: el enemigo te ataca.
      // Intentas Escudo gastando espacio con tu Reacción (isCurrentTurn: false).
      const history: SpellCastAttempt[] = [
        {
          spellName: 'Bola de fuego',
          isCantrip: false,
          spendsSpellSlot: true,
          spellLevel: 3,
          actionType: 'action',
          isCurrentTurn: true
        }
      ];

      const shieldOnEnemyTurn: SpellCastAttempt = {
        spellName: 'Escudo',
        isCantrip: false,
        spendsSpellSlot: true,
        spellLevel: 1,
        actionType: 'reaction',
        isCurrentTurn: false // En el turno del enemigo
      };

      const result = validateOneSpellSlotPerTurnRule(history, shieldOnEnemyTurn);
      assert.equal(result.isLegal, true, 'La limitación es por turno, no por asalto completo');
    });
  });

  describe('5. Validación de Componentes de Conjuros (V, S, M)', () => {
    it('bloquea conjuros con componente Verbal si el lanzador está Silenciado', () => {
      const result = validateSpellComponents(
        { verbal: true, somatic: true, material: false },
        {
          isSilenced: true,
          freeHands: 1,
          hasSpellcastingFocusInHand: false,
          hasInfusionOrArtificerToolInHand: false,
          isArtificer: false
        }
      );
      assert.equal(result.canCast, false);
      assert.ok(result.missingComponents.some(m => m.includes('Verbal')));
    });

    it('exige herramientas o infusión obligatoria para el Artífice en cualquier conjuro', () => {
      // Artífice intentando lanzar sin herramientas en mano
      const result = validateSpellComponents(
        { verbal: true, somatic: true, material: false },
        {
          isSilenced: false,
          freeHands: 2,
          hasSpellcastingFocusInHand: false,
          hasInfusionOrArtificerToolInHand: false,
          isArtificer: true
        }
      );
      assert.equal(result.canCast, false);
      assert.ok(result.missingComponents.some(m => m.includes('Herramientas/Infusión de Artífice')));
    });

    it('permite gesticulación Somática con la mano que sostiene el Foco si el conjuro tiene componente S+M (Mano Compartida)', () => {
      // 0 manos libres, pero tiene Foco en mano para un conjuro S + M
      const result = validateSpellComponents(
        { verbal: true, somatic: true, material: true },
        {
          isSilenced: false,
          freeHands: 0,
          hasSpellcastingFocusInHand: true,
          hasInfusionOrArtificerToolInHand: false,
          isArtificer: false
        }
      );
      assert.equal(result.canCast, true, 'Regla de la mano compartida (S+M) permite usar la mano del foco');
    });

    it('bloquea conjuro con coste en oro si el lanzador no posee los materiales valiosos necesarios', () => {
      // Revivir: diamante de 300 po. El lanzador tiene solo 100 po en materiales.
      const result = validateSpellComponents(
        { verbal: true, somatic: true, material: true, materialCostInGp: 300, materialIsConsumed: true },
        {
          isSilenced: false,
          freeHands: 1,
          hasSpellcastingFocusInHand: true,
          hasInfusionOrArtificerToolInHand: false,
          isArtificer: false,
          possessedValuedMaterialsGp: 100
        }
      );
      assert.equal(result.canCast, false);
      assert.ok(result.missingComponents.some(m => m.includes('300 po')));
    });
  });

  describe('6. Acciones Tácticas del Paladín (Imposición de Manos en 5.5e)', () => {
    it('ofrece Imposición de Manos como Acción Adicional en 5.5e en getTacticalActions', () => {
      const paladinHero: Character = {
        name: 'Eru Paladín',
        slug: 'eru',
        character_class: 'Guerrero 7 / Paladín 1',
        level: 8,
        race: 'Elfo',
        background: 'Soldado',
        alignment: 'Legal Neutral',
        experience_points: 20000,
        max_hp: 60,
        current_hp: 60,
        temp_hp: 0,
        hit_dice_total: '7d10 + 1d10',
        hit_dice_current: 8,
        armor_class: 20,
        speed: 30,
        proficiency_bonus: 3,
        passive_perception: 12,
        initiative_modifier: 0,
        spellcasting_ability: 'CAR',
        spell_save_dc: 13,
        spell_attack_bonus: 5,
        spellcasting_stats: [],
        ability_scores: { str: 18, dex: 10, con: 16, int: 10, wis: 10, cha: 14 },
        saving_throws_prof: ['FUE', 'CON'],
        skills: {},
        multiclass: [
          { class: 'Guerrero', level: 7 },
          { class: 'Paladín', level: 1 }
        ],
        spell_slots: {},
        known_spells: [],
        prepared_spells: [],
        inventory: [],
        currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
        class_resources: [
          { id: 'lay_on_hands', name: 'Imposición de Manos', max: 5, used: 0, recharge: 'long_rest' }
        ],
        personality: { traits: '', ideals: '', bonds: '', flaws: '' },
        appearance: '',
        backstory: '',
        player_notes: '',
        active_effects: [],
        death_saves: { successes: 0, failures: 0 },
        inspiration: false,
        exhaustion: 0,
        concentrating_on: null,
        attunement_slots: 3
      };

      const actions = getTacticalActions(paladinHero);
      const baLoh = actions.bonusActions.find(a => a.id === 'paladin-lay-on-hands-ba');
      assert.ok(baLoh, 'Debe incluir Imposición de Manos como Acción Adicional (5.5e)');
      assert.equal(baLoh?.actionType, 'bonus_action');
      assert.equal(baLoh?.available, true);
    });
  });

  describe('7. Unificación de Subclases a Nivel 3 y Rasgos Canónicos 5.5e (00_Indice_de_Clases.md)', () => {
    it('comprueba que todas las clases con lanzamiento tienen su selección de subclase a Nivel 3 en 5.5e', () => {
      // Mago: Nivel 3
      const wizardLvl3 = CLASS_FEATURES_BY_LEVEL['Mago'][3];
      assert.ok(wizardLvl3.some(f => f.name.includes('Tradición Arcana') && f.name.includes('Subclase')));

      // Clérigo: Nivel 3
      const clericLvl3 = CLASS_FEATURES_BY_LEVEL['Clérigo'][3];
      assert.ok(clericLvl3.some(f => f.name.includes('Dominio Divino') && f.name.includes('Subclase')));

      // Druida: Nivel 3
      const druidLvl3 = CLASS_FEATURES_BY_LEVEL['Druida'][3];
      assert.ok(druidLvl3.some(f => f.name.includes('Círculo Druídico') && f.name.includes('Subclase')));

      // Paladín: Nivel 3
      const paladinLvl3 = CLASS_FEATURES_BY_LEVEL['Paladín'][3];
      assert.ok(paladinLvl3.some(f => f.name.includes('Juramento Sagrado') && f.name.includes('Subclase')));

      // Hechicero: Nivel 3
      const sorcLvl3 = CLASS_FEATURES_BY_LEVEL['Hechicero'][3];
      assert.ok(sorcLvl3.some(f => f.name.includes('Origen Hechiceresco') && f.name.includes('Subclase')));

      // Brujo: Nivel 3
      const warlockLvl3 = CLASS_FEATURES_BY_LEVEL['Brujo'][3];
      assert.ok(warlockLvl3.some(f => f.name.includes('Patrón Sobrenatural') && f.name.includes('Subclase')));
    });

    it('verifica los rasgos iniciales de nivel 1 y 2 de 5.5e (Orden Divino, Erudito, Hechicería Innata)', () => {
      // Clérigo nivel 1: Orden Divino (Protector o Taumaturgo)
      const clericLvl1 = CLASS_FEATURES_BY_LEVEL['Clérigo'][1];
      assert.ok(clericLvl1.some(f => f.name.includes('Orden Divino')));

      // Mago nivel 2: Erudito (Scholar)
      const wizardLvl2 = CLASS_FEATURES_BY_LEVEL['Mago'][2];
      assert.ok(wizardLvl2.some(f => f.name.includes('Erudito')));

      // Hechicero nivel 1: Hechicería Innata
      const sorcLvl1 = CLASS_FEATURES_BY_LEVEL['Hechicero'][1];
      assert.ok(sorcLvl1.some(f => f.name.includes('Hechicería Innata')));

      // Druida nivel 1: Orden Primigenio
      const druidLvl1 = CLASS_FEATURES_BY_LEVEL['Druida'][1];
      assert.ok(druidLvl1.some(f => f.name.includes('Orden Primigenio')));
    });

    it('verifica la Intervención Divina de Clérigo a Nivel 10 como éxito garantizado (5.5e)', () => {
      const clericLvl10 = CLASS_FEATURES_BY_LEVEL['Clérigo'][10];
      const feat = clericLvl10.find(f => f.name.includes('Intervención Divina'));
      assert.ok(feat);
      assert.ok(feat.description.includes('éxito garantizado') || feat.description.includes('ya no tiras d100'));
    });
  });

  describe('8. Dominio de Armas 5.5e (Weapon Mastery - Dominio de Armas.md)', () => {
    it('provee las 8 propiedades tácticas de maestría con sus efectos correspondientes', () => {
      const propertyKeys = Object.keys(WEAPON_MASTERY_PROPERTIES);
      assert.equal(propertyKeys.length, 8);
      assert.deepEqual(
        propertyKeys.sort(),
        ['cleave', 'graze', 'nick', 'push', 'sap', 'slow', 'topple', 'vex'].sort()
      );

      // Verificación de propiedades representativas
      const cleave = getWeaponMasteryDefinition('cleave');
      assert.equal(cleave?.name, 'Hendedura');
      assert.equal(cleave?.trigger, 'on_hit');

      const graze = getWeaponMasteryDefinition('graze');
      assert.equal(graze?.name, 'Rozar');
      assert.equal(graze?.trigger, 'on_miss');

      const nick = getWeaponMasteryDefinition('nick');
      assert.equal(nick?.name, 'Muesca');
      assert.equal(nick?.trigger, 'on_attack');
    });

    it('calcula la CD de salvación exacta de Derribar (Topple): 8 + Mod. Ataque + PB', () => {
      // Guerrero con FUE 18 (+4) y PB +3 -> CD = 8 + 4 + 3 = 15
      assert.equal(calculateToppleSaveDC(4, 3), 15);
      // Pícaro con DES 20 (+5) y PB +4 -> CD = 8 + 5 + 4 = 17
      assert.equal(calculateToppleSaveDC(5, 4), 17);
    });
  });

  describe('9. Reglas de Daño, Estado Maltrecho y Resistencias (Dano_Resistencias_Vulnerabilidades_y_Criticos.md)', () => {
    it('determina con precisión matemática el estado Maltrecho (Bloodied: PG <= floor(MaxPG / 2))', () => {
      const maxHp = 55; // Mitad exacta redondeada hacia abajo = 27
      assert.equal(isBloodied(28, maxHp), false, '28 PG > 27 -> No está maltrecho');
      assert.equal(isBloodied(27, maxHp), true, '27 PG <= 27 -> Está maltrecho');
      assert.equal(isBloodied(10, maxHp), true, '10 PG <= 27 -> Está maltrecho');
      assert.equal(isBloodied(0, maxHp), true, '0 PG <= 27 -> Está maltrecho');
    });

    it('determina Muerte Instantánea por daño masivo (overflowDamage >= maxHp)', () => {
      const maxHp = 40;
      assert.equal(isInstantDeath(39, maxHp), false, '39 < 40 -> No muere instantáneamente');
      assert.equal(isInstantDeath(40, maxHp), true, '40 >= 40 -> Muerte instantánea');
      assert.equal(isInstantDeath(50, maxHp), true, '50 >= 40 -> Muerte instantánea');
    });

    it('aplica el orden oficial estricto de mitigación de daño (Inmunidad -> Resistencia -> Vulnerabilidad)', () => {
      // 1. Inmunidad anula el daño a 0
      assert.equal(calculateDamageWithResistances(30, { isImmune: true, hasVulnerability: true }), 0);

      // 2. Resistencia divide entre 2 (redondeando hacia abajo)
      assert.equal(calculateDamageWithResistances(25, { hasResistance: true }), 12);

      // 3. Vulnerabilidad multiplica por 2
      assert.equal(calculateDamageWithResistances(15, { hasVulnerability: true }), 30);

      // 4. Resistencia y Vulnerabilidad simultáneas: floor(25 / 2) * 2 = 12 * 2 = 24
      assert.equal(calculateDamageWithResistances(25, { hasResistance: true, hasVulnerability: true }), 24);
    });
  });

  describe('10. Catálogo Central de Rasgos para las 14 Clases (CANONICAL_CLASS_FEATURES)', () => {
    it('devuelve rasgos canónicos no vacíos para todas las 14 clases oficiales', () => {
      const classes = [
        'Mago', 'Monje', 'Guerrero', 'Paladín', 'Artífice', 'Druida',
        'Pícaro', 'Bardo', 'Clérigo', 'Hechicero', 'Brujo', 'Bárbaro', 'Explorador'
      ];

      for (const cls of classes) {
        const features = getClassFeatures(cls);
        assert.ok(features.length > 0, `La clase ${cls} debe tener rasgos en CANONICAL_CLASS_FEATURES`);
        assert.ok(features.every(f => f.name && f.description && f.level >= 1));
      }
    });
  });
});
