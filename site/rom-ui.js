// Runtime SNES Harvest Moon (USA) font & pop-up window extractor/renderer.
// Extracts the original 8x16 2bpp bitmap font directly from the player's own
// loaded ROM bytes ($83:98AE pointer table) so zero copyrighted art is hosted.

const FONT_GROUPS_ADDR = 0x8398ae;

const PUNCT_CODES = {
  "'": 0x34,
  '!': 0x35,
  '.': 0x36,
  '?': 0x37,
  '"': 0x38,
  '/': 0x39,
  ',': 0x3a,
  '(': 0x3b,
  ')': 0x3c,
  '%': 0x3d,
  '-': 0x3e,
  '\u2026': 0x3f,
  '&': 0x40,
  ':': 0x41,
};

// Minimal 8x16 fallback glyphs only for ASCII symbols absent from the 1997 ROM
// (used for keyboard/gamepad names like +, _, [, ], <, >, #)
const EXTRA_GLYPHS = {
  '+': [
    '........', '........', '........', '........',
    '........', '...##...', '...##...', '.######.',
    '.######.', '...##...', '...##...', '........',
    '........', '........', '........', '........',
  ],
  '_': [
    '........', '........', '........', '........',
    '........', '........', '........', '........',
    '........', '........', '........', '........',
    '........', '.######.', '.######.', '........',
  ],
  '[': [
    '........', '........', '........', '..####..',
    '..####..', '..##....', '..##....', '..##....',
    '..##....', '..##....', '..##....', '..##....',
    '..####..', '..####..', '........', '........',
  ],
  ']': [
    '........', '........', '........', '..####..',
    '..####..', '....##..', '....##..', '....##..',
    '....##..', '....##..', '....##..', '....##..',
    '..####..', '..####..', '........', '........',
  ],
  '#': [
    '........', '........', '........', '........',
    '..#..#..', '..#..#..', '.######.', '..#..#..',
    '..#..#..', '.######.', '..#..#..', '..#..#..',
    '........', '........', '........', '........',
  ],
  '<': [
    '........', '........', '........', '........',
    '....##..', '...##...', '..##....', '.##.....',
    '..##....', '...##...', '....##..', '........',
    '........', '........', '........', '........',
  ],
  '>': [
    '........', '........', '........', '........',
    '..##....', '...##...', '....##..', '.....##.',
    '....##..', '...##...', '..##....', '........',
    '........', '........', '........', '........',
  ],
};

// Exact 10x10 rounded lilac-and-white corner pattern from Harvest Moon SNES BG3 text boxes
const BOX_CORNER = [
  '......LLLL',
  '....LLLWWW',
  '...LLWWWWW',
  '..LLWWWWLL',
  '.LLWWWLL..',
  '.LWWWL....',
  'LLWWL.....',
  'LWWWL.....',
  'LWWL......',
  'LWWL......',
];

const BOX_EDGE = ['L', 'W', 'W', 'L'];

function loromToFileOffset(snesAddr) {
  const bank = (snesAddr >>> 16) & 0x7f;
  const addr = snesAddr & 0xffff;
  return bank * 0x8000 + (addr - 0x8000);
}

function parseHexRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class RomUiKit {
  constructor() {
    this.romBytes = null;
    this.glyphCache = new Map();
    this.spriteCache = new Map();
    this.powerBerryUrls = null;
    this.themeReady = false;
  }

  /**
   * Initialize from headerless 2 MB Harvest Moon (USA) ROM bytes.
   */
  loadFromRom(romBuffer) {
    this.romBytes = romBuffer instanceof Uint8Array ? romBuffer : new Uint8Array(romBuffer);
    this.glyphCache.clear();
    this.spriteCache.clear();
    this.powerBerryUrls = null;
    this.injectWindowThemeCss();
  }

  /**
   * Decodes a ROM text string (such as Player Name @ $7E:0881, 4 bytes).
   */
  decodeRomName(bytes) {
    if (!bytes) return '';
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      const c = bytes[i];
      if (c === 0xb1 || c === 0xff) continue; // empty / space
      if (c <= 0x19) out += String.fromCharCode(0x61 + c);
      else if (c >= 0x1a && c <= 0x33) out += String.fromCharCode(0x41 + (c - 0x1a));
      else if (c >= 0xbc && c <= 0xc5) out += String.fromCharCode(0x30 + (c - 0xbc));
      else {
        for (const [ch, code] of Object.entries(PUNCT_CODES)) {
          if (code === c) { out += ch; break; }
        }
      }
    }
    return out.trim();
  }

  /**
   * Generic SNES sprite frame decoder using the ROM's base OBJ palette
   * block ($A9:DE00, 8 palettes x 32 bytes) so sprites always render in
   * bright daytime colors regardless of indoor/night CGRAM tints.
   */
  decodeSpriteToCanvas(spriteId, { boxW = 32, boxH = 32, silhouette = false } = {}) {
    if (!this.hasRomFont() || !spriteId && spriteId !== 0) return null;
    const rom = this.romBytes;
    const rd8 = (addr) => rom[loromToFileOffset(addr)] ?? 0;
    const rd16 = (addr) => rd8(addr) | (rd8(addr + 1) << 8);

    const table = spriteId >= 0x262 ? 0x878080 : 0x868080;
    const bank = table & 0xff0000;
    const num = spriteId >= 0x262 ? spriteId - 0x262 : spriteId;
    const entry = rd16(table + num * 2);
    const pl = bank | rd16(bank | entry);
    const pieceCount = rd8(pl);
    if (pieceCount < 1 || pieceCount > 16) return null;

    // Load all 8 base OBJ palettes from $A9:DE00 (file 0x14DE00)
    const palBaseFile = loromToFileOffset(0xa9de00);
    const palettes = [];
    for (let p = 0; p < 8; p++) {
      const pal = [];
      for (let c = 0; c < 16; c++) {
        const off = palBaseFile + p * 32 + c * 2;
        const bgr = rom[off] | (rom[off + 1] << 8);
        const r5 = bgr & 0x1f;
        const g5 = (bgr >> 5) & 0x1f;
        const b5 = (bgr >> 10) & 0x1f;
        pal.push([(r5 << 3) | (r5 >> 2), (g5 << 3) | (g5 >> 2), (b5 << 3) | (b5 >> 2)]);
      }
      palettes.push(pal);
    }

    const CW = 64;
    const rgba = new Uint8Array(CW * CW * 4);
    let minX = CW;
    let maxX = -1;
    let minY = CW;
    let maxY = -1;

    // Draw back-to-front (last piece first in SNES OAM order)
    for (let i = pieceCount - 1; i >= 0; i--) {
      const piece = rd16(pl + 1 + 5 * i);
      let ox = rd8(pl + 3 + 5 * i);
      let oy = rd8(pl + 4 + 5 * i);
      if (ox >= 128) ox -= 256;
      if (oy >= 128) oy -= 256;
      ox += CW / 2;
      oy += CW / 2;

      const attr = rd8(pl + 5 + 5 * i);
      const palIdx = attr & 7;
      const hf = (attr >> 4) & 1;
      const vf = (attr >> 5) & 1;
      const pal = palettes[palIdx];

      const part = (piece & 0xffc0) >> 6;
      const low = piece & 0x3f;
      const srcBank = 0x88 + (part >> 2);
      const srcOff = ((rd16(0x868000 + low * 2) & 0xff) * 32 + ((part & 3) << 13) + 0x8000) & 0xffff;
      const src = (srcBank << 16) | srcOff;

      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const sx = hf ? 15 - x : x;
          const sy = vf ? 15 - y : y;
          const tileAddr = src + (sx >= 8 ? 0x20 : 0) + (sy >= 8 ? 0x200 : 0);
          const row = sy & 7;
          const bit = 7 - (sx & 7);
          const p0 = rd8(tileAddr + 2 * row);
          const p1 = rd8(tileAddr + 2 * row + 1);
          const p2 = rd8(tileAddr + 16 + 2 * row);
          const p3 = rd8(tileAddr + 17 + 2 * row);
          const ci =
            ((p0 >> bit) & 1) |
            (((p1 >> bit) & 1) << 1) |
            (((p2 >> bit) & 1) << 2) |
            (((p3 >> bit) & 1) << 3);
          if (!ci) continue;

          const X = ox + x;
          const Y = oy + y;
          if (X < 0 || Y < 0 || X >= CW || Y >= CW) continue;
          const idx = (Y * CW + X) * 4;
          if (silhouette) {
            rgba[idx] = 8;
            rgba[idx + 1] = 8;
            rgba[idx + 2] = 14;
            rgba[idx + 3] = 235;
          } else {
            const [r, g, b] = pal[ci];
            rgba[idx] = r;
            rgba[idx + 1] = g;
            rgba[idx + 2] = b;
            rgba[idx + 3] = 255;
          }
          if (X < minX) minX = X;
          if (X > maxX) maxX = X;
          if (Y < minY) minY = Y;
          if (Y > maxY) maxY = Y;
        }
      }
    }

    if (maxX < 0) return null;
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const outW = Math.max(boxW, cropW);
    const outH = Math.max(boxH, cropH);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const oCtx = outCanvas.getContext('2d');
    const outImg = oCtx.createImageData(outW, outH);

    const dx = Math.floor((outW - cropW) / 2);
    const dy = Math.floor((outH - cropH) / 2);
    for (let y = 0; y < cropH; y++) {
      for (let x = 0; x < cropW; x++) {
        const sIdx = ((minY + y) * CW + (minX + x)) * 4;
        if (!rgba[sIdx + 3]) continue;
        const dIdx = ((dy + y) * outW + (dx + x)) * 4;
        outImg.data[dIdx] = rgba[sIdx];
        outImg.data[dIdx + 1] = rgba[sIdx + 1];
        outImg.data[dIdx + 2] = rgba[sIdx + 2];
        outImg.data[dIdx + 3] = rgba[sIdx + 3];
      }
    }
    oCtx.putImageData(outImg, 0, 0);
    return outCanvas;
  }

  getSpriteUrl(spriteId, { boxW = 32, boxH = 32, silhouette = false } = {}) {
    const key = `s_${spriteId}_${boxW}x${boxH}_${silhouette ? 1 : 0}`;
    if (this.spriteCache.has(key)) return this.spriteCache.get(key);
    const canvas = this.decodeSpriteToCanvas(spriteId, { boxW, boxH, silhouette });
    const url = canvas ? canvas.toDataURL('image/png') : null;
    this.spriteCache.set(key, url);
    return url;
  }

  getItemSpriteUrl(itemId, kase = 1, boxSize = 16, silhouette = false) {
    if (!this.hasRomFont() || !itemId || itemId > 0x5a) return null;
    const key = `it_${itemId}_${kase}_${boxSize}_${silhouette ? 1 : 0}`;
    if (this.spriteCache.has(key)) return this.spriteCache.get(key);

    const rom = this.romBytes;
    const rd8 = (addr) => rom[loromToFileOffset(addr)] ?? 0;
    const rd16 = (addr) => rd8(addr) | (rd8(addr + 1) << 8);
    const listPtr = rd16(0x8196af + itemId * 3) | (rd8(0x8196af + itemId * 3 + 2) << 16);
    const sprite = rd16(listPtr + 3 * kase) || rd16(listPtr);
    const url = sprite ? this.getSpriteUrl(sprite, { boxW: boxSize, boxH: boxSize, silhouette }) : null;
    this.spriteCache.set(key, url);
    return url;
  }

  getToolSpriteUrl(toolId, silhouette = false) {
    if (!toolId || toolId > 0x1a) return null;
    return (
      this.getItemSpriteUrl(0x29 + toolId, 3, 18, silhouette) ||
      this.getItemSpriteUrl(0x29 + toolId, 0, 18, silhouette)
    );
  }

  getPlayerSpriteUrl() {
    return this.getSpriteUrl(0x000, { boxW: 32, boxH: 36 });
  }

  /**
   * Decodes the 16x16 front-facing head portrait for the 5 bachelorettes directly
   * from the player's cached US ROM (verified offsets from HarvestMoonSnesDecomp pause.c).
   */
  getGirlFaceUrl(girlId) {
    const FACES = {
      maria: { gfx: 0x078200, pal: 0x14de20 },
      ann:   { gfx: 0x078b00, pal: 0x14de20 },
      nina:  { gfx: 0x07b2c0, pal: 0x14de40 },
      ellen: { gfx: 0x07a280, pal: 0x14de80 },
      eve:   { gfx: 0x07a3c0, pal: 0x14de40 },
    };
    const spec = FACES[girlId];
    if (!spec || !this.hasRomFont()) return null;
    const key = `face_${girlId}`;
    if (this.spriteCache.has(key)) return this.spriteCache.get(key);

    const rom = this.romBytes;
    const palette = [];
    for (let c = 0; c < 16; c++) {
      const off = spec.pal + c * 2;
      const bgr = rom[off] | (rom[off + 1] << 8);
      const r5 = bgr & 0x1f;
      const g5 = (bgr >> 5) & 0x1f;
      const b5 = (bgr >> 10) & 0x1f;
      palette.push([(r5 << 3) | (r5 >> 2), (g5 << 3) | (g5 >> 2), (b5 << 3) | (b5 >> 2)]);
    }

    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(16, 16);

    for (let row = 0; row < 2; row++) {
      for (let y = 0; y < 8; y++) {
        for (let col = 0; col < 2; col++) {
          const t = spec.gfx + row * 0x200 + col * 0x20;
          const p0 = rom[t + 2 * y];
          const p1 = rom[t + 2 * y + 1];
          const p2 = rom[t + 16 + 2 * y];
          const p3 = rom[t + 17 + 2 * y];
          for (let x = 0; x < 8; x++) {
            const b = 7 - x;
            const ci =
              ((p0 >> b) & 1) |
              (((p1 >> b) & 1) << 1) |
              (((p2 >> b) & 1) << 2) |
              (((p3 >> b) & 1) << 3);
            if (!ci) continue;
            const [r, g, bl] = palette[ci];
            const dst = ((row * 8 + y) * 16 + (col * 8 + x)) * 4;
            img.data[dst] = r;
            img.data[dst + 1] = g;
            img.data[dst + 2] = bl;
            img.data[dst + 3] = 255;
          }
        }
      }
    }

    ctx.putImageData(img, 0, 0);
    const url = canvas.toDataURL('image/png');
    this.spriteCache.set(key, url);
    return url;
  }

  /**
   * Decodes the original 16x16 Power Berry sprite (item 0x08, sprite 0x40C,
   * graphics @ $8C:EDC0, OBJ palette 0x6B slot 7 @ $A9:DEE0) directly from
   * the player's cached ROM. Returns { colorUrl, silhouetteUrl }.
   */
  getPowerBerrySprites() {
    if (this.powerBerryUrls) return this.powerBerryUrls;
    if (!this.hasRomFont()) return null;

    const rom = this.romBytes;
    const rd8 = (addr) => rom[loromToFileOffset(addr)] ?? 0;
    const rd16 = (addr) => rd8(addr) | (rd8(addr + 1) << 8);

    // Resolve item 0x08 held sprite (case 1 -> sprite 0x40C)
    const listPtr = rd16(0x8196af + 0x08 * 3) | (rd8(0x8196af + 0x08 * 3 + 2) << 16);
    const sprite = rd16(listPtr + 3) || rd16(listPtr);
    if (!sprite) return null;

    const table = sprite >= 0x262 ? 0x878080 : 0x868080;
    const bank = table & 0xff0000;
    const num = sprite >= 0x262 ? sprite - 0x262 : sprite;
    const entry = rd16(table + num * 2);
    const pl = bank | rd16(bank | entry);
    const pieceCount = rd8(pl);
    if (pieceCount < 1) return null;

    // Decode first piece (Power Berry is a single 16x16 sprite piece)
    const piece = rd16(pl + 1);
    const attr = rd8(pl + 5);
    const part = (piece & 0xffc0) >> 6;
    const low = piece & 0x3f;
    const srcBank = 0x88 + (part >> 2);
    const srcOff = ((rd16(0x868000 + low * 2) & 0xff) * 32 + ((part & 3) << 13) + 0x8000) & 0xffff;
    const src = (srcBank << 16) | srcOff;
    const hf = (attr >> 4) & 1;
    const vf = (attr >> 5) & 1;

    // Load exact OBJ item palette 0x6B slot 7 ($A9:DEE0)
    const palOff = loromToFileOffset(0xa9dee0);
    const palette = new Array(16);
    for (let c = 0; c < 16; c++) {
      const bgr = rom[palOff + c * 2] | (rom[palOff + c * 2 + 1] << 8);
      const r5 = bgr & 0x1f;
      const g5 = (bgr >> 5) & 0x1f;
      const b5 = (bgr >> 10) & 0x1f;
      palette[c] = [(r5 << 3) | (r5 >> 2), (g5 << 3) | (g5 >> 2), (b5 << 3) | (b5 >> 2)];
    }

    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = 16;
    colorCanvas.height = 16;
    const cCtx = colorCanvas.getContext('2d');
    const cImg = cCtx.createImageData(16, 16);

    const silCanvas = document.createElement('canvas');
    silCanvas.width = 16;
    silCanvas.height = 16;
    const sCtx = silCanvas.getContext('2d');
    const sImg = sCtx.createImageData(16, 16);

    // Find vertical bounds so sprite is nicely centered inside 16x16
    const grid = new Uint8Array(256);
    let minY = 16;
    let maxY = -1;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const sx = hf ? 15 - x : x;
        const sy = vf ? 15 - y : y;
        const tileAddr = src + (sx >= 8 ? 0x20 : 0) + (sy >= 8 ? 0x200 : 0);
        const row = sy & 7;
        const bit = 7 - (sx & 7);
        const p0 = rd8(tileAddr + 2 * row);
        const p1 = rd8(tileAddr + 2 * row + 1);
        const p2 = rd8(tileAddr + 16 + 2 * row);
        const p3 = rd8(tileAddr + 17 + 2 * row);
        const ci =
          ((p0 >> bit) & 1) |
          (((p1 >> bit) & 1) << 1) |
          (((p2 >> bit) & 1) << 2) |
          (((p3 >> bit) & 1) << 3);
        grid[y * 16 + x] = ci;
        if (ci !== 0) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const yShift = maxY >= minY ? Math.floor((16 - (maxY - minY + 1)) / 2) - minY : 0;

    for (let y = 0; y < 16; y++) {
      const ty = y + yShift;
      if (ty < 0 || ty >= 16) continue;
      for (let x = 0; x < 16; x++) {
        const ci = grid[y * 16 + x];
        if (!ci) continue;
        const idx = (ty * 16 + x) * 4;
        const [r, g, b] = palette[ci];
        cImg.data[idx] = r;
        cImg.data[idx + 1] = g;
        cImg.data[idx + 2] = b;
        cImg.data[idx + 3] = 255;

        // Blacked-out silhouette with crisp dark outline for contrast on checkerboard bg
        sImg.data[idx] = 8;
        sImg.data[idx + 1] = 8;
        sImg.data[idx + 2] = 14;
        sImg.data[idx + 3] = 235;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    sCtx.putImageData(sImg, 0, 0);

    this.powerBerryUrls = {
      colorUrl: colorCanvas.toDataURL('image/png'),
      silhouetteUrl: silCanvas.toDataURL('image/png'),
    };
    return this.powerBerryUrls;
  }

  hasRomFont() {
    return Boolean(this.romBytes && this.romBytes.length >= 0x200000);
  }

  charToRomCode(ch) {
    const code = ch.charCodeAt(0);
    if (code >= 0x61 && code <= 0x7a) return code - 0x61; // a-z: $00-$19
    if (code >= 0x41 && code <= 0x5a) return 0x1a + (code - 0x41); // A-Z: $1A-$33
    if (code >= 0x30 && code <= 0x39) return 0xbc + (code - 0x30); // 0-9: $BC-$C5
    if (ch in PUNCT_CODES) return PUNCT_CODES[ch];
    return -1;
  }

  decodeRomGlyph(romCode) {
    if (this.glyphCache.has(romCode)) return this.glyphCache.get(romCode);

    const g = romCode >> 6;
    const gOff = loromToFileOffset(FONT_GROUPS_ADDR + 3 * g);
    const base =
      this.romBytes[gOff] |
      (this.romBytes[gOff + 1] << 8) |
      (this.romBytes[gOff + 2] << 16);

    const addr = base + ((romCode & 0x3f) >> 3) * 0x200 + (romCode & 7) * 32;
    const px = new Uint8Array(8 * 16);

    for (let half = 0; half < 2; half++) {
      for (let y = 0; y < 8; y++) {
        const off = loromToFileOffset(addr + half * 0x100 + 2 * y);
        const lo = this.romBytes[off] ?? 0;
        const hi = this.romBytes[off + 1] ?? 0;
        for (let x = 0; x < 8; x++) {
          const bitLo = (lo >> (7 - x)) & 1;
          const bitHi = (hi >> (7 - x)) & 1;
          px[(half * 8 + y) * 8 + x] = bitLo | (bitHi << 1);
        }
      }
    }

    this.glyphCache.set(romCode, px);
    return px;
  }

  decodeExtraGlyph(ch) {
    const pattern = EXTRA_GLYPHS[ch];
    if (!pattern) return null;
    const px = new Uint8Array(8 * 16);
    for (let y = 0; y < 16; y++) {
      const row = pattern[y];
      for (let x = 0; x < 8; x++) {
        if (row[x] === '#') px[y * 8 + x] = 3;
      }
    }
    return px;
  }

  getGlyphPixels(ch) {
    if (ch === ' ') return null;
    if (this.hasRomFont()) {
      const romCode = this.charToRomCode(ch);
      if (romCode >= 0) return this.decodeRomGlyph(romCode);
    }
    return this.decodeExtraGlyph(ch);
  }

  /**
   * Renders a string using the exact 8x16 SNES Harvest Moon ROM font into a crisp canvas.
   */
  renderTextCanvas(text, { color = '#FFFFFF', shadow = '#202030', scale = 2 } = {}) {
    const str = String(text ?? '');
    const baseW = Math.max(1, str.length * 8);
    const baseH = 16;

    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = baseW;
    rawCanvas.height = baseH;
    const rawCtx = rawCanvas.getContext('2d');
    const img = rawCtx.createImageData(baseW, baseH);
    const data = img.data;

    const [ir, ig, ib] = parseHexRgb(color);
    const [sr, sg, sb] = parseHexRgb(shadow);

    for (let ci = 0; ci < str.length; ci++) {
      const glyph = this.getGlyphPixels(str[ci]);
      if (!glyph) continue;
      const xOff = ci * 8;

      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 8; x++) {
          const val = glyph[y * 8 + x];
          if (val !== 3 && val !== 2) continue;

          const pIdx = (y * baseW + (xOff + x)) * 4;
          if (val === 3) {
            data[pIdx] = ir;
            data[pIdx + 1] = ig;
            data[pIdx + 2] = ib;
            data[pIdx + 3] = 255;

            // Add subtle 1px bottom-right pixel shadow where no ink sits (matching SNES BG3 readability)
            if (x + 1 < 8 && y + 1 < 16 && glyph[(y + 1) * 8 + (x + 1)] !== 3) {
              const sIdx = ((y + 1) * baseW + (xOff + x + 1)) * 4;
              if (data[sIdx + 3] === 0) {
                data[sIdx] = sr;
                data[sIdx + 1] = sg;
                data[sIdx + 2] = sb;
                data[sIdx + 3] = 235;
              }
            }
          } else if (val === 2 && data[pIdx + 3] === 0) {
            data[pIdx] = sr;
            data[pIdx + 1] = sg;
            data[pIdx + 2] = sb;
            data[pIdx + 3] = 235;
          }
        }
      }
    }

    rawCtx.putImageData(img, 0, 0);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = baseW * scale;
    outCanvas.height = baseH * scale;
    outCanvas.className = 'hm-font-canvas';
    outCanvas.setAttribute('aria-hidden', 'true');
    const outCtx = outCanvas.getContext('2d');
    outCtx.imageSmoothingEnabled = false;
    outCtx.drawImage(rawCanvas, 0, 0, outCanvas.width, outCanvas.height);
    return outCanvas;
  }

  /**
   * Populates a DOM element with crisp SNES ROM-extracted bitmap text (with screen-reader text preserved).
   */
  setText(el, text, opts = {}) {
    el.setAttribute('aria-label', text);
    el.textContent = '';
    if (!this.hasRomFont()) {
      el.textContent = text;
      return;
    }
    el.appendChild(this.renderTextCanvas(text, opts));
  }

  /**
   * Builds the authentic Harvest Moon SNES 9-slice lilac-and-white rounded border
   * and dithered checkerboard fill as pixel-exact CSS custom properties.
   */
  injectWindowThemeCss() {
    if (this.themeReady) return;
    this.themeReady = true;

    const LILAC = [0x84, 0x84, 0xb5, 255];
    const WHITE = [0xff, 0xff, 0xff, 255];
    const DARK_CHECK = [0x38, 0x38, 0x4c, 232];
    const LIGHT_CHECK = [0x22, 0x22, 0x34, 198];

    // 1. Build 28x28 9-slice border frame (10px corner + 8px stretchable center + 10px corner)
    const size = 28;
    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = size;
    frameCanvas.height = size;
    const fCtx = frameCanvas.getContext('2d');
    const fImg = fCtx.createImageData(size, size);
    const fd = fImg.data;

    const setPx = (x, y, rgba) => {
      const i = (y * size + x) * 4;
      fd[i] = rgba[0];
      fd[i + 1] = rgba[1];
      fd[i + 2] = rgba[2];
      fd[i + 3] = rgba[3];
    };

    // Interior fill (transparent in center because background pattern handles tiled checks)
    for (let y = 4; y < size - 4; y++) {
      for (let x = 4; x < size - 4; x++) {
        setPx(x, y, (x + y) & 1 ? DARK_CHECK : LIGHT_CHECK);
      }
    }

    // Horizontal & vertical 4px edges (L, W, W, L)
    for (let i = 0; i < 4; i++) {
      const col = BOX_EDGE[i] === 'L' ? LILAC : WHITE;
      for (let x = 10; x < size - 10; x++) {
        setPx(x, i, col);
        setPx(x, size - 1 - i, col);
      }
      for (let y = 10; y < size - 10; y++) {
        setPx(i, y, col);
        setPx(size - 1 - i, y, col);
      }
    }

    // 4 mirrored 10x10 rounded corners
    for (let j = 0; j < 10; j++) {
      for (let i = 0; i < 10; i++) {
        const k = BOX_CORNER[j][i];
        const coords = [
          [i, j],
          [size - 1 - i, j],
          [i, size - 1 - j],
          [size - 1 - i, size - 1 - j],
        ];
        if (k === '.') {
          const isInside = j >= 4 && i >= 4 && j + i >= 9;
          for (const [cx, cy] of coords) {
            if (isInside) {
              setPx(cx, cy, (cx + cy) & 1 ? DARK_CHECK : LIGHT_CHECK);
            } else {
              setPx(cx, cy, [0, 0, 0, 0]);
            }
          }
        } else {
          const col = k === 'L' ? LILAC : WHITE;
          for (const [cx, cy] of coords) setPx(cx, cy, col);
        }
      }
    }

    fCtx.putImageData(fImg, 0, 0);

    // 2. Build 4x4 tiled checkerboard background (2x2 SNES pixels scaled crisp)
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 4;
    bgCanvas.height = 4;
    const bCtx = bgCanvas.getContext('2d');
    bCtx.fillStyle = 'rgba(34, 34, 52, 0.88)';
    bCtx.fillRect(0, 0, 4, 4);
    bCtx.fillStyle = 'rgba(66, 66, 86, 0.94)';
    bCtx.fillRect(0, 0, 2, 2);
    bCtx.fillRect(2, 2, 2, 2);

    // 3. Build crisp white pixel right-arrow cursor (7x9)
    const curCanvas = document.createElement('canvas');
    curCanvas.width = 14;
    curCanvas.height = 18;
    const cCtx = curCanvas.getContext('2d');
    cCtx.fillStyle = '#202030';
    for (let row = 0; row < 7; row++) {
      const len = row <= 3 ? row + 1 : 7 - row;
      cCtx.fillRect(2, (row + 1) * 2 + 2, len * 2 + 2, 2);
    }
    cCtx.fillStyle = '#FFFFFF';
    for (let row = 0; row < 7; row++) {
      const len = row <= 3 ? row + 1 : 7 - row;
      cCtx.fillRect(2, (row + 1) * 2, len * 2, 2);
    }

    const root = document.documentElement;
    root.style.setProperty('--hm-box-frame', `url("${frameCanvas.toDataURL('image/png')}")`);
    root.style.setProperty('--hm-box-bg', `url("${bgCanvas.toDataURL('image/png')}")`);
    root.style.setProperty('--hm-cursor', `url("${curCanvas.toDataURL('image/png')}")`);
  }
}
