import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getSpellPreparationRules,
  isSpellCantrip,
  evaluateCharacterState,
  prepareSpell,
  unprepareSpell,
  learnSpell,
  forgetSpell,
  calculateCopySpellCost,
  getClassSpellcastingOverview,
  type Character
} from '../../index.ts';

describe('@segadores/dnd-core - Reglas Canónicas de Preparación de Conjuros', () => {
  it('calcula correctamente el límite de preparación de Honiel (Mago 7 + INT 20 = 12 máx)', () => {
    const honiel: Character = {
      id: 'char-honiel',
      name: 'Honiel Spellbinder',
      slug: 'honiel',
      character_class: 'Mago / Monje',
      level: 9,
      race: 'Elfo Lunar',
      background: 'Sabio',
      alignment: 'Legal Bueno',
      experience_points: 48000,
      max_hp: 58,
      current_hp: 58,
      temp_hp: 0,
      hit_dice_total: '7d6 + 2d8',
      hit_dice_current: 9,
      armor_class: 16,
      speed: 30,
      proficiency_bonus: 4,
      passive_perception: 15,
      initiative_modifier: 3,
      spellcasting_ability: 'INT',
      spell_save_dc: 17,
      spell_attack_bonus: 9,
      ability_scores: { str: 8, dex: 16, con: 15, int: 20, wis: 13, cha: 7 },
      multiclass: [
        { class: 'Mago', subclass: 'Evocación', level: 7 },
        { class: 'Monje', level: 2 }
      ],
      known_spells: [
        'Prestidigitación', 'Agarre electrizante', 'Rociada venenosa', 'Rayo de escarcha', 'Ilusión menor',
        'Escudo', 'Armadura de mago', 'Proyectil mágico', 'Manos ardientes', 'Falsa vida', 'Hechizar persona',
        'Dormir', 'Detectar magia', 'Identificar', 'Sirviente invisible', 'Disfrazarse', 'Caída de pluma',
        'Hacer añicos', 'Arma mágica', 'Ceguera/Sordera', 'Cerradura arcana', 'Apertura (Knock)', 'Levitar',
        'Bola de fuego', 'Relámpago', 'Clarividencia', 'Maldecir (Bestow Curse)', 'Toque vampírico',
        'Asesino fantasmal', 'Muro de fuego'
      ],
      prepared_spells: [
        // 5 Trucos (no cuentan)
        'Prestidigitación', 'Agarre electrizante', 'Rociada venenosa', 'Rayo de escarcha', 'Ilusión menor',
        // 12 Conjuros tácticos preparados
        'Escudo', 'Armadura de mago', 'Proyectil mágico', 'Manos ardientes', 'Falsa vida', 'Caída de pluma',
        'Hacer añicos', 'Arma mágica', 'Bola de fuego', 'Relámpago', 'Toque vampírico', 'Muro de fuego'
      ],
      inventory: [],
      currency: { cp: 0, sp: 5, ep: 0, gp: 605, pp: 0 }
    };

    const rules = getSpellPreparationRules(honiel);

    assert.equal(rules.isPreparedCaster, true);
    assert.equal(rules.primaryPreparationMode, 'prepared');
    assert.equal(rules.maxPreparedSpells, 12, 'Mago 7 + INT +5 debe dar exactamente 12 conjuros preparados');
    assert.equal(rules.cantrips.length, 5, 'Honiel debe tener 5 trucos conocidos');
    assert.equal(rules.currentPreparedCount, 12, 'Los 12 conjuros preparados de nivel 1+ deben contar hacia el tope');
    assert.equal(rules.canPrepareMore, false, 'Al alcanzar 12/12 no puede preparar más');
    assert.equal(rules.canCastRitualsUnprepared, true, 'El Mago puede lanzar rituales desde el Grimorio sin prepararlos');
  });

  it('verifica que los conjuros de círculo de Solaria (Círculo de las Esporas) son gratuitos y no consumen límite', () => {
    const solaria: Character = {
      id: 'char-solaria',
      name: 'Solaria Sombralba',
      slug: 'solaria',
      character_class: 'Druida (Círculo de las Esporas)',
      level: 7,
      race: 'Humana',
      background: 'Sabio',
      alignment: 'Neutral Bueno',
      experience_points: 0,
      max_hp: 54,
      current_hp: 54,
      temp_hp: 0,
      hit_dice_total: '7d8',
      hit_dice_current: 7,
      armor_class: 14,
      speed: 30,
      proficiency_bonus: 3,
      passive_perception: 18,
      initiative_modifier: 1,
      spellcasting_ability: 'WIS',
      ability_scores: { str: 8, dex: 12, con: 10, int: 15, wis: 20, cha: 14 },
      multiclass: [
        { class: 'Druida', subclass: 'Círculo de las Esporas', level: 7 }
      ],
      known_spells: [
        'Saber druídico', 'Guía', 'Toque helado',
        'Palabra de curación', 'Curar heridas', 'Enmarañar', 'Ceguera/Sordera', 'Rayo debilitador',
        'Maremoto', 'Animar a los muertos', 'Forma gaseosa', 'Marchitar', 'Confusión'
      ],
      prepared_spells: [
        // De círculo (gratis): Ceguera/Sordera, Animar a los muertos, Forma gaseosa, Marchitar, Confusión, Rayo debilitador
        'Ceguera/Sordera', 'Animar a los muertos', 'Forma gaseosa', 'Marchitar', 'Confusión', 'Rayo debilitador',
        // De lista druídica general: Palabra de curación, Curar heridas, Enmarañar, Maremoto
        'Palabra de curación', 'Curar heridas', 'Enmarañar', 'Maremoto'
      ],
      inventory: [],
      currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }
    };

    const rules = getSpellPreparationRules(solaria);

    assert.equal(rules.maxPreparedSpells, 12, 'Druida Nv.7 + SAB +5 = 12 máx preparados');
    assert.equal(rules.currentPreparedCount, 4, 'Solo los 4 conjuros de lista general deben contar; los 6 de esporas son gratuitos');
    assert.equal(rules.canPrepareMore, true, 'Con 4/12 aún puede preparar 8 conjuros más');
    assert.ok(rules.alwaysPreparedSpells.includes('Animar a los muertos'));
  });

  it('verifica el límite de Artificiero de Alizar (⌊7/2⌋ + INT 4 = 7 máx preparados)', () => {
    const alizar: Character = {
      id: 'char-alizar',
      name: 'Alizar Thorne',
      slug: 'alizar',
      character_class: 'Artificiero (Alquimista)',
      level: 7,
      race: 'Enano',
      background: 'Artesano',
      alignment: 'Neutral Bueno',
      experience_points: 3600,
      max_hp: 63,
      current_hp: 63,
      temp_hp: 0,
      hit_dice_total: '7d8',
      hit_dice_current: 7,
      armor_class: 17,
      speed: 25,
      proficiency_bonus: 3,
      passive_perception: 14,
      initiative_modifier: 1,
      spellcasting_ability: 'INT',
      ability_scores: { str: 11, dex: 12, con: 15, int: 18, wis: 19, cha: 7 },
      multiclass: [{ class: 'Artificiero', subclass: 'Alquimista', level: 7 }],
      known_spells: ['Látigo de espinas', 'Piedad con los moribundos', 'Curar heridas', 'Rayo nauseabundo', 'Esfera flamígera', 'Flecha ácida de Melf'],
      prepared_spells: ['Curar heridas', 'Rayo nauseabundo', 'Esfera flamígera', 'Flecha ácida de Melf'],
      inventory: [],
      currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }
    };

    const rules = getSpellPreparationRules(alizar);
    assert.equal(rules.maxPreparedSpells, 7, 'Artificiero 7 -> ⌊7/2⌋ + 4 = 7 máx preparados');
    // Como los 4 son conjuros de Alquimista, son siempre preparados y no consumen límite
    assert.equal(rules.currentPreparedCount, 0, 'Los 4 conjuros son de subclase y no cuentan hacia el límite');
    assert.equal(rules.canPrepareMore, true);
  });

  describe('Acciones Inmutables y Multiclase Dinámica (prepareSpell, unprepareSpell, learnSpell)', () => {
    it('permite a un preparador universal (Druida) preparar un conjuro de su lista y verifica el State Diff', () => {
      const baseSolaria: Character = {
        id: 'char-solaria',
        name: 'Solaria',
        slug: 'solaria',
        character_class: 'Druida (Círculo de las Esporas)',
        level: 7,
        race: 'Humana',
        background: 'Sabio',
        alignment: 'Neutral Bueno',
        experience_points: 23000,
        max_hp: 54,
        current_hp: 54,
        temp_hp: 0,
        hit_dice_total: '7d8',
        hit_dice_current: 7,
        armor_class: 14,
        speed: 30,
        proficiency_bonus: 3,
        passive_perception: 18,
        initiative_modifier: 1,
        spellcasting_ability: 'SAB',
        ability_scores: { str: 8, dex: 12, con: 10, int: 15, wis: 20, cha: 14 },
        multiclass: [{ class: 'Druida', subclass: 'Círculo de las Esporas', level: 7 }],
        known_spells: [],
        prepared_spells: ['Curar heridas'], // 1 preparado
        inventory: [],
        currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }
      };

      // Preparar "Enmarañar" (Nivel 1 de Druida)
      const res = prepareSpell(baseSolaria, 'Enmarañar', 'Druida');
      assert.equal(res.success, true);
      assert.ok(res.character.prepared_spells.includes('Enmarañar'));
      assert.equal(res.character.prepared_spells.length, baseSolaria.prepared_spells.length + 1);

      // Comprobar inmutabilidad del objeto original
      assert.equal(baseSolaria.prepared_spells.length, 1);
      assert.equal(baseSolaria.prepared_spells.includes('Enmarañar'), false);

      // Despreparar "Enmarañar"
      const unprepRes = unprepareSpell(res.character, 'Enmarañar', 'Druida');
      assert.equal(unprepRes.success, true);
      assert.equal(unprepRes.character.prepared_spells.includes('Enmarañar'), false);
      assert.equal(unprepRes.character.prepared_spells.length, baseSolaria.prepared_spells.length);
    });

    it('rechaza preparar conjuros que superen el nivel máximo lanzable por la clase (Boundary Testing)', () => {
      // Paladín Nivel 1 solo accede a conjuros de Nivel 1
      const paladinLvl1: Character = {
        name: 'Eru Paladín',
        slug: 'eru',
        character_class: 'Paladín',
        level: 1,
        race: 'Elfo',
        background: 'Soldado',
        alignment: 'Legal Neutral',
        experience_points: 0,
        max_hp: 12,
        current_hp: 12,
        temp_hp: 0,
        hit_dice_total: '1d10',
        hit_dice_current: 1,
        armor_class: 18,
        speed: 30,
        proficiency_bonus: 2,
        passive_perception: 12,
        initiative_modifier: 0,
        spellcasting_ability: 'CAR',
        ability_scores: { str: 16, dex: 10, con: 14, int: 10, wis: 10, cha: 14 },
        multiclass: [{ class: 'Paladín', level: 1 }],
        known_spells: [],
        prepared_spells: [],
        inventory: [],
        currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }
      };

      // Intentar preparar "Arma mágica" (Nivel 2 de Paladín)
      const res = prepareSpell(paladinLvl1, 'Arma mágica', 'Paladín');
      assert.equal(res.success, false);
      assert.ok(res.error?.includes('solo puede preparar hasta Nivel 1'));
      assert.equal(res.character.prepared_spells.length, 0);
    });

    it('rechaza despreparar conjuros otorgados por subclase (dominio/círculo)', () => {
      const druidWithSpores: Character = {
        name: 'Solaria',
        slug: 'solaria',
        character_class: 'Druida',
        level: 7,
        race: 'Humana',
        background: 'Sabio',
        alignment: 'Neutral Bueno',
        experience_points: 23000,
        max_hp: 54,
        current_hp: 54,
        temp_hp: 0,
        hit_dice_total: '7d8',
        hit_dice_current: 7,
        armor_class: 14,
        speed: 30,
        proficiency_bonus: 3,
        passive_perception: 18,
        initiative_modifier: 1,
        spellcasting_ability: 'SAB',
        ability_scores: { str: 8, dex: 12, con: 10, int: 15, wis: 20, cha: 14 },
        multiclass: [{ class: 'Druida', subclass: 'Círculo de las Esporas', level: 7 }],
        known_spells: [],
        prepared_spells: ['Animar a los muertos'],
        inventory: [],
        currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }
      };

      // Animar a los muertos es de Círculo de las Esporas
      const res = unprepareSpell(druidWithSpores, 'Animar a los muertos', 'Druida');
      assert.equal(res.success, false);
      assert.ok(res.error?.includes('no puede ser desmarcado'));
    });

    it('gestiona correctamente un personaje multiclase con 2 clases lanzadoras coexistiendo (Guerrero Arcano / Paladín)', () => {
      const eruMulti: Character = {
        name: 'Eru Lion',
        slug: 'eru',
        character_class: 'Guerrero / Paladín',
        level: 8,
        race: 'Alto Elfo',
        background: 'Soldado',
        alignment: 'Legal Neutral',
        experience_points: 34000,
        max_hp: 58,
        current_hp: 58,
        temp_hp: 0,
        hit_dice_total: '7d10 + 1d10',
        hit_dice_current: 8,
        armor_class: 23,
        speed: 30,
        proficiency_bonus: 3,
        passive_perception: 13,
        initiative_modifier: 0,
        spellcasting_ability: 'CAR',
        ability_scores: { str: 20, dex: 10, con: 16, int: 14, wis: 10, cha: 14 },
        multiclass: [
          { class: 'Guerrero', subclass: 'Caballero Eldritch', level: 7 },
          { class: 'Paladín', level: 1 }
        ],
        known_spells: ['Escudo', 'Manos ardientes', 'Hacer añicos'],
        prepared_spells: ['Bendición'], // De Paladín
        inventory: [],
        currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }
      };

      const overview = getClassSpellcastingOverview(eruMulti);
      assert.equal(overview.length, 2, 'Debe haber 2 clases lanzadoras');

      const eldritch = overview.find(c => c.className === 'Guerrero');
      const paladin = overview.find(c => c.className === 'Paladín');

      assert.ok(eldritch);
      assert.ok(paladin);

      // Guerrero Caballero Eldritch 7: modelo fijo, max conocido 5, max nivel conjuro 2, atributo INT
      assert.equal(eldritch?.model, 'fixed');
      assert.equal(eldritch?.maxKnown, 5);
      assert.equal(eldritch?.maxCastableSpellLevel, 2);
      assert.equal(eldritch?.keyAbility, 'INT');

      // Paladín 1: modelo universal, prepara ⌊1/2⌋ + 2 = 2 máx, max nivel conjuro 1, atributo CHA
      assert.equal(paladin?.model, 'universal');
      assert.equal(paladin?.maxPrepared, 2);
      assert.equal(paladin?.maxCastableSpellLevel, 1);
      assert.equal(paladin?.keyAbility, 'CHA');
      assert.equal(paladin?.currentPreparedCount, 1, 'Bendición cuenta para Paladín');
      assert.equal(paladin?.canPrepareMore, true);
    });

    it('calcula el coste exacto de transcripción al grimorio (SRD 5.2.1)', () => {
      // Normal: 50 po y 2 horas por nivel
      const lvl3Normal = calculateCopySpellCost(3, false, false);
      assert.equal(lvl3Normal.goldGp, 150);
      assert.equal(lvl3Normal.hours, 6);

      // Evocador en conjuro de evocación (-50% oro y tiempo): 25 po y 1 hora por nivel
      const lvl3Evocation = calculateCopySpellCost(3, true, false);
      assert.equal(lvl3Evocation.goldGp, 75);
      assert.equal(lvl3Evocation.hours, 3);

      // Copia de seguridad de libro propio: 10 po y 1 hora por nivel
      const lvl3Backup = calculateCopySpellCost(3, false, true);
      assert.equal(lvl3Backup.goldGp, 30);
      assert.equal(lvl3Backup.hours, 3);
    });
  });
});

describe('@segadores/dnd-core - Evaluación Reactiva de Consola de Combate e Interacción Armadura Monje', () => {
  it('evalúa la mutación de estado de Honiel: Con armadura CA 16, Vel 30, Artes Marciales desactivadas -> Sin armadura CA 14, Vel 40, Artes Marciales activas', () => {
    const baseHoniel: Character = {
      id: 'char-honiel',
      name: 'Honiel Spellbinder',
      slug: 'honiel',
      character_class: 'Mago / Monje',
      level: 9,
      race: 'Elfo Lunar',
      background: 'Sabio',
      alignment: 'Legal Bueno',
      experience_points: 48000,
      max_hp: 58,
      current_hp: 58,
      temp_hp: 0,
      hit_dice_total: '7d6 + 2d8',
      hit_dice_current: 9,
      armor_class: 16,
      speed: 30,
      proficiency_bonus: 4,
      passive_perception: 15,
      initiative_modifier: 3,
      spellcasting_ability: 'INT',
      ability_scores: { str: 8, dex: 16, con: 15, int: 20, wis: 13, cha: 7 },
      multiclass: [
        { class: 'Mago', subclass: 'Evocación', level: 7 },
        { class: 'Monje', level: 2 }
      ],
      known_spells: ['Prestidigitación'],
      prepared_spells: ['Escudo'],
      inventory: [
        {
          slug: 'cota-de-malla-de-mithral',
          name: 'Cota de Malla de Mithral',
          category: 'armor',
          qty: 1,
          equipped: true,
          requires_attunement: false,
          attuned: false,
          armor: { baseAc: 16, armorType: 'pesada' }
        }
      ],
      currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }
    };

    // 1. ESTADO CON ARMADURA EQUIPADA
    const armoredState = evaluateCharacterState(baseHoniel);
    assert.equal(armoredState.effectiveAc, 16, 'Con Cota de Malla de Mithral equipada, la CA debe ser 16 fija');
    assert.equal(armoredState.effectiveSpeed, 30, 'Con armadura, la velocidad debe ser 30 pies (sin bono de movimiento sin armadura)');
    assert.equal(armoredState.availability.martial_arts.available, false, 'Artes marciales deben quedar bloqueadas');
    assert.equal(armoredState.availability.unarmored_movement.available, false, 'Movimiento sin armadura debe quedar bloqueado');
    assert.ok(armoredState.tacticalReminders.some(r => r.includes('Puntos de Ki')), 'Ki debe seguir activo');

    // 2. MUTACIÓN DE ESTADO: DESEQUIPAR ARMADURA EN INVENTARIO
    const unarmoredHoniel: Character = {
      ...baseHoniel,
      inventory: baseHoniel.inventory.map(item => ({ ...item, equipped: false }))
    };

    const unarmoredState = evaluateCharacterState(unarmoredHoniel);

    // Verificación de fórmulas matemáticas canónicas
    // Defensa sin armadura: 10 + DES (+3) + SAB (+1) = 14
    assert.equal(unarmoredState.effectiveAc, 14, 'Sin armadura, la CA de Honiel debe ser 10 + DES (3) + SAB (1) = 14');
    // Movimiento sin armadura: 30 + 10 = 40 pies
    assert.equal(unarmoredState.effectiveSpeed, 40, 'Sin armadura, la velocidad de Honiel debe subir a 40 pies (+10 pies)');
    assert.equal(unarmoredState.availability.martial_arts.available, true, 'Artes marciales deben habilitarse');
    assert.equal(unarmoredState.availability.unarmored_movement.available, true, 'Movimiento sin armadura debe habilitarse');
    assert.ok(unarmoredState.tacticalReminders.some(r => r.includes('Artes Marciales')), 'Debe avisar que Artes Marciales están activas');
  });
});
