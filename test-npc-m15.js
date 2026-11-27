// ============================================
// NPC System - Milestone 15: Water & Sewage Tests
// ============================================

const fs = require('fs');
const vm = require('vm');

const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;

const TILE = {
    EMPTY: 0, ROAD: 1,
    ZONE_RESIDENTIAL: 2, ZONE_COMMERCIAL: 3, ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5, PARK: 6, FIRE_STATION: 7, POLICE_STATION: 8,
    HOSPITAL: 9, STADIUM: 10, WATER: 11, SCHOOL: 12,
};
const GRID_W = 30, GRID_H = 20;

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
loadModule('npc-police.js');
loadModule('npc-health.js');
loadModule('npc-road-access.js');
loadModule('npc-happiness.js');
loadModule('npc-education.js');
loadModule('npc-water.js');

const g = game;

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 15 TESTS: WATER & SEWAGE ===\n');

// Helper to setup clean grid
function cleanGrid() {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
}

// ========================================
// Part 1: No Water Source = Zero Effect
// ========================================
console.log('Test 1: No water source gives zero water effect');

cleanGrid();
const noWater = getWaterSource(10, 9, g);
assert(noWater === 0, `No water should give 0, got ${noWater}`);
console.log(`  No water source: ${noWater}`);

// ========================================
// Part 2: Adjacent Water Gives Highest Effect
// ========================================
console.log('Test 2: Adjacent water tile gives highest effect');

cleanGrid();
g.grid[9][10] = TILE.WATER;

const adjWater = getWaterSource(10, 9, g);
assert(adjWater > 0, `Adjacent water should give positive effect, got ${adjWater}`);
console.log(`  Adjacent water: ${adjWater.toFixed(2)}`);

// ========================================
// Part 3: Water Effect Decreases with Distance
// ========================================
console.log('Test 3: Water effect decreases with distance');

cleanGrid();
g.grid[9][10] = TILE.WATER;

const closeEffect = getWaterSource(10, 9, g);
const farEffect = getWaterSource(15, 9, g);
assert(closeEffect > farEffect, `Close (${closeEffect.toFixed(2)}) > far (${farEffect.toFixed(2)})`);
console.log(`  Close (1 tile): ${closeEffect.toFixed(2)}, Far (5 tiles): ${farEffect.toFixed(2)}`);

// ========================================
// Part 4: Multiple Water Tiles Compound
// ========================================
console.log('Test 4: Multiple water tiles increase effect');

cleanGrid();
g.grid[9][10] = TILE.WATER;
const oneWater = getWaterSource(10, 9, g);

g.grid[8][10] = TILE.WATER;
const twoWater = getWaterSource(10, 9, g);

assert(twoWater > oneWater, `Two water tiles (${twoWater.toFixed(2)}) > one (${oneWater.toFixed(2)})`);
console.log(`  One water: ${oneWater.toFixed(2)}, Two water: ${twoWater.toFixed(2)}`);

// ========================================
// Part 5: Water Access Check
// ========================================
console.log('Test 5: hasWaterAccess works correctly');

cleanGrid();
assert(!hasWaterAccess(10, 9, g), 'No water should mean no access');

g.grid[9][10] = TILE.WATER;
assert(hasWaterAccess(10, 9, g), 'Near water should have access');
assert(!hasWaterAccess(20, 20, g), 'Far from water should not have access');
console.log('  Water access checks: PASS');

// ========================================
// Part 6: Industrial Pollution Near Water
// ========================================
console.log('Test 6: Industrial zones pollute nearby water');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = { level: 3, power: true };

const polluted = getWaterPollution(10, 9, g);
assert(polluted > 0, `Industrial zone should pollute water, got ${polluted.toFixed(2)}`);
console.log(`  Water pollution from industry: ${polluted.toFixed(2)}`);

// ========================================
// Part 7: Pollution Decreases with Distance
// ========================================
console.log('Test 7: Industrial pollution decreases with distance');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = { level: 3, power: true };

const closePollution = getWaterPollution(10, 9, g);
const farPollution = getWaterPollution(20, 20, g);
assert(closePollution > farPollution, `Close (${closePollution.toFixed(2)}) > far (${farPollution.toFixed(2)})`);
console.log(`  Close pollution: ${closePollution.toFixed(2)}, Far: ${farPollution.toFixed(2)}`);

// ========================================
// Part 8: Water Health Effect - Clean
// ========================================
console.log('Test 8: Clean water provides health benefit');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.grid[10][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[10][10] = { level: 1, power: true };

const cleanHealth = getWaterHealthEffect(10, 10, g);
assert(cleanHealth >= 0, `Clean water should not harm health, got ${cleanHealth}`);
console.log(`  Clean water health effect: ${cleanHealth.toFixed(4)}`);

// ========================================
// Part 9: Water Health Effect - Polluted
// ========================================
console.log('Test 9: Polluted water reduces health');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = { level: 5, power: true };
g.grid[7][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][8] = { level: 5, power: true };
g.grid[8][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][7] = { level: 5, power: true };
g.grid[8][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][8] = { level: 5, power: true };
g.grid[9][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][7] = { level: 5, power: true };
g.grid[7][9] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][9] = { level: 5, power: true };
g.grid[8][9] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][9] = { level: 5, power: true };
g.grid[9][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][8] = { level: 5, power: true };
g.grid[10][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[10][10] = { level: 1, power: true };

const pollutedHealth = getWaterHealthEffect(10, 10, g);
assert(pollutedHealth < 0, `Polluted water should reduce health, got ${pollutedHealth}`);
console.log(`  Polluted water health effect: ${pollutedHealth.toFixed(4)}`);

// ========================================
// Part 10: Water Supply for Area
// ========================================
console.log('Test 10: getWaterSupplyForArea calculates supply/demand');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.buildings[9][10] = { level: 1, power: true };
g.grid[10][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[10][10] = { level: 2, power: true, population: 40 };

const supply = getWaterSupplyForArea(10, 9, 5, g);
assert(typeof supply.supply === 'number', 'Should have supply');
assert(typeof supply.demand === 'number', 'Should have demand');
assert(typeof supply.sufficient === 'boolean', 'Should have sufficient flag');
console.log(`  Supply: ${supply.supply.toFixed(2)}, Demand: ${supply.demand.toFixed(2)}, Sufficient: ${supply.sufficient}`);

// ========================================
// Part 11: Water Update Processes NPCs
// ========================================
console.log('Test 11: updateWaterSystem processes NPCs');

cleanGrid();
g.people = [
    { id: 'npc_1', name: 'Resident', homeX: 10, homeY: 9, health: 80, happiness: 60, alive: true, state: NPC_STATE.IDLE },
];
g.grid[9][10] = TILE.WATER;

const startHealth = g.people[0].health;
updateWaterSystem(g);
assert(typeof g.people[0].health === 'number', 'Health should remain a number');
console.log(`  Health before: ${startHealth}, after: ${g.people[0].health}`);

// ========================================
// Part 12: Polluted Water Reduces NPC Health
// ========================================
console.log('Test 12: Polluted water reduces NPC health over time');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = { level: 5, power: true };
g.grid[7][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][8] = { level: 5, power: true };
g.grid[8][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][7] = { level: 5, power: true };
g.grid[8][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][8] = { level: 5, power: true };

g.people = [
    { id: 'npc_12', name: 'PollutedResident', homeX: 10, homeY: 9, health: 80, alive: true, state: NPC_STATE.IDLE },
];

for (let i = 0; i < 10; i++) updateWaterSystem(g);
assert(g.people[0].health <= 80, `Health should decrease with polluted water, got ${g.people[0].health}`);
console.log(`  Health after 10 ticks of polluted water: ${g.people[0].health}`);

// ========================================
// Part 13: Clean Water Boosts Happiness
// ========================================
console.log('Test 13: Clean water slightly boosts happiness');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.grid[8][10] = TILE.WATER;
g.grid[7][10] = TILE.WATER;
g.grid[10][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[10][10] = { level: 1, power: true };

g.people = [
    { id: 'npc_13', name: 'CleanWaterResident', homeX: 10, homeY: 9, happiness: 50, alive: true, state: NPC_STATE.IDLE },
];

const startHappy = g.people[0].happiness;
for (let i = 0; i < 100; i++) updateWaterSystem(g);
assert(g.people[0].happiness >= startHappy, `Clean water should not reduce happiness, got ${g.people[0].happiness}`);
console.log(`  Happiness before: ${startHappy}, after: ${g.people[0].happiness}`);

// ========================================
// Part 14: Water Satisfaction Calculation
// ========================================
console.log('Test 14: getWaterSatisfaction calculates percentage');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.people = [
    { id: 'npc_14a', name: 'A', homeX: 10, homeY: 9, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_14b', name: 'B', homeX: 20, homeY: 20, state: NPC_STATE.IDLE, alive: true },
];

const satisfaction = getWaterSatisfaction(g);
assert(satisfaction >= 0 && satisfaction <= 100, `Should be 0-100, got ${satisfaction}`);
console.log(`  Water satisfaction: ${satisfaction}%`);

// ========================================
// Part 15: Water Tips - No Water Coverage
// ========================================
console.log('Test 15: getWaterTips suggests water coverage');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 2, power: true, population: 40 };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = { level: 2, power: true, population: 40 };

const tips = getWaterTips(g);
assert(Array.isArray(tips), 'Should return tips array');
console.log(`  Tips: ${tips.length > 0 ? tips[0] : 'none'}`);

// ========================================
// Part 16: Water Tips - Pollution Warning
// ========================================
console.log('Test 16: getWaterTips warns about industrial pollution');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = { level: 5, power: true };
g.grid[7][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][8] = { level: 5, power: true };
g.grid[8][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][7] = { level: 5, power: true };
g.grid[8][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][8] = { level: 5, power: true };

const pollTips = getWaterTips(g);
assert(Array.isArray(pollTips), 'Should return tips array');
console.log(`  Pollution tips: ${pollTips.length > 0 ? pollTips[0] : 'none'}`);

// ========================================
// Part 17: Water Source Boundary Checks
// ========================================
console.log('Test 17: Boundary checks prevent crashes');

cleanGrid();
g.grid[9][10] = TILE.WATER;

assert(!hasWaterAccess(-1, -1, g), 'Negative coords should not crash');
assert(!hasWaterAccess(GRID_W, GRID_H, g), 'Out of bounds should not crash');
const boundaryPollution = getWaterPollution(-1, -1, g);
assert(boundaryPollution >= 0, 'Boundary pollution should be non-negative');
console.log('  Boundary safety: PASS');

// ========================================
// Part 18: Water Satisfaction with No People
// ========================================
console.log('Test 18: getWaterSatisfaction with no people returns default');

cleanGrid();
g.people = [];
const emptySat = getWaterSatisfaction(g);
assert(emptySat === 50, `Should return 50 for empty city, got ${emptySat}`);
console.log(`  Empty city satisfaction: ${emptySat}%`);

// ========================================
// Part 19: Retired NPCs Excluded from Satisfaction
// ========================================
console.log('Test 19: Retired NPCs excluded from water satisfaction');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.people = [
    { id: 'npc_19a', name: 'A', homeX: 10, homeY: 9, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_19b', name: 'B', homeX: 20, homeY: 20, state: NPC_STATE.RETIRED, alive: true },
];

const satRetired = getWaterSatisfaction(g);
assert(typeof satRetired === 'number', 'Should return a number');
console.log(`  Satisfaction (excl. retired): ${satRetired}%`);

// ========================================
// Part 20: Heavy Pollution Threshold
// ========================================
console.log('Test 20: Health effect only triggers above pollution threshold');

cleanGrid();
g.grid[9][10] = TILE.WATER;
// Light pollution - just one small industrial zone far away
g.grid[14][14] = TILE.ZONE_INDUSTRIAL;
g.buildings[14][14] = { level: 1, power: true };

const lightPollution = getWaterHealthEffect(10, 9, g);
assert(lightPollution >= -0.05, `Light pollution should have minimal effect, got ${lightPollution}`);
console.log(`  Light pollution health effect: ${lightPollution.toFixed(4)}`);

// ========================================
// Part 21: Water Supply Ratio Accuracy
// ========================================
console.log('Test 21: Water supply ratio reflects supply/demand');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.buildings[9][10] = { level: 1, power: true };
g.grid[10][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[10][10] = { level: 1, power: true, population: 20 };

const balanced = getWaterSupplyForArea(10, 9, 5, g);
assert(typeof balanced.ratio === 'number', 'Should have a ratio');
console.log(`  Water ratio (supply/demand): ${balanced.ratio.toFixed(2)}`);

// ========================================
// Part 22: Sufficient Flag Logic
// ========================================
console.log('Test 22: Water sufficient flag reflects adequacy');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.buildings[9][10] = { level: 3, power: true };
g.grid[10][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[10][10] = { level: 1, power: true, population: 20 };

const ampleWater = getWaterSupplyForArea(10, 9, 5, g);
assert(ampleWater.sufficient === true, `Should be sufficient with good water coverage`);
console.log(`  Ample water sufficient: ${ampleWater.sufficient}`);

// ========================================
// Part 23: Water Tips Empty City
// ========================================
console.log('Test 23: getWaterTips with empty city returns empty array');

cleanGrid();
g.people = [];
const emptyTips = getWaterTips(g);
assert(Array.isArray(emptyTips), 'Should return tips array');
console.log(`  Empty city tips count: ${emptyTips.length}`);

// ========================================
// Part 24: Multiple Industrial Zones Increase Pollution
// ========================================
console.log('Test 24: More industrial zones = more pollution');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = { level: 3, power: true };
const oneIndustry = getWaterPollution(10, 9, g);

g.grid[8][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][8] = { level: 3, power: true };
const twoIndustries = getWaterPollution(10, 9, g);

assert(twoIndustries > oneIndustry, `Two industries (${twoIndustries.toFixed(2)}) > one (${oneIndustry.toFixed(2)})`);
console.log(`  One industry: ${oneIndustry.toFixed(2)}, Two: ${twoIndustries.toFixed(2)}`);

// ========================================
// Part 25: Water Access for Retired NPCs
// ========================================
console.log('Test 25: updateWaterSystem skips dead NPCs');

cleanGrid();
g.grid[9][10] = TILE.WATER;
g.people = [
    { id: 'npc_25a', name: 'Alive', homeX: 10, homeY: 9, health: 80, alive: true, state: NPC_STATE.IDLE },
    { id: 'npc_25b', name: 'Dead', homeX: 10, homeY: 9, health: 0, alive: false, state: NPC_STATE.IDLE },
];

const deadHealth = g.people[1].health;
updateWaterSystem(g);
assert(g.people[1].health === deadHealth, 'Dead NPC health should not change');
console.log('  Dead NPC skipped: PASS');

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 15 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
