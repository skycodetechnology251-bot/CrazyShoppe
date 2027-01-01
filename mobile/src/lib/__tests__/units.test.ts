/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perUnit, suggestedSizes, wrongSizes, type FormCategory } from '../units.ts';

const cat = (sizes: FormCategory['sizes']) => ({ id: 1, name: 'x', fields: [], variants: 'size', apparel: false, sizes }) as FormCategory;
const oil = cat({ types: [{ key: 'volume', name: 'Volume (ml, L)', pattern: '[0-9]+(?:\\.[0-9]+)? ?(?:ml|L|ltr)', preset: '500 ml, 1 L' }], extra: ['Combo'] });
const shirt = cat({ types: [{ key: 'clothing', name: 'Clothing', pattern: 'XS|S|M|L|XL', preset: 'S, M, L' }], extra: [] });

test('a price is shown per unit, but not per litre when the product is sold in sizes', () => {
  assert.equal(perUnit('kg', false), 'kg');
  assert.equal(perUnit('kg', true), null);
  assert.equal(perUnit('pairs', true), 'pair');
  assert.equal(perUnit('pcs', false), null);
  assert.equal(perUnit(undefined, false), null);
});

test('sizes are checked against the category', () => {
  assert.deepEqual(wrongSizes(oil, ['500 ml', '1 l', 'XL', 'combo', '']), ['XL']);
  assert.deepEqual(wrongSizes(shirt, ['xl', '5 kg']), ['5 kg']);
  assert.deepEqual(wrongSizes(oil, ['XL'], ['xl']), []);
  assert.deepEqual(wrongSizes(cat(null), ['anything']), []);
  assert.deepEqual(wrongSizes({ ...oil, sizes: undefined } as FormCategory, ['XL']), []);
});

test('suggested sizes leave out the ones already added', () => {
  assert.deepEqual(suggestedSizes(oil, ['500 ML']), ['Combo', '1 L']);
  assert.deepEqual(suggestedSizes(null), []);
});
