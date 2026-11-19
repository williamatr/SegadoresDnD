import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  transferInventoryItem,
  consumeInventoryItem,
  useItemCharges,
  rechargeItemCharges,
  isConsumableItem
} from '../rules/inventory-manager.ts';
import type { InventoryItem } from '../types/character.ts';

describe('@segadores/dnd-core - Gestor de Inventario, Transferencias y Cargas', () => {
  const potionMock: InventoryItem = {
    slug: 'pocion-de-curacion-mayor',
    name: 'Poción de curación mayor',
    category: 'consumable',
    qty: 3,
    equipped: false,
    requires_attunement: false,
    attuned: false,
    tags: ['consumible', 'pocion']
  };

  const wandMock: InventoryItem = {
    slug: 'varita-de-secretos',
    name: 'Varita de secretos',
    category: 'magic_item',
    qty: 1,
    equipped: true,
    requires_attunement: false,
    attuned: false,
    charges: 3,
    maxCharges: 3,
    rechargeRule: 'Recupera 1d3 cargas al amanecer',
    riskOnEmpty: 'Si gastas la última carga tira 1d20: con un 1 se convierte en cenizas',
    tags: ['objeto-magico', 'varita']
  };

  const swordMock: InventoryItem = {
    slug: 'ruthaglar-estruendo-de-gorthok',
    name: 'Rúthaglar, Estruendo de Gorthok',
    category: 'weapon',
    qty: 1,
    equipped: true,
    requires_attunement: true,
    attuned: true,
    tags: ['arma', 'magica']
  };

  describe('transferInventoryItem (State Diff & Mutation Testing)', () => {
    it('transfiere una porción de unidades y verifica la matemática del diferencial de estado', () => {
      const sourceBefore = [{ ...potionMock, qty: 5 }, { ...swordMock }];
      const targetBefore = [{ ...potionMock, qty: 1 }];

      const result = transferInventoryItem(sourceBefore, targetBefore, 'pocion-de-curacion-mayor', 2);

      // Verificación matemática del diferencial
      const sourceItemAfter = result.source.find(i => i.slug === 'pocion-de-curacion-mayor');
      const targetItemAfter = result.target.find(i => i.slug === 'pocion-de-curacion-mayor');

      assert.equal(sourceItemAfter?.qty, 3, 'El emisor debe tener exactamente 5 - 2 = 3 unidades');
      assert.equal(targetItemAfter?.qty, 3, 'El receptor debe tener exactamente 1 + 2 = 3 unidades');

      // Inmutabilidad de los demás objetos
      const unchangedSword = result.source.find(i => i.slug === 'ruthaglar-estruendo-de-gorthok');
      assert.deepEqual(unchangedSword, swordMock, 'Los demás objetos en el inventario no sufren mutaciones');
    });

    it('elimina el objeto del emisor cuando se transfiere la totalidad de unidades', () => {
      const sourceBefore = [{ ...potionMock, qty: 1 }];
      const targetBefore: InventoryItem[] = [];

      const result = transferInventoryItem(sourceBefore, targetBefore, 'pocion-de-curacion-mayor', 1);

      assert.equal(result.source.length, 0, 'El objeto debe desaparecer del inventario del emisor');
      assert.equal(result.target.length, 1, 'El receptor debe haber recibido el objeto');
      assert.equal(result.target[0].qty, 1);
    });

    it('fuerza que el objeto transferido entre al receptor desequipado y desintonizado', () => {
      const sourceBefore = [{ ...swordMock, equipped: true, attuned: true }];
      const targetBefore: InventoryItem[] = [];

      const result = transferInventoryItem(sourceBefore, targetBefore, 'ruthaglar-estruendo-de-gorthok', 1);

      assert.equal(result.target[0].equipped, false, 'El receptor no lo recibe equipado automáticamente');
      assert.equal(result.target[0].attuned, false, 'El receptor debe sintonizarse con él mediante un descanso corto');
    });

    it('rechaza transferencias con cantidades inválidas o superiores a las disponibles (Boundary Testing)', () => {
      const source = [{ ...potionMock, qty: 2 }];
      const target: InventoryItem[] = [];

      assert.throws(
        () => transferInventoryItem(source, target, 'pocion-de-curacion-mayor', 0),
        /mayor a 0/
      );
      assert.throws(
        () => transferInventoryItem(source, target, 'pocion-de-curacion-mayor', -1),
        /mayor a 0/
      );
      assert.throws(
        () => transferInventoryItem(source, target, 'pocion-de-curacion-mayor', 5),
        /Cantidad insuficiente/
      );
      assert.throws(
        () => transferInventoryItem(source, target, 'objeto-inexistente', 1),
        /no existe/
      );
    });
  });

  describe('consumeInventoryItem', () => {
    it('reduce la cantidad en exactamente 1 al consumir una poción', () => {
      const inventoryBefore = [{ ...potionMock, qty: 4 }];
      const result = consumeInventoryItem(inventoryBefore, 'pocion-de-curacion-mayor');

      assert.equal(result.remainingQty, 3);
      assert.equal(result.inventory[0].qty, 3);
    });

    it('elimina el consumible del inventario cuando la cantidad previa era 1', () => {
      const inventoryBefore = [{ ...potionMock, qty: 1 }];
      const result = consumeInventoryItem(inventoryBefore, 'pocion-de-curacion-mayor');

      assert.equal(result.remainingQty, 0);
      assert.equal(result.inventory.length, 0);
    });

    it('rechaza consumir objetos que no son consumibles', () => {
      const inventory = [{ ...swordMock }];
      assert.throws(
        () => consumeInventoryItem(inventory, 'ruthaglar-estruendo-de-gorthok'),
        /no es consumible/
      );
    });
  });

  describe('useItemCharges y rechargeItemCharges', () => {
    it('gasta cargas con precisión matemática y activa alerta de riesgo al llegar a 0', () => {
      const inventoryBefore = [{ ...wandMock, charges: 2 }];
      
      // Gastar 1 carga (2 -> 1)
      const step1 = useItemCharges(inventoryBefore, 'varita-de-secretos', 1);
      assert.equal(step1.remaining, 1);
      assert.equal(step1.isDestroyRisk, false);

      // Gastar la última carga (1 -> 0)
      const step2 = useItemCharges(step1.inventory, 'varita-de-secretos', 1);
      assert.equal(step2.remaining, 0);
      assert.equal(step2.isDestroyRisk, true, 'Debe activar alerta de tirada de d20 para riesgo de destrucción');
    });

    it('rechaza gastar más cargas de las disponibles', () => {
      const inventory = [{ ...wandMock, charges: 1 }];
      assert.throws(
        () => useItemCharges(inventory, 'varita-de-secretos', 2),
        /Cargas insuficientes/
      );
    });

    it('recarga cargas sin sobrepasar el límite máximo del objeto (maxCharges)', () => {
      const inventory = [{ ...wandMock, charges: 1 }];
      
      const result = rechargeItemCharges(inventory, 'varita-de-secretos', 5);
      assert.equal(result.current, 3, 'No puede superar maxCharges = 3');
      assert.equal(result.added, 2, 'Solo debió añadir 2 cargas para completar el tope');
    });
  });

  describe('isConsumableItem', () => {
    it('identifica consumibles por categoría, tag o nombre', () => {
      assert.equal(isConsumableItem(potionMock), true);
      assert.equal(
        isConsumableItem({
          slug: 'pergamino-de-bola-de-fuego',
          name: 'Pergamino de bola de fuego',
          category: 'magic_item',
          qty: 1,
          equipped: false,
          requires_attunement: false,
          attuned: false
        }),
        true
      );
      assert.equal(isConsumableItem(swordMock), false);
    });
  });
});
