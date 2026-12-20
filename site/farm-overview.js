// Read-only Farm Overview snapshot for Harvest Moon (USA).
// Covers owned tools/gear (indicating Equipped / Backpack / Shed),
// farm supplies (Lumber, Fodder, Grass), Pets (Dog & Horse),
// and full Cow & Chicken rosters with daily care checkmarks.

import { TOOL_NAMES } from './player-stats.js';
import { getMapName } from './map-renderer.js';

const OFF_DOG_NAME_SHORT   = 0x000899; // $7E:0899 (4 bytes)
const OFF_HORSE_NAME_SHORT = 0x00089d; // $7E:089D (4 bytes)
const OFF_TOOL_SELECTED    = 0x000921; // $7E:0921
const OFF_TOOL_BACKPACK    = 0x000923; // $7E:0923
const OFF_WATER_LEVEL      = 0x000926; // $7E:0926
const OFF_SEEDS_GRASS      = 0x000927; // $7E:0927
const OFF_SEEDS_CORN       = 0x000928; // $7E:0928
const OFF_SEEDS_TOMATO     = 0x000929; // $7E:0929
const OFF_SEEDS_POTATO     = 0x00092a; // $7E:092A
const OFF_SEEDS_TURNIP     = 0x00092b; // $7E:092B
const OFF_FEED_COW         = 0x00092c; // $7E:092C
const OFF_FEED_CHICK       = 0x00092d; // $7E:092D
const OFF_GROWN_GRASS      = 0x00092e; // $7E:092E (u16)
const OFF_CHICKENS_FED     = 0x000931; // $7E:0931 (u8)
const OFF_COW_TROUGHS      = 0x000932; // $7E:0932 (u16)
const OFF_COW_ARRAY        = 0x00c1c6; // $7E:C1C6 (12 x 16B)
const OFF_CHICKEN_ARRAY    = 0x00c286; // $7E:C286 (12 x 8B)

const OFF_SHED_BASE        = 0x011f00; // $7F:1F00..$7F:1F03
const OFF_COW_N            = 0x011f0a; // $7F:1F0A
const OFF_CHICKEN_N        = 0x011f0b; // $7F:1F0B
const OFF_STORED_WOOD      = 0x011f0c; // $7F:1F0C (u16)
const OFF_LUMBER_NEEDED    = 0x011f0e; // $7F:1F0E (u16)
const OFF_STORED_GRASS     = 0x011f10; // $7F:1F10 (u16)
const OFF_PLANTED_GRASS    = 0x011f29; // $7F:1F29 (u16)
const OFF_DOG_MAP          = 0x011f30; // $7F:1F30 (u8)
const OFF_HORSE_AGE        = 0x011f32; // $7F:1F32 (u8, >= 0x15 grown)
const OFF_HEN_EGGS         = 0x011f45; // $7F:1F45 (u16)
const OFF_DOG_HUGS         = 0x011f52; // $7F:1F52 (u16)
const OFF_FLAGS_68         = 0x011f68; // $7F:1F68 (0x0080 dog, 0x0100 horse)

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

function toolExtra(wram, id) {
  if (id === 0x10) return `${wram[OFF_WATER_LEVEL]}/20`;
  if (id === 0x0c) return `x${wram[OFF_SEEDS_GRASS]}`;
  if (id === 0x05) return `x${wram[OFF_SEEDS_CORN]}`;
  if (id === 0x06) return `x${wram[OFF_SEEDS_TOMATO]}`;
  if (id === 0x07) return `x${wram[OFF_SEEDS_POTATO]}`;
  if (id === 0x08) return `x${wram[OFF_SEEDS_TURNIP]}`;
  if (id === 0x19) return `x${wram[OFF_FEED_CHICK]}`;
  if (id === 0x1a) return `x${wram[OFF_FEED_COW]}`;
  return '';
}

export function computeFarmOverview(wram, romUi) {
  if (!wram) return null;

  const equippedId = wram[OFF_TOOL_SELECTED];
  const backpackId = wram[OFF_TOOL_BACKPACK];

  // 1. Owned Tools & Gear (read-only; go to shed to equip)
  const ownedTools = [];
  for (let id = 1; id <= 0x1a; id++) {
    const row = Math.floor((id - 1) / 8);
    const mask = 1 << ((id - 1) % 8);
    const inShed = (wram[OFF_SHED_BASE + row] & mask) !== 0;
    const isEquipped = id === equippedId;
    const isBackpack = id === backpackId;
    if (!inShed && !isEquipped && !isBackpack) continue;

    ownedTools.push({
      id,
      name: TOOL_NAMES[id] ?? `Tool #${id}`,
      location: isEquipped ? 'equipped' : isBackpack ? 'backpack' : 'shed',
      detail: toolExtra(wram, id),
    });
  }

  // Sort: Equipped first, then Backpack, then Shed
  const locOrder = { equipped: 0, backpack: 1, shed: 2 };
  ownedTools.sort((a, b) => locOrder[a.location] - locOrder[b.location] || a.id - b.id);

  // 2. Farm Supplies
  const supplies = {
    wood: u16(wram, OFF_STORED_WOOD),
    lumberNeeded: u16(wram, OFF_LUMBER_NEEDED),
    fodder: u16(wram, OFF_STORED_GRASS),
    plantedGrass: u16(wram, OFF_PLANTED_GRASS),
    grownGrass: u16(wram, OFF_GROWN_GRASS),
    cowCount: wram[OFF_COW_N],
    chickenCount: wram[OFF_CHICKEN_N],
  };

  // 3. Cows (12 slots @ $7E:C1C6, 16B each)
  const cowTroughs = u16(wram, OFF_COW_TROUGHS);
  const cows = [];
  for (let i = 0; i < 12; i++) {
    const off = OFF_COW_ARRAY + i * 16;
    const st = wram[off];
    if ((st & 0x01) === 0) continue;

    const daily = wram[off + 1];
    const mapId = wram[off + 2];
    const happiness = wram[off + 4];
    const rawName = romUi?.decodeRomName(wram.subarray(off + 12, off + 16)) || '';
    const isAdult = (st & 0x08) !== 0;
    const isCalf = (st & 0x04) !== 0;
    const stage = isAdult ? 'Adult' : isCalf ? 'Calf' : 'Newborn';
    const milkTier = !isAdult ? '—' : happiness < 0x60 ? 'S' : happiness < 0xc0 ? 'M' : 'L';
    const statuses = [];
    if (st & 0x40) statuses.push('Pregnant');
    if (st & 0x20) statuses.push('Sick');
    if (st & 0x10) statuses.push('Cranky');

    cows.push({
      slot: i + 1,
      name: rawName || `Cow #${i + 1}`,
      stage,
      isAdult,
      happiness,
      hearts: Math.round((happiness * 10) / 255),
      milkTier,
      mapName: getMapName(mapId),
      statuses,
      fed: ((cowTroughs >> i) & 1) !== 0,
      brushed: (daily & 0x01) !== 0,
      milked: (daily & 0x02) !== 0,
      talked: (daily & 0x04) !== 0,
    });
  }

  // 4. Chickens (12 slots @ $7E:C286, 8B each)
  const chickensFedCount = wram[OFF_CHICKENS_FED];
  const henEggsMask = u16(wram, OFF_HEN_EGGS);
  const chickens = [];
  let coopAdultSeen = 0;
  for (let i = 0; i < 12; i++) {
    const off = OFF_CHICKEN_ARRAY + i * 8;
    const st = wram[off];
    if ((st & 0x01) === 0) continue;

    const mapId = wram[off + 1];
    const isAdult = (st & 0x08) !== 0;
    const isChick = (st & 0x04) !== 0;
    const stage = isAdult ? 'Hen' : isChick ? 'Chick' : 'Egg';
    let fed = false;
    if (isAdult && mapId === 0x28) {
      fed = coopAdultSeen < chickensFedCount;
      coopAdultSeen++;
    }
    const hungry = (st & 0x10) !== 0;
    const hasEgg = ((henEggsMask >> i) & 1) !== 0;

    chickens.push({
      slot: i + 1,
      name: stage === 'Egg' ? `Egg #${i + 1}` : `${stage} #${i + 1}`,
      stage,
      isAdult,
      mapName: getMapName(mapId),
      fed,
      hungry,
      hasEgg,
    });
  }

  // 5. Pets (Dog & Horse)
  const f68 = u16(wram, OFF_FLAGS_68);
  const hasDog = (f68 & 0x0080) !== 0;
  const hasHorse = (f68 & 0x0100) !== 0;
  const dogName = romUi?.decodeRomName(wram.subarray(OFF_DOG_NAME_SHORT, OFF_DOG_NAME_SHORT + 4)) || 'Dog';
  const horseName = romUi?.decodeRomName(wram.subarray(OFF_HORSE_NAME_SHORT, OFF_HORSE_NAME_SHORT + 4)) || 'Horse';
  const horseAge = wram[OFF_HORSE_AGE];

  const pets = {
    dog: hasDog
      ? {
          name: dogName,
          hugs: u16(wram, OFF_DOG_HUGS),
          location: getMapName(wram[OFF_DOG_MAP]),
        }
      : null,
    horse: hasHorse
      ? {
          name: horseName,
          ageDays: horseAge,
          grown: horseAge >= 0x15,
        }
      : null,
  };

  return { ownedTools, supplies, cows, chickens, pets };
}
