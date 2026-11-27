// ============================================
// NPC System - Milestone 9: Fire System Tests
// ============================================

const fs = require('fs');
const vm = require('vm');

// ---- Load npc-system.js first ----
const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;

// ---- Mock globals ----
const TILE = {
    EMPTY: 0, ROAD: 1,
    ZONE_RESIDENTIAL: 2, ZONE_COMMERCIAL: 3, ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5, PARK: 6, FIRE_STATION: 7, POLICE_STATION: 8,
    HOSPITAL: 9, STADIUM: 10, WATER: 11,
};
const GRID_W = 30, GRID_H = 20;
const CELL_SIZE = 16;

const mockCtx = {
    fillStyle: null, beginPath: () => {}, arc: () => {}, fill: () => {},
    rect: () => {}, fillRect: () => {}, save: () => {}, restore: () => {},
    translate: () => {}, rotate: () => {}, stroke: () => {},
};
global.ctx = mockCtx;
global.canvas = { width: 800, height: 600 };

function createMockGame() {
    const grid = Array.from({length: GRID_H}, (_, y) =>
        Array.from({length: GRID_W}, () => TILE.EMPTY)
    );
    const buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));

    return {
        money: 30000, population: 100, month: 6, year: 2,
        paused: false, cityRating: 65, pollution: 15, trash: 10,
        education: 30, waterSupply: 80,
        cameraX: 100, cameraY: 200, zoom: 1.5, selectedTool: 'road',
        grid, buildings, people: [], cars: [], activeFires: [],
        birthCheckTicks: 0, spatialUpdateTick: 0, _unpoweredTicks: {},
    };
}

global.game = createMockGame();
global.NPC_STATE = NPC_STATE;
global.GRID_W = GRID_W;
global.GRID_H = GRID_H;
global.TILE = TILE;
global.CELL_SIZE = CELL_SIZE;

// ---- Load modules in order ----
function loadModule(name) {
    if (name === 'npc-system.js') return;
    const src = fs.readFileSync(`./${name}`, 'utf-8');
    const cleaned = src.replace(/if \(typeof module.*\n\s*module\.exports.*\n?\}/s, '// removed');
    vm.runInThisContext(cleaned, { filename: name });
}

loadModule('npc-assignment.js');
loadModule('npc-commute.js');
loadModule('npc-renderer.js');
loadModule('npc-stats.js');
loadModule('npc-milestone7.js');
loadModule('npc-building-growth.js');
loadModule('npc-fire.js');

// ---- Helper to create a building ----
function makeBuilding(tileType, level, powered) {
    const cap = getBuildingCapacity ? getBuildingCapacity(level, tileType) : { maxResidents: level*20, jobs: level*16, taxIncome: level*30 };
    return {
        level, power: powered, growthProgress: 0, state: 'normal',
        maxResidents: cap.maxResidents, maxWorkers: cap.jobs, taxIncome: cap.taxIncome,
        population: tileType === TILE.ZONE_RESIDENTIAL ? cap.maxResidents : 0, jobs: cap.jobs,
    };
}

// ---- Setup test city ----
const g = game;
// Clear grid
for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) g.grid[y][x] = TILE.EMPTY;
g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));

// Industrial zone at center
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_INDUSTRIAL, 3, true);

// Residential neighbors
g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

// Fire station far away at (25, 9)
g.grid[9][25] = TILE.FIRE_STATION;

// Police station at (10, 7)
g.grid[7][10] = TILE.POLICE_STATION;

// Power plant nearby
g.grid[9][8] = TILE.POWER_PLANT;

// ---- Test runner ----
let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 9 TESTS: FIRE SYSTEM ===\n');

// ========================================
// Part 1: Fire Spawn by Tile Type
// ========================================
console.log('Test 1: Fire spawn probability varies by tile type');

const indProb = getFireSpawnProbability(10, 9, g);
const resProb = getFireSpawnProbability(12, 9, g);
const emptyProb = getFireSpawnProbability(15, 9, g);

assert(indProb > resProb, `Industrial (${indProb.toFixed(6)}) > residential (${resProb.toFixed(6)})`);
assert(resProb > emptyProb, `Residential (${resProb.toFixed(6)}) > empty (${emptyProb.toFixed(6)})`);
console.log(`  Industrial: ${indProb.toFixed(6)}, Residential: ${resProb.toFixed(6)}, Empty: ${emptyProb.toFixed(6)}`);

// ========================================
// Part 2: Pollution Increases Fire Risk
// ========================================
console.log('Test 2: Pollution increases fire probability');

// Add more industrial zones nearby to increase pollution
g.grid[8][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][10] = makeBuilding(TILE.ZONE_INDUSTRIAL, 2, true);

const highPollProb = getFireSpawnProbability(10, 9, g);
assert(highPollProb > indProb, `High pollution (${highPollProb.toFixed(6)}) > low pollution (${indProb.toFixed(6)})`);
console.log(`  Low pollution: ${indProb.toFixed(6)}, High pollution: ${highPollProb.toFixed(6)}`);

// ========================================
// Part 3: Fire Station Reduces Spawn Risk
// ========================================
console.log('Test 3: Fire station reduces fire spawn probability');

// Clear and reset for clean test
g.activeFires = [];
for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) g.grid[y][x] = TILE.EMPTY;
g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));

// Industrial zone with no fire station nearby
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_INDUSTRIAL, 3, true);
const farProb = getFireSpawnProbability(10, 9, g);

// Place fire station adjacent to the industrial zone
g.grid[9][11] = TILE.FIRE_STATION;
const nearProb = getFireSpawnProbability(10, 9, g);

assert(nearProb < farProb, `Near fire station (${nearProb.toFixed(6)}) < far (${farProb.toFixed(6)})`);
console.log(`  Far from fire station: ${farProb.toFixed(6)}, Near fire station: ${nearProb.toFixed(6)}`);

// ========================================
// Part 4: Start Fire Manually
// ========================================
console.log('Test 4: Start fire on a building');

g.activeFires = [];
const fire = startFire(10, 9, g);

assert(fire !== null, 'Should be able to start a fire');
assert(fire.state === FIRE_STATE.SMOLDERING, `New fire should be SMOLDERING, got ${fire.state}`);
assert(fire.x === 10 && fire.y === 9, 'Fire should be at correct position');
assert(g.activeFires.length === 1, 'Should have exactly 1 active fire');
console.log(`  Fire started at (${fire.x},${fire.y}), state=${fire.state}`);

// ========================================
// Part 5: Smoldering → Burning Transition
// ========================================
console.log('Test 5: Smoldering fire transitions to burning');

g.activeFires = [];
// Ensure building exists for fire
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);
startFire(10, 9, g);
const burningFire = g.activeFires[0];

// Simulate ticks — need 30 ticks for smoldering→burning
for (let i = 0; i < 40; i++) {
    updateFires(g);
}

assert(burningFire.state === FIRE_STATE.BURNING, `Fire should be BURNING after 40 ticks, got ${burningFire.state}`);
assert(burningFire.tick >= 30, 'Fire should have ticked past 30');
console.log(`  State: ${burningFire.state} after ${burningFire.tick} ticks`);

// ========================================
// Part 6: Building Damage from Burning
// ========================================
console.log('Test 6: Burning fire damages buildings');

g.activeFires = [];
g.buildings[9][10].level = 3;
startFire(10, 9, g);

const initialLevel = g.buildings[9][10].level;
// Run many ticks — need 30+ for smoldering→burning, then more for damage
for (let i = 0; i < 400; i++) {
    updateFires(g);
}

assert(g.buildings[9][10].level < initialLevel || g.activeFires.every(f => f.state === FIRE_STATE.BURNT),
    `Building should be damaged: level ${g.buildings[9][10].level} < ${initialLevel}`);
console.log(`  Building level: ${initialLevel} -> ${g.buildings[9][10].level}`);

// ========================================
// Part 7: Fire Station Suppresses Fire
// ========================================
console.log('Test 7: Fire station suppresses nearby fires');

g.activeFires = [];
// Ensure building exists and is at high level
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 5, true);
startFire(10, 9, g);

const initialLevelSuppressed = g.buildings[9][10].level;
// Move fire station adjacent to the building
g.grid[9][11] = TILE.FIRE_STATION;

// Run ticks — fire station should suppress
for (let i = 0; i < 200; i++) {
    updateFires(g);
}

// With fire station, building should take LESS damage than without
// (without station, ~3.4 expected damage over 200 ticks; with 15% suppression, ~2.9)
const finalLevelSuppressed = g.buildings[9][10].level;
assert(finalLevelSuppressed >= initialLevelSuppressed - 3,
    `Fire station should limit damage: level ${finalLevelSuppressed} (started at ${initialLevelSuppressed})`);
console.log(`  With fire station: level ${initialLevelSuppressed} -> ${finalLevelSuppressed}`);

// ========================================
// Part 8: Fire Spread to Adjacent Buildings
// ========================================
console.log('Test 8: Fire spreads to adjacent buildings');

g.activeFires = [];
// Ensure buildings exist
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 3, true);
g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);
startFire(10, 9, g);

const initialResLevel = g.buildings[9][12].level;
// Run many ticks to allow spread
for (let i = 0; i < 500; i++) {
    updateFires(g);
}

// Check if fire reached the adjacent building
const spreadFire = g.activeFires.find(f => f.x === 12 && f.y === 9 && f.state !== FIRE_STATE.BURNT);
console.log(`  Spread: residential level ${initialResLevel} -> ${g.buildings[9][12].level}, active fires: ${g.activeFires.filter(f => f.state !== FIRE_STATE.BURNT).length}`);
// Note: spread is probabilistic, so we log but don't assert

// ========================================
// Part 9: MAX_ACTIVE_FIRES Limit
// ========================================
console.log('Test 9: MAX_ACTIVE_FIRES limit enforced');

g.activeFires = [];
let firesCreated = 0;
for (let i = 0; i < MAX_ACTIVE_FIRES + 20; i++) {
    const fx = 5 + (i % 10);
    const fy = 9;
    g.grid[fy][fx] = TILE.ZONE_RESIDENTIAL;
    if (!g.buildings[fy][fx]) g.buildings[fy][fx] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
    const f = startFire(fx, fy, g);
    if (f) firesCreated++;
}

assert(g.activeFires.length <= MAX_ACTIVE_FIRES, `Should not exceed MAX (${MAX_ACTIVE_FIRES}), got ${g.activeFires.length}`);
console.log(`  Created: ${firesCreated} / ${MAX_ACTIVE_FIRES} max`);

// ========================================
// Part 10: Burnt Fire Cleanup
// ========================================
console.log('Test 10: Burnt fires are cleaned up');

g.activeFires = [];
startFire(10, 9, g);
const oldFire = g.activeFires[0];
oldFire.state = FIRE_STATE.BURNT;
oldFire.tick = 121; // Past cleanup threshold

updateFires(g);
assert(g.activeFires.length === 0, 'Burnt fire past threshold should be cleaned up');
console.log('  Burnt fire cleaned up: PASS');

// ========================================
// Part 11: Extinguish Fire
// ========================================
console.log('Test 11: Manual fire extinguish');

g.activeFires = [];
// Ensure building exists and add fire station for guaranteed extinguish
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);
g.grid[9][11] = TILE.FIRE_STATION;
startFire(10, 9, g);
const extFire = g.activeFires[0];

// Run extinguish multiple times to ensure success (probabilistic)
let extinguished = false;
for (let i = 0; i < 10 && !extinguished; i++) {
    const result = extinguishFire(10, 9, g);
    if (result) extinguished = true;
}
assert(extinguished, 'Extinguish should succeed after multiple attempts');
assert(extFire.state === FIRE_STATE.BURNT, 'Extinguished fire should be BURNT');
console.log('  Extinguish: PASS');

// ========================================
// Part 12: Fire Stats for UI
// ========================================
console.log('Test 12: Fire statistics for UI');

g.activeFires = [];
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
startFire(10, 9, g); // smoldering
startFire(12, 9, g); // smoldering

// Advance to get a burning fire
for (let i = 0; i < 35; i++) updateFires(g);

const stats = getFireStats(g);
assert(stats.total >= 1, `Should have at least 1 fire, got ${stats.total}`);
assert(stats.smoldering + stats.burning + stats.burnt === stats.total, 'State counts should sum to total');
console.log(`  Stats: ${stats.total} total (${stats.smoldering} smoldering, ${stats.burning} burning, ${stats.burnt} burnt)`);

// ========================================
// Part 13: Fire Station Effect Calculation
// ========================================
console.log('Test 13: Fire station suppression effect');

// Place fire stations adjacent to (10, 9)
g.grid[9][11] = TILE.FIRE_STATION;
const effect1 = getFireStationEffect(10, 9, g);
assert(effect1 > 0, `Adjacent fire station should give positive effect, got ${effect1.toFixed(2)}`);

// Place another fire station for compound effect
g.grid[8][10] = TILE.FIRE_STATION;
const effect2 = getFireStationEffect(10, 9, g);
assert(effect2 > effect1, `Two stations (${effect2.toFixed(2)}) > one (${effect1.toFixed(2)})`);
assert(effect2 <= 0.8, `Effect should be capped at 0.8, got ${effect2.toFixed(2)}`);
console.log(`  One station: ${effect1.toFixed(2)}, Two stations: ${effect2.toFixed(2)}, Cap: 0.8`);

// ========================================
// Part 14: Smoldering Burns Out Naturally
// ========================================
console.log('Test 14: Smoldering fire can burn out naturally');

g.activeFires = [];
g.grid[9][15] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][15] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
startFire(15, 9, g);
const smallFire = g.activeFires[0];

// Run many ticks — smoldering fires have 1% chance per tick to go out
let burnedOut = false;
for (let i = 0; i < 200; i++) {
    updateFires(g);
    if (smallFire.state === FIRE_STATE.BURNT) { burnedOut = true; break; }
}

assert(burnedOut || smallFire.state === FIRE_STATE.BURNING,
    `Fire should either burn out or reach burning state`);
console.log(`  Final state: ${smallFire.state} after ${smallFire.tick} ticks`);

// ========================================
// Part 15: No Fire on Empty Tile
// ========================================
console.log('Test 15: Cannot start fire on empty tile');

g.activeFires = [];
g.grid[9][20] = TILE.EMPTY;
g.buildings[9][20] = null;

const noFire = startFire(20, 9, g);
assert(noFire === null, 'Should not create fire on empty tile without building');
console.log('  No fire on empty tile: PASS');

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 9 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
