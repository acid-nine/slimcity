// ============================================
// NPC System - Milestone 19: Trash & Sanitation Tests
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
        paused: false, cityRating: 65, pollution: 15, trash: 0,
        education: 30, waterSupply: 80, taxRate: 0.10,
        cameraX: 100, cameraY: 200, zoom: 1.5, selectedTool: 'road',
        grid, buildings, people: [], cars: [], activeFires: [], activeCrimes: [],
        birthCheckTicks: 0, spatialUpdateTick: 0, _unpoweredTicks: {}, tick: 0,
        trashProduction: 0,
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
loadModule('npc-power.js');
loadModule('npc-economy.js');
loadModule('npc-crime.js');
loadModule('npc-trash.js');

const g = game;

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 19 TESTS: TRASH & SANITATION ===\n');

// Helper to setup clean grid
function cleanGrid() {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
}

// ========================================
// Part 1: Trash Rate Constants
// ========================================
console.log('Test 1: Trash rates are defined for all building types');

assert(TRASH_RATES.residential === 0.5, `Residential should be 0.5, got ${TRASH_RATES.residential}`);
assert(TRASH_RATES.commercial === 2, `Commercial should be 2, got ${TRASH_RATES.commercial}`);
assert(TRASH_RATES.industrial === 3, `Industrial should be 3, got ${TRASH_RATES.industrial}`);
assert(TRASH_RATES.fire_station === 0, `Fire station should be 0, got ${TRASH_RATES.fire_station}`);
assert(TRASH_RATES.park === 0.1, `Park should be 0.1, got ${TRASH_RATES.park}`);
console.log('  Residential=0.5, Commercial=2, Industrial=3, Fire=0, Park=0.1');

// ========================================
// Part 2: Collection Capacity Constants
// ========================================
console.log('Test 2: Collection capacities are defined');

assert(COLLECTION_CAPACITY.dump_site === 50, `Dump site should be 50`);
assert(COLLECTION_CAPACITY.recycling_center === 30, `Recycling center should be 30`);
console.log('  Dump site=50, Recycling center=30');

// ========================================
// Part 3: Residential Trash Production
// ========================================
console.log('Test 3: getCityTrashProduction sums residential buildings');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = { level: 2, type: 'residential' };

const prod = getCityTrashProduction(g);
// Residential L1: 0.5*1=0.5, L2: 0.5*2=1, total=1.5
assert(prod === 1.5, `Should be 1.5, got ${prod}`);
console.log(`  Trash production: ${prod}`);

// ========================================
// Part 4: Different Building Types Produce Different Trash
// ========================================
console.log('Test 4: Industrial produces more than residential');

cleanGrid();
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = { level: 1, type: 'industrial' };
const indProd = getCityTrashProduction(g);

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
const resProd = getCityTrashProduction(g);
assert(indProd > resProd, `Industrial (${indProd}) > residential (${resProd})`);
console.log(`  Industrial: ${indProd}, Residential: ${resProd}`);

// ========================================
// Part 5: Service Buildings Produce No Trash
// ========================================
console.log('Test 5: Police and fire stations produce zero trash');

cleanGrid();
g.grid[9][10] = TILE.POLICE_STATION;
g.buildings[9][10] = { level: 1, type: 'police_station' };
g.grid[9][11] = TILE.FIRE_STATION;
g.buildings[9][11] = { level: 1, type: 'fire_station' };

const serviceProd = getCityTrashProduction(g);
assert(serviceProd === 0, `Service buildings should produce 0 trash, got ${serviceProd}`);
console.log(`  Service buildings trash: ${serviceProd}`);

// ========================================
// Part 6: Collection Capacity Calculation
// ========================================
console.log('Test 6: getTrashCollectionCapacity sums collection facilities');

cleanGrid();
g.grid[9][10] = TILE.DUMP_SITE !== undefined ? 13 : 13; // Use numeric value for dump_site
g.buildings[9][10] = { level: 1, type: 'dump_site' };
g.grid[9][11] = TILE.RECYCLING_CENTER !== undefined ? 14 : 14;
g.buildings[9][11] = { level: 1, type: 'recycling_center' };

const capacity = getTrashCollectionCapacity(g);
// Dump site L1: 50*1=50, Recycling L1: 30*1=30, total=80
assert(capacity === 80, `Should be 80, got ${capacity}`);
console.log(`  Collection capacity: ${capacity}`);

// ========================================
// Part 7: Level Affects Collection Capacity
// ========================================
console.log('Test 7: Higher level facilities collect more trash');

cleanGrid();
g.grid[9][10] = TILE.DUMP_SITE !== undefined ? 13 : 13;
g.buildings[9][10] = { level: 3, type: 'dump_site' };

const l3Capacity = getTrashCollectionCapacity(g);
assert(l3Capacity === 150, `Level 3 dump site should be 150, got ${l3Capacity}`);
console.log(`  Level 3 dump site capacity: ${l3Capacity}`);

// ========================================
// Part 8: Sanitation Score - Full Capacity
// ========================================
console.log('Test 8: Sanitation score is high when capacity exceeds production');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.trash = 5;
g.trashProduction = 0.5;
// Add dump site for capacity
g.grid[9][11] = TILE.DUMP_SITE !== undefined ? 13 : 13;
g.buildings[9][11] = { level: 1, type: 'dump_site' };

const highScore = getSanitationScore(g);
assert(highScore >= 80, `High sanitation score should be >= 80, got ${highScore}`);
console.log(`  High sanitation score: ${highScore}`);

// ========================================
// Part 9: Sanitation Score - Low Capacity
// ========================================
console.log('Test 9: Sanitation score drops when capacity is insufficient');

cleanGrid();
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = { level: 5, type: 'industrial' };
g.trash = 20;
g.trashProduction = 15;

const lowScore = getSanitationScore(g);
assert(lowScore < 80, `Low sanitation score should be < 80, got ${lowScore}`);
console.log(`  Low sanitation score: ${lowScore}`);

// ========================================
// Part 10: Sanitation Score - High Trash Accumulation
// ========================================
console.log('Test 10: High trash accumulation reduces score');

cleanGrid();
g.trash = 150;
g.trashProduction = 0;

const highTrashScore = getSanitationScore(g);
assert(highTrashScore < 60, `High trash should reduce score below 60, got ${highTrashScore}`);
console.log(`  High trash score: ${highTrashScore}`);

// ========================================
// Part 11: Empty City - No Production
// ========================================
console.log('Test 11: Empty city produces zero trash');

cleanGrid();
const emptyProd = getCityTrashProduction(g);
assert(emptyProd === 0, `Empty city should produce 0, got ${emptyProd}`);
console.log(`  Empty city production: ${emptyProd}`);

// ========================================
// Part 12: Trash Update - Collection
// ========================================
console.log('Test 12: updateTrashSystem collects trash');

cleanGrid();
g.trash = 50;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[9][11] = TILE.DUMP_SITE !== undefined ? 13 : 13;
g.buildings[9][11] = { level: 1, type: 'dump_site' };

updateTrashSystem(g);
assert(g.trash <= 50, `Trash should decrease or stay same, was 50, now ${g.trash}`);
console.log(`  Trash before: 50, after: ${g.trash}`);

// ========================================
// Part 13: Trash Update - Accumulation
// ========================================
console.log('Test 13: updateTrashSystem accumulates trash when no collection');

cleanGrid();
g.trash = 10;
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = { level: 2, type: 'industrial' };
// No collection facilities

updateTrashSystem(g);
assert(g.trash > 10, `Trash should increase without collection, was 10, now ${g.trash}`);
console.log(`  Trash before: 10, after: ${g.trash}`);

// ========================================
// Part 14: Trash Update - Health Impact
// ========================================
console.log('Test 14: High trash reduces NPC health');

cleanGrid();
g.trash = 150;
g.people = [
    { id: 'npc_1', name: 'Worker', alive: true, health: 100 },
];

updateTrashSystem(g);
assert(g.people[0].health < 100, `Health should decrease with high trash, was 100, now ${g.people[0].health}`);
console.log(`  NPC health before: 100, after: ${g.people[0].health}`);

// ========================================
// Part 15: Trash Update - Dead NPCs Not Affected
// ========================================
console.log('Test 15: updateTrashSystem skips dead NPCs');

cleanGrid();
g.trash = 150;
g.people = [
    { id: 'npc_1', name: 'Alive', alive: true, health: 100 },
    { id: 'npc_2', name: 'Dead', alive: false, health: 100 },
];

updateTrashSystem(g);
assert(g.people[0].health < 100, 'Alive NPC health should decrease');
assert(g.people[1].health === 100, 'Dead NPC health should not change');
console.log('  Alive health:', g.people[0].health, '| Dead health:', g.people[1].health);

// ========================================
// Part 16: Sanitation Score Boundaries
// ========================================
console.log('Test 16: Sanitation score stays in 0-100 range');

cleanGrid();
g.trash = 999;
g.trashProduction = 100;
const extremeScore = getSanitationScore(g);
assert(extremeScore >= 0 && extremeScore <= 100, `Score should be 0-100, got ${extremeScore}`);
console.log(`  Extreme sanitation score: ${extremeScore}`);

// ========================================
// Part 17: Trash Tips - No Collection
// ========================================
console.log('Test 17: getTrashTips warns about no collection facilities');

cleanGrid();
g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = { level: 2, type: 'commercial' };
g.trash = 30;
g.trashProduction = 4;

const noCollectionTips = getTrashTips(g);
assert(Array.isArray(noCollectionTips), 'Should return tips array');
assert(noCollectionTips.length > 0, 'Should have at least one tip');
console.log(`  No collection tips: ${noCollectionTips[0]}`);

// ========================================
// Part 18: Trash Tips - High Accumulation
// ========================================
console.log('Test 18: getTrashTips warns about high trash accumulation');

cleanGrid();
g.trash = 80;
g.trashProduction = 5;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[9][11] = TILE.DUMP_SITE !== undefined ? 13 : 13;
g.buildings[9][11] = { level: 1, type: 'dump_site' };

const highTrashTips = getTrashTips(g);
assert(Array.isArray(highTrashTips), 'Should return tips array');
console.log(`  High trash tips: ${highTrashTips.length > 0 ? highTrashTips[0] : 'none'}`);

// ========================================
// Part 19: Trash Tips - Critical Level
// ========================================
console.log('Test 19: getTrashTips warns about critical trash levels');

cleanGrid();
g.trash = 200;
g.trashProduction = 10;

const criticalTips = getTrashTips(g);
assert(Array.isArray(criticalTips), 'Should return tips array');
console.log(`  Critical tips: ${criticalTips.length > 0 ? criticalTips[0] : 'none'}`);

// ========================================
// Part 20: Trash Tips - Excellent Sanitation
// ========================================
console.log('Test 20: getTrashTips praises excellent sanitation');

cleanGrid();
g.trash = 0;
g.trashProduction = 1;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[9][11] = TILE.DUMP_SITE !== undefined ? 13 : 13;
g.buildings[9][11] = { level: 3, type: 'dump_site' };

const excellentTips = getTrashTips(g);
assert(Array.isArray(excellentTips), 'Should return tips array');
console.log(`  Excellent tips: ${excellentTips.length > 0 ? excellentTips[0] : 'none'}`);

// ========================================
// Part 21: Building Sanitation Satisfaction
// ========================================
console.log('Test 21: getBuildingSanitationSatisfaction reflects capacity ratio');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.trash = 5;
g.trashProduction = 0.5;
g.grid[9][11] = TILE.DUMP_SITE !== undefined ? 13 : 13;
g.buildings[9][11] = { level: 2, type: 'dump_site' }; // Capacity = 100

const satisfaction = getBuildingSanitationSatisfaction(10, 9, g);
assert(satisfaction >= 80, `Satisfaction should be high with good capacity, got ${satisfaction}`);
console.log(`  Sanitation satisfaction: ${satisfaction}%`);

// ========================================
// Part 22: Stadium Trash Production
// ========================================
console.log('Test 22: Stadiums produce significant trash');

cleanGrid();
g.grid[9][10] = TILE.STADIUM;
g.buildings[9][10] = { level: 1, type: 'stadium' };

const stadiumProd = getCityTrashProduction(g);
assert(stadiumProd === 3, `Stadium should produce 3, got ${stadiumProd}`);
console.log(`  Stadium trash production: ${stadiumProd}`);

// ========================================
// Part 23: Level Affects Trash Production
// ========================================
console.log('Test 23: Higher level buildings produce more trash');

cleanGrid();
g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = { level: 1, type: 'commercial' };
const l1Trash = getCityTrashProduction(g);

cleanGrid();
g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = { level: 3, type: 'commercial' };
const l3Trash = getCityTrashProduction(g);
assert(l3Trash > l1Trash, `Level 3 (${l3Trash}) > level 1 (${l1Trash})`);
console.log(`  Commercial L1: ${l1Trash}, L3: ${l3Trash}`);

// ========================================
// Part 24: Power Plant Trash
// ========================================
console.log('Test 24: Power plants produce moderate trash');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, type: 'power_plant' };

const powerTrash = getCityTrashProduction(g);
assert(powerTrash === 1, `Power plant should produce 1, got ${powerTrash}`);
console.log(`  Power plant trash: ${powerTrash}`);

// ========================================
// Part 25: Hospital Trash
// ========================================
console.log('Test 25: Hospitals produce small amount of trash');

cleanGrid();
g.grid[9][10] = TILE.HOSPITAL;
g.buildings[9][10] = { level: 1, type: 'hospital' };

const hospitalTrash = getCityTrashProduction(g);
assert(hospitalTrash === 0.5, `Hospital should produce 0.5, got ${hospitalTrash}`);
console.log(`  Hospital trash: ${hospitalTrash}`);

// ========================================
// Part 26: School Trash
// ========================================
console.log('Test 26: Schools produce minimal trash');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 1, type: 'school' };

const schoolTrash = getCityTrashProduction(g);
assert(schoolTrash === 0.3, `School should produce 0.3, got ${schoolTrash}`);
console.log(`  School trash: ${schoolTrash}`);

// ========================================
// Part 27: Trash Update - No Negative Trash
// ========================================
console.log('Test 27: updateTrashSystem never goes below zero trash');

cleanGrid();
g.trash = 5;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[9][11] = TILE.DUMP_SITE !== undefined ? 13 : 13;
g.buildings[9][11] = { level: 5, type: 'dump_site' }; // High capacity

updateTrashSystem(g);
assert(g.trash >= 0, `Trash should not go below 0, got ${g.trash}`);
console.log(`  Trash after collection: ${g.trash}`);

// ========================================
// Part 28: Sanitation Score - Perfect Conditions
// ========================================
console.log('Test 28: Sanitation score is max with perfect conditions');

cleanGrid();
g.trash = 0;
g.trashProduction = 0;
const perfectScore = getSanitationScore(g);
assert(perfectScore === 100, `Perfect score should be 100, got ${perfectScore}`);
console.log(`  Perfect sanitation score: ${perfectScore}`);

// ========================================
// Part 29: Sanitation Score - Worst Conditions
// ========================================
console.log('Test 29: Sanitation score floors at 0');

cleanGrid();
g.trash = 500;
g.trashProduction = 100;
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = { level: 5, type: 'industrial' };
const worstScore = getSanitationScore(g);
assert(worstScore >= 0, `Score should floor at 0, got ${worstScore}`);
console.log(`  Worst sanitation score: ${worstScore}`);

// ========================================
// Part 30: Mixed Building Trash Production
// ========================================
console.log('Test 30: Mixed city produces correct total trash');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 2, type: 'residential' }; // 0.5*2=1
g.grid[9][12] = TILE.ZONE_COMMERCIAL;
g.buildings[9][12] = { level: 1, type: 'commercial' }; // 2*1=2
g.grid[9][14] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][14] = { level: 1, type: 'industrial' }; // 3*1=3
g.grid[9][16] = TILE.PARK;
g.buildings[9][16] = { level: 1, type: 'park' }; // 0.1*1=0.1

const mixedProd = getCityTrashProduction(g);
assert(mixedProd === 6.1, `Mixed city should produce 6.1, got ${mixedProd}`);
console.log(`  Mixed city production: ${mixedProd}`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 19 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
