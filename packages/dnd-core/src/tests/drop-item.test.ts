import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dropInventoryItem } from '../rules/inventory-manager.ts';
import type { InventoryItem } from '../types/character.ts';

describe('@segadores/dnd-core - dropInventoryItem (soltar / eliminar objeto)', () => {
  const rope: InventoryItem = {
    slug: 'cuerda',
    name: 'Cuerda de cáñamo',
    category: 'gear',
    qty: 5,
    equipped: false,
    requires_attunement: false,
    attuned: false
  };
  const sword: InventoryItem = {
    slug: 'espada-larga',
    name: 'Espada larga +1',
    category: 'weapon',
    qty: 1,
    equipped: true,
    requires_attunement: true,
    attuned: true
  };
  const inv = [rope, sword];

  it('soltar parte de una pila resta exactamente la cantidad y no altera el resto', () => {
    const before = JSON.parse(JSON.stringify(inv));
    const res = dropInventoryItem(inv, 'cuerda', 2);
    assert.equal(res.inventory.find(i => i.slug === 'cuerda')!.qty, rope.qty - 2);
    assert.equal(res.remainingQty, 3);
    assert.equal(res.droppedQty, 2);
    assert.equal(res.droppedItem.qty, 2);
    assert.equal(res.inventory.length, inv.length);
    assert.deepEqual(res.inventory.find(i => i.slug === 'espada-larga'), sword);
    assert.deepEqual(inv, before, 'El inventario original no debe mutar');
  });

  it('soltar toda la cantidad remueve el objeto (incluso equipado y sintonizado)', () => {
    const res = dropInventoryItem(inv, 'espada-larga', 1);
    assert.equal(res.inventory.length, inv.length - 1);
    assert.equal(res.inventory.some(i => i.slug === 'espada-larga'), false);
    assert.equal(res.remainingQty, 0);
    assert.deepEqual(res.inventory[0], rope);
  });

  it('rechaza cantidades inválidas, excesivas u objetos inexistentes sin mutar', () => {
    const before = JSON.parse(JSON.stringify(inv));
    assert.throws(() => dropInventoryItem(inv, 'cuerda', 0), /mayor a 0/);
    assert.throws(() => dropInventoryItem(inv, 'cuerda', -1), /mayor a 0/);
    assert.throws(() => dropInventoryItem(inv, 'cuerda', 1.5), /mayor a 0/);
    assert.throws(() => dropInventoryItem(inv, 'cuerda', 6), /insuficiente/);
    assert.throws(() => dropInventoryItem(inv, 'no-existe', 1), /no existe/);
    assert.deepEqual(inv, before);
  });
});
