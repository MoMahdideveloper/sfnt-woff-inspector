/**
 * Zero-dependency OpenType SFNT (TrueType / CFF OTF), WOFF 1.0, and WOFF2
 * binary header & 0xB1B0AFBA checkSumAdjustment validator.
 *
 * Extracted from the browser-local font engineering studios at
 * https://wofftottf.com/ and https://ttftowoff2.com/
 */

const SFNT_MAGIC_SUM = 0xb1b0afba;

function toUint8(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  throw new TypeError('Expected Uint8Array or ArrayBuffer');
}

function readTag(bytes, offset) {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3],
  );
}

/**
 * Compute OpenType 32-bit big-endian table checksum (zero-padded to 4-byte boundary).
 * @param {Uint8Array} bytes
 * @returns {number}
 */
export function computeOpenTypeChecksum(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let sum = 0;
  const fullWords = bytes.byteLength & ~3;
  for (let i = 0; i < fullWords; i += 4) {
    sum = (sum + view.getUint32(i, false)) >>> 0;
  }
  const rem = bytes.byteLength & 3;
  if (rem > 0) {
    let tail = 0;
    for (let j = 0; j < rem; j++) {
      tail |= bytes[fullWords + j] << (24 - j * 8);
    }
    sum = (sum + (tail >>> 0)) >>> 0;
  }
  return sum >>> 0;
}

/**
 * Inspect binary font container (`ttf`, `otf`, `woff`, `woff2`, or `ttc`) and parse
 * table directory metadata without external dependencies.
 * @param {Uint8Array | ArrayBuffer} input
 */
export function inspectFontContainer(input) {
  const bytes = toUint8(input);
  if (bytes.byteLength < 12) {
    throw new Error('Buffer too short (< 12 bytes) to be a valid font container');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sig = view.getUint32(0, false);
  const tag = readTag(bytes, 0);

  if (tag === 'wOFF') {
    if (bytes.byteLength < 44) throw new Error('Truncated WOFF 1.0 header');
    const flavor = view.getUint32(4, false);
    const numTables = view.getUint16(12, false);
    const totalSfntSize = view.getUint32(16, false);
    const tables = [];
    for (let i = 0; i < numTables && 44 + (i + 1) * 20 <= bytes.byteLength; i++) {
      const base = 44 + i * 20;
      tables.push({
        tag: readTag(bytes, base),
        offset: view.getUint32(base + 4, false),
        compLength: view.getUint32(base + 8, false),
        origLength: view.getUint32(base + 12, false),
        origChecksum: view.getUint32(base + 16, false),
      });
    }
    return {
      format: 'woff',
      outlineFlavor: flavor === 0x4f54544f ? 'cff-otf' : 'truetype',
      numTables,
      compressedBytes: bytes.byteLength,
      uncompressedSfntBytes: totalSfntSize,
      tables,
    };
  }

  if (tag === 'wOF2') {
    if (bytes.byteLength < 48) throw new Error('Truncated WOFF2 header');
    const flavor = view.getUint32(4, false);
    const numTables = view.getUint16(12, false);
    const totalSfntSize = view.getUint32(16, false);
    const totalCompressedSize = view.getUint32(20, false);
    return {
      format: 'woff2',
      outlineFlavor: flavor === 0x4f54544f ? 'cff-otf' : 'truetype',
      numTables,
      compressedBytes: bytes.byteLength,
      brotliStreamBytes: totalCompressedSize,
      uncompressedSfntBytes: totalSfntSize,
    };
  }

  if (sig === 0x00010000 || tag === 'true' || tag === 'OTTO') {
    const numTables = view.getUint16(4, false);
    const tables = [];
    let headRecord = null;
    for (let i = 0; i < numTables; i++) {
      const base = 12 + i * 16;
      if (base + 16 > bytes.byteLength) throw new Error('Truncated SFNT table directory');
      const rec = {
        tag: readTag(bytes, base),
        checksum: view.getUint32(base + 4, false),
        offset: view.getUint32(base + 8, false),
        length: view.getUint32(base + 12, false),
      };
      if (rec.tag === 'head') headRecord = rec;
      tables.push(rec);
    }

    let checkSumAdjustmentValid = null;
    if (headRecord && headRecord.offset + 12 <= bytes.byteLength) {
      const clone = new Uint8Array(bytes);
      const cloneView = new DataView(clone.buffer);
      const storedAdjustment = view.getUint32(headRecord.offset + 8, false);
      cloneView.setUint32(headRecord.offset + 8, 0, false);
      const expectedAdjustment = (SFNT_MAGIC_SUM - computeOpenTypeChecksum(clone)) >>> 0;
      checkSumAdjustmentValid = storedAdjustment === expectedAdjustment;
    }

    return {
      format: tag === 'OTTO' ? 'otf' : 'ttf',
      outlineFlavor: tag === 'OTTO' ? 'cff-otf' : 'truetype',
      numTables,
      byteLength: bytes.byteLength,
      checkSumAdjustmentValid,
      tables,
    };
  }

  throw new Error(`Unsupported font signature: 0x${sig.toString(16).padStart(8, '0')}`);
}
