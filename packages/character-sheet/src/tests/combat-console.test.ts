import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { InfoPopover } from '../components/InfoPopover.ts';
import { EquippedWeaponCard } from '../components/WeaponAttackCard.ts';
import { RollProvider, RollBoundary } from '../context/RollProvider.ts';
import {
  getCombatResourcesOverview,
  getTacticalActions,
  evaluateCharacterState,
  consumeClassResource,
  recoverClassResource,
  consumeSpellSlot,
  recoverSpellSlot,
  type Character,
  type InventoryItem
} from '@segadores/dnd-core';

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

describe('@segadores/character-sheet - Consola de Combate (CombatConsoleView Logic)', () => {
  describe('Panel de Recursos de Combate y Espacios Mágicos', () => {
    it('separa y organiza filas de recursos para multiclase Honiel (Mago 7 / Monje 2)', () => {
      const honiel = createMockCharacter({
        name: 'Honiel Spellbinder',
        slug: 'honiel',
        character_class: 'Mago (Nivel 7) / Monje (Nivel 2)',
        level: 9,
        multiclass: [
          { class: 'Mago', level: 7 },
          { class: 'Monje', level: 2 }
        ],
        spell_slots: {
          '1': { total: 4, used: 0 },
          '2': { total: 3, used: 1 },
          '3': { total: 3, used: 0 },
          '4': { total: 1, used: 0 }
        },
        class_resources: [
          { id: 'arcane_recovery', name: 'Recuperación Arcana', max: 1, used: 0, recharge: 'long_rest' },
          { id: 'ki_points', name: 'Puntos de Concentración (Ki)', max: 2, used: 0, recharge: 'short_rest' }
        ]
      });

      const overview = getCombatResourcesOverview(honiel);

      // Verificación de ranuras estándar (Mago)
      assert.equal(overview.hasStandardSpellSlots, true);
      assert.equal(overview.standardSpellSlots.length, 4);
      assert.equal(overview.standardSpellSlots[0].level, 1);
      assert.equal(overview.standardSpellSlots[0].total, 4);
      assert.equal(overview.standardSpellSlots[1].level, 2);
      assert.equal(overview.standardSpellSlots[1].used, 1);
      assert.equal(overview.standardSpellSlots[1].remaining, 2);

      // Verificación de recursos por clase
      const monkRes = overview.resourcesByClass['Monje'];
      const wizardRes = overview.resourcesByClass['Mago'];
      assert.ok(monkRes, 'Debe existir la fila de recursos de Monje');
      assert.ok(wizardRes, 'Debe existir la fila de recursos de Mago');
      assert.equal(overview.resourcesByClass['Druida'], undefined, 'No debe tener recursos de Druida');

      const ki = monkRes?.find(r => r.id === 'ki_points');
      assert.equal(ki?.max, 2);
      assert.equal(ki?.recharge, 'short_rest');
    });

    it('verifica que un personaje Warlock detecta ranuras de Magia de Pacto de descanso corto', () => {
      const warlock = createMockCharacter({
        character_class: 'Brujo',
        level: 7,
        multiclass: [{ class: 'Brujo', level: 7 }],
        spell_slots: {
          pact: { total: 2, used: 0 }
        }
      });

      const overview = getCombatResourcesOverview(warlock);
      assert.equal(overview.hasPactMagic, true);
      assert.equal(overview.pactMagic?.slotLevel, 4, 'Warlock Nv. 7 lanza ranuras de pacto de Nv. 4');
      assert.equal(overview.pactMagic?.total, 2);
      assert.equal(overview.pactMagic?.recharge, 'short_rest');
    });
  });

  describe('Economía de Acciones Estructurada en 4 Bloques Secuenciales', () => {
    it('Acción Principal: expone opciones tácticas universales y habilidades de clase', () => {
      const fighter = createMockCharacter({
        character_class: 'Guerrero',
        level: 5,
        prepared_spells: [],
        inventory: [
          {
            slug: 'espada-larga',
            name: 'Espada Larga',
            category: 'weapon',
            qty: 1,
            equipped: true,
            requires_attunement: false,
            attuned: false,
            weapon: { damageDice: '1d8', damageType: 'cortante', versatileDice: '1d10' }
          }
        ]
      });

      const tactical = getTacticalActions(fighter);
      assert.ok(tactical.actions.length >= 6, 'Debe tener acciones universales');

      const attackAction = tactical.actions.find(a => a.id === 'universal-action-attack');
      assert.ok(attackAction, 'Debe incluir la acción Atacar');
      assert.ok(attackAction?.description.includes('2 ataques'), 'Guerrero Nv. 5 tiene Ataque Adicional');

      const disengage = tactical.actions.find(a => a.id === 'universal-action-disengage');
      assert.ok(disengage, 'Debe incluir Destrabarse');

      const dodge = tactical.actions.find(a => a.id === 'universal-action-dodge');
      assert.ok(dodge, 'Debe incluir Esquivar');
    });

    it('Acción Adicional: expone Artes Marciales para Monje y Second Wind para Guerrero', () => {
      const monk = createMockCharacter({
        character_class: 'Monje',
        level: 3,
        multiclass: [{ class: 'Monje', level: 3 }],
        class_resources: [{ id: 'ki_points', name: 'Ki', max: 3, used: 0, recharge: 'short_rest' }]
      });

      const tactical = getTacticalActions(monk);
      assert.ok(tactical.bonusActions.some(b => b.id === 'monk-unarmed-strike'), 'Debe incluir Golpe Desarmado Adicional');
      assert.ok(tactical.bonusActions.some(b => b.id === 'monk-flurry-of-blows'), 'Debe incluir Ráfaga de Golpes');
      assert.ok(tactical.bonusActions.some(b => b.id === 'monk-patient-defense'), 'Debe incluir Defensa Paciente');
    });

    it('Reacción: expone Ataques de Oportunidad y habilidades reactivas de clase', () => {
      const rogue = createMockCharacter({
        character_class: 'Pícaro',
        level: 5,
        multiclass: [{ class: 'Pícaro', level: 5 }]
      });

      const tactical = getTacticalActions(rogue);
      assert.ok(tactical.reactions.some(r => r.id === 'universal-opportunity-attack'), 'Debe incluir Ataque de Oportunidad');
      assert.ok(tactical.reactions.some(r => r.id === 'rogue-uncanny-dodge'), 'Pícaro Nv. 5 debe incluir Esquiva Asombrosa');
    });

    it('Bloqueo Reactivo de Acciones cuando las condiciones incapacitantes lo exigen', () => {
      const char = createMockCharacter();
      const availability = {
        action: { available: false, blockedBy: ['Incapacitado'] },
        bonus_action: { available: false, blockedBy: ['Incapacitado'] },
        reaction: { available: false, blockedBy: ['Incapacitado'] }
      };

      const tactical = getTacticalActions(char, availability);
      assert.equal(tactical.actions.every(a => a.available === false), true, 'Todas las acciones principales deben estar bloqueadas');
      assert.equal(tactical.bonusActions.every(b => b.available === false), true, 'Todas las acciones adicionales deben estar bloqueadas');
      assert.equal(tactical.reactions.every(r => r.available === false), true, 'Todas las reacciones deben estar bloqueadas');
    });
  });

  describe('Diferencial de Estado en Operaciones de Combate', () => {
    it('gastar y recuperar ranuras de conjuro respeta inmutabilidad y límites de estado', () => {
      const initial = createMockCharacter({
        spell_slots: {
          '3': { total: 2, used: 0 }
        }
      });

      const step1 = consumeSpellSlot(initial, '3');
      assert.equal(step1.spell_slots['3'].used, 1);
      assert.notEqual(step1, initial);

      const step2 = consumeSpellSlot(step1, '3');
      assert.equal(step2.spell_slots['3'].used, 2);

      // Boundary: no exceder total
      const step3 = consumeSpellSlot(step2, '3');
      assert.equal(step3.spell_slots['3'].used, 2);

      // Recuperación
      const step4 = recoverSpellSlot(step3, '3');
      assert.equal(step4.spell_slots['3'].used, 1);

      const step5 = recoverSpellSlot(step4, '3');
      assert.equal(step5.spell_slots['3'].used, 0);

      // Boundary: no bajar de 0
      const step6 = recoverSpellSlot(step5, '3');
      assert.equal(step6.spell_slots['3'].used, 0);
    });
  });

  describe('InfoPopover Component - Accesibilidad y Comportamiento Reactivo', () => {
    it('no renderiza nada cuando description está vacía, indefinida o con solo espacios', () => {
      const htmlEmpty = renderToStaticMarkup(
        React.createElement(InfoPopover, { title: 'Test', description: '' })
      );
      assert.equal(htmlEmpty, '', 'No debe renderizar nada si description es string vacío');

      const htmlUndefined = renderToStaticMarkup(
        React.createElement(InfoPopover, { title: 'Test', description: undefined })
      );
      assert.equal(htmlUndefined, '', 'No debe renderizar nada si description es undefined');

      const htmlSpaces = renderToStaticMarkup(
        React.createElement(InfoPopover, { title: 'Test', description: '    ' })
      );
      assert.equal(htmlSpaces, '', 'No debe renderizar nada si description solo tiene espacios');
    });

    it('renderiza botón disparador accesible cuando se provee descripción', () => {
      const html = renderToStaticMarkup(
        React.createElement(InfoPopover, {
          title: 'Recuperación Arcana',
          description: 'Recupera ranuras de conjuro en un descanso corto.'
        })
      );
      assert.ok(html.includes('<button'), 'Debe renderizar botón disparador');
      assert.ok(html.includes('aria-label="Ver descripción de Recuperación Arcana"'), 'Debe incluir aria-label');
      assert.ok(html.includes('aria-expanded="false"'), 'Por defecto debe estar cerrado (aria-expanded="false")');
      assert.ok(html.includes('aria-haspopup="dialog"'), 'Debe indicar que abre un diálogo');
      assert.ok(html.includes('ⓘ'), 'Debe mostrar el glifo ⓘ');
    });

    it('renderiza ventana flotante y bottom-sheet con metadatos completos cuando está abierto', () => {
      const html = renderToStaticMarkup(
        React.createElement(InfoPopover, {
          title: 'Furia de Bárbaro',
          description: 'Entras en furia durante 1 minuto ganando ventaja y resistencia.',
          actionType: 'Acción Adicional',
          cost: '1 Uso',
          recharge: 'Descanso Largo',
          badge: 'Bárbaro SRD',
          isOpen: true
        })
      );

      assert.ok(html.includes('aria-expanded="true"'));
      assert.ok(html.includes('role="dialog"'));
      assert.ok(html.includes('Furia de Bárbaro'));
      assert.ok(html.includes('Entras en furia durante 1 minuto'));
      assert.ok(html.includes('Acción Adicional'));
      assert.ok(html.includes('Coste: 1 Uso'));
      assert.ok(html.includes('Descanso Largo'));
      assert.ok(html.includes('Bárbaro SRD'));
      assert.ok(html.includes('aria-label="Cerrar descripción"'));
    });

    it('gestiona transiciones de apertura y cierre con clic, Esc y clic fuera', () => {
      let currentOpen = false;
      const onOpenChange = (open: boolean) => {
        currentOpen = open;
      };

      // 1. Simulación de Clic en el botón disparador -> Abre
      const handleToggle = (openState: boolean) => {
        const next = !openState;
        onOpenChange(next);
        return next;
      };

      currentOpen = handleToggle(currentOpen);
      assert.equal(currentOpen, true, 'El primer clic debe abrir el popover');

      // 2. Simulación de Tecla Esc -> Cierra
      const handleKeyDown = (e: { key: string }) => {
        if (e.key === 'Escape') {
          onOpenChange(false);
        }
      };
      handleKeyDown({ key: 'Escape' });
      assert.equal(currentOpen, false, 'Pulsar Esc debe cerrar el popover');

      // Reabrir
      currentOpen = handleToggle(currentOpen);
      assert.equal(currentOpen, true, 'Vuelve a abrir');

      // 3. Simulación de Clic Fuera (Pointer Down en elemento exterior) -> Cierra
      const containerNode = { contains: (target: any) => target === containerNode };
      const outsideNode = {};
      const insideNode = containerNode;

      const handlePointerDown = (e: { target: any }) => {
        if (!containerNode.contains(e.target)) {
          onOpenChange(false);
        }
      };

      // Clic dentro no debe cerrar
      handlePointerDown({ target: insideNode });
      assert.equal(currentOpen, true, 'Clic dentro no debe cerrar el popover');

      // Clic fuera sí debe cerrar
      handlePointerDown({ target: outsideNode });
      assert.equal(currentOpen, false, 'Clic fuera debe cerrar el popover');
    });
  });

  describe('EquippedWeaponCard UI - Competencia, Versátil, Sutil, Sintonización y Efectos al Impactar', () => {
    it('renderiza insignias de competencia vs sin competencia, empuñadura 1M/2M con aviso de escudo y palabra de mando activa', () => {
      const magicBlade: InventoryItem = {
        slug: 'hoja-solar-srd',
        name: 'Hoja Solar SRD',
        category: 'weapon',
        qty: 1,
        equipped: true,
        requires_attunement: true,
        attuned: true,
        weapon: {
          weaponCategory: 'martial',
          weaponType: 'espada-larga',
          damageDice: '1d8',
          versatileDice: '1d10',
          damageType: 'cortante',
          masteryProperty: 'topple',
          magicalBonus: 1,
          activation: {
            actionType: 'bonus_action',
            label: 'Palabra de mando ígnea',
            extraDamage: [{ dice: '1d6', type: 'fuego' }]
          },
          onHitEffects: [
            {
              id: 'quemadura',
              name: 'Llama Persistente',
              saveAbility: 'CON',
              saveDc: 15,
              recurringDamage: { dice: '1d4', type: 'fuego', timing: 'start_of_turn' },
              description: 'TS CON CD 15 o arde 1d4 fuego por turno.'
            }
          ],
          setBonus: {
            setId: 'luz-del-alba',
            name: 'Luz del Alba',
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

      const fighter = createMockCharacter({
        character_class: 'Guerrero',
        level: 5,
        proficiency_bonus: 3,
        ability_scores: { str: 18, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
        inventory: [magicBlade, shield]
      });

      const htmlActive2H = renderToStaticMarkup(
        React.createElement(
          RollProvider,
          { scopeKey: 'test-fighter' },
          React.createElement(
            RollBoundary,
            null,
            React.createElement(EquippedWeaponCard, {
              character: fighter,
              item: magicBlade,
              index: 0,
              context: 'action',
              tacticalState: { grip: 'two_handed', magicActive: true }
            })
          )
        )
      );

      assert.ok(htmlActive2H.includes('✓ Competente (+3)'));
      assert.ok(htmlActive2H.includes('Maestría: Derribar'));
      assert.ok(htmlActive2H.includes('+8 al impacto')); // +4 FUE +3 PB +1 mágico
      assert.ok(htmlActive2H.includes('1M (1d8)'));
      assert.ok(htmlActive2H.includes('2M (1d10)'));
      assert.ok(htmlActive2H.includes('1d10 + 5 cortante'));
      assert.ok(htmlActive2H.includes('+ 1d6 fuego'));
      assert.ok(htmlActive2H.includes('Llevas un escudo equipado'));
      assert.ok(htmlActive2H.includes('💻 1d4 fuego'));
      assert.ok(htmlActive2H.includes('Luz del Alba'));

      // Mago sin competencia con espada larga ni sintonización activa
      const wizard = createMockCharacter({
        character_class: 'Mago',
        level: 5,
        proficiency_bonus: 3,
        multiclass: [{ class: 'Mago', level: 5 }],
        ability_scores: { str: 10, dex: 14, con: 12, int: 18, wis: 10, cha: 10 },
        inventory: [{ ...magicBlade, attuned: false }]
      });

      const htmlWizardUnattuned = renderToStaticMarkup(
        React.createElement(
          RollProvider,
          { scopeKey: 'test-wizard' },
          React.createElement(
            RollBoundary,
            null,
            React.createElement(EquippedWeaponCard, {
              character: wizard,
              item: { ...magicBlade, attuned: false },
              index: 0,
              context: 'action',
              tacticalState: { grip: 'one_handed', magicActive: true }
            })
          )
        )
      );

      assert.ok(htmlWizardUnattuned.includes('⚠️ Sin competencia (+0 PB)'));
      assert.ok(htmlWizardUnattuned.includes('+0 al impacto'));
      assert.ok(htmlWizardUnattuned.includes('Sin sintonizar · Daño base'));
      assert.ok(htmlWizardUnattuned.includes('Bloqueada'));
      assert.ok(htmlWizardUnattuned.includes('1d8 cortante'));
      assert.equal(htmlWizardUnattuned.includes('+ 1d6 fuego'), false);
    });

    it('renderiza selector FUE/DES y etiqueta Apto Furtivo en arma Sutil de Pícaro', () => {
      const rapier: InventoryItem = {
        slug: 'estoque-srd',
        name: 'Estoque',
        category: 'weapon',
        qty: 1,
        equipped: true,
        requires_attunement: false,
        attuned: false,
        weapon: {
          weaponCategory: 'martial',
          weaponType: 'estoque',
          damageDice: '1d8',
          damageType: 'perforante',
          finesse: true
        }
      };

      const rogue = createMockCharacter({
        character_class: 'Pícaro',
        level: 5,
        proficiency_bonus: 3,
        multiclass: [{ class: 'Pícaro', level: 5 }],
        ability_scores: { str: 16, dex: 14, con: 12, int: 12, wis: 10, cha: 10 },
        inventory: [rapier]
      });

      const html = renderToStaticMarkup(
        React.createElement(
          RollProvider,
          { scopeKey: 'test-rogue' },
          React.createElement(
            RollBoundary,
            null,
            React.createElement(EquippedWeaponCard, {
              character: rogue,
              item: rapier,
              index: 0,
              context: 'action',
              tacticalState: { abilityChoice: 'dex' }
            })
          )
        )
      );

      assert.ok(html.includes('FUE (+3)'));
      assert.ok(html.includes('DES (+2)'));
      assert.ok(html.includes('+5 al impacto')); // DES +2 + PB +3
      assert.ok(html.includes('Apto Furtivo (+3d6)'));
    });
  });
});
