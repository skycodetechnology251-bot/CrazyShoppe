/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barcodeBits, eanOk, labelSvg, LABEL_SIZES, qrRows, readQrLink, runs } from '../codes.ts';

test('a 13-digit code is drawn as EAN, anything else as Code 128', () => {
  assert.ok(eanOk('4006381333931'));
  assert.ok(!eanOk('4006381333930'));
  // The standard's own example pattern.
  assert.equal(barcodeBits('4006381333931')!.bits, '10100011010100111010111101111010001001011001101010100001010000101000010111010010000101100110101');
  assert.equal(barcodeBits('012345678905')!.bits.length, 95);
  assert.ok(barcodeBits('KUR-M')!.bits.startsWith('11010010000'));
  assert.equal(barcodeBits(''), null);
  assert.equal(barcodeBits(null), null);
});

test('only product links are read from a QR code', () => {
  assert.deepEqual(readQrLink('https://crazyshoppe.com/q/12'), { code: '12', product: 12, variant: null });
  assert.deepEqual(readQrLink(' HTTPS://CRAZYSHOPPE.COM/Q/12-3 '), { code: '12-3', product: 12, variant: 3 });
  for (const no of ['8901234567890', 'https://crazyshoppe.com/product/12', 'https://crazyshoppe.com/q/12-x', 'upi://pay?pa=x']) assert.equal(readQrLink(no), null);
});

test('black stretches', () => assert.deepEqual(runs('0110100'), [[1, 2], [4, 1]]));

test('a label has both codes and the whole price at every size', () => {
  assert.equal(qrRows('https://crazyshoppe.com/q/12345-123456').length, 29);
  for (const [w, h] of LABEL_SIZES) {
    const svg = labelSvg({ shop: 'Loom & Clay', name: 'A very long product name that does not fit on any label at all', option: 'XL / Navy', price: '₹12,499.00', barcode: '2100000123452', link: 'https://crazyshoppe.com/q/12345-123456' }, w, h);
    assert.equal(svg.match(/<path/g)?.length, 2, `${w}x${h}`);
    assert.match(svg, /₹12,499\.00/);
    assert.match(svg, /2100000123452/);
    assert.match(svg, /…/);
    assert.ok(!svg.includes('NaN'));
  }
});
