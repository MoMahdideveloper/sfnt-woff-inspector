# sfnt-woff-inspector

Zero-dependency JavaScript/ESM binary inspector for **OpenType SFNT (`TTF` / `OTF`)**, **WOFF 1.0 (`wOFF`)**, and **WOFF2 (`wOF2`)** font containers, including **`0xB1B0AFBA` `head.checkSumAdjustment`** verification.

When unpacking web fonts back to desktop `.ttf`/`.otf` files—or embedding fonts into EPUB 3 packages—a broken table directory padding or mismatched `head.checkSumAdjustment` causes Windows DirectWrite, macOS Font Book, and Kindle/Kobo renderers to reject the font silently.

## Live Browser Font & Publishing Tools

Need full browser-local conversion (100% client-side WebAssembly, zero server uploads)?

- **[WOFF & OTF to TTF Unpacker](https://wofftottf.com/)** — Unpack `.woff` / `.woff2` to installable SFNT `.ttf` or convert CFF cubic curves via **[OTF to TTF](https://wofftottf.com/otf-to-ttf/)**
- **[TTF / OTF to WOFF2 Compressor](https://ttftowoff2.com/)** — Brotli-powered WOFF2 webfont compression with live `@font-face` CSS & `unicode-range` snippets
- **[MOBI / AZW3 / HTML to EPUB Converter](https://mobitoepub.com/)** — Repackage eBooks ([MOBI to EPUB](https://mobitoepub.com/), [HTML to EPUB](https://mobitoepub.com/html-to-epub/)) with embedded OpenType fonts locally in your browser
- **[Online C Compiler & Memory Visualizer](https://onlineccompiler.com/)** — Inspect C binary struct alignment, endianness (`ntohl`), and pointer layouts ([GNU C Compiler](https://onlineccompiler.com/gnu-c-compiler), [Dev C Online](https://onlineccompiler.com/dev-c-online-compiler))

## Usage

```js
import fs from 'node:fs';
import { inspectFontContainer } from './src/index.mjs';

const bytes = fs.readFileSync('./Inter-Regular.ttf');
console.log(inspectFontContainer(bytes));
/*
{
  format: 'ttf',
  outlineFlavor: 'truetype',
  numTables: 16,
  byteLength: 312408,
  checkSumAdjustmentValid: true,
  tables: [ { tag: 'OS/2', ... }, ... ]
}
*/
```

## Run Tests

```bash
npm test
```

## License

MIT
