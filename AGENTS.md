# SimCity — Agent Guide

## Running tests

Every test is a standalone Node.js file:

```
node test-npc-m1.js        # M1 (direct require, no vm)
node test-npc-m2.js        # M2–M20 + traffic + save/load (vm.runInThisContext)
```

No test framework — each file uses `assert(condition, msg)` and prints `=== ALL TESTS PASSED ===` or `FAIL`.

**Run all at once** (PowerShell):

```powershell
@('test-npc-m1','test-npc-m2','test-npc-m3','test-npc-m4','test-npc-m5','test-npc-m6',
  'test-save-load','test-npc-m7','test-npc-m8','test-npc-m9','test-npc-m10','test-npc-m11',
  'test-npc-m12','test-npc-m13','test-npc-m14','test-npc-m15','test-npc-m16','test-npc-m17',
  'test-npc-m18','test-npc-m19','test-npc-m20','test-npc-traffic') |
  ForEach-Object { $r = node $_.js 2>&1 | Out-String; $m = ($r -split "`n") | Where-Object { $_ -match '^RESULTS:' }; if ($m) { "$_ : $m" } else { "$_ : PASS (no RESULTS line)" } }
```

## Test architecture

- **M1** (`test-npc-m1.js`): Uses `require('./npc-system.js')` directly — no vm, no globals setup.
- **M2–M20 + traffic + save/load**: All use the same pattern:
  1. Set globals BEFORE eval: `global.game`, `global.ctx`, `global.canvas`, `global.GRID_W`, `global.GRID_H`, `global.TILE`
  2. Load modules in order via `vm.runInThisContext` after stripping `module.exports`
  3. Test against the global `game` object

**Module load order** (must be preserved — later modules override earlier ones):
```
npc-system.js (require, not vm) → npc-assignment.js → npc-commute.js → npc-renderer.js
→ npc-stats.js → npc-milestone7.js → npc-building-growth.js → npc-fire.js
→ npc-police.js → npc-health.js → npc-road-access.js → npc-happiness.js
→ npc-education.js → npc-water.js → npc-power.js → npc-economy.js
→ npc-crime.js → npc-trash.js → npc-weather.js → npc-traffic.js
```

## Key gotchas

### `cleanGrid()` is incomplete
The helper in test files only clears `g.grid` and `g.buildings`. It does NOT reset `g.people`, `g.money`, `g.paused`, `g.trash`, `g.weather`, etc. Tests that modify these must explicitly reset them.

### TILE constants differ between game.js and tests
- **game.js**: WATER=7, FIRE_STATION=8, POLICE_STATION=9, HOSPITAL=10, STADIUM=11
- **test files**: WATER=11, SCHOOL=12 (and STADIUM is often undefined — tests use numeric literals like `13` for DUMP_SITE)

This is intentional. Never assume test TILE values match game.js.

### Test 17 leaves `g.paused = true`
`test-npc-m17.js` sets `g.paused = true` and never resets it. Any subsequent test that depends on the game tick running must set `g.paused = false`.

### vm.runInThisContext redefines globally
Each `vm.runInThisContext` call redefines functions at the global scope. If a module exports a function with the same name as an earlier one, the later definition wins. Load order matters.

### Module.exports stripping regex
Tests strip `module.exports` using:
```js
src.replace(/if \(typeof module.*\n\s*module\.exports.*\n?\}/s, '// removed')
```
If you add a new module and this regex doesn't match, the vm eval will throw a ReferenceError (module is undefined in the VM). Adjust the regex or ensure modules follow the same pattern.

### mockCtx is required
Every test file must set `global.ctx` with no-op canvas methods before loading any module that references it (renderers, etc.). The minimal mock:
```js
global.ctx = { fillStyle:null, beginPath:()=>{}, arc:()=>{}, fill:()=>{}, rect:()=>{}, fillRect:()=>{}, save:()=>{}, restore:()=>{}, translate:()=>{}, rotate:()=>{}, stroke:()=>{} };
global.canvas = { width:800, height:600 };
```

## Architecture overview

### Core game loop (`game.js`)
- `gameTick()` runs monthly: NPC behavior → building growth → fires → police → health → road access → happiness → education → water → power → economy → crime → trash → weather
- Each subsystem is called via `if (typeof fn === 'function')` guards — modules are optional at runtime
- Grid is 80×50 in game.js, but tests use 30×20 for speed

### NPC subsystems (`npc-*.js`)
- 19 modules, each implementing one milestone's worth of functionality
- All attach to global scope in browser; all export via `module.exports` in Node
- Game loop calls update functions by name — no central registry

### Tile types (game.js)
```
0=EMPTY  1=ROAD  2=ZONE_RESIDENTIAL  3=ZONE_COMMERCIAL  4=ZONE_INDUSTRIAL
5=POWER_PLANT  6=PARK  7=WATER  8=FIRE_STATION  9=POLICE_STATION
10=HOSPITAL  11=STADIUM
```

## Adding a new milestone module

1. Create `npc-NEW.js` — attach functions to global scope (browser) AND export via `module.exports` (Node)
2. Add it to the load order in every existing test file after the relevant dependencies
3. Create `test-npc-mXX.js` following the vm pattern: set globals → load modules → assert
4. Integrate into `game.js` gameTick() with an `if (typeof fn === 'function')` guard
5. Add `<script src="npc-NEW.js">` to `index.html` after the relevant dependency scripts
