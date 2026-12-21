// End-of-Day (Morning Tally) Summary Tracker for Harvest Moon (USA).
// Snapshots start-of-day state, tracks Eggs/Milk/Forage shipped live via
// $7F:1F07 (shipping money) + $7E:091D (held item), preserves daily animal care
// & townsfolk checkmarks before the nightly reset clears them, and produces a
// clean summary object when a new morning arrives.

import { ITEM_NAMES } from './player-stats.js';
import { SEASONS, WEEKDAYS_FULL, getTodayWeather, getTomorrowWeather } from './calendar.js';

const PREF_STORAGE_KEY = 'hm_snes_day_summary_pref_v1';

const OFF_MAP_ID        = 0x000022;
const OFF_ITEM_ON_HAND  = 0x00091d;
const OFF_CHICKENS_FED  = 0x000931;
const OFF_COW_TROUGHS   = 0x000932;
const OFF_COW_ARRAY     = 0x00c1c6; // 12 x 16B
const OFF_CHICKEN_ARRAY = 0x00c286; // 12 x 8B

const OFF_MONEY_BASE    = 0x011f04; // 24b (x10G)
const OFF_SHIP_PENDING  = 0x011f07; // 24b (x10G)
const OFF_COW_N         = 0x011f0a;
const OFF_CHICKEN_N     = 0x011f0b;
const OFF_STORED_WOOD   = 0x011f0c;
const OFF_STORED_GRASS  = 0x011f10;
const OFF_YEAR          = 0x011f18;
const OFF_SEASON        = 0x011f19;
const OFF_WEEKDAY       = 0x011f1a;
const OFF_DAY           = 0x011f1b;
const OFF_HEARTS_BASE   = 0x011f1f; // 5 x u16
const OFF_SHIP_CORN     = 0x011f4a;
const OFF_SHIP_TOMATO   = 0x011f4c;
const OFF_SHIP_TURNIP   = 0x011f4e;
const OFF_SHIP_POTATO   = 0x011f50;

const GIRL_NAMES = ['Maria', 'Ann', 'Nina', 'Ellen', 'Eve'];
const CROP_ITEM_IDS = new Set([0x10, 0x11, 0x12, 0x13]); // Corn, Tomato, Potato, Turnip

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

function u24(wram, off) {
  return wram[off] | (wram[off + 1] << 8) | (wram[off + 2] << 16);
}

function getAbsDay(wram) {
  return wram[OFF_YEAR] * 120 + wram[OFF_SEASON] * 30 + (Math.max(1, wram[OFF_DAY]) - 1);
}

function snapshotHearts(wram) {
  const out = {};
  for (let i = 0; i < 5; i++) {
    out[GIRL_NAMES[i]] = u16(wram, OFF_HEARTS_BASE + i * 2);
  }
  return out;
}

function snapshotAnimalCare(wram) {
  const troughs = u16(wram, OFF_COW_TROUGHS);
  let cowsTotal = 0;
  let cowsFed = 0;
  let cowsBrushed = 0;
  let cowsPet = 0;
  let cowsMilked = 0;
  let cowsAdult = 0;
  let cowsSick = 0;
  let cowsCranky = 0;

  for (let i = 0; i < 12; i++) {
    const off = OFF_COW_ARRAY + i * 16;
    const st = wram[off];
    if ((st & 0x01) === 0) continue;
    cowsTotal++;
    const daily = wram[off + 1];
    if ((troughs >> i) & 1) cowsFed++;
    if (daily & 0x01) cowsBrushed++;
    if (daily & 0x04) cowsPet++;
    if (st & 0x08) {
      cowsAdult++;
      if (daily & 0x02) cowsMilked++;
    }
    if (st & 0x20) cowsSick++;
    if (st & 0x10) cowsCranky++;
  }

  let hensTotal = 0;
  let hensAdultCoop = 0;
  for (let i = 0; i < 12; i++) {
    const off = OFF_CHICKEN_ARRAY + i * 8;
    const st = wram[off];
    if ((st & 0x01) === 0) continue;
    hensTotal++;
    if ((st & 0x08) !== 0 && wram[off + 1] === 0x28) hensAdultCoop++;
  }
  const hensFed = Math.min(hensAdultCoop, wram[OFF_CHICKENS_FED]);

  return {
    cowsTotal,
    cowsAdult,
    cowsFed,
    cowsBrushed,
    cowsPet,
    cowsMilked,
    cowsSick,
    cowsCranky,
    hensTotal,
    hensAdultCoop,
    hensFed,
  };
}

export function loadAutoSummaryPref() {
  try {
    const raw = localStorage.getItem(PREF_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function saveAutoSummaryPref(enabled) {
  try {
    localStorage.setItem(PREF_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore quota errors
  }
}

export class DaySummaryTracker {
  constructor() {
    this.initialized = false;
    this.curAbsDay = -1;
    this.prevHeldItemId = 0;
    this.prevHeldAge = 0;
    this.prevShipMoneyBase = 0;
    this.baseline = null;
    this.live = null;
  }

  startDay(wram, flavorStats) {
    const absDay = getAbsDay(wram);
    this.curAbsDay = absDay;
    this.prevHeldItemId = wram[OFF_ITEM_ON_HAND];
    this.prevShipMoneyBase = u24(wram, OFF_SHIP_PENDING);

    this.baseline = {
      year: wram[OFF_YEAR],
      season: wram[OFF_SEASON],
      day: wram[OFF_DAY],
      weekday: wram[OFF_WEEKDAY] % 7,
      gold: u24(wram, OFF_MONEY_BASE) * 10,
      wood: u16(wram, OFF_STORED_WOOD),
      fodder: u16(wram, OFF_STORED_GRASS),
      cows: wram[OFF_COW_N],
      chickens: wram[OFF_CHICKEN_N],
      crops: {
        Turnip: u16(wram, OFF_SHIP_TURNIP),
        Potato: u16(wram, OFF_SHIP_POTATO),
        Tomato: u16(wram, OFF_SHIP_TOMATO),
        Corn: u16(wram, OFF_SHIP_CORN),
      },
      hearts: snapshotHearts(wram),
      molesDug: flavorStats?.molesDug ?? 0,
      treasuresDug: flavorStats?.treasuresDug ?? 0,
    };

    this.live = {
      peakShippingPayout: this.prevShipMoneyBase * 10,
      shippedOther: {},
      care: snapshotAnimalCare(wram),
      townsfolk: {}, // { name: { spoken, gifted } }
      highlights: [], // [{ kind, text }]
      lastCrops: { ...this.baseline.crops },
      lastHearts: { ...this.baseline.hearts },
      lastWood: this.baseline.wood,
      lastFodder: this.baseline.fodder,
      lastGold: this.baseline.gold,
    };
  }

  recordHighlight(kind, text) {
    if (!this.initialized || !this.live) return;
    if (this.live.highlights.some((h) => h.kind === kind && h.text === text)) return;
    this.live.highlights.push({ kind, text });
  }

  /**
   * Call every ~100ms during live gameplay.
   * Returns a completed summary object on the frame a new morning begins, else null.
   */
  update(wram, flavorStats, townsfolkState) {
    if (!wram || wram[OFF_MAP_ID] > 0x3a || wram[OFF_DAY] < 1 || wram[OFF_DAY] > 30) {
      return null;
    }

    const absDay = getAbsDay(wram);
    if (!this.initialized) {
      this.startDay(wram, flavorStats);
      this.initialized = true;
      return null;
    }

    // Track day rollover!
    if (absDay > this.curAbsDay) {
      const b = this.baseline;
      const l = this.live;
      const newCare = snapshotAnimalCare(wram);
      const newCows = wram[OFF_COW_N];
      const newChickens = wram[OFF_CHICKEN_N];
      const newGold = u24(wram, OFF_MONEY_BASE) * 10;
      const newWood = u16(wram, OFF_STORED_WOOD);
      const newFodder = u16(wram, OFF_STORED_GRASS);

      // Compute exact shipped crops delta (ROM persistent counters)
      const cropsShipped = [];
      for (const name of ['Turnip', 'Potato', 'Tomato', 'Corn']) {
        const diff = Math.max(0, (l.lastCrops[name] ?? 0) - (b.crops[name] ?? 0));
        if (diff > 0) cropsShipped.push({ name, count: diff });
      }

      // Compute non-crop items shipped (Eggs, Milk, Forage, etc.)
      const otherShipped = Object.entries(l.shippedOther)
        .filter(([, count]) => count > 0)
        .map(([name, count]) => ({ name, count }));

      // Relationship changes
      const relations = [];
      for (const name of GIRL_NAMES) {
        const delta = (l.lastHearts[name] ?? 0) - (b.hearts[name] ?? 0);
        const tf = l.townsfolk[name] || { spoken: false, gifted: false };
        if (delta > 0 || tf.spoken || tf.gifted) {
          relations.push({ name, delta, spoken: tf.spoken, gifted: tf.gifted });
        }
      }

      // Overnight farm notices
      const overnightNotes = [];
      if (newCows > b.cows) {
        const diff = newCows - b.cows;
        overnightNotes.push(`${diff} new calf${diff === 1 ? '' : 's'} born!`);
      }
      if (newChickens > b.chickens) {
        const diff = newChickens - b.chickens;
        overnightNotes.push(`${diff} new chick${diff === 1 ? '' : 's'} hatched!`);
      }
      if (newCare.cowsSick > 0) {
        overnightNotes.push(`${newCare.cowsSick} cow${newCare.cowsSick === 1 ? ' is' : 's are'} sick!`);
      }
      if (newCare.cowsCranky > 0) {
        overnightNotes.push(`${newCare.cowsCranky} cow${newCare.cowsCranky === 1 ? ' is' : 's are'} cranky.`);
      }

      const summary = {
        finishedDate: `Y${b.year + 1} ${SEASONS[b.season] ?? ''} ${b.day} (${WEEKDAYS_FULL[b.weekday] ?? ''})`,
        newDate: `Y${wram[OFF_YEAR] + 1} ${SEASONS[wram[OFF_SEASON]] ?? ''} ${wram[OFF_DAY]} (${WEEKDAYS_FULL[wram[OFF_WEEKDAY] % 7] ?? ''})`,
        goldDelta: newGold - b.gold,
        shippingPayout: l.peakShippingPayout,
        newGold,
        cropsShipped,
        otherShipped,
        woodDelta: Math.max(0, l.lastWood - b.wood, newWood - b.wood),
        fodderDelta: Math.max(0, l.lastFodder - b.fodder, newFodder - b.fodder),
        molesDug: Math.max(0, (flavorStats?.molesDug ?? 0) - b.molesDug),
        treasuresDug: Math.max(0, (flavorStats?.treasuresDug ?? 0) - b.treasuresDug),
        care: l.care,
        overnightNotes,
        relations,
        highlights: [...l.highlights],
        todayWeather: getTodayWeather(wram),
        tomorrowWeather: getTomorrowWeather(wram),
      };

      // Reset baseline for the new morning immediately
      this.startDay(wram, flavorStats);
      return summary;
    }

    // Handle quick-load jumping backward in time cleanly (no bogus popup)
    if (absDay < this.curAbsDay) {
      this.startDay(wram, flavorStats);
      return null;
    }

    // ── Live Intra-Day Tracking ──────────────────────────────────────────
    const shipBase = u24(wram, OFF_SHIP_PENDING);
    const heldNow = wram[OFF_ITEM_ON_HAND];

    if (shipBase * 10 > this.live.peakShippingPayout) {
      this.live.peakShippingPayout = shipBase * 10;
    }

    // Detect Eggs, Milk, Forage tossed into shipping bin / grown horse
    if (shipBase > this.prevShipMoneyBase) {
      const candidateId = this.prevHeldItemId || heldNow;
      if (candidateId && !CROP_ITEM_IDS.has(candidateId)) {
        const itemName = ITEM_NAMES[candidateId] || `Item #${candidateId}`;
        this.live.shippedOther[itemName] = (this.live.shippedOther[itemName] || 0) + 1;
      } else if (!candidateId) {
        // Fallback match by exact gold delta if item vanished between 100ms polls
        const dGold = (shipBase - this.prevShipMoneyBase) * 10;
        const guessMap = {
          50: 'Egg',
          150: 'Milk / Forage',
          200: 'Herb / Fruit / Poison Shroom',
          250: 'Medium Milk',
          300: 'Fish',
          350: 'Large Milk',
          600: 'Full Moon Berry',
        };
        const label = guessMap[dGold];
        if (label) {
          this.live.shippedOther[label] = (this.live.shippedOther[label] || 0) + 1;
        }
      }
    }

    this.prevShipMoneyBase = shipBase;
    if (heldNow !== 0) {
      this.prevHeldItemId = heldNow;
      this.prevHeldAge = 0;
    } else if (this.prevHeldItemId !== 0) {
      this.prevHeldAge++;
      if (this.prevHeldAge > 5) this.prevHeldItemId = 0;
    }

    // Snapshot live values before night reset clears daily flags
    this.live.care = snapshotAnimalCare(wram);
    this.live.lastCrops = {
      Turnip: u16(wram, OFF_SHIP_TURNIP),
      Potato: u16(wram, OFF_SHIP_POTATO),
      Tomato: u16(wram, OFF_SHIP_TOMATO),
      Corn: u16(wram, OFF_SHIP_CORN),
    };
    this.live.lastHearts = snapshotHearts(wram);
    this.live.lastWood = u16(wram, OFF_STORED_WOOD);
    this.live.lastFodder = u16(wram, OFF_STORED_GRASS);
    this.live.lastGold = u24(wram, OFF_MONEY_BASE) * 10;

    if (townsfolkState?.bachelorettes) {
      for (const g of townsfolkState.bachelorettes) {
        const prev = this.live.townsfolk[g.name] || { spoken: false, gifted: false };
        this.live.townsfolk[g.name] = {
          spoken: prev.spoken || g.spoken,
          gifted: prev.gifted || g.gifted,
        };
      }
    }

    return null;
  }
}
