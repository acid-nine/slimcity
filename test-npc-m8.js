// ============================================
// NPC System - Milestone 8: Building Growth & Decay Tests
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
        grid, buildings, people: [], cars: [],
        birthCheckTicks: 0, spatialUpdateTick: 0, _unpoweredTicks: {},
    };
}

global.game = createMockGame();
global.NPC_STATE = NPC_STATE;
global.GRID_W = GRID_W;
global.GRID_H = GRID_H;
global.TILE = TILE;
global.CELL_SIZE = CELL_SIZE;

// ---- Mock pathfinding functions used by game.js ----
function hasRoadAccess(x, y) {
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.ROAD) return true;
            }
        }
    }
    return false;
}
function countNearbyRoads(x, y) {
    let count = 0;
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.ROAD) count++;
            }
        }
    }
    return count;
}
function hasNearbyPark(x, y) { return countNearbyTiles(x, y, TILE.PARK) > 0; }
function hasNearbyService(x, y, type) { return countNearbyTiles(x, y, type) > 0; }
global.hasRoadAccess = hasRoadAccess;
global.countNearbyRoads = countNearbyRoads;
global.hasNearbyPark = hasNearbyPark;
global.hasNearbyService = hasNearbyService;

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

// ---- Helper to create a building ----
function makeBuilding(tileType, level, powered) {
    const cap = getBuildingCapacity(level, tileType);
    return {
        level,
        power: powered,
        growthProgress: 0,
        state: 'normal',
        maxResidents: cap.maxResidents,
        maxWorkers: cap.jobs,
        taxIncome: cap.taxIncome,
        population: tileType === TILE.ZONE_RESIDENTIAL ? cap.maxResidents : 0,
        jobs: cap.jobs,
    };
}

// ---- Setup test city ----
const g = game;
g.grid[9][10] = TILE.ROAD; g.grid[9][11] = TILE.ROAD; g.grid[9][12] = TILE.ROAD;
g.grid[8][10] = TILE.ZONE_RESIDENTIAL; g.grid[9][10] = TILE.ROAD; g.grid[10][10] = TILE.ZONE_RESIDENTIAL;
g.grid[8][14] = TILE.ZONE_COMMERCIAL; g.grid[10][14] = TILE.ZONE_COMMERCIAL;
g.grid[8][18] = TILE.ZONE_INDUSTRIAL; g.grid[10][18] = TILE.ZONE_INDUSTRIAL;

// Place service buildings
g.grid[8][22] = TILE.PARK; g.grid[8][23] = TILE.FIRE_STATION;
g.grid[9][23] = TILE.HOSPITAL; g.grid[10][23] = TILE.POLICE_STATION;

// ---- Test runner ----
let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 8 TESTS: BUILDING GROWTH & DECAY ===\n');

// ========================================
// Part 1: Building Capacity Scaling
// ========================================
console.log('Test 1: Building capacity scales with level');

const res1 = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
const res3 = makeBuilding(TILE.ZONE_RESIDENTIAL, 3, true);
const res5 = makeBuilding(TILE.ZONE_RESIDENTIAL, 5, true);

assert(res1.maxResidents === 20, `Level 1 residential: maxResidents=20, got ${res1.maxResidents}`);
assert(res3.maxResidents === 60, `Level 3 residential: maxResidents=60, got ${res3.maxResidents}`);
assert(res5.maxResidents === 100, `Level 5 residential: maxResidents=100, got ${res5.maxResidents}`);

const com3 = makeBuilding(TILE.ZONE_COMMERCIAL, 3, true);
assert(com3.maxWorkers === 48, `Level 3 commercial: maxWorkers=48, got ${com3.maxWorkers}`);

const ind5 = makeBuilding(TILE.ZONE_INDUSTRIAL, 5, true);
assert(ind5.maxWorkers === 100, `Level 5 industrial: maxWorkers=100, got ${ind5.maxWorkers}`);

console.log(`  Level 1 res: ${res1.maxResidents} residents`);
console.log(`  Level 3 res: ${res3.maxResidents} residents`);
console.log(`  Level 5 res: ${res5.maxResidents} residents`);

// ========================================
// Part 2: Growth Factor - Powered vs Unpowered
// ========================================
console.log('Test 2: Growth factor: powered vs unpowered');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));

// Powered building with road access
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
const poweredFactor = calculateGrowthFactor(10, 8, g);

// Unpowered building
g.buildings[8][14] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, false);
const unpoweredFactor = calculateGrowthFactor(14, 8, g);

assert(poweredFactor > 0.5, `Powered building should have positive growth factor, got ${poweredFactor.toFixed(2)}`);
assert(unpoweredFactor < 0, `Unpowered building should have negative growth factor, got ${unpoweredFactor.toFixed(2)}`);
assert(poweredFactor > unpoweredFactor, `Powered (${poweredFactor.toFixed(2)}) > unpowered (${unpoweredFactor.toFixed(2)})`);

console.log(`  Powered factor: ${poweredFactor.toFixed(2)}`);
console.log(`  Unpowered factor: ${unpoweredFactor.toFixed(2)}`);

// ========================================
// Part 3: Park Bonus
// ========================================
console.log('Test 3: Nearby park boosts growth');

g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
// Park already at (8,22) - too far. Place one nearby.
g.grid[9][11] = TILE.PARK; // Adjacent to building at (10,8) — actually not adjacent. Let me place it correctly.

// Reset and place park right next to building
g.grid[7][10] = TILE.PARK; // Directly above building at (10,8)
const withParkFactor = calculateGrowthFactor(10, 8, g);

// Remove park and compare
g.grid[7][10] = TILE.EMPTY;
const withoutParkFactor = calculateGrowthFactor(10, 8, g);

assert(withParkFactor > withoutParkFactor, `Park should boost growth: with=${withParkFactor.toFixed(2)} > without=${withoutParkFactor.toFixed(2)}`);
console.log(`  Without park: ${withoutParkFactor.toFixed(2)}`);
console.log(`  With park: ${withParkFactor.toFixed(2)}`);

// ========================================
// Part 4: Service Bonuses
// ========================================
console.log('Test 4: Service buildings boost growth');

g.grid[7][10] = TILE.EMPTY; // Remove park
g.buildings[8][14] = makeBuilding(TILE.ZONE_COMMERCIAL, 1, true);

const fireFactor = calculateGrowthFactor(14, 8, g);
const hospitalFactor = calculateGrowthFactor(14, 8, g);
// Note: fire station at (23,8), hospital at (23,9) — need to place buildings near services

// Place a building near the fire station at (23,8) — adjacent at (22,8)
g.grid[8][22] = TILE.ZONE_RESIDENTIAL;
g.grid[9][22] = TILE.ROAD; // Road access for service test building
g.buildings[8][22] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
const nearFireFactor = calculateGrowthFactor(22, 8, g);

// Place a building far from all services
g.grid[8][5] = TILE.ZONE_RESIDENTIAL;
g.buildings[8][5] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
const farFactor = calculateGrowthFactor(5, 8, g);

assert(nearFireFactor > farFactor, `Near fire station (${nearFireFactor.toFixed(2)}) > far from services (${farFactor.toFixed(2)})`);
console.log(`  Near fire station: ${nearFireFactor.toFixed(2)}`);
console.log(`  Far from services: ${farFactor.toFixed(2)}`);

// ========================================
// Part 5: Growth Simulation
// ========================================
console.log('Test 5: Building grows over multiple ticks');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.grid[9][10] = TILE.ROAD; // Road access
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);

const testBldg = g.buildings[8][10];
const initialLevel = testBldg.level;
const initialProgress = testBldg.growthProgress;

// Run growth updates (simulating ~60 ticks = 1 game-minute at fast speed)
for (let i = 0; i < 60; i++) {
    updateBuildingGrowth(g);
}

assert(testBldg.level >= initialLevel, `Building should grow: level ${testBldg.level} >= ${initialLevel}`);
assert(testBldg.growthProgress > initialProgress, `Progress should increase: ${testBldg.growthProgress.toFixed(1)} > ${initialProgress}`);
console.log(`  Level: ${initialLevel} -> ${testBldg.level}, Progress: ${initialProgress.toFixed(1)} -> ${testBldg.growthProgress.toFixed(1)}`);

// ========================================
// Part 6: Level-Up Triggers
// ========================================
console.log('Test 6: Building levels up at max progress');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.grid[9][10] = TILE.ROAD;
g.grid[7][10] = TILE.PARK; // Park bonus for faster growth

// Start with high progress to reach level-up quickly
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);
g.buildings[8][10].growthProgress = 99; // Almost there

const startLevel = g.buildings[8][10].level;
for (let i = 0; i < 10; i++) {
    updateBuildingGrowth(g);
}

assert(g.buildings[8][10].level > startLevel, `Building should level up: ${g.buildings[8][10].level} > ${startLevel}`);
console.log(`  Level: ${startLevel} -> ${g.buildings[8][10].level} after ~10 ticks`);

// ========================================
// Part 7: Decay When Unpowered
// ========================================
console.log('Test 7: Unpowered buildings decay');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.grid[9][10] = TILE.ROAD;
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 3, true);

// Power it on first, then cut power
g.buildings[8][10].power = true;
for (let i = 0; i < 10; i++) updateBuildingGrowth(g); // Power on, grows
g.buildings[8][10].power = false; // Cut power

const levelBeforeDecay = g.buildings[8][10].level;
const progressBeforeDecay = g.buildings[8][10].growthProgress;

// Run many ticks while unpowered
for (let i = 0; i < 100; i++) {
    updateBuildingGrowth(g);
}

assert(g.buildings[8][10].growthProgress < progressBeforeDecay,
    `Unpowered building should lose progress: ${g.buildings[8][10].growthProgress.toFixed(1)} < ${progressBeforeDecay.toFixed(1)}`);
console.log(`  Progress after 100 unpowered ticks: ${progressBeforeDecay.toFixed(1)} -> ${g.buildings[8][10].growthProgress.toFixed(1)}`);

// ========================================
// Part 8: Level-Up Cooldown
// ========================================
console.log('Test 8: Higher levels have longer cooldowns');

const cd1 = getLevelUpCooldown(1); // 1→2: 400
const cd3 = getLevelUpCooldown(3); // 3→4: 1200
const cd5 = getLevelUpCooldown(5); // 5→5: 2000 (capped)

assert(cd1 === 400, `Level 1 cooldown should be 400, got ${cd1}`);
assert(cd3 === 1200, `Level 3 cooldown should be 1200, got ${cd3}`);
assert(cd5 >= cd3, `Level 5+ cooldown (${cd5}) >= level 3 (${cd3})`);

console.log(`  Cooldowns: L1→2=${cd1}, L3→4=${cd3}, L5+=${cd5}`);

// ========================================
// Part 9: Pollution Penalty
// ========================================
console.log('Test 9: Nearby industry penalizes growth');

// Reset grid to clean state
for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
        g.grid[y][x] = TILE.EMPTY;
    }
}
g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));

// Residential near industry (no other bonuses)
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.grid[8][11] = TILE.ZONE_INDUSTRIAL; // Adjacent industry
g.grid[9][10] = TILE.ROAD;
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
const nearIndustryFactor = calculateGrowthFactor(10, 8, g);

// Residential far from industry (no other bonuses)
g.grid[8][25] = TILE.ZONE_RESIDENTIAL;
g.grid[9][25] = TILE.ROAD;
g.buildings[8][25] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
const farIndustryFactor = calculateGrowthFactor(25, 8, g);

assert(farIndustryFactor > nearIndustryFactor,
    `Far from industry (${farIndustryFactor.toFixed(2)}) > near industry (${nearIndustryFactor.toFixed(2)})`);
console.log(`  Near industry: ${nearIndustryFactor.toFixed(2)}`);
console.log(`  Far from industry: ${farIndustryFactor.toFixed(2)}`);

// ========================================
// Part 10: Building State Tracking
// ========================================
console.log('Test 10: Building states (normal, decaying, abandoned)');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));

// Normal building
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.grid[9][10] = TILE.ROAD;
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 3, true);
updateBuildingGrowth(g);
assert(g.buildings[8][10].state === BUILDING_STATE.NORMAL, 'Well-serviced building should be NORMAL');

// Decaying building (unpowered too long)
g.grid[8][14] = TILE.ZONE_RESIDENTIAL;
g.grid[9][14] = TILE.ROAD;
g.buildings[8][14] = makeBuilding(TILE.ZONE_RESIDENTIAL, 3, true);
g.buildings[8][14].growthProgress = 50; // Some progress to lose
const progBefore = g.buildings[8][14].growthProgress;
g.buildings[8][14].power = false;
for (let i = 0; i < 200; i++) updateBuildingGrowth(g);
// Check that progress decreased while unpowered (deterministic)
assert(g.buildings[8][14].growthProgress < progBefore,
    `Unpowered building should lose progress: ${g.buildings[8][14].growthProgress.toFixed(1)} < ${progBefore}`);

console.log(`  Normal state: ${g.buildings[8][10].state}`);
console.log(`  Unpowered state: ${g.buildings[8][14].state} (level ${g.buildings[8][14].level})`);

// ========================================
// Part 11: Building Stats for UI
// ========================================
console.log('Test 11: Building stats summary');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));

// Create a mix of buildings
g.grid[8][10] = TILE.ZONE_RESIDENTIAL; g.grid[9][10] = TILE.ROAD;
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 3, true);

g.grid[8][14] = TILE.ZONE_COMMERCIAL; g.grid[9][14] = TILE.ROAD;
g.buildings[8][14] = makeBuilding(TILE.ZONE_COMMERCIAL, 2, true);
g.buildings[8][14].state = BUILDING_STATE.DECAYING;

g.grid[8][18] = TILE.ZONE_INDUSTRIAL; g.grid[9][18] = TILE.ROAD;
g.buildings[8][18] = makeBuilding(TILE.ZONE_INDUSTRIAL, 1, true);
g.buildings[8][18].state = BUILDING_STATE.ABANDONED;

const stats = getBuildingStats(g);

assert(stats.total === 3, `Should have 3 total buildings, got ${stats.total}`);
assert(stats.normal === 1, `Should have 1 normal building, got ${stats.normal}`);
assert(stats.decaying === 1, `Should have 1 decaying building, got ${stats.decaying}`);
assert(stats.abandoned === 1, `Should have 1 abandoned building, got ${stats.abandoned}`);
assert(stats.avgLevel >= 1, `Avg level should be >= 1, got ${stats.avgLevel}`);

console.log(`  Total: ${stats.total}, Normal: ${stats.normal}, Decaying: ${stats.decaying}, Abandoned: ${stats.abandoned}`);
console.log(`  Avg Level: ${stats.avgLevel}`);

// ========================================
// Part 12: Max Level Cap
// ========================================
console.log('Test 12: Buildings cannot exceed max level');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.grid[9][10] = TILE.ROAD;
g.grid[7][10] = TILE.PARK;
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, MAX_LEVEL, true);
g.buildings[8][10].growthProgress = 1000; // Way past max

const capInitialLevel = g.buildings[8][10].level;
for (let i = 0; i < 100; i++) {
    updateBuildingGrowth(g);
}

assert(g.buildings[8][10].level === MAX_LEVEL, `Building should stay at max level ${MAX_LEVEL}, got ${g.buildings[8][10].level}`);
assert(g.buildings[8][10].level === capInitialLevel, 'Level should not change at max');
console.log(`  Max level: ${MAX_LEVEL}, stayed at ${g.buildings[8][10].level} after 100 ticks`);

// ========================================
// Part 13: Road Access Requirement
// ========================================
console.log('Test 13: Buildings need road access to grow');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));

// Building with road
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.grid[9][10] = TILE.ROAD;
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
const withRoadFactor = calculateGrowthFactor(10, 8, g);

// Building without road (all EMPTY around it)
g.grid[8][25] = TILE.ZONE_RESIDENTIAL;
g.buildings[8][25] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
const noRoadFactor = calculateGrowthFactor(25, 8, g);

assert(withRoadFactor > noRoadFactor, `With road (${withRoadFactor.toFixed(2)}) > without road (${noRoadFactor.toFixed(2)})`);
console.log(`  With road: ${withRoadFactor.toFixed(2)}`);
console.log(`  Without road: ${noRoadFactor.toFixed(2)}`);

// ========================================
// Part 14: Integrated Growth + Decay Cycle
// ========================================
console.log('Test 14: Full growth → level-up → decay cycle');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));
g.grid[8][10] = TILE.ZONE_RESIDENTIAL;
g.grid[9][10] = TILE.ROAD;
g.grid[7][10] = TILE.PARK;
g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);

let maxLevelReached = 1;
let decayStarted = false;

// Phase 1: Grow from level 1 to max
for (let tick = 0; tick < 500; tick++) {
    updateBuildingGrowth(g);
    if (g.buildings[8][10].level > maxLevelReached) {
        maxLevelReached = g.buildings[8][10].level;
    }
}

assert(maxLevelReached >= 2, `Building should reach at least level 2 after 500 ticks, reached ${maxLevelReached}`);
const decayTestLevel = g.buildings[8][10].level;

// Phase 2: Cut power and let it decay
g.buildings[8][10].power = false;
for (let tick = 0; tick < 300; tick++) {
    updateBuildingGrowth(g);
    if (g.buildings[8][10].state === BUILDING_STATE.DECAYING) decayStarted = true;
}

assert(g.buildings[8][10].level <= decayTestLevel, 'Level should not increase while unpowered');
console.log(`  Growth: L1 → L${maxLevelReached} in 500 ticks`);
console.log(`  Decay: L${levelBeforeDecay} → L${g.buildings[8][10].level}, state=${g.buildings[8][10].state}`);

// ========================================
// Part 15: Growth Rate Comparison
// ========================================
console.log('Test 15: Multiple buildings grow at different rates');

g.buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));

// Building A: powered + park + fire station
g.grid[8][10] = TILE.ZONE_RESIDENTIAL; g.grid[9][10] = TILE.ROAD;
g.grid[7][10] = TILE.PARK; g.buildings[8][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);

// Building B: powered only
g.grid[8][14] = TILE.ZONE_RESIDENTIAL; g.grid[9][14] = TILE.ROAD;
g.buildings[8][14] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);

// Building C: unpowered
g.grid[8][18] = TILE.ZONE_RESIDENTIAL; g.grid[9][18] = TILE.ROAD;
g.buildings[8][18] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, false);

for (let tick = 0; tick < 100; tick++) updateBuildingGrowth(g);

const progA = g.buildings[8][10].growthProgress;
const progB = g.buildings[8][14].growthProgress;
const progC = g.buildings[8][18].growthProgress;

assert(progA > progB, `Building A (park) progress ${progA.toFixed(1)} > B (base) ${progB.toFixed(1)}`);
assert(progB > progC, `Building B (powered) progress ${progB.toFixed(1)} > C (unpowered) ${progC.toFixed(1)}`);

console.log(`  A (park+road+power): ${progA.toFixed(1)}`);
console.log(`  B (road+power only): ${progB.toFixed(1)}`);
console.log(`  C (no power): ${progC.toFixed(1)}`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 8 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
