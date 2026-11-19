import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getCombatResourcesOverview,
  consumeClassResource,
  recoverClassResource,
  consumeSpellSlot,
  recoverSpellSlot,
  type Character
} from '../../index.ts';

function createMockCharacter(overrides: Partial<Character> = {}): Character {
  return {
    name: 'Aventurero Test',
    slug: 'aventurero-test',
    character_class: 'Guerrero',
    level: 5,
    race: 'Humano',
    background: 'Soldado',
    alignment: 'Neutral Bueno',
    experience_points: 6500,
    max_hp: 44,
    current_hp: 44,
    temp_hp: 0,
    hit_dice_total: '5d10',
    hit_dice_current: 5,
    armor_class: 18,
    speed: 30,
    proficiency_bonus: 3,
    passive_perception: 12,
    initiative_modifier: 0,
    spellcasting_ability: null,
    spell_save_dc: null,
    spell_attack_bonus: null,
    spellcasting_stats: [],
    ability_scores: { str: 16, dex: 10, con: 14, int: 10, wis: 10, cha: 10 },
    saving_throws_prof: ['FUE', 'CON'],
    skills: {},
    multiclass: overrides.multiclass ?? (overrides.character_class ? [{ class: overrides.character_class, level: overrides.level ?? 5 }] : [{ class: 'Guerrero', level: 5 }]),
    spell_slots: {},
    prepared_spells: [],
    known_spells: [],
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

describe('@segadores/dnd-core - Motor de Recursos de Combate y Espacios Mágicos (D&D 5.5e)', () => {
  describe('Diferenciación de Clase y Multiclase Canónica', () => {
    it('Honiel (Mago 7 / Monje 2): detecta ranuras de mago Nv 1-4 Y puntos de Ki (2), sin Forma Salvaje ni Magia de Pacto', () => {
      const honiel = createMockCharacter({
        name: 'Honiel Spellbinder',
        slug: 'honiel',
        character_class: 'Mago (Nivel 7) / Monje (Nivel 2)',
        level: 9,
        multiclass: [
          { class: 'Mago', subclass: 'Evocación', level: 7 },
          { class: 'Monje', subclass: '', level: 2 }
        ],
        spell_slots: {
          '1': { total: 4, used: 1 },
          '2': { total: 3, used: 0 },
          '3': { total: 3, used: 2 },
          '4': { total: 1, used: 0 }
        },
        class_resources: [
          { id: 'arcane_recovery', name: 'Recuperación Arcana', max: 1, used: 0, recharge: 'long_rest' },
          { id: 'ki_points', name: 'Puntos de Concentración (Ki)', max: 2, used: 0, recharge: 'short_rest' },
          { id: 'uncanny_metabolism', name: 'Metabolismo Prodigioso', max: 1, used: 0, recharge: 'long_rest' }
        ]
      });

      const overview = getCombatResourcesOverview(honiel);

      assert.equal(overview.hasAnyResources, true);
      assert.equal(overview.hasStandardSpellSlots, true);
      assert.equal(overview.hasPactMagic, false);
      assert.equal(overview.pactMagic, null);

      // Ranuras estándar
      assert.equal(overview.standardSpellSlots.length, 4);
      assert.deepEqual(overview.standardSpellSlots.map(s => s.level), [1, 2, 3, 4]);
      assert.equal(overview.standardSpellSlots[0].total, 4);
      assert.equal(overview.standardSpellSlots[0].used, 1);
      assert.equal(overview.standardSpellSlots[0].remaining, 3);
      assert.equal(overview.standardSpellSlots[0].recharge, 'long_rest');

      // Recursos de clase: Debe tener Monje y Mago, NUNCA Druida
      const monkResources = overview.resourcesByClass['Monje'] || [];
      const wizardResources = overview.resourcesByClass['Mago'] || [];
      const druidResources = overview.resourcesByClass['Druida'] || [];

      assert.ok(monkResources.length >= 1, 'Debe incluir recursos de Monje');
      assert.ok(wizardResources.length >= 1, 'Debe incluir recursos de Mago');
      assert.equal(druidResources.length, 0, 'Honiel NO es Druida y no debe tener Forma Salvaje');

      const ki = monkResources.find(r => r.id === 'ki_points');
      assert.ok(ki, 'Debe existir el recurso de Ki');
      assert.equal(ki?.max, 2, 'Debe tener 2 puntos de Ki por nivel 2 de monje');
      assert.equal(ki?.recharge, 'short_rest', 'El Ki se recarga en descanso corto');
    });

    it('Solaria (Druida 7): detecta Forma Salvaje (2 cargas) y ranuras estándar, pero NO puntos de Ki', () => {
      const solaria = createMockCharacter({
        name: 'Solaria Sombralba',
        slug: 'solaria',
        character_class: 'Druida (Círculo de las Esporas)',
        level: 7,
        multiclass: [{ class: 'Druida', subclass: 'Círculo de las Esporas', level: 7 }],
        spell_slots: {
          '1': { total: 4, used: 0 },
          '2': { total: 3, used: 1 },
          '3': { total: 3, used: 0 },
          '4': { total: 1, used: 0 }
        },
        class_resources: [
          { id: 'wild_shape', name: 'Forma Salvaje / Entidad Simbiótica', max: 2, used: 0, recharge: 'short_rest' },
          { id: 'fungal_infestation', name: 'Infección Fúngica', max: 5, used: 1, recharge: 'long_rest' }
        ]
      });

      const overview = getCombatResourcesOverview(solaria);

      assert.equal(overview.hasStandardSpellSlots, true);
      assert.equal(overview.hasPactMagic, false);

      const druidResources = overview.resourcesByClass['Druida'] || [];
      const monkResources = overview.resourcesByClass['Monje'] || [];

      assert.ok(druidResources.length >= 2, 'Debe incluir recursos de Druida');
      assert.equal(monkResources.length, 0, 'Solaria NO es Monje y no debe tener Ki');

      const ws = druidResources.find(r => r.id === 'wild_shape');
      assert.ok(ws, 'Debe existir Forma Salvaje');
      assert.equal(ws?.max, 2);
      assert.equal(ws?.recharge, 'short_rest');
    });

    it('Monje Puro (Nv 5): sin ranuras de conjuro pero con 5 Puntos de Ki derivados automáticamente', () => {
      const pureMonk = createMockCharacter({
        character_class: 'Monje',
        level: 5,
        multiclass: [{ class: 'Monje', level: 5 }],
        spell_slots: {},
        class_resources: []
      });

      const overview = getCombatResourcesOverview(pureMonk);

      assert.equal(overview.hasStandardSpellSlots, false, 'Un monje puro no tiene ranuras estándar');
      assert.equal(overview.standardSpellSlots.length, 0);
      assert.equal(overview.hasPactMagic, false);
      assert.equal(overview.hasSpecificClassResources, true);

      const monkResources = overview.resourcesByClass['Monje'] || [];
      const ki = monkResources.find(r => r.id === 'ki_points');
      assert.ok(ki, 'Debe derivar ki_points para Monje Nv 5');
      assert.equal(ki?.max, 5, '5 puntos de Ki por nivel 5 de monje');
      assert.equal(ki?.recharge, 'short_rest');
    });

    it('Brujo (Nv 5): detecta Magia de Pacto (2 ranuras que se lanzan a Nivel 3 y recargan en Descanso Corto)', () => {
      const warlock = createMockCharacter({
        character_class: 'Brujo',
        level: 5,
        multiclass: [{ class: 'Brujo', level: 5 }],
        spell_slots: {
          pact: { total: 2, used: 1 }
        },
        class_resources: []
      });

      const overview = getCombatResourcesOverview(warlock);

      assert.equal(overview.hasPactMagic, true);
      assert.ok(overview.pactMagic);
      assert.equal(overview.pactMagic?.slotLevel, 3, 'Brujo Nv 5 lanza sus ranuras de pacto a nivel 3');
      assert.equal(overview.pactMagic?.total, 2, 'Tiene 2 ranuras de pacto');
      assert.equal(overview.pactMagic?.used, 1, 'Tiene 1 ranura usada');
      assert.equal(overview.pactMagic?.remaining, 1, 'Le queda 1 ranura');
      assert.equal(overview.pactMagic?.recharge, 'short_rest', 'Magia de Pacto recarga en Descanso Corto');
    });

    it('Hechicero (Nv 4) / Bardo (Nv 3): detecta Puntos de Hechicería e Inspiración Bárdica por multiclase', () => {
      const sorcBard = createMockCharacter({
        character_class: 'Hechicero / Bardo',
        level: 7,
        multiclass: [
          { class: 'Hechicero', level: 4 },
          { class: 'Bardo', level: 3 }
        ],
        ability_scores: { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 16 },
        spell_slots: {
          '1': { total: 4, used: 0 },
          '2': { total: 3, used: 0 },
          '3': { total: 3, used: 0 },
          '4': { total: 1, used: 0 }
        },
        class_resources: []
      });

      const overview = getCombatResourcesOverview(sorcBard);

      const sorcResources = overview.resourcesByClass['Hechicero'] || [];
      const bardResources = overview.resourcesByClass['Bardo'] || [];

      const sorceryPts = sorcResources.find(r => r.id === 'sorcery_points');
      assert.ok(sorceryPts, 'Debe derivar sorcery_points para Hechicero 4');
      assert.equal(sorceryPts?.max, 4, 'Hechicero 4 tiene 4 puntos de hechicería');
      assert.equal(sorceryPts?.recharge, 'long_rest');

      const inspiration = bardResources.find(r => r.id === 'bardic_inspiration');
      assert.ok(inspiration, 'Debe derivar bardic_inspiration para Bardo');
      assert.equal(inspiration?.max, 3, 'CAR 16 (+3) otorga 3 usos de Inspiración Bárdica');
    });
  });

  describe('Validación Canónica de Descripciones y Metadatos Tácticos (SRD 5.1/5.2.1)', () => {
    it('todo recurso devuelto por getCombatResourcesOverview tiene description no vacía para las clases soportadas', () => {
      const classesToTest = [
        {
          charClass: 'Guerrero',
          level: 5,
          resources: [
            { id: 'second_wind', name: 'Nuevas Energías', max: 1, used: 0, recharge: 'short_rest' as const },
            { id: 'action_surge', name: 'Acción Súbita', max: 1, used: 0, recharge: 'short_rest' as const },
            { id: 'indomitable', name: 'Indomable', max: 1, used: 0, recharge: 'long_rest' as const }
          ]
        },
        {
          charClass: 'Mago',
          level: 5,
          resources: [
            { id: 'arcane_recovery', name: 'Recuperación Arcana', max: 1, used: 0, recharge: 'long_rest' as const }
          ]
        },
        {
          charClass: 'Monje',
          level: 5,
          resources: [
            { id: 'ki_points', name: 'Puntos de Concentración (Ki)', max: 5, used: 0, recharge: 'short_rest' as const },
            { id: 'uncanny_metabolism', name: 'Metabolismo Prodigioso', max: 1, used: 0, recharge: 'long_rest' as const }
          ]
        },
        {
          charClass: 'Druida',
          level: 5,
          resources: [
            { id: 'wild_shape', name: 'Forma Salvaje', max: 2, used: 0, recharge: 'short_rest' as const },
            { id: 'fungal_infestation', name: 'Infección Fúngica', max: 3, used: 0, recharge: 'long_rest' as const }
          ]
        },
        {
          charClass: 'Bárbaro',
          level: 5,
          resources: [
            { id: 'rage', name: 'Furia', max: 3, used: 0, recharge: 'long_rest' as const }
          ]
        },
        {
          charClass: 'Paladín',
          level: 5,
          resources: [
            { id: 'lay_on_hands', name: 'Imposición de Manos', max: 25, used: 0, recharge: 'long_rest' as const },
            { id: 'divine_sense', name: 'Sentido Divino', max: 4, used: 0, recharge: 'long_rest' as const },
            { id: 'channel_divinity_paladin', name: 'Canalizar Divinidad', max: 1, used: 0, recharge: 'short_rest' as const }
          ]
        },
        {
          charClass: 'Clérigo',
          level: 5,
          resources: [
            { id: 'channel_divinity', name: 'Canalizar Divinidad', max: 2, used: 0, recharge: 'short_rest' as const }
          ]
        },
        {
          charClass: 'Hechicero',
          level: 5,
          resources: [
            { id: 'sorcery_points', name: 'Puntos de Hechicería', max: 5, used: 0, recharge: 'long_rest' as const }
          ]
        },
        {
          charClass: 'Bardo',
          level: 5,
          resources: [
            { id: 'bardic_inspiration', name: 'Inspiración Bárdica', max: 3, used: 0, recharge: 'short_rest' as const }
          ]
        },
        {
          charClass: 'Artificiero',
          level: 5,
          resources: [
            { id: 'flash_of_genius', name: 'Destello de Genialidad', max: 4, used: 0, recharge: 'long_rest' as const },
            { id: 'infusions', name: 'Infusiones', max: 2, used: 0, recharge: 'long_rest' as const }
          ]
        }
      ];

      for (const entry of classesToTest) {
        const char = createMockCharacter({
          character_class: entry.charClass,
          level: entry.level,
          multiclass: [{ class: entry.charClass, level: entry.level }],
          class_resources: entry.resources
        });

        const overview = getCombatResourcesOverview(char);
        assert.ok(overview.classResources.length > 0, `Debe retornar recursos para ${entry.charClass}`);

        for (const res of overview.classResources) {
          assert.ok(res.description, `Recurso ${res.id} (${res.name}) de ${entry.charClass} debe tener description`);
          assert.ok(res.description.trim().length > 10, `Recurso ${res.id} description no debe estar vacía`);
          assert.ok(res.actionType, `Recurso ${res.id} debe tener actionType`);
        }
      }
    });

    it('las ranuras estándar y de pacto devueltas poseen descripción informativa no vacía', () => {
      const caster = createMockCharacter({
        character_class: 'Mago / Brujo',
        level: 6,
        multiclass: [
          { class: 'Mago', level: 3 },
          { class: 'Brujo', level: 3 }
        ],
        spell_slots: {
          '1': { total: 4, used: 0 },
          '2': { total: 2, used: 0 },
          pact: { total: 2, used: 0 }
        }
      });

      const overview = getCombatResourcesOverview(caster);
      assert.equal(overview.hasStandardSpellSlots, true);
      assert.equal(overview.hasPactMagic, true);

      for (const slot of overview.standardSpellSlots) {
        assert.ok(slot.description, `Ranura Nv ${slot.level} debe tener descripción`);
        assert.ok(slot.description.includes(`Nivel ${slot.level}`), `Descripción de ranura Nv ${slot.level} debe mencionar su nivel`);
      }

      assert.ok(overview.pactMagic?.description, 'Magia de Pacto debe tener descripción');
      assert.ok(overview.pactMagic?.description.includes('Pacto'), 'Descripción de Magia de Pacto debe ser informativa');
    });
  });

  describe('Verificación de Diferencial de Estado e Inmutabilidad (State Diff & Mutation Testing)', () => {
    it('consumeClassResource: incrementa used exactamente en 1, preserva inmutabilidad y respeta el tope máximo', () => {
      const before = createMockCharacter({
        class_resources: [
          { id: 'ki_points', name: 'Puntos de Concentración (Ki)', max: 2, used: 0, recharge: 'short_rest' }
        ]
      });

      // Transición 1: Consumo normal de 1 recurso
      const after1 = consumeClassResource(before, 'ki_points', 1);

      // Inmutabilidad
      assert.notEqual(after1, before, 'Debe devolver un nuevo objeto inmutable');
      assert.notEqual(after1.class_resources, before.class_resources);

      // Verificación matemática de fórmula exacta
      const beforeKi = before.class_resources.find(r => r.id === 'ki_points');
      const after1Ki = after1.class_resources.find(r => r.id === 'ki_points');
      assert.equal(after1Ki?.used, (beforeKi?.used || 0) + 1);
      assert.equal(after1Ki?.used, 1);

      // Invariabilidad de otras propiedades
      assert.equal(after1.max_hp, before.max_hp);
      assert.equal(after1.level, before.level);
      assert.equal(after1.armor_class, before.armor_class);

      // Transición 2: Consumo hasta el límite
      const after2 = consumeClassResource(after1, 'ki_points', 1);
      const after2Ki = after2.class_resources.find(r => r.id === 'ki_points');
      assert.equal(after2Ki?.used, 2);

      // Boundary Test: Intento de consumo superando el máximo (debe quedar capeado en max)
      const afterOver = consumeClassResource(after2, 'ki_points', 1);
      const afterOverKi = afterOver.class_resources.find(r => r.id === 'ki_points');
      assert.equal(afterOverKi?.used, 2, 'No debe exceder el tope max=2');
    });

    it('recoverClassResource: decrementa used exactamente en 1, preserva inmutabilidad y respeta el piso de 0', () => {
      const before = createMockCharacter({
        class_resources: [
          { id: 'ki_points', name: 'Puntos de Concentración (Ki)', max: 2, used: 2, recharge: 'short_rest' }
        ]
      });

      // Transición 1: Recuperación de 1 recurso
      const after1 = recoverClassResource(before, 'ki_points', 1);

      assert.notEqual(after1, before);
      const after1Ki = after1.class_resources.find(r => r.id === 'ki_points');
      assert.equal(after1Ki?.used, 1);

      // Transición 2: Recuperación hasta 0
      const after2 = recoverClassResource(after1, 'ki_points', 1);
      const after2Ki = after2.class_resources.find(r => r.id === 'ki_points');
      assert.equal(after2Ki?.used, 0);

      // Boundary Test: Intento de recuperación por debajo de 0
      const afterUnder = recoverClassResource(after2, 'ki_points', 1);
      const afterUnderKi = afterUnder.class_resources.find(r => r.id === 'ki_points');
      assert.equal(afterUnderKi?.used, 0, 'No puede tener used < 0');
    });

    it('consumeSpellSlot y recoverSpellSlot: verifican fórmula exacta y límites para ranuras estándar', () => {
      const before = createMockCharacter({
        spell_slots: {
          '1': { total: 4, used: 0 },
          '2': { total: 3, used: 1 }
        }
      });

      // Consumir ranura Nv 1
      const after1 = consumeSpellSlot(before, '1');
      assert.notEqual(after1, before);
      assert.equal(after1.spell_slots['1'].used, 1);
      assert.equal(after1.spell_slots['2'].used, 1, 'Ranura Nv 2 debe permanecer intacta');

      // Recuperar ranura Nv 2
      const after2 = recoverSpellSlot(after1, '2');
      assert.equal(after2.spell_slots['2'].used, 0);

      // Boundary: Recuperar cuando ya está en 0 no baja de 0
      const afterUnder = recoverSpellSlot(after2, '2');
      assert.equal(afterUnder.spell_slots['2'].used, 0);

      // Boundary: Consumir hasta el tope total
      let current = after1;
      for (let i = 0; i < 5; i++) {
        current = consumeSpellSlot(current, '1');
      }
      assert.equal(current.spell_slots['1'].used, 4, 'No puede superar total=4');
    });
  });
});
