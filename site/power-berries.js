// Live WRAM-backed Power Berry Tracker (10 total) for Harvest Moon (USA).
// Five berries have exact verified WRAM bit flags; the remaining five are
// tracked cleanly via live $7F:1F36 count increments matched against current
// map / season / day context and persisted in localStorage.

const STORAGE_KEY = 'hm_snes_power_berries_v1';

// WRAM offsets (0-based into 128 KB WRAM buffer)
const OFF_MAP_ID        = 0x000022; // $7E:0022
const OFF_MAX_STAMINA   = 0x000917; // $7E:0917 (100 base, +10 per berry)
const OFF_SEASON        = 0x011f19; // $7F:1F19 (0:Spring, 1:Summer, 2:Fall, 3:Winter)
const OFF_DAY           = 0x011f1b; // $7F:1F1B
const OFF_POWER_BERRIES = 0x011f36; // $7F:1F36 (0..10 total berries eaten)
const OFF_FLAGS_64      = 0x011f64; // $7F:1F64
const OFF_FLAGS_66      = 0x011f66; // $7F:1F66 (bit 0x2000 = fishing pond fish offered)
const OFF_FLAGS_6A      = 0x011f6a; // $7F:1F6A

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

export const POWER_BERRIES = [
  {
    id: 'statue',
    title: 'Strange Statue',
    hint: 'An odd chicken statue along the Crossroads seems unyielding. Try coming back with a sturdy tool — or try again another day.',
    checkFlag: (wram) => (u16(wram, OFF_FLAGS_64) & 0x0200) !== 0,
    matchContext: (mapId) => mapId >= 0x0c && mapId <= 0x0f,
  },
  {
    id: 'soil_1',
    title: 'Hidden in the Dirt #1',
    hint: 'Rumor says the ranch soil hides vital treasure for persistent farmers who keep working the land.',
    checkFlag: (wram) => (u16(wram, OFF_FLAGS_64) & 0x0800) !== 0,
    matchContext: (mapId) => mapId >= 0x00 && mapId <= 0x03,
  },
  {
    id: 'soil_2',
    title: 'Hidden in the Dirt #2',
    hint: 'Even after unearthing one surprise underground, another may still wait beneath your fields on a later day.',
    checkFlag: (wram) => (u16(wram, OFF_FLAGS_64) & 0x1000) !== 0,
    matchContext: (mapId) => mapId >= 0x00 && mapId <= 0x03,
  },
  {
    id: 'fishing_pond',
    title: 'Mountain Pond Secret',
    hint: 'The mountain pond is unusually peaceful before dusk. Perhaps returning your very first catch of the day brings good fortune.',
    checkFlag: null,
    matchContext: (mapId, _season, _day, wram) =>
      mapId >= 0x10 && mapId <= 0x13 && Boolean(wram) && (u16(wram, OFF_FLAGS_66) & 0x2000) !== 0,
  },
  {
    id: 'mountain_stumps',
    title: 'Mountain Lumbering',
    hint: 'Old tree stumps along the upper mountain hill may conceal more than just lumber.',
    checkFlag: (wram) => (u16(wram, OFF_FLAGS_64) & 0x0400) !== 0,
    matchContext: (mapId) => mapId >= 0x10 && mapId <= 0x13,
  },
  {
    id: 'fall_quake_cave',
    title: 'After the Fall Quake',
    hint: 'When autumn tremors shake the valley, check the stumps around the mountain pond for something newly opened.',
    checkFlag: (wram) => (u16(wram, OFF_FLAGS_6A) & 0x0040) !== 0,
    matchContext: (mapId) => mapId === 0x29,
  },
  {
    id: 'harvest_festival',
    title: 'Harvest Festival Offering',
    hint: 'A prized mountain ingredient shared in Town Square during the Fall 12 celebration could impress the whole village.',
    checkFlag: null,
    matchContext: (mapId, season, day) => mapId === 0x09 || (season === 2 && day === 12),
  },
  {
    id: 'peddler_trade',
    title: "The Peddler's Offer",
    hint: 'During autumn, trying to part with a feathered friend at the Livestock Shop may attract an unusual merchant.',
    checkFlag: null,
    matchContext: (mapId, season) => season === 2 && mapId >= 0x00 && mapId <= 0x03,
  },
  {
    id: 'egg_festival',
    title: 'Egg Festival Champion',
    hint: 'Claiming victory in the Fall 20 Town Square hunt brings a prized reward.',
    checkFlag: null,
    matchContext: (mapId, season, day) => mapId === 0x0b || (season === 2 && day === 20),
  },
  {
    id: 'snow_flower',
    title: 'The Winter Bloom',
    hint: 'A rare seed offered during the Spring 23 festival is meant for the quiet mountain summit as Winter begins.',
    checkFlag: null,
    matchContext: (mapId, season, day) => mapId === 0x14 || (season === 3 && day === 1),
  },
];

export class PowerBerryTracker {
  constructor() {
    this.persisted = this.loadPersisted();
    this.lastTotal = null;
    this.initialized = false;
  }

  loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { collected: parsed.collected || {} };
      }
    } catch {
      // Ignore storage errors
    }
    return { collected: {} };
  }

  savePersisted() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.persisted));
    } catch {
      // Ignore quota errors
    }
  }

  update(wram) {
    if (!wram) {
      return {
        totalCount: 0,
        maxStamina: 100,
        berries: POWER_BERRIES.map((b) => ({ ...b, collected: Boolean(this.persisted.collected[b.id]) })),
        newlyCollected: null,
      };
    }

    const mapId = wram[OFF_MAP_ID];
    const inGameplay = mapId <= 0x3a;
    if (!inGameplay) {
      return {
        totalCount: wram[OFF_POWER_BERRIES] ?? 0,
        maxStamina: wram[OFF_MAX_STAMINA] ?? 100,
        berries: POWER_BERRIES.map((b) => ({ ...b, collected: Boolean(this.persisted.collected[b.id]) })),
        newlyCollected: null,
      };
    }

    const season = wram[OFF_SEASON];
    const day = wram[OFF_DAY];
    const totalCount = Math.min(10, wram[OFF_POWER_BERRIES]);
    const maxStamina = wram[OFF_MAX_STAMINA];

    let dirty = false;
    let newlyCollected = null;

    // 1. Check all exact WRAM bit flags first
    let flaggedThisTick = 0;
    for (const def of POWER_BERRIES) {
      if (def.checkFlag && def.checkFlag(wram)) {
        if (!this.persisted.collected[def.id]) {
          this.persisted.collected[def.id] = Date.now();
          dirty = true;
          flaggedThisTick++;
          if (this.initialized) newlyCollected = def;
        }
      }
    }

    // 2. If total count ($7F:1F36) jumped beyond any newly flagged berries,
    //    attribute remaining delta by map/season/day/event-flag context.
    if (this.initialized && this.lastTotal !== null && totalCount > this.lastTotal) {
      let remaining = (totalCount - this.lastTotal) - flaggedThisTick;
      while (remaining > 0) {
        const candidate = POWER_BERRIES.find(
          (b) => !this.persisted.collected[b.id] && !b.checkFlag && b.matchContext(mapId, season, day, wram),
        );
        if (!candidate) break;
        this.persisted.collected[candidate.id] = Date.now();
        dirty = true;
        newlyCollected = candidate;
        remaining--;
      }
    }

    // 3. If the player collected all 10 berries according to the ROM counter, mark all collected
    if (totalCount >= 10) {
      for (const def of POWER_BERRIES) {
        if (!this.persisted.collected[def.id]) {
          this.persisted.collected[def.id] = Date.now();
          dirty = true;
        }
      }
    }

    this.lastTotal = totalCount;
    this.initialized = true;
    if (dirty) this.savePersisted();

    const berries = POWER_BERRIES.map((b) => ({
      id: b.id,
      title: b.title,
      hint: b.hint,
      collected: Boolean(this.persisted.collected[b.id]) || Boolean(b.checkFlag && b.checkFlag(wram)),
    }));

    // Keep displayed count aligned with the game's real counter ($7F:1F36)
    const knownCount = berries.filter((b) => b.collected).length;
    return {
      totalCount: Math.max(totalCount, knownCount),
      maxStamina,
      berries,
      newlyCollected,
    };
  }
}
