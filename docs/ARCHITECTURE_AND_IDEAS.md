# Harvest Moon (SNES) Web Edition — Architecture & Modding Notes

Reference document for our technical decisions, hosting architecture, asset extraction strategy, and future options for extending **Harvest Moon (USA, SNES)** at `https://farm.coniferstudios.com`.

---

## 1. Current Architecture (Option 1A: Browser Emulator + Hybrid Web Modding)

* **Hosting & Domain:** Private AWS S3 bucket (`site/` only) fronted by **CloudFront** (Origin Access Control + CloudFront Function Basic Auth for private beta, toggleable to public via `aws/set-access.ps1`) on **`farm.coniferstudios.com`** via Route 53 Alias records. Keeps `www.coniferstudios.com` completely untouched and stays inside CloudFront's Always-Free tier (1 TB/month, 10M requests/month, 2M function runs/month).
* **Self-Hosted Core:** `site/vendor/` bundles `nostalgist.js` (`v0.23.0`) and `snes9x_libretro.{js,wasm}` (`v1.22.2`) directly on our domain with zero third-party CDN dependencies.
* **Legal "Bring Your Own ROM" Loader:** No copyrighted `.bin`/`.sfc` ROMs are committed to Git or uploaded to S3. Visitors drop their own US ROM once (`MD5: c9bf36a816b6d54aed79d43a6c45111a`, auto-stripping 512-byte `.smc` copier headers), and the app caches it permanently in their browser's `IndexedDB`.
* **Live Memory Bridge (`site/memory-map.js`):** Reads (and can write) the full 128 KB SNES Work RAM (`$7E:0000–$7F:FFFF`) directly from `Module.HEAPU8` using verified `HM-Decomp` addresses (Gold, Stamina, Fatigue, Calendar/Clock, Bachelorette Affection, Crops Shipped, Tools, Livestock, and the 4,096-tile farm grid at `$7EA4E6`).

### Using Original SNES Pop-Up Windows, Icons & Font (Zero Copyrighted Hosting)
Because the player's own verified US ROM bytes are already loaded in browser memory after they drop their ROM:
1. A lightweight runtime JavaScript tile decoder extracts the **original SNES bitmap font glyphs, 9-slice pop-up dialogue/menu window borders, cursor arrows, and item/crop icons** straight out of the player's own ROM bytes on boot.
2. Those decoded pixels render onto offscreen `<canvas>` surfaces / CSS `border-image` data URLs with crisp nearest-neighbor (`image-rendering: pixelated`) scaling.
3. Every custom UI screen (**ESC Options Menu**, **Keybind Remapper**, **Collection Almanac**, **Live Stats HUD**, **Save Slots**, **Achievements**, and even custom **Hybrid Web Vendors**) uses authentic 1997 Harvest Moon window frames, palettes, and typography—while `site/` on S3 remains 100% free of Nintendo/Natsume assets.

### What Can Be Added Right Now in JavaScript (Hybrid Web Modding)
* **Custom UI & Trackers:** ESC Options menu, Keyboard/Controller Keybind Remapper, Collection Almanac (crop grow/regrow times, buy/sell prices, profit/day + live Total Shipped), Live Stats HUD (Stamina, Fatigue, Happiness, Affection, Tomorrow's Weather), Multi-Slot Save Anytime (`IndexedDB` + `.state` export/import), and Retro-style Achievements with toast popups.
* **Hybrid Vendors & Virtual Tools:** Because JS can read player coordinates/calendar and write WRAM, we can add new web-UI vendors (e.g., a Traveling Merchant or Mail-Order Catalog that deducts Gold and grants seeds, wood, fodder, golden tools, Power Berries, or custom perks) and virtual tools (e.g., a Soil/Crop Growth Inspector reading `$7EA4E6` or a Quick-Tool Wheel).
* **Small ROM-Level Fixes:** If needed later, we can ship a clean `.bps` diff patch (containing zero copyrighted data) built with `asar` (`dzik87/HarvestMoonSNES`) and apply it in-memory to the player's ROM before booting (e.g., fixing the original 511-shipped Ranch Master overflow bug).

---

## 2. Future Option: Switching the Engine to C Code (`HarvestMoonSnesDecomp` → WebAssembly)

If we later decide to build **deep in-world content** that JavaScript + WRAM writes cannot cleanly fake—such as brand-new animated tools inside the SNES viewport, new crops with new soil growth sprites, new buildings/maps, or walking town NPCs—we have a viable upgrade path without abandoning `farm.coniferstudios.com`.

### Feasibility Summary (`RodoLy/HarvestMoonSnesDecomp`)
* **100% Decompiled to Modular C11:** All game routines are already rewritten and byte-verified in readable C files (`src/tools.c`, `src/toolused.c`, `src/farm.c`, `src/animals.c`, `src/people.c`, `src/shipping.c`, `src/events.c`, `src/menus.c`, `src/weather.c`), running natively with no 65816 CPU emulator.
* **Clean Dependencies:** Uses pure **C11 + SDL3** (which natively supports Emscripten/WebAssembly) plus built-in C SNES PPU/APU renderers (`native/chips`).
* **Drop-In Core Replacement:** Compiling it to `harvestmoon.js` + `harvestmoon.wasm` simply swaps out `snes9x_libretro.{js,wasm}` inside `site/vendor/`. Our AWS S3 + CloudFront setup, `farm.coniferstudios.com`, `IndexedDB` ROM loader, and ROM-extracted web UI stay intact.

### What the Switch Would Involve
1. **Initial WebAssembly Port (~1–3 days of engineering):**
   * Set up Emscripten (`emsdk`) + CMake build tooling (locally or via GitHub Actions).
   * Adapt `native/main.c` from a blocking desktop loop to Emscripten's browser frame loop (`emscripten_set_main_loop` / SDL3 callbacks).
   * Stub out desktop-only features (`winhttp` auto-updater in `update.c`, native desktop file dialogs in `launcher.c`) and wire virtual filesystem ROM loading + Emscripten `IDBFS` save persistence.
2. **Writing New Content in C (Ongoing):**
   * Editing rules, events, shipping logic, tool behavior, and custom menus in C is far faster and cleaner than 65816 assembly.
   * Adding brand-new in-world sprites/animations still requires authoring pixel art and either encoding SNES tiles/palettes or compositing custom SDL3 sprites over the PPU framebuffer.
3. **Open-Source License Review:** Before shipping a modified fork publicly on a commercial studio domain (`farm.coniferstudios.com`), review the `LICENSE` file of `RodoLy/HarvestMoonSnesDecomp` to ensure compliance with its attribution/copyleft terms.

### Recommended Strategy
Stay on **Option 1A (Snes9x Wasm + JS/WRAM)** while prototyping and shipping QoL features quickly (~3-second AWS deploys). Only invest in the **Option 1B (C → Wasm)** port if/when we hit a concrete gameplay feature that truly requires modifying the C game loop or adding native in-world sprites.

---

## 3. Feature Roadmap (Current Backlog)
- [x] Baseline self-hosted Snes9x Wasm runner + `IndexedDB` ROM cache + live WRAM bridge
- [x] Private S3 + CloudFront + Route 53 hosting at `https://farm.coniferstudios.com`
- [x] Full-viewport 4:3 scaling + W3C Gamepad support
- [x] Runtime ROM asset extractor (original SNES font & pop-up window frames) + `ESC` Options Menu + Keybind Remapper
- [x] Full-Screen Live Area Map (`M` hotkey) decoded from ROM LZSS tilesets + live WRAM BG1/CGRAM, with live Player/NPC/Animal pins & hover name tooltips
- [x] Tabbed Main Menu (`TAB` defaults to `Journal` on first open per session, remembers last chosen tab thereafter; `J` opens `Journal`, `C` opens `Player`, `ESC` opens `Settings`; tab order: `Journal`, `Townsfolk`, `Player`, `Calendar`, `Overview`, `Power Berries`, `Milestones`, `Almanac`, `Settings`, `Dev`)
- [x] Settings tab (Keybinds remapper, End-of-Day Summary toggle, **Sprint Mode** `Hold` / `Toggle`, **Tile Targeting Square** `On`/`Off` default `On`, Game Volume slider `0–100%`, **Mute Music** toggle via `$7E:0110 = 0xFF`, 3-Slot Quick Save manager with `F5` active-slot save, safe 2-click Load, **Export / Import `.state`**, no Quick Load hotkey, and **Data & Fresh Start** with 2-click **Reset Progress & Start New Game** + **Wipe All Data (+ ROM)**)
- [x] Non-canonical ROM warning screen (warns on region/hack/other-game MD5 mismatch with **Choose Another ROM** / **Launch Anyway**, plus inline warning on cached non-standard dumps)
- [x] Turnip pixel SVG favicon + `Dev` tab gated behind `?dev=1`
- [x] Compact New-Game / Title input hint overlay (`Start`, `Confirm`, `Delete` live-synced to keybinds; non-blocking bottom pill that stays visible through character naming via `$7E:019A` / `$7E:0881..$7E:0884` and hides once gameplay begins)
- [x] Journal tab (`Active` / `Past Notes` sub-tabs; clean arrow-free entries; `Active`, `Coming Up`, `Curiosities` with zero-spoiler notes & opt-in `Show Hint`, and `Past Notes` diary memories; queued discovery/update toasts)
- [x] Calendar tab (full 30-day seasonal grid aligned to real weekday `$7F:1F1A`, prev/next season browsing, festival & Sunday Peddler icons, live family milestone markers, hover + Arrow/D-pad day detail card, plus live clock with fixed 15→60 min scaling, Today's Weather `$7E:0196`, and Tomorrow's Forecast `$7E:098C`)
- [x] Power Berries tab (5×2 grid using runtime ROM-decoded 16×16 Power Berry sprite — blacked-out vs. full color — with spoiler-free hover/D-pad hints, LB/RB tab switching & live `$7F:1F36` / flag tracking)
- [x] Overview tab (formerly `Farm`/`Inventory`, keeping the original Tool Shed mechanic — read-only owned tools/gear showing `Equipped`/`Backpack`/`Shed`, Supplies bar with Lumber/Fodder/Planted & Grown Grass/Next Upgrade Wood, full Cow & Chicken rosters with affection hearts/daily care checkmarks/statuses, and Dog & Horse companions)
- [x] Townsfolk tab (5 bachelorettes with runtime ROM-decoded 16×16 head portraits, exact affection continuing past 511, daily `Spoken`/`Gifted` checkmarks resetting at 6:00 AM, roles, locations & loved gifts, plus a 14-resident village directory)
- [x] Player tab (Left: full Ranch Master ending score breakdown with MAX/overflow badges & true tracking past 511/655,360G, plus **Flavor & Records** — Days on Ranch, Total Crops Shipped, Power Berries, Moles Dug Up, Treasure Dug, Dog Hugs, Horse Age, Days Married; Right: ROM-decoded player sprite, name, stamina/exhaustion bar, clickable live Equipped↔Backpack tool swap & Held Item slot)
- [x] In-Game Collection Almanac tab (50 items across 6 categories, enlarged menu window & larger readable fonts in a 3-column desktop layout, ROM-decoded silhouettes→full color on discovery, `All`/`Found`/`Missing` filters, season pills, buy/sell/profit/day/stamina stats, live Shipped counts — zero obtain spoilers)
- [x] Milestones tab (renamed from `Achievements`; 42 compact ROM-sprite badge boxes in a 6×7 desktop grid persisted in `localStorage` with locked silhouettes→full-color earned glow, progress tracking, hover + Arrow/D-pad detail bar, and unlock toast notifications — covering Ranch, Crops, Tools, Money, Livestock, Power Berries, Home, Festivals, Secrets, Romance, Collection `Grand Archivist`, and `Best Ending`)
- [x] End-of-Day Summary popup (auto-shows each new morning, pauses game until `Enter`/`Space`/`ESC`/`Start Day` or controller `A`/`B`/`Start`, toggleable `Day Summary: On/Off` in `ESC` Options; tracks net gold, shipping payout, crops + live Eggs/Milk/Forage shipped, cow/chicken care, lumber/fodder, moles/treasures, overnight births/illnesses, townsfolk spoken/gifted + heart deltas, daily highlights, and weather/forecast)
- [x] Dev tab (live WRAM test controls: `+1K/+10K/+100K` Gold, `+100` Lumber/Fodder, `Gain Cow`, `Gain Chicken`, `Unlock All Tools`, `99 Seeds & Feed`, `Restore Stamina`, `Max Stamina (200)`, `+100 Hearts (All)`, `Set 6:00 AM`, `Next Day (+1)`, `Set Sunny/Rain`)
- [ ] World Map view (overview of Farm, Crossroads, Town, Mountain)
- [ ] Multi-Slot "Save Anytime" manager (`IndexedDB` + `.state` export/import)
- [ ] Live Stats & Affection HUD (Stamina, Fatigue, Happiness, Bachelorette hearts, Tomorrow's weather)
- [ ] Achievements system with pixel-styled toast popups
- [ ] Optional Hybrid Web Vendor / QoL utilities


---

## 4. Complete Game Progression & Task Breakdown (Chronological Order)

Tasks are ordered roughly by **when a player first encounters or can start them** across the 2.5-year campaign (Spring Year 1 → Summer 30 Year 3).

* **Legend:**
  * **`[Main]`** — Core progression milestone (auto-unlocks in sequence).
  * **`[Trigger]`** — Hidden mystery/discovery task; unlocks only when the player first encounters the object, NPC, or event (kept vague in-game to avoid spoilers).
  * **`[Festival]`** — Seasonal calendar event (auto-appears shortly before or on the festival day).
  * **`[Upgrade]`** — Tool, house, or farm expansion goal.
  * **`[Romance]`** — Relationship & family progression.

---

### Act I — Day 1 & Early Spring (Year 1)

| # | Task Title | Type | Trigger / Timing | Spoiler-Free Description | Checklist Steps & Turn-In | Key WRAM / Flag Notes |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Welcome to Town** *(Implemented)* | `[Main]` | Game start (Day 1) | Introduce yourself to the townsfolk before heading to the ranch. | 1. Ann (Outside Tool Shop)<br>2. Eve (Outside Bar)<br>3. Nina (Flower Shop)<br>4. Florist (Flower Shop)<br>5. Livestock Dealer (Animal Shop)<br>6. Maria (Church)<br>**Turn-In:** Return to the Shipper waiting by his truck. | Steps: `$7F:1F74` bits `0–5`.<br>Done: `$7F:1F68` bit `0x0001`. |
| 2 | **A Loyal Companion (Get the Dog)** | `[Trigger]` | Crossroads (Day 1, first visit) | A stray pup is waiting near the Crossroads. | 1. Meet Ellen at the Crossroads<br>2. Adopt & name your dog | Done: `$7F:1F68` bit `0x0080` (dog adopted). |
| 3 | **First Harvest** *(Implemented)* | `[Main]` | After **Welcome to Town** | Get your ranch going by grabbing tools, buying seeds, and shipping your first crop. | 1. Equip a tool from the Tool Shed<br>2. Acquire crop seeds in Town<br>3. Ship your first crop (Turnips take 4 days; Potatoes 6 days) | Tool: `$7E:0921`/`$7E:0923`.<br>Seeds: `$7E:0927..092B`.<br>Shipped: `$7F:1F4A..1F50`. |
| 4 | **Preparing a Pasture** | `[Main]` | Early Spring Y1 (before buying livestock) | The Livestock Dealer won't sell animals without feed ready. Grow grass on your farm first. | 1. Buy Grass Seeds at the Flower Shop (500G each)<br>2. Plant & grow at least 16 tiles of grass per animal (takes 9 days; needs no watering) | Planted grass: `$7F:1F29`.<br>Stored fodder: `$7F:1F10`. |
| 5 | **First Flock (Chickens)** | `[Main]` | Once grass/feed is ready | Start producing daily Eggs for steady income. | 1. Buy a Chicken at the Livestock Dealer (1,000G)<br>2. Feed it daily & ship an Egg (50G) | Chickens: `$7F:1F0B`.<br>Coop map: `0x28`. |
| 6 | **Flower Festival** | `[Festival]` | **Spring 23** (Year 1 & Year 2) | Town Square celebrates Spring! Browse the Peddler's stall and dance with a bachelorette. | 1. Attend the Flower Festival in Town Square<br>2. *(Optional)* Visit the Peddler's stall (Perfume 500G; rare seed — see Section 6)<br>3. Invite a bachelorette to dance | Map `0x08` (Spring 23). |

---

### Act II — Summer (Year 1)

| # | Task Title | Type | Trigger / Timing | Spoiler-Free Description | Checklist Steps & Turn-In | Key WRAM / Flag Notes |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 7 | **Summer Crops** | `[Main]` | **Summer 1** | Spring crops wilt in Summer heat — switch to regrowing Summer crops for big profits. | 1. Plant Tomato (7d, regrows 3d) or Corn (11d, regrows 3d) seeds<br>2. Ship your first Summer crop | `$7F:1F4A` (Corn), `$7F:1F4C` (Tomatoes). |
| 8 | **Starting a Herd (Cows)** | `[Main]` | Early–Mid Summer Y1 | Invest in dairy cattle for the most lucrative steady income in the game. | 1. Buy a Cow at the Livestock Dealer (5,000G; Cow Bell included free)<br>2. Buy a Brush (800G) & Milker (1,800G) at the Tool Shop<br>3. Raise the calf to adulthood & ship Milk (150G–350G) | Cows: `$7F:1F0A`.<br>Tools: `$7F:1F01` bits. |
| 9 | **Expand the Farmhouse (1st Extension)** *(Implemented)* | `[Upgrade]` | Spring/Summer Y1 *(Complete before Summer 30 Y1 to earn the bonus Clock!)* | Gather lumber and save Gold so the Carpenters can expand your home. | 1. Store 250 Lumber<br>2. Save 5,000G<br>3. **Turn-In:** Visit the Carpenters on the Mountain to commission the 1st Extension<br>*(Bonus: Finish before Fall Y1 for the free Clock!)* | Wood: `$7F:1F0C`. Gold: `$7F:1F04`.<br>Done: `$7F:1F64` bit `0x0040` / `$7F:1F66` bit `0x0080`.<br>Clock: `$7F:1F6E` bit `0x4000`. |
| 10 | **The Midnight Rumble (Golden Sickle)** | `[Trigger]` | **Summer Y1** (random storm/noise night → Carpenter warns of farm damage) | A loud crash shook the farm overnight. Search around the trees on your ranch for something new. | 1. Find the hidden hole by the tree on your farm and drop in<br>2. Answer honestly (**"Yes"**) to the Harvest Sprite inside<br>3. Retrieve the **Golden Sickle** from your Tool Shed the next day | Tool shed row 3 (`$7F:1F02` bit `0x01`). |
| 11 | **Modern Irrigation (The Sprinkler)** | `[Upgrade]` | **Summer 20** onward | The Tool Shop now stocks a major time-saver for watering crops. | 1. Save 2,000G<br>2. Buy the **Sprinkler** at the Tool Shop (waters 3×3 with infinite water) | Tool shed row 3 (`$7F:1F02` bit `0x10`). |

---

### Act III — Autumn / Fall (Year 1)

| # | Task Title | Type | Trigger / Timing | Spoiler-Free Description | Checklist Steps & Turn-In | Key WRAM / Flag Notes |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 12 | **A Hungry Visitor (Golden Hoe)** | `[Trigger]` | **Fall Y1** (Harvest Sprite collapses on your farm) | A fainted sprite on your farm looks starving — search the mountain for something edible. | 1. Forage a **Mushroom** on the Mountain<br>2. Give the Mushroom to the collapsed sprite<br>3. Retrieve the **Golden Hoe** from your Tool Shed the next day *(Backup: later sold at Tool Shop for 2,000G)* | `$7F:1F6A` bit `0x0080`; shed row 3 (`$7F:1F02` bit `0x02`). |
| 13 | **Harvest Festival** | `[Festival]` | **Fall 12** (Year 1 & Year 2) | Gather with the town in Town Square for the annual harvest stew celebration. | 1. Bring an ingredient (Full Moon Plant or Fish) to add to the pot<br>2. Attend the Harvest Festival on Fall 12 | Map `0x09` (Fall 12). |
| 14 | **Egg Festival** | `[Festival]` | **Fall 20** (Year 1 & Year 2) | Compete in Town Square's annual Egg Hunt! | 1. Attend Town Square on Fall 20<br>2. Compete in the Egg Festival hunt | Map `0x0B` (Fall 20). |

---

### Act IV — Winter (Year 1)

| # | Task Title | Type | Trigger / Timing | Spoiler-Free Description | Checklist Steps & Turn-In | Key WRAM / Flag Notes |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 15 | **The Wild Colt (Get the Horse)** | `[Trigger]` | **Winter Y1** (visit Crossroads) | A wild horse wanders near the Crossroads in Winter — approach gently to befriend it. | 1. Visit the Crossroads during Winter Year 1<br>2. Adopt & name your **Horse** *(acts as a mobile shipping bin once grown!)* | `$7F:1F68` bit `0x0040` (seen) & `0x0100` (horse owned). |
| 16 | **A Carpenter's Favor (Golden Hammer)** | `[Trigger]` | **Winter Y1** (Carpenter visits your farm) | One of the Carpenters asks to borrow your Hammer for a day. | 1. Lend your Hammer to the visiting Carpenter<br>2. Receive the **Golden Hammer** the next morning | `$7F:1F68` bit `0x8000`; shed row 3 (`$7F:1F02` bit `0x04`). |
| 17 | **The Winter Quake & Pond Spirit (Golden Axe)** | `[Trigger]` | **Winter Y1** (Winter earthquake opens northwest path) | A second tremor opened a path near the Mountain Pond. Try using your Axe at the water's edge. | 1. Head to the Goddess Pond after the Winter quake<br>2. Swing your Axe in front of the pond<br>3. When the Goddess asks if the Golden Axe is yours, answer truthfully (**"No"**) to earn the **Golden Axe** | Shed row 3 (`$7F:1F02` bit `0x08`). |
| 18 | **Thanksgiving & Starry Night** | `[Festival]` | **Winter 10** & **Winter 24** | Celebrate Winter holidays with the townsfolk and your favorite bachelorette. | 1. **Winter 10:** Visit Town Square before 5 PM to receive Cake from high-affection girls<br>2. **Winter 24:** Choose a meeting spot (Church, Mountain, Bar, or Square) for Starry Night | `$7F:1F74` Starry Night event flags. |

---

### Act V — Year 2, Romance, Upgrades & Endgame (Summer 30, Year 3)

| # | Task Title | Type | Trigger / Timing | Spoiler-Free Description | Checklist Steps & Turn-In | Key WRAM / Flag Notes |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 19 | **Heart Events (5 Bachelorettes)** | `[Romance]` | Any time after reaching **5+ Hearts** (`500+` affection) on a sunny visitor day | Someone close to you needs help on an unexpected morning visit. | *Maria* (runs away), *Ann* (broken weather vane), *Nina* (lost in cave), *Ellen* (lost bird P-Chan), *Eve* (injured grandfather in cave). | Hearts: `$7F:1F1F–$7F:1F27` (16-bit LE). |
| 20 | **Proposal & Wedding** | `[Romance]` | **1st House Extension** built + **5+ Hearts** (or maxed affection) with a bachelorette | Win a bachelorette's heart and propose with the legendary Blue Feather. | 1. Complete the 1st House Extension<br>2. Raise affection with Maria, Ann, Nina, Ellen, or Eve<br>3. Buy the **Blue Feather** (1,000G from the Peddler on Sunday)<br>4. Present the Blue Feather to propose (Wedding occurs 1 week later) | Married girl bits: `$7F:1F66` bits `0–4`.<br>Feather: `$7F:1F02` bit `0x80`. |
| 21 | **Grand Homestead (2nd Extension & Paint)** | `[Upgrade]` | After **1st House Extension** | Upgrade your cabin to its largest deluxe form and give it a fresh coat of paint. | 1. Store 500 Lumber<br>2. Save 10,000G<br>3. **Turn-In:** Commission the 2nd House Extension from the Carpenters<br>4. *(Optional)* Buy **Paint** (1,500G at Tool Shop) to paint your house | 2nd ext: `$7F:1F64` bit `0x0080`.<br>Painted: `$7F:1F66` bits `9–12`. |
| 22 | **Starting a Family (Two Children)** | `[Romance]` | Married + **2nd House Extension** + happy wife | Care for your spouse and expand your family with up to two children. | 1. Keep wife happy after 2nd House Extension<br>2. Welcome your 1st Child<br>3. Welcome your 2nd Child | Pregnancy: `$7F:1F3B`.<br>Children flags: `$7F:1F6E` bits `0x04` & `0x08`. |
| 23 | **The Ranch Master Evaluation** | `[Main]` | **Summer 30, Year 3** (Game Finale) | Your parents return after 2.5 years to judge your ranch's success. | Maximized by: Total Gold, Crops Shipped, Cows & Chickens, Ranch Development %, House Upgrades, Wife & 2 Children, Dog affection, Happiness, and Power Berries. | Mastery: `$7F:1F54`.<br>Development: `$7F:1F56`.<br>Happiness: `$7F:1F33`. |

---

## 5. Complete Item, Crop, Tool & Livestock Reference

### 5.1 Crops & Pasture Seeds *(All planted in 3×3 squares from center tile)*

| Item | Season | Seed Buy Price | Where Bought | Sell Price (each) | Profit / 3×3 Bag (1st Harvest) | Profit / Day (3×3 Bag) | Grow Time | Regrow Time | Notes |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Turnip** | Spring | 200G | Flower Shop | 60G | +340G *(9 × 60 − 200)* | **85.0G/day** | 4 days | — | Fastest early cash crop; single harvest. |
| **Potato** | Spring | 200G | Flower Shop | 80G | +520G *(9 × 80 − 200)* | **86.7G/day** | 6 days | — | Best profit per bag in Spring; single harvest. |
| **Tomato** | Summer | 300G | Flower Shop | 100G | +600G *(+900G/regrow)* | **85.7G/day** *(1st)* / **300G/day** *(regrow)* | 7 days | Every 3 days | Keep watering for continuous Summer harvests. |
| **Corn** | Summer | 300G | Flower Shop | 120G | +780G *(+1,080G/regrow)* | **70.9G/day** *(1st)* / **360G/day** *(regrow)* | 11 days | Every 3 days | Highest-value crop in the game; regrows all Summer. |
| **Grass** | Spring–Fall | 500G | Flower Shop | — *(not shippable)* | Feeds livestock | — | 9 days | Every 7 days | Needs no watering; cut with Sickle to store Fodder. Required to buy animals (16 tiles/animal). |

---

### 5.2 Starting Tools & Golden Tool Upgrades

| Tool | Cost / How Obtained | Primary Use & Area of Effect | Stamina Cost | Notes |
| :--- | :--- | :--- | :---: | :--- |
| **Hoe** | Free *(Tool Shed start)* | Tills 1 soil tile; can unearth coins, moles, or Power Berries. | 2 | Required before planting any seeds. |
| **Golden Hoe** | Free *(Fall Y1 Sprite event)* or 2,000G *(Tool Shop backup)* | Tills **6 tiles in a straight line** in one swing. | 8 | Huge time-saver for large crop fields. |
| **Watering Can** | Free *(Tool Shed start)* | Waters 1 tilled/planted tile (holds 20 uses; refill at pond/well). | 2 | Crops require daily watering (except rainy days). |
| **Sprinkler** | 2,000G *(Tool Shop, starting Summer 20)* | Waters a **3×3 square** around you; **never needs refilling**. | 8 | Replaces Watering Can permanently. |
| **Sickle** | Free *(Tool Shed start)* | Cuts weeds, withered crops, and 1 tile of mature grass into Fodder. | 2 | Cutting mature grass automatically adds to Barn Fodder. |
| **Golden Sickle** | Free *(Summer Y1 underground tree-hole Sprite event)* | Cuts a **3×3 square** of grass/weeds in one swing. | 8 | Rapidly stocks Barn Fodder. |
| **Axe** | Free *(Tool Shed start)* | Chops branches (1 hit) and tree stumps (6 hits) into Lumber. | 2 | 1 stump = 6 Lumber (needed for house extensions & fences). |
| **Golden Axe** | Free *(Winter Y1 Goddess Pond truth event)* | Chops tree stumps in a **single hit**. | 8 | Fastest way to farm 750 Lumber for 2nd House Extension. |
| **Hammer** | Free *(Tool Shed start)* | Smashes small stones (1 hit) and large boulders (6 hits); repairs broken fences. | 2 | Also used on the Crossroads Chicken Statue. |
| **Golden Hammer** | Free *(Winter Y1 Carpenter borrow event)* | Smashes large boulders in a **single hit**. | 4 | Clears farm/mountain boulders effortlessly. |
| **Brush** | 800G *(Tool Shop)* | Brushes Cows daily to raise happiness & upgrade milk size. | 1 | Essential for reaching Medium/Large Milk. |
| **Milker** | 1,800G *(Tool Shop)* | Milks adult, healthy, non-pregnant Cows once per day. | 0 | Produces Small, Medium, or Large Milk by cow affection. |
| **Cow Bell** | Free *(included with 1st Cow)* | Calls nearby Cows toward you (useful for grazing/barn herding). | 1 | Stored in Tool Shed. |
| **Paint** | 1,500G *(Tool Shop, after 2nd House Extension)* | Repaints your deluxe farmhouse roof/walls. | 2 | Cosmetic upgrade (does not add Ranch Master points). |

---

### 5.3 Livestock, Care Items & Animal Products

| Item | Buy Price | Source | Shipper Sell Price | Peddler Sell Price (Sun) | Use / Notes |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **Chicken** | 1,000G | Livestock Dealer | 500G *(sell back)* | — | Lays 1 Egg daily when fed; place egg in Coop incubator (3 days) to hatch free chicks. Max 12. |
| **Cow** | 5,000G | Livestock Dealer | 5,000–10,000G *(by happiness)* | — | Starts as calf → grows to milking adult. Needs pasture grass or daily Fodder. Max 12. |
| **Chicken Feed** | 300G *(10 bags)* | Livestock Dealer | — | — | 1 bag feeds 1 Chicken per day in the Coop trough. |
| **Cow Feed (Fodder)** | 600G *(10 bags)* | Livestock Dealer *(or free via Sickle)* | — | — | 1 unit feeds 1 Cow per day in the Barn trough; free when harvesting your own Grass. |
| **Cow Medicine** | 1,000G | Livestock Dealer | — | — | Cures a sick Cow before it dies. |
| **Miracle Potion** | 4,000G | Livestock Dealer | — | — | Impregnates an adult Cow (gives birth to a calf ~21 days later; stops milking while pregnant). |
| **Egg** | — | Adult Chicken | 50G | 100G | Daily profit, gift, or incubate into a new Chicken. |
| **Small Milk** | — | Adult Cow (low affection) | 150G | 200G | Drink for stamina, gift, or ship. |
| **Medium Milk** | — | Adult Cow (mid affection) | 250G | 300G | Drink for stamina, gift, or ship. |
| **Large Milk** | — | Adult Cow (high affection) | 350G | 400G | Top daily animal product; loved gift by several villagers. |

---

### 5.4 Forageables, Fish & Mountain Finds

| Item | Season | Location | Shipper Sell Price | Stamina | Use / Notes |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Wild Grapes** | Spring, Summer | Mountain | 150G | **+10** | Ship for early cash, eat for stamina, or gift (loved by Eve & Visitor). |
| **Medicinal Herb** | Spring–Fall | Mountain Cave / Mountain | 200G | — | High-value forageable (not edible); ship for 200G or gift (loved by Ellen & Ann's Dad). |
| **Tropical Fruit** | Summer | Mountain | 200G | **+10** | Summer forageable; restores stamina; ship (200G), Peddler (300G), or gift. |
| **Mushroom** | Fall | Mountain | 150G | **+10** | Ship (150G), Peddler (200G), eat, gift, or **give to the fainted Harvest Sprite in Fall for the Golden Hoe**. |
| **Poison Mushroom** | Fall | Mountain | 200G | **−10** | **Do NOT eat** (drains stamina); ship for 200G (Peddler 300G)! |
| **Full Moon Berry / Plant** | Fall *(rare)* | Mountain Summit | 600G | **+50** | Bring to the **Fall 12 Harvest Festival** pot (see Section 6), ship for 600G, or eat for +50 stamina. |
| **Fish** | Spring–Fall | Mountain Fishing Pond | 300G | **+10** | Highest single forage/catch sell value; tossing 1st fish back grants a Power Berry (see Section 6). |
| **Flower** | Spring–Fall | Mountain / Crossroads | 0G | — | Free daily gift loved by almost every bachelorette (especially Nina). |

---

### 5.5 Special, Festival, Gift & Structural Upgrade Items

| Item / Upgrade | Cost | Source / When Available | Use / Effect |
| :--- | :---: | :--- | :--- |
| **Power Berry** *(×10)* | Free *(events/secrets)* | 10 hidden locations/events (see Section 6) | Permanently increases Max Stamina by +10 each (100 → 200 total). Tracked by flowers north of house. |
| **Blue Feather** | 1,000G | Peddler *(Sundays in Town once a girl has high hearts)* | Present to a bachelorette (after 1st House Extension) to propose marriage. |
| **Snow Flower Seed** | 2,000G | Peddler *(Spring 23 Flower Festival)* | Plant at the Mountain Summit on **Winter 1** (see Section 6). |
| **Perfume** | 1,000G | Peddler *(Spring 23 Flower Festival)* | High-affection gift for bachelorettes. |
| **Cake** | 500G *(or free Winter 10)* | Restaurant *(Town)* / Thanksgiving gift | Restores +50 stamina; great gift for bachelorettes (especially Ellen). |
| **Juice / Wine** | 200–300G | Bar *(Evening, Town)* | Restores stamina; socializing at the Bar boosts Eve's affection. |
| **Clock** | Free *(bonus)* | Carpenters *(finish 1st House Extension before Fall Year 1)* | Displays current in-game clock time when pressing `Select`. |
| **1st House Extension** | 5,000G + 250 Lumber | Carpenters *(Mountain)* | Enlarges farmhouse; **required for marriage** (and awards Clock if done in Spring/Summer Y1). |
| **2nd House Extension** | 10,000G + 500 Lumber | Carpenters *(Mountain)* | Super Deluxe farmhouse; **required for having children** and unlocks House Paint. |
| **Magic Bean / Bean Seed** | Special | Hidden/late event | Special collectible/event item tracked in shed row 3 (`$7F:1F02`). |

---

## 6. Power Berries (Dedicated Tracker — 10 Total)

Each Power Berry permanently increases **Max Stamina by +10** (doubling it from **100 → 200**). In-game progress is tracked visually by the flowers in the secret garden north of your farmhouse and via WRAM counter **`$7F:1F36`** (`0–10`) / Max Stamina **`$7E:0917`**.

| # | Task / Berry Title | Type | Trigger / Timing | Spoiler-Free Description | How to Obtain | Key WRAM / Flag Notes |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Strange Statue** *(Implemented)* | `[Trigger]` | Crossroads (`0x0C–0x0F`, inspect or hit tile `0xF8`) | You noticed an odd chicken statue along the Crossroads. It seems unyielding right now — try coming back with a sturdy tool, or try again on another day. | Hammer the Chicken Statue at the Crossroads (**1/4 chance per day**). | Daily check: `$7F:1F5C` bit `0x0080`.<br>Done: `$7F:1F64` bit `0x0200`. |
| 2 | **Hidden in the Dirt #1** | `[Trigger]` | Farm (tilling soil) | Rumor says the ranch soil holds hidden vitality for persistent farmers. | Till soil on your farm until the 1st berry pops up (**1/64 per till**, max 1/day). | `$7F:1F64` bit `0x0800`. |
| 3 | **Hidden in the Dirt #2** | `[Trigger]` | Farm (tilling soil on a later day) | Even after finding one treasure underground, the soil may still hold another. | Till soil on your farm on a *different day* until the 2nd berry pops up (**1/64 per till**). | `$7F:1F64` bit `0x1000`. |
| 4 | **Mountain Fishing Secret** | `[Trigger]` | Mountain Pond (first time fishing) | The mountain pond is unusually peaceful — perhaps returning your catch to the water brings good fortune. | Catch your **first fish of the day** at the east end of the Mountain Pond and toss it straight back into the water. | Increments `$7F:1F36`. |
| 5 | **Mountain Lumbering** | `[Trigger]` | Mountain Back Hill (chopping stumps) | Old stumps on the mountain hills hide more than just lumber. | Chop tree stumps on the mountain back hill until a berry pops out. | Increments `$7F:1F36`. |
| 6 | **The Fall Quake (Goddess Pond Cave)** | `[Trigger]` | **Fall Y1** (after Earthquake event) | An earthquake rattled the valley. Investigate the stumps around the mountain pond. | After the Fall earthquake, chop stumps around the Goddess Pond to reveal a hidden cave (`0x29`), drop in, and claim the berry. | `$7F:1F6A` bit `0x0040` (eaten on map `0x29`). |
| 7 | **Harvest Festival Pot** | `[Festival]` | **Fall 12** (Year 1 & Year 2) | A prized mountain ingredient added to the Town Square stew could impress the town. | Attend the Harvest Festival on Fall 12 and contribute a **Full Moon Plant** (Mountain Summit) or **Large Fish**. | Map `0x09` (Fall 12). |
| 8 | **The Peddler's Offer** *(Missable)* | `[Trigger]` | **Fall** (attempt to sell a chicken at the Livestock Shop) | A mysterious Peddler intercepts you before the Livestock Dealer arrives with a strange trade. | Arrange to sell a chicken at the Animal Shop in Fall, then accept the Peddler's trade on your farm (**1 Chicken → 1 Power Berry**). | Missable once Fall ends or declined. |
| 9 | **Egg Festival Champion** | `[Festival]` | **Fall 20** (Year 1 & Year 2) | Victory in Town Square's annual Egg Hunt comes with a prized reward. | Attend Town Square on Fall 20 and win the Egg Festival hunt. | Map `0x0B` (Fall 20). |
| 10 | **The Winter Bloom (Snow Flower)** | `[Trigger]` | **Winter 1** *(requires seed bought Spring 23)* | Plant the rare seed atop the mountain at the start of Winter. | Buy the **Snow Flower Seed (2,000G)** from the Peddler on **Spring 23**, then plant it in the dirt patch at the **Mountain Summit** on **Winter 1**. | Must be planted on Winter 1. |
