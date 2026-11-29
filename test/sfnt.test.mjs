import test from 'node:test';
import assert from 'node:assert/strict';
import { computeOpenTypeChecksum, inspectFontContainer } from '../src/index.mjs';

function buildMinimalSfntBuffer() {
  // 12-byte offset table + 16-byte 'head' record + 54-byte 'head' table (padded to 56) = 84 bytes
  const buf = new Uint8Array(84);
  const view = new DataView(buf.buffer);
  view.setUint32(0, 0x00010000, false); // TrueType sfntVersion
  view.setUint16(4, 1, false); // numTables = 1
  view.setUint16(6, 16, false);
  view.setUint16(8, 0, false);
  view.setUint16(10, 0, false);

  // Table record 0: 'head' at offset 28, length 54
  buf.set([0x68, 0x65, 0x61, 0x64], 12); // 'head'
  view.setUint32(20, 28, false);
  view.setUint32(24, 54, false);

  // Minimal 'head' payload: version 1.0, magicNumber 0x5F0F3CF5 at +12
  view.setUint32(28, 0x00010000, false);
  view.setUint32(28 + 12, 0x5f0f3cf5, false);

  const headSlice = buf.subarray(28, 28 + 54);
  view.setUint32(16, computeOpenTypeChecksum(headSlice), false);

  const wholeSum = computeOpenTypeChecksum(buf);
  const adjustment = (0xb1b0afba - wholeSum) >>> 0;
  view.setUint32(28 + 8, adjustment, false);
  return buf;
}

test('inspectFontContainer validates SFNT TrueType directory & 0xB1B0AFBA checkSumAdjustment', () => {
  const sfnt = buildMinimalSfntBuffer();
  const info = inspectFontContainer(sfnt);
  assert.equal(info.format, 'ttf');
  assert.equal(info.outlineFlavor, 'truetype');
  assert.equal(info.numTables, 1);
  assert.equal(info.checkSumAdjustmentValid, true);
});

test('inspectFontContainer parses WOFF 1.0 and WOFF2 headers cleanly', () => {
  const woff = new Uint8Array(64);
  const wv = new DataView(woff.buffer);
  woff.set([0x77, 0x4f, 0x46, 0x46], 0); // 'wOFF'
  wv.setUint32(4, 0x4f54544f, false); // 'OTTO'
  wv.setUint32(8, 64, false);
  wv.setUint16(12, 1, false);
  wv.setUint32(16, 128, false);
  woff.set([0x43, 0x46, 0x46, 0x20], 44); // 'CFF '
  const wInfo = inspectFontContainer(woff);
  assert.equal(wInfo.format, 'woff');
  assert.equal(wInfo.outlineFlavor, 'cff-otf');
  assert.equal(wInfo.tables[0].tag, 'CFF ');

  const woff2 = new Uint8Array(48);
  const w2v = new DataView(woff2.buffer);
  woff2.set([0x77, 0x4f, 0x46, 0x32], 0); // 'wOF2'
  w2v.setUint32(4, 0x00010000, false);
  w2v.setUint16(12, 9, false);
  w2v.setUint32(16, 24576, false);
  w2v.setUint32(20, 11200, false);
  const w2Info = inspectFontContainer(woff2);
  assert.equal(w2Info.format, 'woff2');
  assert.equal(w2Info.outlineFlavor, 'truetype');
  assert.equal(w2Info.numTables, 9);
});
