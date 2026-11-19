import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  transferInventoryItem,
  consumeInventoryItem,
  useItemCharges,
  rechargeItemCharges,
  isConsumableItem
} from '@segadores/dnd-core';
import { CAMPAIGN_FULL_CHARACTERS } from './characters.ts';

describe('Sistema Avanzado de Inventario de Campaña (Segadores de Orcos)', () => {
  it('permite a Zuma transferir un objeto (ej. Daga o Poción) a Honiel con diferencial de estado exacto', () => {
    const zumaBefore = CAMPAIGN_FULL_CHARACTERS.zuma;
    const honielBefore = CAMPAIGN_FULL_CHARACTERS.honiel;

    const daggerInZuma = zumaBefore.inventory.find(i => i.slug === 'daga');
    assert.ok(daggerInZuma, 'Zuma debe poseer daga');
    assert.equal(daggerInZuma.qty, 1);

    const honielDaggerBefore = honielBefore.inventory.find(i => i.slug === 'daga');
    const honielQtyBefore = honielDaggerBefore?.qty || 0;

    // Zuma le entrega 1 daga a Honiel
    const result = transferInventoryItem(zumaBefore.inventory, honielBefore.inventory, 'daga', 1);

    const zumaDaggerAfter = result.source.find(i => i.slug === 'daga');
    const honielDaggerAfter = result.target.find(i => i.slug === 'daga');

    assert.equal(zumaDaggerAfter, undefined, 'La daga transferida sale del inventario de Zuma');
    assert.equal(honielDaggerAfter?.qty, honielQtyBefore + 1, 'Honiel recibe exactamente 1 daga');
    assert.equal(honielDaggerAfter?.equipped, false, 'El objeto entra desequipado en el receptor');
  });

  it('permite transferir un objeto al Baúl Comunal de la Compañía (campaign_vault)', () => {
    const eru = CAMPAIGN_FULL_CHARACTERS.eru;
    const vaultBefore = [
      {
        slug: 'raciones-de-campana',
        name: 'Provisiones de Ración',
        category: 'gear',
        qty: 10,
        equipped: false,
        requires_attunement: false,
        attuned: false
      }
    ];

    // Eru deposita su Escudo +1 de reserva en el baúl
    const result = transferInventoryItem(eru.inventory, vaultBefore, 'escudo-1', 1);

    const eruItemAfter = result.source.find(i => i.slug === 'escudo-1');
    const vaultItemAfter = result.target.find(i => i.slug === 'escudo-1');

    assert.equal(eruItemAfter, undefined, 'El objeto transferido sale del inventario personal de Eru');
    assert.ok(vaultItemAfter, 'El objeto aparece en el baúl de la compañía');
    assert.equal(vaultItemAfter.qty, 1);
  });

  it('permite a un personaje consumir pociones y las reduce o elimina del inventario', () => {
    const testInv = [
      {
        slug: 'pocion-de-curacion-mayor',
        name: 'Poción de curación mayor',
        category: 'consumable',
        qty: 2,
        equipped: false,
        requires_attunement: false,
        attuned: false,
        tags: ['pocion', 'consumible']
      }
    ];

    // Consumir la primera (2 -> 1)
    const step1 = consumeInventoryItem(testInv, 'pocion-de-curacion-mayor');
    assert.equal(step1.remainingQty, 1);
    assert.equal(step1.inventory[0].qty, 1);

    // Consumir la segunda (1 -> 0 -> removida)
    const step2 = consumeInventoryItem(step1.inventory, 'pocion-de-curacion-mayor');
    assert.equal(step2.remainingQty, 0);
    assert.equal(step2.inventory.length, 0, 'La poción debe removerse completamente al agotarse');
  });

  it('controla el ciclo de vida de cargas y alerta de riesgo de destrucción al llegar a 0', () => {
    const staffWithCharges = [
      {
        slug: 'baston-de-llamada-de-ave',
        name: 'Bastón de Llamada de Ave',
        category: 'magic_item',
        qty: 1,
        equipped: true,
        requires_attunement: false,
        attuned: false,
        charges: 10,
        maxCharges: 10,
        rechargeRule: 'Recupera 1d6+4 cargas al amanecer',
        riskOnEmpty: 'Si gastas la última carga tira 1d20: con un 1 el bastón se quiebra en astillas comunes',
        tags: ['objeto-magico', 'baston']
      }
    ];

    // Gastar 9 cargas (10 -> 1)
    const use1 = useItemCharges(staffWithCharges, 'baston-de-llamada-de-ave', 9);
    assert.equal(use1.remaining, 1);
    assert.equal(use1.isDestroyRisk, false);

    // Gastar la última carga (1 -> 0)
    const use2 = useItemCharges(use1.inventory, 'baston-de-llamada-de-ave', 1);
    assert.equal(use2.remaining, 0);
    assert.equal(use2.isDestroyRisk, true, 'Debe activar alerta de riesgo de destrucción');

    // Recargar 5 cargas al amanecer (0 -> 5)
    const recharge = rechargeItemCharges(use2.inventory, 'baston-de-llamada-de-ave', 5);
    assert.equal(recharge.current, 5);
    assert.equal(recharge.added, 5);
  });

  it('permite a un aventurero retirar provisiones desde el Baúl Comunal hacia su inventario personal', () => {
    const vault = [
      {
        slug: 'pocion-de-curacion-suprema',
        name: 'Poción de curación suprema',
        category: 'consumable',
        qty: 3,
        equipped: false,
        requires_attunement: false,
        attuned: false,
        tags: ['pocion', 'consumible']
      }
    ];
    const solaria = CAMPAIGN_FULL_CHARACTERS.solaria;
    const solariaPotionsBefore = solaria.inventory.find(i => i.slug === 'pocion-de-curacion-suprema')?.qty || 0;

    // Solaria toma 1 poción del baúl
    const result = transferInventoryItem(vault, solaria.inventory, 'pocion-de-curacion-suprema', 1);

    const vaultAfter = result.source.find(i => i.slug === 'pocion-de-curacion-suprema');
    const solariaAfter = result.target.find(i => i.slug === 'pocion-de-curacion-suprema');

    assert.equal(vaultAfter?.qty, 2, 'El baúl reduce exactamente 1 poción (3 -> 2)');
    assert.equal(solariaAfter?.qty, solariaPotionsBefore + 1, 'Solaria incrementa en 1 la poción en su inventario');
  });

  it('impide a un personaje consumir o gastar objetos que NO posee en su inventario (Regla Anti-Fantasma en Combate)', () => {
    const eru = CAMPAIGN_FULL_CHARACTERS.eru;

    // Verificar que Eru no puede consumir un objeto que no está en su inventario
    const missingPotionSlug = 'pocion-inexistente-o-no-poseida';
    assert.throws(
      () => {
        consumeInventoryItem(eru.inventory, missingPotionSlug);
      },
      /El objeto con slug "pocion-inexistente-o-no-poseida" no existe en el inventario/
    );

    // En combate, los consumibles disponibles para un personaje se derivan estrictamente de su inventario
    const availableCombatConsumables = eru.inventory.filter(isConsumableItem);
    for (const consumable of availableCombatConsumables) {
      assert.ok(consumable.qty > 0, 'Cualquier consumible en combate debe tener cantidad positiva');
      assert.ok(
        eru.inventory.some(i => i.slug === consumable.slug),
        'El consumible debe pertenecer explícitamente al inventario de Eru'
      );
    }
  });
});
