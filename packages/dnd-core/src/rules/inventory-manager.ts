import type { InventoryItem } from '../types/character.ts';

/**
 * Evalúa si un objeto es consumible según su categoría, tags o denominación textual.
 */
export function isConsumableItem(item: InventoryItem): boolean {
  if (item.category === 'consumable') return true;

  if (item.tags && item.tags.length > 0) {
    const consumableTags = ['consumible', 'consumable', 'pocion', 'poción', 'potion', 'scroll', 'pergamino', 'elixir'];
    if (item.tags.some(t => consumableTags.includes(t.toLowerCase()))) {
      return true;
    }
  }

  // Comprobación semántica en el nombre
  return /poci[oó]n|elixir|pergamino|ant[ií]doto/i.test(item.name);
}

export interface TransferResult {
  source: InventoryItem[];
  target: InventoryItem[];
  transferredItem: InventoryItem;
}

/**
 * Transfiere de forma inmutable una cantidad de un objeto del emisor al receptor.
 * El objeto transferido se ingresa en el receptor desequipado y no sintonizado.
 */
export function transferInventoryItem(
  sourceInventory: InventoryItem[],
  targetInventory: InventoryItem[],
  itemSlug: string,
  qty: number = 1
): TransferResult {
  if (qty <= 0) {
    throw new Error(`La cantidad a transferir debe ser mayor a 0 (recibido: ${qty}).`);
  }

  const sourceIndex = sourceInventory.findIndex(i => i.slug === itemSlug);
  if (sourceIndex === -1) {
    throw new Error(`El objeto con slug "${itemSlug}" no existe en el inventario del emisor.`);
  }

  const sourceItem = sourceInventory[sourceIndex];
  if (sourceItem.qty < qty) {
    throw new Error(
      `Cantidad insuficiente: se intentó transferir ${qty} de "${sourceItem.name}", pero solo dispone de ${sourceItem.qty}.`
    );
  }

  // Actualizar inventario emisor
  let newSource: InventoryItem[];
  if (sourceItem.qty === qty) {
    newSource = sourceInventory.filter((_, idx) => idx !== sourceIndex);
  } else {
    newSource = sourceInventory.map((item, idx) =>
      idx === sourceIndex ? { ...item, qty: item.qty - qty } : item
    );
  }

  // Objeto transferido (sin sintonización activa ni equipamiento previo)
  const transferredItem: InventoryItem = {
    ...sourceItem,
    qty,
    equipped: false,
    attuned: false
  };

  // Actualizar inventario receptor
  const targetIndex = targetInventory.findIndex(i => i.slug === itemSlug);
  let newTarget: InventoryItem[];
  if (targetIndex >= 0) {
    newTarget = targetInventory.map((item, idx) =>
      idx === targetIndex ? { ...item, qty: item.qty + qty } : item
    );
  } else {
    newTarget = [...targetInventory, transferredItem];
  }

  return {
    source: newSource,
    target: newTarget,
    transferredItem
  };
}

export interface ConsumeResult {
  inventory: InventoryItem[];
  consumedItem: InventoryItem;
  remainingQty: number;
}

/**
 * Consume una unidad de un objeto consumible.
 * Si la cantidad llega a 0, se remueve completamente del inventario.
 */
export function consumeInventoryItem(
  inventory: InventoryItem[],
  itemSlug: string
): ConsumeResult {
  const index = inventory.findIndex(i => i.slug === itemSlug);
  if (index === -1) {
    throw new Error(`El objeto con slug "${itemSlug}" no existe en el inventario.`);
  }

  const item = inventory[index];
  if (!isConsumableItem(item)) {
    throw new Error(`El objeto "${item.name}" no es consumible.`);
  }

  if (item.qty <= 0) {
    throw new Error(`No quedan unidades disponibles de "${item.name}" para consumir.`);
  }

  const remainingQty = item.qty - 1;
  let newInventory: InventoryItem[];

  if (remainingQty === 0) {
    newInventory = inventory.filter((_, idx) => idx !== index);
  } else {
    newInventory = inventory.map((it, idx) =>
      idx === index ? { ...it, qty: remainingQty } : it
    );
  }

  return {
    inventory: newInventory,
    consumedItem: item,
    remainingQty
  };
}

export interface DropResult {
  inventory: InventoryItem[];
  droppedItem: InventoryItem;
  droppedQty: number;
  remainingQty: number;
}

/**
 * Suelta / elimina de forma inmutable una cantidad de un objeto del inventario.
 * Si la cantidad soltada iguala la existente, el objeto se remueve por completo
 * (lo que también lo desequipa y desintoniza). Si es menor, conserva el resto
 * de la pila con sus propiedades intactas.
 */
export function dropInventoryItem(
  inventory: InventoryItem[],
  itemSlug: string,
  qty: number = 1
): DropResult {
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new Error(`La cantidad a soltar debe ser un entero mayor a 0 (recibido: ${qty}).`);
  }

  const index = inventory.findIndex(i => i.slug === itemSlug);
  if (index === -1) {
    throw new Error(`El objeto con slug "${itemSlug}" no existe en el inventario.`);
  }

  const item = inventory[index];
  if (item.qty < qty) {
    throw new Error(
      `Cantidad insuficiente: se intentó soltar ${qty} de "${item.name}", pero solo dispone de ${item.qty}.`
    );
  }

  const remainingQty = item.qty - qty;
  const newInventory =
    remainingQty === 0
      ? inventory.filter((_, idx) => idx !== index)
      : inventory.map((it, idx) => (idx === index ? { ...it, qty: remainingQty } : it));

  return {
    inventory: newInventory,
    droppedItem: { ...item, qty },
    droppedQty: qty,
    remainingQty
  };
}

export interface UseChargesResult {
  inventory: InventoryItem[];
  item: InventoryItem;
  spent: number;
  remaining: number;
  isDestroyRisk: boolean;
}

/**
 * Gasta cargas de un objeto mágico.
 * Si las cargas llegan a 0 y el objeto posee regla de riesgo (riskOnEmpty),
 * notifica la condición de tirada d20.
 */
export function useItemCharges(
  inventory: InventoryItem[],
  itemSlug: string,
  count: number = 1
): UseChargesResult {
  if (count <= 0) {
    throw new Error(`La cantidad de cargas a gastar debe ser mayor a 0.`);
  }

  const index = inventory.findIndex(i => i.slug === itemSlug);
  if (index === -1) {
    throw new Error(`El objeto con slug "${itemSlug}" no existe en el inventario.`);
  }

  const item = inventory[index];
  if (item.charges === undefined || item.maxCharges === undefined) {
    throw new Error(`El objeto "${item.name}" no utiliza sistema de cargas.`);
  }

  if (item.charges < count) {
    throw new Error(
      `Cargas insuficientes en "${item.name}": intentó gastar ${count}, pero solo quedan ${item.charges}.`
    );
  }

  const remaining = item.charges - count;
  const isDestroyRisk = remaining === 0 && Boolean(item.riskOnEmpty);

  const updatedItem: InventoryItem = {
    ...item,
    charges: remaining
  };

  const newInventory = inventory.map((it, idx) => (idx === index ? updatedItem : it));

  return {
    inventory: newInventory,
    item: updatedItem,
    spent: count,
    remaining,
    isDestroyRisk
  };
}

export interface RechargeChargesResult {
  inventory: InventoryItem[];
  item: InventoryItem;
  added: number;
  current: number;
}

/**
 * Recarga cargas en un objeto mágico sin sobrepasar maxCharges.
 */
export function rechargeItemCharges(
  inventory: InventoryItem[],
  itemSlug: string,
  count: number
): RechargeChargesResult {
  if (count <= 0) {
    throw new Error(`La cantidad de cargas a recargar debe ser mayor a 0.`);
  }

  const index = inventory.findIndex(i => i.slug === itemSlug);
  if (index === -1) {
    throw new Error(`El objeto con slug "${itemSlug}" no existe en el inventario.`);
  }

  const item = inventory[index];
  if (item.charges === undefined || item.maxCharges === undefined) {
    throw new Error(`El objeto "${item.name}" no utiliza sistema de cargas.`);
  }

  const currentCharges = item.charges ?? 0;
  const newCharges = Math.min(item.maxCharges, currentCharges + count);
  const added = newCharges - currentCharges;

  const updatedItem: InventoryItem = {
    ...item,
    charges: newCharges
  };

  const newInventory = inventory.map((it, idx) => (idx === index ? updatedItem : it));

  return {
    inventory: newInventory,
    item: updatedItem,
    added,
    current: newCharges
  };
}
