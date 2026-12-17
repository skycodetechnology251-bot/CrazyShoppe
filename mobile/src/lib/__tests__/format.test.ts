/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discountPercent, groupIndian, iconName, money, plainText, toQuery } from '../format.ts';
import { addLine, bulkUnitPrice, count, findVariant, lineKey, setQty, toItems, type CartLine } from '../cartLogic.ts';

test('money uses Indian grouping and drops whole paise', () => {
  assert.equal(groupIndian(1234567), '12,34,567');
  assert.equal(groupIndian(999), '999');
  assert.equal(money(24999), '₹24,999');
  assert.equal(money(1499.5), '₹1,499.50');
  assert.equal(money(-50), '-₹50');
  assert.equal(money(100000, 'Rs '), 'Rs 1,00,000');
});

test('discount, icons, text and queries', () => {
  assert.equal(discountPercent(1200, 1500), 20);
  assert.equal(discountPercent(1200, 1000), null);
  assert.equal(iconName('content_cut'), 'content-cut');
  assert.equal(iconName(null), 'category');
  assert.equal(plainText('<p>Hand <b>block</b> printed</p><ul><li>Cotton</li></ul>'), 'Hand block printed\n• Cotton');
  assert.equal(toQuery({ q: 'blue kurta', size: ['M', 'L'], deals: true, page: 2, x: '' }), '?q=blue%20kurta&size[]=M&size[]=L&deals=1&page=2');
});

const base: CartLine = { product_id: 1, variant_id: 7, qty: 1, options: { Size: 'M' }, tailor_id: null, name: 'Kurta', slug: 'kurta', image: '', price: 100, compare_price: null, label: 'M', store: null };

test('cart lines merge by product, variant, options and tailor', () => {
  let lines = addLine([], base);
  lines = addLine(lines, { ...base, qty: 2 });
  assert.equal(lines.length, 1);
  assert.equal(count(lines), 3);
  lines = addLine(lines, { ...base, variant_id: 8 });
  lines = addLine(lines, { ...base, tailor_id: 3 });
  assert.equal(lines.length, 3);
  lines = setQty(lines, lineKey(base), 0);
  assert.equal(lines.length, 2);
  assert.deepEqual(toItems(lines)[0], { product_id: 1, variant_id: 8, qty: 1, options: { Size: 'M' }, tailor_id: null });
  assert.equal(addLine([], { ...base, qty: 500 })[0].qty, 500);
  assert.equal(addLine([], { ...base, qty: 5_000_000 })[0].qty, 100000);
});

test('findVariant matches size and colour', () => {
  const vs = [{ id: 1, size: 'M', color: 'Red' }, { id: 2, size: 'L', color: 'Red' }, { id: 3, size: 'M', color: 'Blue' }];
  assert.equal(findVariant(vs, 'M', 'Blue')?.id, 3);
  assert.equal(findVariant(vs, 'XL', 'Blue'), undefined);
  assert.equal(findVariant([{ id: 9, size: 'S', color: null }], 'S', null)?.id, 9);
});

test('bulkUnitPrice uses the highest tier reached', () => {
  const tiers = [{ min_qty: 500, price: 150 }, { min_qty: 100, price: 180 }];
  assert.equal(bulkUnitPrice(200, 200, tiers, 50), 200);
  assert.equal(bulkUnitPrice(200, 200, tiers, 100), 180);
  assert.equal(bulkUnitPrice(200, 200, tiers, 900), 150);
  assert.equal(bulkUnitPrice(220, 200, tiers, 100), 198);
  assert.equal(bulkUnitPrice(200, 200, undefined, 900), 200);
});
