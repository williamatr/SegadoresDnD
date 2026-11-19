import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rollDiceGroup, MAX_DICE_PER_ROLL } from '../../index.ts';

function sequenceRng(values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

describe('rollDiceGroup', () => {
  it('tira 3d6 con modificador y calcula la suma y el total exactos', () => {
    // rng 0 -> 1, 0.5 -> 4, 0.999 -> 6 en un d6
    const result = rollDiceGroup(3, 6, 2, sequenceRng([0, 0.5, 0.999]));
    assert.deepEqual(result.rolls, [1, 4, 6]);
    assert.equal(result.sum, 11);
    assert.equal(result.modifier, 2);
    assert.equal(result.total, 13);
    assert.equal(result.count, 3);
    assert.equal(result.sides, 6);
  });

  it('soporta modificador negativo', () => {
    const result = rollDiceGroup(2, 8, -3, sequenceRng([0.999, 0.999]));
    assert.deepEqual(result.rolls, [8, 8]);
    assert.equal(result.total, 13);
  });

  it('con el generador real todos los resultados están en [1, caras]', () => {
    for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
      for (let n = 0; n < 200; n++) {
        const r = rollDiceGroup(5, sides, 0);
        assert.equal(r.rolls.length, 5);
        for (const v of r.rolls) {
          assert.ok(Number.isInteger(v) && v >= 1 && v <= sides, `d${sides} fuera de rango: ${v}`);
        }
        assert.equal(r.total, r.rolls.reduce((a, b) => a + b, 0));
      }
    }
  });

  it('rechaza cantidades inválidas', () => {
    assert.throws(() => rollDiceGroup(0, 6), RangeError);
    assert.throws(() => rollDiceGroup(-1, 6), RangeError);
    assert.throws(() => rollDiceGroup(1.5, 6), RangeError);
    assert.throws(() => rollDiceGroup(MAX_DICE_PER_ROLL + 1, 6), RangeError);
  });

  it('rechaza dados no soportados', () => {
    assert.throws(() => rollDiceGroup(1, 7), RangeError);
    assert.throws(() => rollDiceGroup(1, 0), RangeError);
  });

  it('un modificador no finito se trata como 0', () => {
    const result = rollDiceGroup(1, 6, Number.NaN, sequenceRng([0]));
    assert.equal(result.modifier, 0);
    assert.equal(result.total, 1);
  });
});
