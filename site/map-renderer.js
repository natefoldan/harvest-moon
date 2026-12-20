// Runtime SNES Harvest Moon (USA) Map Decoder & Pixel-Art Renderer.
// Decodes the current area's 4bpp CHR tilesets from the player's cached ROM (LZSS),
// combines them with live WRAM BG1 tilemap ($7E:2000) and live CGRAM palette ($7F:0900),
// and renders the exact full-area SNES map onto a canvas.

const MAPS_GRAPHICS_TABLE = 0x80aa7c;
const BG12NBA_PRESETS = 0x808b86;
const WRAM_BG1_TILEMAP = 0x002000; // $7E:2000
const WRAM_CGRAM_LIVE = 0x010900;  // $7F:0900 (512 bytes = 256 BGR555 colors)
const WRAM_CGRAM_SHOWN = 0x010d00; // $7F:0D00 (fallback palette copy)

function loromToFileOffset(snesAddr) {
  const bank = (snesAddr >>> 16) & 0x7f;
  const addr = snesAddr & 0xffff;
  return bank * 0x8000 + (addr - 0x8000);
}

/**
 * Standard Harvest Moon SNES LZSS decompressor (src/decompress.c: $83:81F8).
 * 2 KB ring buffer initialized to 0, write cursor starts at 0x07DE.
 */
export function decompressLzss(romBytes, snesAddr) {
  let off = loromToFileOffset(snesAddr);
  if (off < 0 || off + 4 > romBytes.length) return new Uint8Array(0);

  let size = romBytes[off] | (romBytes[off + 1] << 8);
  if (size === 0) size = 65536;
  off += 4; // 2-byte size + 2 skipped header bytes

  const out = new Uint8Array(size);
  const win = new Uint8Array(2048);
  let wpos = 0x07de;
  let outPos = 0;

  while (outPos < size && off < romBytes.length) {
    const ctrl = romBytes[off++];
    for (let bit = 0; bit < 8 && outPos < size && off < romBytes.length; bit++) {
      if ((ctrl & (1 << bit)) !== 0) {
        const b = romBytes[off++];
        out[outPos++] = b;
        win[wpos] = b;
        wpos = (wpos + 1) & 0x7ff;
      } else {
        if (off + 1 >= romBytes.length) break;
        const b1 = romBytes[off++];
        const b2 = romBytes[off++];
        const srcPos = b1 | ((b2 & 0xe0) << 3);
        const len = (b2 & 0x1f) + 3;
        for (let k = 0; k < len && outPos < size; k++) {
          const b = win[(srcPos + k) & 0x7ff];
          out[outPos++] = b;
          win[wpos] = b;
          wpos = (wpos + 1) & 0x7ff;
        }
      }
    }
  }
  return out;
}

export const MAP_NAMES = {
  0x00: 'Farm (Spring)',
  0x01: 'Farm (Summer)',
  0x02: 'Farm (Autumn)',
  0x03: 'Farm (Winter)',
  0x04: 'Town (Spring)',
  0x05: 'Town (Summer)',
  0x06: 'Town (Autumn)',
  0x07: 'Town (Winter)',
  0x08: 'Flower Festival',
  0x09: 'Harvest Festival',
  0x0a: 'Starry Night Square',
  0x0b: 'Festival Square',
  0x0c: 'Crossroads (Spring)',
  0x0d: 'Crossroads (Summer)',
  0x0e: 'Crossroads (Autumn)',
  0x0f: 'Crossroads (Winter)',
  0x10: 'Mountain (Spring)',
  0x11: 'Mountain (Summer)',
  0x12: 'Mountain (Autumn)',
  0x13: 'Mountain (Winter)',
  0x14: 'Mountain Summit',
  0x15: 'Farmhouse',
  0x16: 'Farmhouse',
  0x17: 'Farmhouse',
  0x18: "Mayor's House 1F",
  0x19: "Mayor's House 1F",
  0x1a: "Mayor's House 2F",
  0x1b: 'Church',
  0x1c: 'Flower Shop',
  0x1d: "Nina's House",
  0x1e: 'Bar',
  0x1f: "Eve's Room",
  0x20: 'Restaurant',
  0x21: "Ellen's House 2F",
  0x22: 'Tool Shop',
  0x23: "Ann's House",
  0x24: 'Livestock Dealer',
  0x25: 'Fortune Teller',
  0x26: 'Tool Shed',
  0x27: 'Barn',
  0x28: 'Chicken Coop',
  0x29: 'Mountain Cave',
  0x2a: 'Harvest Sprite Cave',
  0x2b: "Carpenters' Hut",
  0x2c: 'Hot Spring',
};

export function getMapName(mapId) {
  return MAP_NAMES[mapId] ?? `Area 0x${mapId.toString(16).toUpperCase().padStart(2, '0')}`;
}

export class SnesMapRenderer {
  constructor() {
    this.romBytes = null;
    // Cache decompressed 64 KB virtual VRAM + metadata per mapId
    this.mapCache = new Map();
  }

  loadFromRom(romBuffer) {
    this.romBytes = romBuffer instanceof Uint8Array ? romBuffer : new Uint8Array(romBuffer);
    this.mapCache.clear();
  }

  /**
   * Parses MAPS_GRAPHICS_TABLE ($80:AA7C) and decompresses all 4bpp CHR chunks
   * for `mapId` into a 64 KB virtual VRAM buffer (cached per mapId).
   */
  getMapGraphics(mapId) {
    if (!this.romBytes || mapId >= 0x57) return null;
    if (this.mapCache.has(mapId)) return this.mapCache.get(mapId);

    const rom = this.romBytes;
    const tblOff = loromToFileOffset(MAPS_GRAPHICS_TABLE + mapId * 2);
    if (tblOff + 2 > rom.length) return null;

    const recAddr = 0x800000 | (rom[tblOff] | (rom[tblOff + 1] << 8));
    const rOff = loromToFileOffset(recAddr);
    if (rOff + 15 > rom.length) return null;

    const preset = rom[rOff];
    const widthCode = rom[rOff + 3];
    const chrCnt = rom[rOff + 5];
    const camMinX = rom[rOff + 7] | (rom[rOff + 8] << 8);
    const camMaxX = rom[rOff + 9] | (rom[rOff + 10] << 8);
    const camMinY = rom[rOff + 11] | (rom[rOff + 12] << 8);
    const camMaxY = rom[rOff + 13] | (rom[rOff + 14] << 8);

    // BG12NBA preset tells us BG1 tile character base in 4K-word (0x2000 byte) steps
    const nbaOff = loromToFileOffset(BG12NBA_PRESETS + preset);
    const bg12nba = rom[nbaOff] ?? 0x22;
    const bg1TileBaseByte = (bg12nba & 0x0f) * 0x2000;

    // Decompress all CHR chunks into virtual 64 KB VRAM.
    // Some indoor shops (0x1C, 0x1E, 0x22, etc.) only overwrite VRAM $6000 and
    // reuse the shared indoor base tileset at $4000 (from map 0x15 / Farmhouse).
    const vram = new Uint8Array(0x10000);
    let wroteBase4000 = false;
    let pos = rOff + 15;
    for (let c = 0; c < chrCnt; c++) {
      if (pos + 5 > rom.length) break;
      const vramWord = rom[pos] | (rom[pos + 1] << 8);
      const srcAddr = rom[pos + 2] | (rom[pos + 3] << 8) | (rom[pos + 4] << 16);
      pos += 5;

      const chunk = decompressLzss(rom, srcAddr);
      const dstByte = (vramWord * 2) & 0xffff;
      if (dstByte === 0x4000) wroteBase4000 = true;
      const copyLen = Math.min(chunk.length, 0x10000 - dstByte);
      vram.set(chunk.subarray(0, copyLen), dstByte);
    }

    if (!wroteBase4000 && bg1TileBaseByte === 0x4000 && mapId !== 0x15) {
      const baseGfx = this.getMapGraphics(0x15);
      if (baseGfx) {
        vram.set(baseGfx.vram.subarray(0x4000, 0x6000), 0x4000);
      }
    }

    // Row stride in $7E:2000 matches src/mapedit.c hm_DrawTileChange
    const rowStrideBytes = widthCode === 1 ? 0x40 : widthCode === 2 ? 0x80 : 0x100;
    const maxTilesX = rowStrideBytes / 2;

    const pixelW = Math.min(maxTilesX * 8, camMaxX + 256);
    const pixelH = Math.min(1024, camMaxY + 224);

    const entry = {
      mapId,
      preset,
      widthCode,
      rowStrideBytes,
      bg1TileBaseByte,
      camMinX,
      camMaxX,
      camMinY,
      camMaxY,
      pixelW,
      pixelH,
      vram,
    };

    this.mapCache.set(mapId, entry);
    return entry;
  }

  /**
   * Decodes 256 SNES BGR555 colors from live WRAM CGRAM ($7F:0900, fallback $7F:0D00).
   */
  readPaletteRgb(wramView) {
    let base = WRAM_CGRAM_LIVE;
    // If live DMA buffer is all zeros (mid-fade), fall back to SHOWN palette
    let nonZero = 0;
    for (let i = 0; i < 64; i++) nonZero |= wramView[base + i];
    if (nonZero === 0) base = WRAM_CGRAM_SHOWN;

    const rgb = new Uint8Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      const lo = wramView[base + i * 2];
      const hi = wramView[base + i * 2 + 1];
      const bgr = lo | (hi << 8);
      const r5 = bgr & 0x1f;
      const g5 = (bgr >> 5) & 0x1f;
      const b5 = (bgr >> 10) & 0x1f;
      rgb[i * 3] = (r5 << 3) | (r5 >> 2);
      rgb[i * 3 + 1] = (g5 << 3) | (g5 >> 2);
      rgb[i * 3 + 2] = (b5 << 3) | (b5 >> 2);
    }
    return rgb;
  }

  /**
   * Renders the full current SNES BG1 map onto an HTMLCanvasElement.
   * Returns { mapId, name, pixelW, pixelH } or null if unavailable.
   */
  renderCurrentMapToCanvas(canvas, wramView) {
    if (!this.romBytes || !wramView) return null;
    const mapId = wramView[0x0022];
    const gfx = this.getMapGraphics(mapId);
    if (!gfx) return null;

    const { pixelW, pixelH, rowStrideBytes, bg1TileBaseByte, vram } = gfx;
    const tilesX = Math.floor(pixelW / 8);
    const tilesY = Math.floor(pixelH / 8);

    canvas.width = pixelW;
    canvas.height = pixelH;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(pixelW, pixelH);
    const out = img.data;

    const palette = this.readPaletteRgb(wramView);
    const bgR = palette[0];
    const bgG = palette[1];
    const bgB = palette[2];

    for (let ty = 0; ty < tilesY; ty++) {
      const rowOff = WRAM_BG1_TILEMAP + ty * rowStrideBytes;
      const pyBase = ty * 8;

      for (let tx = 0; tx < tilesX; tx++) {
        const tmOff = rowOff + tx * 2;
        const entry = wramView[tmOff] | (wramView[tmOff + 1] << 8);
        const tileNum = entry & 0x03ff;
        const palBase = ((entry >> 10) & 0x07) * 16;
        const flipX = (entry & 0x4000) !== 0;
        const flipY = (entry & 0x8000) !== 0;

        const chrOff = (bg1TileBaseByte + tileNum * 32) & 0xffff;
        const pxBase = tx * 8;

        for (let y = 0; y < 8; y++) {
          const sy = flipY ? 7 - y : y;
          const bp0 = vram[(chrOff + sy * 2) & 0xffff];
          const bp1 = vram[(chrOff + sy * 2 + 1) & 0xffff];
          const bp2 = vram[(chrOff + 16 + sy * 2) & 0xffff];
          const bp3 = vram[(chrOff + 16 + sy * 2 + 1) & 0xffff];

          const rowPixOff = (pyBase + y) * pixelW + pxBase;

          for (let x = 0; x < 8; x++) {
            const bit = flipX ? x : 7 - x;
            const cIdx =
              ((bp0 >> bit) & 1) |
              (((bp1 >> bit) & 1) << 1) |
              (((bp2 >> bit) & 1) << 2) |
              (((bp3 >> bit) & 1) << 3);

            const dst = (rowPixOff + x) * 4;
            if (cIdx === 0) {
              out[dst] = bgR;
              out[dst + 1] = bgG;
              out[dst + 2] = bgB;
              out[dst + 3] = 255;
            } else {
              const p = (palBase + cIdx) * 3;
              out[dst] = palette[p];
              out[dst + 1] = palette[p + 1];
              out[dst + 2] = palette[p + 2];
              out[dst + 3] = 255;
            }
          }
        }
      }
    }

    ctx.putImageData(img, 0, 0);

    return {
      mapId,
      name: getMapName(mapId),
      pixelW,
      pixelH,
    };
  }
}
