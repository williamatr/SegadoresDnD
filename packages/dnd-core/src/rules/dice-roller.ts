export const MAX_DICE_PER_ROLL = 20;
export const ALLOWED_DIE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;

export interface DiceGroupRoll {
  count: number;
  sides: number;
  rolls: number[];
  sum: number;
  modifier: number;
  total: number;
}

/**
 * Tira un grupo de dados digitales (ej. 3d6 + 2). El generador aleatorio es inyectable
 * (`rng` devuelve un número en [0, 1)) para poder verificar la lógica de forma determinista.
 * Lanza un error si la cantidad o las caras no son válidas.
 */
export function rollDiceGroup(
  count: number,
  sides: number,
  modifier = 0,
  rng: () => number = Math.random
): DiceGroupRoll {
  if (!Number.isInteger(count) || count < 1 || count > MAX_DICE_PER_ROLL) {
    throw new RangeError(`La cantidad de dados debe ser un entero entre 1 y ${MAX_DICE_PER_ROLL}.`);
  }
  if (!(ALLOWED_DIE_SIDES as readonly number[]).includes(sides)) {
    throw new RangeError(`Dado no soportado: d${sides}.`);
  }
  const safeModifier = Number.isFinite(modifier) ? Math.trunc(modifier) : 0;
  const rolls = Array.from({ length: count }, () => Math.floor(rng() * sides) + 1);
  const sum = rolls.reduce((acc, r) => acc + r, 0);
  return { count, sides, rolls, sum, modifier: safeModifier, total: sum + safeModifier };
}
