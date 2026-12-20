// Spoiler-Free Journal & Guidelines Engine for Harvest Moon (USA).
// Organizes entries into 4 cozy buckets:
//   - 'now'         (Right Now — active factual guidelines, with checklists where helpful)
//   - 'upcoming'    (Coming Up — time-aware festivals & season changes)
//   - 'curiosities' (Curiosities — zero-spoiler discoveries, opt-in Show Hint)
//   - 'past'        (Past Notes — brief past-tense diary memories)
//
// Evaluates directly against live SNES WRAM ($7E:0000-$7F:FFFF) with discovery
// and hint-toggle state persisted per-browser in localStorage.

const STORAGE_KEY = 'hm_snes_journal_v2';
const LEGACY_STORAGE_KEY = 'hm_snes_tasks_v1';

// WRAM offsets (0-based into 128 KB WRAM buffer)
const OFF_MAP_ID        = 0x000022; // $7E:0022
const OFF_PLAYER_ACTION = 0x0000d4; // $7E:00D4 (16b)
const OFF_PLAYER_X      = 0x0000d6; // $7E:00D6 (16b)
const OFF_PLAYER_Y      = 0x0000d8; // $7E:00D8 (16b)
const OFF_JOY1_CUR      = 0x000124; // $7E:0124 (16b) A=0x0080, Y=0x4000
const OFF_JOY1_NEW      = 0x000128; // $7E:0128 (16b) A=0x0080, Y=0x4000
const OFF_MAP_WIDTH     = 0x000181; // $7E:0181 (1=16, 2=32, else 64 tiles wide)
const OFF_TEXT_NUMBER   = 0x000183; // $7E:0183 (16b, non-zero when dialogue text is active)
const OFF_INPUT_STATE   = 0x00019a; // $7E:019A (8b, 4 = menu/dialogue)
const OFF_TOOL_SELECTED = 0x000921; // $7E:0921
const OFF_TOOL_BACKPACK = 0x000923; // $7E:0923
const OFF_SEEDS_START   = 0x000927; // $7E:0927..092B (grass, corn, tomato, potato, turnip)
const OFF_GROWN_GRASS   = 0x00092e; // $7E:092E (16b)
const OFF_TILE_FRONT_X  = 0x000985; // $7E:0985 (16b)
const OFF_TILE_FRONT_Y  = 0x000987; // $7E:0987 (16b)
const OFF_MAP_TILES     = 0x0009b6; // $7E:09B6 (current map 16x16 tile types)

const OFF_SHED_ROW1     = 0x011f00; // $7F:1F00
const OFF_SHED_ROW3     = 0x011f02; // $7F:1F02 (gold tools: 01 sickle, 02 hoe, 04 hammer, 08 axe)
const OFF_MONEY_BASE    = 0x011f04; // $7F:1F04 (24b, x10G)
const OFF_SHIP_PENDING  = 0x011f07; // $7F:1F07 (24b)
const OFF_COW_N         = 0x011f0a; // $7F:1F0A (u8)
const OFF_CHICKEN_N     = 0x011f0b; // $7F:1F0B (u8)
const OFF_STORED_WOOD   = 0x011f0c; // $7F:1F0C (16b)
const OFF_STORED_GRASS  = 0x011f10; // $7F:1F10 (16b)
const OFF_YEAR          = 0x011f18; // $7F:1F18 (u8, 0 = Year 1)
const OFF_SEASON        = 0x011f19; // $7F:1F19 (u8, 0=Spring..3=Winter)
const OFF_DAY           = 0x011f1b; // $7F:1F1B (u8, 1..30)
const OFF_PLANTED_GRASS = 0x011f29; // $7F:1F29 (16b)
const OFF_SHIP_CORN     = 0x011f4a; // $7F:1F4A (16b)
const OFF_SHIP_TOMATO   = 0x011f4c; // $7F:1F4C (16b)
const OFF_SHIP_TURNIP   = 0x011f4e; // $7F:1F4E (16b)
const OFF_SHIP_POTATO   = 0x011f50; // $7F:1F50 (16b)
const OFF_FLAGS_5C      = 0x011f5c; // $7F:1F5C (16b, 0x0080 = daily statue check)
const OFF_FLAGS_64      = 0x011f64; // $7F:1F64 (16b, 0x0001 sum storm, 0x0002 win storm, 0x0040 ext1, 0x0080 ext2, 0x0200 statue berry)
const OFF_FLAGS_66      = 0x011f66; // $7F:1F66 (16b, 0x0080 building)
const OFF_FLAGS_68      = 0x011f68; // $7F:1F68 (16b, 0x0001 intro done, 0x0100 horse, 0x8000 gold hammer)
const OFF_FLAGS_6A      = 0x011f6a; // $7F:1F6A (16b, 0x0040 cave berry, 0x0080 gold hoe)
const OFF_FLAGS_74      = 0x011f74; // $7F:1F74 (16b, bits 0..5 = day 1 townsfolk met)

const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

export const JOURNAL_BUCKETS = [
  { id: 'now', label: 'Active' },
  { id: 'upcoming', label: 'Coming Up' },
  { id: 'curiosities', label: 'Curiosities' },
  { id: 'past', label: 'Past Notes' },
];

const UPCOMING_FESTIVALS = [
  { season: 0, day: 1,  minYear: 1, title: "New Year's Festival", place: 'Mountain Summit', note: 'The village gathers on the Mountain Summit to welcome the new year.' },
  { season: 0, day: 23, minYear: 0, title: 'Flower Festival',     place: 'Town Square',     note: 'Celebrate spring with music, dancing, and a special stall in Town Square.' },
  { season: 1, day: 30, minYear: 2, maxYear: 2, title: 'Ranch Evaluation', place: 'Farm', note: 'Your parents return at the end of Summer to see how the ranch turned out.' },
  { season: 2, day: 12, minYear: 0, title: 'Harvest Festival',    place: 'Town Square',     note: 'Bring something edible to add to the town stew in Town Square.' },
  { season: 2, day: 20, minYear: 0, title: 'Egg Festival',        place: 'Town Square',     note: 'Town Square hosts the annual seasonal egg hunt.' },
  { season: 3, day: 10, minYear: 0, title: 'Thanksgiving',        place: 'Farm / Town',     note: 'A warm winter day for sharing treats with close friends.' },
  { season: 3, day: 24, minYear: 0, title: 'Starry Night',        place: 'Around Town',     note: 'A quiet winter evening under the stars with someone special.' },
];

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

function u24(wram, off) {
  return wram[off] | (wram[off + 1] << 8) | (wram[off + 2] << 16);
}

function getMapStride(wram) {
  const wc = wram[OFF_MAP_WIDTH];
  return wc === 1 ? 16 : wc === 2 ? 32 : 64;
}

function getTileAt(wram, tx, ty) {
  const stride = getMapStride(wram);
  if (tx < 0 || ty < 0 || tx >= stride || ty >= 64) return 0;
  return wram[OFF_MAP_TILES + ty * stride + tx];
}

function isNearTile(wram, tileType) {
  const ftx = u16(wram, OFF_TILE_FRONT_X) >> 4;
  const fty = u16(wram, OFF_TILE_FRONT_Y) >> 4;
  if (getTileAt(wram, ftx, fty) === tileType) return true;

  const ptx = u16(wram, OFF_PLAYER_X) >> 4;
  const pty = u16(wram, OFF_PLAYER_Y) >> 4;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (getTileAt(wram, ptx + dx, pty + dy) === tileType) return true;
    }
  }
  return false;
}

function isInteracting(wram) {
  const action = u16(wram, OFF_PLAYER_ACTION);
  const inputState = wram[OFF_INPUT_STATE];
  const textNum = u16(wram, OFF_TEXT_NUMBER);
  const joyCur = u16(wram, OFF_JOY1_CUR);
  const joyNew = u16(wram, OFF_JOY1_NEW);
  return (
    inputState === 4 ||
    textNum > 0 ||
    action === 0x0a ||
    action === 0x1c ||
    ((joyCur | joyNew) & 0x4080) !== 0
  );
}

function isInGameplay(wram) {
  return wram[OFF_MAP_ID] <= 0x3a;
}

function totalCropsShipped(wram) {
  return (
    u16(wram, OFF_SHIP_CORN) +
    u16(wram, OFF_SHIP_TOMATO) +
    u16(wram, OFF_SHIP_TURNIP) +
    u16(wram, OFF_SHIP_POTATO)
  );
}

function hasToolInHandOrBag(wram, toolId) {
  return wram[OFF_TOOL_SELECTED] === toolId || wram[OFF_TOOL_BACKPACK] === toolId;
}

function getAbsoluteDay(year, season, day) {
  return year * 120 + season * 30 + (day - 1);
}

/**
 * Declarative Journal catalog.
 *   kind: 'guideline' (checklist / 'now' -> 'past') or 'curiosity' (zero-spoiler / 'curiosities' -> 'past')
 */
export const JOURNAL_DEFINITIONS = [
  // ── Guidelines ('now' -> 'past') ──────────────────────────────────────────
  {
    id: 'meet_townsfolk',
    kind: 'guideline',
    title: 'Welcome to Town',
    location: 'Town',
    description:
      'Before heading to the farm, introduce yourself to the townsfolk around the village, then return to the Shipper waiting by his truck.',
    pastNote:
      'Introduced myself to everyone in town and caught a ride to the ranch with the Shipper.',
    checkDiscovery(wram) {
      return isInGameplay(wram);
    },
    evaluate(wram) {
      const introFinished = (u16(wram, OFF_FLAGS_68) & 0x0001) !== 0;
      const f74 = u16(wram, OFF_FLAGS_74);

      const steps = [
        { id: 'ann',       label: 'Meet Ann (Outside Tool Shop)',            done: introFinished || (f74 & 0x01) !== 0 },
        { id: 'eve',       label: 'Meet Eve (Outside the Bar)',              done: introFinished || (f74 & 0x02) !== 0 },
        { id: 'nina',      label: 'Meet Nina (Flower Shop)',                 done: introFinished || (f74 & 0x04) !== 0 },
        { id: 'florist',   label: 'Meet the Florist (Flower Shop)',          done: introFinished || (f74 & 0x08) !== 0 },
        { id: 'livestock', label: 'Meet the Livestock Dealer (Animal Shop)', done: introFinished || (f74 & 0x10) !== 0 },
        { id: 'maria',     label: 'Meet Maria (Church)',                     done: introFinished || (f74 & 0x20) !== 0 },
      ];

      const allMet = steps.every((s) => s.done);
      let status = 'open';
      let noteBanner = '';
      if (introFinished) {
        status = 'resolved';
      } else if (allMet) {
        status = 'ready';
        noteBanner = 'Everyone met! Return to the Shipper by his truck to head to the farm.';
      }
      return { status, noteBanner, steps };
    },
  },

  {
    id: 'first_harvest',
    kind: 'guideline',
    title: 'Starting the Ranch',
    location: 'Farm',
    description:
      'Get the basics running: grab a tool from the shed, pick up some seeds in Town, and ship your first crop.',
    pastNote:
      'Shipped my very first homegrown harvest from the ranch.',
    checkDiscovery(wram) {
      return isInGameplay(wram) && (u16(wram, OFF_FLAGS_68) & 0x0001) !== 0;
    },
    evaluate(wram) {
      const hasShipped = totalCropsShipped(wram) > 0 || u24(wram, OFF_SHIP_PENDING) > 0;
      const hasTool = hasShipped || wram[OFF_TOOL_SELECTED] !== 0 || wram[OFF_TOOL_BACKPACK] !== 0;

      let seedCount = 0;
      for (let i = 0; i < 5; i++) seedCount += wram[OFF_SEEDS_START + i];
      const hasSeeds = hasShipped || seedCount > 0 || (wram[OFF_SHED_ROW1] & 0xf0) !== 0;

      const steps = [
        { id: 'tool',  label: 'Grab a tool from the Tool Shed', done: hasTool },
        { id: 'seeds', label: 'Pick up crop seeds in Town',     done: hasSeeds },
        { id: 'ship',  label: 'Ship your first crop',           done: hasShipped },
      ];

      return {
        status: hasShipped ? 'resolved' : 'open',
        noteBanner: '',
        steps,
      };
    },
  },

  {
    id: 'pasture_prep',
    kind: 'guideline',
    title: 'Preparing a Pasture',
    location: 'Farm',
    description:
      'The Animal Shop will want to see feed ready before selling livestock. Planting grass early gives you a head start.',
    pastNote:
      'Started a pasture and welcomed the first animals onto the ranch.',
    checkDiscovery(wram) {
      return isInGameplay(wram) && (u16(wram, OFF_FLAGS_68) & 0x0001) !== 0;
    },
    evaluate(wram) {
      const planted = u16(wram, OFF_PLANTED_GRASS);
      const grown = u16(wram, OFF_GROWN_GRASS);
      const fodder = u16(wram, OFF_STORED_GRASS);
      const grassSeeds = wram[OFF_SEEDS_START];
      const hasAnimals = wram[OFF_COW_N] > 0 || wram[OFF_CHICKEN_N] > 0;

      const hasStartedGrass = hasAnimals || planted > 0 || grown > 0 || fodder > 0 || grassSeeds > 0;
      const enoughFeed = hasAnimals || planted + grown >= 16 || fodder >= 16;

      const steps = [
        {
          id: 'plant',
          label: 'Acquire or plant Grass Seeds',
          done: hasStartedGrass,
        },
        {
          id: 'grow',
          label: 'Grow pasture or store fodder (16+)',
          progress: enoughFeed ? 'Ready' : `${Math.min(planted + grown + fodder, 16)}/16`,
          done: enoughFeed,
        },
        {
          id: 'animal',
          label: 'Welcome your first livestock',
          done: hasAnimals,
        },
      ];

      return {
        status: hasAnimals ? 'resolved' : 'open',
        noteBanner: enoughFeed && !hasAnimals ? 'Feed is ready — stop by the Animal Shop when you like.' : '',
        steps,
      };
    },
  },

  {
    id: 'expand_house',
    kind: 'guideline',
    title: 'Expand the Farmhouse',
    location: 'Mountain',
    description:
      'Store enough lumber and save up Gold to have the Carpenters enlarge your house.',
    pastNote:
      'Had the Carpenters finish the first farmhouse expansion.',
    checkDiscovery(wram) {
      return isInGameplay(wram) && (u16(wram, OFF_FLAGS_68) & 0x0001) !== 0;
    },
    evaluate(wram) {
      const expanded = (u16(wram, OFF_FLAGS_64) & 0x0040) !== 0 || (u16(wram, OFF_FLAGS_66) & 0x0080) !== 0;
      const wood = u16(wram, OFF_STORED_WOOD);
      const gold = u24(wram, OFF_MONEY_BASE) * 10;
      const hasWood = expanded || wood >= 250;
      const hasGold = expanded || gold >= 5000;

      const steps = [
        {
          id: 'wood',
          label: 'Store 250 Lumber',
          progress: expanded ? '250/250' : `${Math.min(wood, 250)}/250`,
          done: hasWood,
        },
        {
          id: 'gold',
          label: 'Save 5,000G',
          progress: expanded ? '5,000G' : `${Math.min(gold, 5000).toLocaleString()}/5,000G`,
          done: hasGold,
        },
        {
          id: 'build',
          label: 'Visit the Carpenters on the Mountain',
          done: expanded,
        },
      ];

      return {
        status: expanded ? 'resolved' : hasWood && hasGold ? 'ready' : 'open',
        noteBanner: !expanded && hasWood && hasGold ? 'Ready to build — visit the Carpenters on the Mountain.' : '',
        steps,
      };
    },
  },

  {
    id: 'expand_house_2',
    kind: 'guideline',
    title: 'Grand Homestead',
    location: 'Mountain',
    description:
      'With the first extension done, the Carpenters can build an even larger farmhouse if you save up the materials.',
    pastNote:
      'Upgraded the farmhouse to its full size with help from the Carpenters.',
    checkDiscovery(wram) {
      return isInGameplay(wram) && (u16(wram, OFF_FLAGS_64) & 0x0040) !== 0;
    },
    evaluate(wram) {
      const expanded2 = (u16(wram, OFF_FLAGS_64) & 0x0080) !== 0;
      const wood = u16(wram, OFF_STORED_WOOD);
      const gold = u24(wram, OFF_MONEY_BASE) * 10;
      const hasWood = expanded2 || wood >= 750;
      const hasGold = expanded2 || gold >= 10000;

      const steps = [
        {
          id: 'wood',
          label: 'Store 750 Lumber',
          progress: expanded2 ? '750/750' : `${Math.min(wood, 750)}/750`,
          done: hasWood,
        },
        {
          id: 'gold',
          label: 'Save 10,000G',
          progress: expanded2 ? '10,000G' : `${Math.min(gold, 10000).toLocaleString()}/10,000G`,
          done: hasGold,
        },
        {
          id: 'build',
          label: 'Commission the 2nd Extension',
          done: expanded2,
        },
      ];

      return {
        status: expanded2 ? 'resolved' : hasWood && hasGold ? 'ready' : 'open',
        noteBanner: !expanded2 && hasWood && hasGold ? 'Ready to build — visit the Carpenters on the Mountain.' : '',
        steps,
      };
    },
  },

  // ── Curiosities (Zero-spoiler discoveries, opt-in Show Hint) ──────────────
  {
    id: 'strange_statue',
    kind: 'curiosity',
    title: 'Crossroads Statue',
    location: 'Crossroads',
    description:
      'Noticed an unusual statue by the road. Nothing happened when I checked it.',
    hint:
      'Try visiting again on a different day with something sturdy in hand.',
    pastNote:
      'Looked closer at the statue along the Crossroads and uncovered what it was hiding.',
    checkDiscovery(wram) {
      const f64 = u16(wram, OFF_FLAGS_64);
      const f5c = u16(wram, OFF_FLAGS_5C);
      if ((f64 & 0x0200) !== 0 || (f5c & 0x0080) !== 0) return true;

      const mapId = wram[OFF_MAP_ID];
      if (mapId >= 0x0c && mapId <= 0x0f && isNearTile(wram, 0xf8) && isInteracting(wram)) {
        return true;
      }
      return false;
    },
    evaluate(wram) {
      const solved = (u16(wram, OFF_FLAGS_64) & 0x0200) !== 0;
      const checkedToday = (u16(wram, OFF_FLAGS_5C) & 0x0080) !== 0;
      return {
        status: solved ? 'resolved' : 'unresolved',
        noteBanner: !solved && checkedToday ? 'Already tried today — worth checking back another day.' : '',
        steps: [],
      };
    },
  },

  {
    id: 'tree_hole',
    kind: 'curiosity',
    title: 'Midnight Rumble',
    location: 'Farm',
    description:
      'A loud tremor shook the farm overnight. Something around the grounds may have changed.',
    hint:
      'Take a close look around the trees on your ranch for a new opening.',
    pastNote:
      'Found what the summer storm opened up on the farm and came back with an upgraded sickle.',
    checkDiscovery(wram) {
      const stormSeen = (u16(wram, OFF_FLAGS_64) & 0x0001) !== 0;
      const hasGolden = (wram[OFF_SHED_ROW3] & 0x01) !== 0 || hasToolInHandOrBag(wram, 0x11);
      return isInGameplay(wram) && (stormSeen || hasGolden);
    },
    evaluate(wram) {
      const hasGolden = (wram[OFF_SHED_ROW3] & 0x01) !== 0 || hasToolInHandOrBag(wram, 0x11);
      return {
        status: hasGolden ? 'resolved' : 'unresolved',
        noteBanner: '',
        steps: [],
      };
    },
  },

  {
    id: 'wild_colt',
    kind: 'curiosity',
    title: 'Wandering Colt',
    location: 'Crossroads',
    description:
      'Spotted a stray colt near the Crossroads.',
    hint:
      'Visit gently and spend a little time earning its trust.',
    pastNote:
      'Befriended the wandering colt from the Crossroads and brought it home to the ranch.',
    checkDiscovery(wram) {
      const hasHorse = (u16(wram, OFF_FLAGS_68) & 0x0100) !== 0;
      if (hasHorse) return true;
      const mapId = wram[OFF_MAP_ID];
      const isWinterY1 = wram[OFF_YEAR] === 0 && wram[OFF_SEASON] === 3;
      return isWinterY1 && mapId >= 0x0c && mapId <= 0x0f;
    },
    evaluate(wram) {
      const hasHorse = (u16(wram, OFF_FLAGS_68) & 0x0100) !== 0;
      return {
        status: hasHorse ? 'resolved' : 'unresolved',
        noteBanner: '',
        steps: [],
      };
    },
  },

  {
    id: 'winter_quake',
    kind: 'curiosity',
    title: 'Winter Tremor',
    location: 'Mountain',
    description:
      'A heavy quake rattled the valley last night. The mountain may look a little different now.',
    hint:
      'Check the northwest path near the mountain pond with a woodcutting tool.',
    pastNote:
      'Explored the path opened by the winter quake and earned a blessing from the mountain pond.',
    checkDiscovery(wram) {
      const quakeSeen = (u16(wram, OFF_FLAGS_64) & 0x0002) !== 0;
      const hasGolden = (wram[OFF_SHED_ROW3] & 0x08) !== 0 || hasToolInHandOrBag(wram, 0x14);
      return isInGameplay(wram) && (quakeSeen || hasGolden);
    },
    evaluate(wram) {
      const hasGolden = (wram[OFF_SHED_ROW3] & 0x08) !== 0 || hasToolInHandOrBag(wram, 0x14);
      return {
        status: hasGolden ? 'resolved' : 'unresolved',
        noteBanner: '',
        steps: [],
      };
    },
  },

  {
    id: 'mountain_cave',
    kind: 'curiosity',
    title: 'Quiet Cavern',
    location: 'Mountain',
    description:
      'Discovered a dim cavern tucked beneath the mountain.',
    hint:
      'Try inspecting the cavern floor with a digging tool.',
    pastNote:
      'Unearthed something hidden inside the mountain cavern.',
    checkDiscovery(wram) {
      const found = (u16(wram, OFF_FLAGS_6A) & 0x0040) !== 0;
      return found || wram[OFF_MAP_ID] === 0x29;
    },
    evaluate(wram) {
      const found = (u16(wram, OFF_FLAGS_6A) & 0x0040) !== 0;
      return {
        status: found ? 'resolved' : 'unresolved',
        noteBanner: '',
        steps: [],
      };
    },
  },

  {
    id: 'hungry_visitor',
    kind: 'curiosity',
    title: 'Forest Visitor',
    location: 'Farm',
    description:
      'Crossed paths with a very grateful helper from the mountain.',
    hint: '',
    pastNote:
      'Helped a hungry visitor from the mountain and found an upgraded hoe waiting in the shed.',
    checkDiscovery(wram) {
      const done = (u16(wram, OFF_FLAGS_6A) & 0x0080) !== 0 || (wram[OFF_SHED_ROW3] & 0x02) !== 0;
      return done;
    },
    evaluate() {
      return { status: 'resolved', noteBanner: '', steps: [] };
    },
  },

  {
    id: 'carpenters_favor',
    kind: 'curiosity',
    title: "Carpenter's Request",
    location: 'Farm',
    description:
      'Lent a hand to one of the mountain carpenters.',
    hint: '',
    pastNote:
      'Helped out a carpenter with a borrowed hammer and received a golden upgrade in return.',
    checkDiscovery(wram) {
      const done = (u16(wram, OFF_FLAGS_68) & 0x8000) !== 0 || (wram[OFF_SHED_ROW3] & 0x04) !== 0;
      return done;
    },
    evaluate() {
      return { status: 'resolved', noteBanner: '', steps: [] };
    },
  },
];

function buildUpcomingEntries(wram) {
  const year = wram[OFF_YEAR];
  const season = wram[OFF_SEASON];
  const day = wram[OFF_DAY];
  if (day < 1 || day > 30 || season > 3) return [];

  const todayAbs = getAbsoluteDay(year, season, day);
  const items = [];

  for (const fest of UPCOMING_FESTIVALS) {
    // Check current year & next year (for Spring 1 New Year's at end of Winter)
    for (const checkY of [year, year + 1]) {
      if (checkY < fest.minYear) continue;
      if (fest.maxYear !== undefined && checkY > fest.maxYear) continue;
      const diff = getAbsoluteDay(checkY, fest.season, fest.day) - todayAbs;
      if (diff >= 0 && diff <= 7) {
        const when = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : `In ${diff} days`;
        items.push({
          id: `upcoming_${fest.season}_${fest.day}_${checkY}`,
          kind: 'upcoming',
          bucket: 'upcoming',
          title: fest.title,
          location: fest.place,
          description: fest.note,
          hint: '',
          status: diff === 0 ? 'ready' : 'open',
          badgeText: when,
          noteBanner: diff === 0 ? `Happening today — head to ${fest.place}!` : `${SEASON_NAMES[fest.season]} ${fest.day} · ${when}`,
          steps: [],
        });
      }
    }
  }

  // Season ending reminder in last 5 days of a season
  if (day >= 26) {
    const nextSeason = SEASON_NAMES[(season + 1) % 4];
    const daysLeft = 30 - day + 1;
    items.push({
      id: `upcoming_season_${year}_${season}`,
      kind: 'upcoming',
      bucket: 'upcoming',
      title: `${nextSeason} Approaches`,
      location: 'Farm',
      description:
        season === 0
          ? 'Spring crops wilt once Summer arrives. Plan your final harvests and pick up Summer seeds when ready.'
          : season === 1
            ? 'Summer crops end with the season. Gather supplies and plan for Autumn foraging and livestock.'
            : season === 2
              ? 'Snow is right around the corner. Make sure animals have plenty of fodder stored for Winter.'
              : 'Winter is almost over — Spring seeds and fresh planting days are just ahead.',
      hint: '',
      status: 'open',
      badgeText: `${daysLeft}d left`,
      noteBanner: `${SEASON_NAMES[season]} ends after Day 30 (${daysLeft} day${daysLeft === 1 ? '' : 's'} left).`,
      steps: [],
    });
  }

  return items;
}

export class TaskTracker {
  constructor() {
    this.persisted = this.loadPersisted();
    this.lastStatuses = new Map();
    this.hasUnreadAlert = false;
    this.initialized = false;
  }

  loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          discovered: parsed.discovered || {},
          hintsShown: parsed.hintsShown || {},
          statueCheckedDay: parsed.statueCheckedDay || '',
        };
      }
      // Migrate legacy discovery flags seamlessly
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        return {
          discovered: parsed.discovered || {},
          hintsShown: {},
          statueCheckedDay: '',
        };
      }
    } catch {
      // Ignore storage errors
    }
    return { discovered: {}, hintsShown: {}, statueCheckedDay: '' };
  }

  savePersisted() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.persisted));
    } catch {
      // Ignore quota errors
    }
  }

  isHintShown(entryId) {
    return Boolean(this.persisted.hintsShown[entryId]);
  }

  toggleHint(entryId) {
    if (this.persisted.hintsShown[entryId]) {
      delete this.persisted.hintsShown[entryId];
    } else {
      this.persisted.hintsShown[entryId] = true;
    }
    this.savePersisted();
    return Boolean(this.persisted.hintsShown[entryId]);
  }

  clearUnread() {
    this.hasUnreadAlert = false;
  }

  /**
   * Evaluates all Journal entries against live WRAM.
   * Returns { entries, tasks, notifications } (tasks kept as alias for convenience).
   */
  update(wram) {
    const notifications = [];
    const entries = [];

    if (!wram) {
      return { entries, tasks: entries, notifications };
    }

    let persistedDirty = false;
    const dayKey = `Y${wram[OFF_YEAR]}-S${wram[OFF_SEASON]}-D${wram[OFF_DAY]}`;

    for (const def of JOURNAL_DEFINITIONS) {
      const wasDiscovered = Boolean(this.persisted.discovered[def.id]);
      const isDiscovered = wasDiscovered || def.checkDiscovery(wram, this.persisted);
      if (!isDiscovered) continue;

      if (!wasDiscovered) {
        this.persisted.discovered[def.id] = Date.now();
        persistedDirty = true;
      }

      const evalRes = def.evaluate(wram, this.persisted);
      const isResolved = evalRes.status === 'resolved';
      const bucket = isResolved ? 'past' : def.kind === 'curiosity' ? 'curiosities' : 'now';

      let badgeText = '';
      if (isResolved) badgeText = 'Done';
      else if (evalRes.status === 'ready') badgeText = 'Ready';
      else if (evalRes.status === 'unresolved') badgeText = 'Unresolved';
      else badgeText = 'Open';

      const entryView = {
        id: def.id,
        kind: def.kind,
        bucket,
        title: def.title,
        location: def.location,
        description: isResolved && def.pastNote ? def.pastNote : def.description,
        hint: !isResolved && def.hint ? def.hint : '',
        hintShown: Boolean(this.persisted.hintsShown[def.id]),
        status: evalRes.status,
        badgeText,
        noteBanner: evalRes.noteBanner || '',
        steps: evalRes.steps || [],
      };
      entries.push(entryView);

      const prevStatus = this.lastStatuses.get(def.id);
      if (this.initialized) {
        if (!prevStatus && !isResolved) {
          const text = def.kind === 'curiosity'
            ? `New Curiosity: ${def.title}`
            : `Journal Updated: ${def.title}`;
          notifications.push({ kind: 'new', title: def.title, text });
          this.hasUnreadAlert = true;
        } else if (prevStatus === 'open' && evalRes.status === 'ready') {
          notifications.push({ kind: 'ready', title: def.title, text: `Journal Ready: ${def.title}` });
          this.hasUnreadAlert = true;
        } else if (prevStatus && prevStatus !== 'resolved' && isResolved) {
          notifications.push({
            kind: 'done',
            title: def.title,
            text: def.kind === 'curiosity' ? `Resolved: ${def.title}!` : `Logged: ${def.title}`,
          });
        } else if (
          def.id === 'strange_statue' &&
          !isResolved &&
          (u16(wram, OFF_FLAGS_5C) & 0x0080) !== 0 &&
          this.persisted.statueCheckedDay !== dayKey
        ) {
          this.persisted.statueCheckedDay = dayKey;
          persistedDirty = true;
          notifications.push({
            kind: 'update',
            title: def.title,
            text: 'Journal: Crossroads Statue noted for today',
          });
          this.hasUnreadAlert = true;
        }
      }
      this.lastStatuses.set(def.id, evalRes.status);
    }

    // Dynamic calendar-driven 'Coming Up' entries (no discovery persistence needed)
    if (isInGameplay(wram)) {
      const upcoming = buildUpcomingEntries(wram);
      entries.push(...upcoming);
    }

    if (persistedDirty) this.savePersisted();
    if (!this.initialized && isInGameplay(wram)) {
      this.initialized = true;
    }

    return { entries, tasks: entries, notifications };
  }
}
