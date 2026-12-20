// Verified SNES WRAM ($7E:0000 - $7F:FFFF, 128 KB) offsets for Harvest Moon (USA)
// Reference: ElisaS-Codes/HM-Decomp (RamMap.txt & src/constants/ram.asm)
export const WRAM_SIZE = 0x20000; // 131,072 bytes ($7E0000..$7FFFFF)

export const wramIndex = (snesAddr) => snesAddr - 0x7e0000;

export const MEMORY_MAP = {
  mapId:           { addr: 0x7e0022, type: 'u8' },
  playerX:         { addr: 0x7e00d6, type: 'u16' },
  playerY:         { addr: 0x7e00d8, type: 'u16' },
  playerDir:       { addr: 0x7e00da, type: 'u16' },

  // Player energy & tools ($7E bank)
  maxStamina:      { addr: 0x7e0917, type: 'u8' },
  currentStamina:  { addr: 0x7e0918, type: 'u8' },
  itemOnHand:      { addr: 0x7e091d, type: 'u8' },
  toolSelected:    { addr: 0x7e0921, type: 'u8' },
  toolBackpack:    { addr: 0x7e0923, type: 'u8' },
  wateringCanWater:{ addr: 0x7e0926, type: 'u8' },
  seedsGrass:      { addr: 0x7e0927, type: 'u8' },
  seedsCorn:       { addr: 0x7e0928, type: 'u8' },
  seedsTomato:     { addr: 0x7e0929, type: 'u8' },
  seedsPotato:     { addr: 0x7e092a, type: 'u8' },
  seedsTurnip:     { addr: 0x7e092b, type: 'u8' },
  exhaustion:      { addr: 0x7e096c, type: 'u8' },
  weatherTomorrow: { addr: 0x7e098c, type: 'u8' },

  // Farm, Economy, Calendar, Affection & Shipped totals ($7F bank)
  shedRow1:        { addr: 0x7f1f00, type: 'u8' },
  shedRow2:        { addr: 0x7f1f01, type: 'u8' },
  shedRow3:        { addr: 0x7f1f02, type: 'u8' },
  shedRow4:        { addr: 0x7f1f03, type: 'u8' },
  moneyBase:       { addr: 0x7f1f04, type: 'u24' }, // Displayed gold = moneyBase * 10
  shippingPending: { addr: 0x7f1f07, type: 'u24' },
  cowCount:        { addr: 0x7f1f0a, type: 'u8' },
  chickenCount:    { addr: 0x7f1f0b, type: 'u8' },
  storedWood:      { addr: 0x7f1f0c, type: 'u16' },
  storedGrass:     { addr: 0x7f1f10, type: 'u16' },

  year:            { addr: 0x7f1f18, type: 'u8' },
  season:          { addr: 0x7f1f19, type: 'u8' },
  weekday:         { addr: 0x7f1f1a, type: 'u8' },
  day:             { addr: 0x7f1f1b, type: 'u8' },
  hour:            { addr: 0x7f1f1c, type: 'u8' },
  minutes:         { addr: 0x7f1f1d, type: 'u8' },

  heartsMaria:     { addr: 0x7f1f1f, type: 'u16' },
  heartsAnn:       { addr: 0x7f1f21, type: 'u16' },
  heartsNina:      { addr: 0x7f1f23, type: 'u16' },
  heartsEllen:     { addr: 0x7f1f25, type: 'u16' },
  heartsEve:       { addr: 0x7f1f27, type: 'u16' },

  happiness:       { addr: 0x7f1f33, type: 'u16' },
  powerBerries:    { addr: 0x7f1f36, type: 'u8' },

  shippedCorn:     { addr: 0x7f1f4a, type: 'u16' },
  shippedTomatoes: { addr: 0x7f1f4c, type: 'u16' },
  shippedTurnips:  { addr: 0x7f1f4e, type: 'u16' },
  shippedPotatoes: { addr: 0x7f1f50, type: 'u16' },
  dogHugs:         { addr: 0x7f1f52, type: 'u16' },
  ranchMastery:    { addr: 0x7f1f54, type: 'u16' },
};

const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

// Exact static Graphic Preset signatures written by ManageGraphicPresets ($80:8C59)
// to WRAM $7E:19B6..$7E:19EA on every map in Harvest Moon (USA).
// Tuple: [preset, OBSEL(19B7), BGMODE(19B8), BG1SC(19BA), BG2SC(19BB), BG3SC(19BC),
//         BG4SC(19BD), BG12NBA(19BE), BG34NBA(19BF), TM(19DA), TS(19DB)]
const GRAPHIC_PRESET_SIGS = [
  [0, 0x60, 0x09, 0x63, 0x72, 0x7a, 0x7c, 0x22, 0x55, 0x15, 0x02],
  [1, 0x60, 0x09, 0x63, 0x72, 0x7a, 0x7c, 0x22, 0x55, 0x17, 0x00],
  [2, 0x60, 0x09, 0x63, 0x72, 0x7a, 0x7c, 0x22, 0x55, 0x17, 0x00],
  [3, 0x60, 0x09, 0x63, 0x73, 0x7a, 0x7c, 0x22, 0x55, 0x17, 0x00],
  [4, 0x60, 0x09, 0x13, 0x63, 0x7a, 0x7c, 0x22, 0x55, 0x17, 0x00],
  [5, 0x60, 0x09, 0x13, 0x63, 0x7a, 0x7c, 0x22, 0x22, 0x17, 0x00],
  [6, 0x03, 0x09, 0x51, 0x59, 0x09, 0x70, 0x11, 0x00, 0x13, 0x04],
  [7, 0x03, 0x09, 0x51, 0x59, 0x09, 0x70, 0x11, 0x00, 0x13, 0x04],
];

/**
 * Locates SNES WRAM ($7E:0000-$7F:FFFF, 128 KB) inside Emscripten Module.HEAPU8
 * directly via Harvest Moon's static Graphic Preset WRAM block ($7E:19B6..$7E:19E9).
 * Instant (~2 ms), synchronous, works even while paused, and disambiguates live
 * WRAM from any savestate copies in heap memory.
 */
export class WramBridge {
  constructor(emscriptenModule) {
    this.mod = emscriptenModule;
    this.wramPtr = null;
    this.heapBuffer = null;
    this.probing = false;
  }

  isLocked() {
    if (this.wramPtr === null || this.mod?.HEAPU8?.buffer !== this.heapBuffer) {
      return false;
    }
    return this.verifyCandidate(this.mod.HEAPU8, this.wramPtr);
  }

  getWramView() {
    if (!this.isLocked()) return null;
    return this.mod.HEAPU8.subarray(this.wramPtr, this.wramPtr + WRAM_SIZE);
  }

  verifyCandidate(heap, base) {
    if (base < 0 || base + WRAM_SIZE > heap.length) return false;
    const preset = heap[base + 0x19b6];
    if (preset > 7) return false;
    const sig = GRAPHIC_PRESET_SIGS[preset];

    return (
      heap[base + 0x19b7] === sig[1] &&
      heap[base + 0x19b8] === sig[2] &&
      heap[base + 0x19ba] === sig[3] &&
      heap[base + 0x19bb] === sig[4] &&
      heap[base + 0x19bc] === sig[5] &&
      heap[base + 0x19bd] === sig[6] &&
      heap[base + 0x19be] === sig[7] &&
      heap[base + 0x19bf] === sig[8] &&
      heap[base + 0x19da] === sig[9] &&
      heap[base + 0x19db] === sig[10] &&
      heap[base + 0x19e3] === (sig[3] & 0xfc) &&
      heap[base + 0x19e5] === (sig[4] & 0xfc) &&
      heap[base + 0x19e7] === (sig[5] & 0xfc) &&
      heap[base + 0x19e9] === (sig[6] & 0xfc)
    );
  }

  findCandidates(heap) {
    const candidates = [];
    const maxBase = heap.length - WRAM_SIZE;
    // Scan for BGMODE === 0x09 at +0x19B8 and BG12NBA === 0x22 or 0x11 at +0x19BE
    for (let base = 0; base <= maxBase; base++) {
      if (heap[base + 0x19b8] !== 0x09) continue;
      const nba = heap[base + 0x19be];
      if (nba !== 0x22 && nba !== 0x11) continue;
      if (this.verifyCandidate(heap, base)) {
        candidates.push(base);
      }
    }
    return candidates;
  }

  async ensureLocked() {
    if (this.isLocked()) return true;
    if (this.probing || !this.mod?.HEAPU8) return false;
    this.probing = true;

    try {
      const heap = this.mod.HEAPU8;
      const candidates = this.findCandidates(heap);
      if (candidates.length === 0) return false;

      if (candidates.length === 1) {
        this.wramPtr = candidates[0];
        this.heapBuffer = heap.buffer;
        return true;
      }

      // Multiple matches (e.g. a savestate copy exists in heap): pick the live one
      // whose active RNG/frame/audio bytes ($7E:0100..0119) mutate across frames.
      const before = candidates.map((base) =>
        Array.from(heap.subarray(base + 0x0100, base + 0x011a)),
      );

      for (let f = 0; f < 4; f++) {
        await new Promise((r) => requestAnimationFrame(r));
      }

      const freshHeap = this.mod.HEAPU8;
      let chosen = candidates[0];
      for (let i = 0; i < candidates.length; i++) {
        const base = candidates[i];
        let changed = false;
        for (let k = 0; k < before[i].length; k++) {
          if (freshHeap[base + 0x0100 + k] !== before[i][k]) {
            changed = true;
            break;
          }
        }
        if (changed) {
          chosen = base;
          break;
        }
      }

      this.wramPtr = chosen;
      this.heapBuffer = freshHeap.buffer;
      return true;
    } finally {
      this.probing = false;
    }
  }

  readField(def) {
    if (!this.isLocked()) return null;
    const heap = this.mod.HEAPU8;
    const idx = this.wramPtr + wramIndex(def.addr);
    if (def.type === 'u8') return heap[idx];
    if (def.type === 'u16') return heap[idx] | (heap[idx + 1] << 8);
    if (def.type === 'u24') return heap[idx] | (heap[idx + 1] << 8) | (heap[idx + 2] << 16);
    return null;
  }

  readBaselineSnapshot() {
    if (!this.isLocked()) return null;
    const goldBase = this.readField(MEMORY_MAP.moneyBase);
    const stamina = this.readField(MEMORY_MAP.currentStamina);
    const maxStamina = this.readField(MEMORY_MAP.maxStamina);
    const seasonIdx = this.readField(MEMORY_MAP.season);
    const day = this.readField(MEMORY_MAP.day);
    const hour = this.readField(MEMORY_MAP.hour);
    const minutes = this.readField(MEMORY_MAP.minutes);
    const mapId = this.readField(MEMORY_MAP.mapId);

    return {
      wramPtrHex: '0x' + this.wramPtr.toString(16),
      mapId,
      gold: goldBase * 10,
      stamina,
      maxStamina,
      season: SEASONS[seasonIdx] ?? `S${seasonIdx}`,
      day,
      clock: `${String(hour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    };
  }
}
