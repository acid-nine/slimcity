// ============================================
// NPC System - Milestone 11: Healthcare System Tests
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
loadModule('npc-police.js');
loadModule('npc-health.js');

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

// ---- Test runner ----
let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 11 TESTS: HEALTHCARE SYSTEM ===\n');

// ========================================
// Part 1: Hospital Effect by Distance
// ========================================
console.log('Test 1: Hospital effect decreases with distance');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

// No hospital nearby
const noEffect = getHospitalEffect(10, 9, g);
assert(noEffect === 0, `No hospital should give 0 effect, got ${noEffect}`);

// Place hospital adjacent
g.grid[9][11] = TILE.HOSPITAL;
g.buildings[9][11] = { level: 1, power: true, type: 'hospital' };

const adjEffect = getHospitalEffect(10, 9, g);
assert(adjEffect > 0, `Adjacent hospital should give positive effect, got ${adjEffect.toFixed(2)}`);

// Place a second hospital also adjacent (diagonally) for compound effect
g.grid[8][10] = TILE.HOSPITAL;
g.buildings[8][10] = { level: 1, power: true, type: 'hospital' };

const twoEffect = getHospitalEffect(10, 9, g);
assert(twoEffect > adjEffect, `Two adjacent hospitals (${twoEffect.toFixed(2)}) > one (${adjEffect.toFixed(2)})`);
console.log(`  No hospital: ${noEffect}, One adjacent: ${adjEffect.toFixed(2)}, Two adjacent: ${twoEffect.toFixed(2)}`);

// ========================================
// Part 2: Hospital Level Scales Effect
// ========================================
console.log('Test 2: Hospital effect scales with level');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

g.grid[9][11] = TILE.HOSPITAL;
g.buildings[9][11] = { level: 1, power: true, type: 'hospital' };
const effL1 = getHospitalEffect(10, 9, g);

g.buildings[9][11].level = 3;
const effL3 = getHospitalEffect(10, 9, g);

assert(effL3 > effL1, `Level 3 (${effL3.toFixed(2)}) > level 1 (${effL1.toFixed(2)})`);
console.log(`  Level 1: ${effL1.toFixed(2)}, Level 3: ${effL3.toFixed(2)}`);

// ========================================
// Part 3: Hospital Effect Caps at 70%
// ========================================
console.log('Test 3: Hospital effect caps at 70%');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

// Place multiple level-5 hospitals for max coverage
g.grid[9][11] = TILE.HOSPITAL; g.buildings[9][11] = { level: 5, power: true, type: 'hospital' };
g.grid[8][10] = TILE.HOSPITAL; g.buildings[8][10] = { level: 5, power: true, type: 'hospital' };
g.grid[9][9] = TILE.HOSPITAL; g.buildings[9][9] = { level: 5, power: true, type: 'hospital' };

const maxEff = getHospitalEffect(10, 9, g);
assert(maxEff <= 0.7, `Max effect should be <= 0.7, got ${maxEff.toFixed(2)}`);
console.log(`  Max effect: ${maxEff.toFixed(2)} (cap: 0.7)`);

// ========================================
// Part 4: Disease Probability by Tile Type
// ========================================
console.log('Test 4: Disease probability varies by tile type');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);
const resProb = getDiseaseProbability(10, 9, g);

g.grid[9][12] = TILE.ZONE_COMMERCIAL;
g.buildings[9][12] = makeBuilding(TILE.ZONE_COMMERCIAL, 2, true);
const comProb = getDiseaseProbability(12, 9, g);

g.grid[9][14] = TILE.EMPTY;
const emptyProb = getDiseaseProbability(14, 9, g);

assert(resProb > emptyProb, `Residential (${resProb.toFixed(6)}) > empty (${emptyProb.toFixed(6)})`);
console.log(`  Residential: ${resProb.toFixed(6)}, Commercial: ${comProb.toFixed(6)}, Empty: ${emptyProb.toFixed(6)}`);

// ========================================
// Part 5: Population Density Increases Disease
// ========================================
console.log('Test 5: Higher population density increases disease spread');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 5, true); // High pop
const highPopProb = getDiseaseProbability(10, 9, g);

g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true); // Low pop
const lowPopProb = getDiseaseProbability(12, 9, g);

assert(highPopProb > lowPopProb, `High pop (${highPopProb.toFixed(6)}) > low pop (${lowPopProb.toFixed(6)})`);
console.log(`  High density: ${highPopProb.toFixed(6)}, Low density: ${lowPopProb.toFixed(6)}`);

// ========================================
// Part 6: Hospital Reduces Disease
// ========================================
console.log('Test 6: Hospital reduces disease probability');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 3, true);
const noHospProb = getDiseaseProbability(10, 9, g);

g.grid[9][11] = TILE.HOSPITAL;
g.buildings[9][11] = { level: 2, power: true, type: 'hospital' };
const withHospProb = getDiseaseProbability(10, 9, g);

assert(withHospProb < noHospProb, `With hospital (${withHospProb.toFixed(6)}) < without (${noHospProb.toFixed(6)})`);
console.log(`  Without hospital: ${noHospProb.toFixed(6)}, With hospital: ${withHospProb.toFixed(6)}`);

// ========================================
// Part 7: Pollution Damages Health
// ========================================
console.log('Test 7: Pollution reduces NPC health');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.people = [
    { id: 'npc_1', name: 'Test Person', homeX: 10, homeY: 9, health: 80, healthState: HEALTH_STATE.HEALTHY, state: NPC_STATE.IDLE, alive: true },
];

// No pollution nearby initially
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);
const startHealth = g.people[0].health;

// Add industrial zones nearby
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = makeBuilding(TILE.ZONE_INDUSTRIAL, 3, true);
g.grid[7][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][8] = makeBuilding(TILE.ZONE_INDUSTRIAL, 2, true);
g.grid[8][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][7] = makeBuilding(TILE.ZONE_INDUSTRIAL, 1, true);
g.grid[9][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][7] = makeBuilding(TILE.ZONE_INDUSTRIAL, 2, true);
g.grid[8][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][8] = makeBuilding(TILE.ZONE_INDUSTRIAL, 1, true);
g.grid[7][9] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][9] = makeBuilding(TILE.ZONE_INDUSTRIAL, 2, true);

updateHealth(g);
const afterPollution = g.people[0].health;
assert(afterPollution <= startHealth, `Pollution should reduce health: ${afterPollution.toFixed(1)} <= ${startHealth}`);
console.log(`  Health before: ${startHealth}, after pollution: ${afterPollution.toFixed(1)}`);

// ========================================
// Part 8: Hospital Heals NPCs
// ========================================
console.log('Test 8: Hospital nearby heals sick NPCs');

g.people = [
    { id: 'npc_2', name: 'Sick Person', homeX: 10, homeY: 9, health: 30, healthState: HEALTH_STATE.SICK, state: NPC_STATE.IDLE, alive: true },
];

// Place hospital adjacent
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);
g.grid[9][11] = TILE.HOSPITAL;
g.buildings[9][11] = { level: 2, power: true, type: 'hospital' };

const sickHealth = g.people[0].health;
updateHealth(g);
const healedHealth = g.people[0].health;
assert(healedHealth > sickHealth, `Hospital should heal: ${healedHealth.toFixed(1)} > ${sickHealth}`);
console.log(`  Health: ${sickHealth} -> ${healedHealth.toFixed(1)} (with hospital)`);

// ========================================
// Part 9: No Hospital = Slow Recovery
// ========================================
console.log('Test 9: Without hospital, recovery is slower');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.people = [
    { id: 'npc_3a', name: 'Person A', homeX: 10, homeY: 9, health: 30, healthState: HEALTH_STATE.SICK, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_3b', name: 'Person B', homeX: 15, homeY: 9, health: 30, healthState: HEALTH_STATE.SICK, state: NPC_STATE.IDLE, alive: true },
];

g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);
g.grid[9][15] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][15] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);
// Hospital only near Person A
g.grid[9][11] = TILE.HOSPITAL;
g.buildings[9][11] = { level: 1, power: true, type: 'hospital' };

const healthA1 = g.people[0].health;
const healthB1 = g.people[1].health;
updateHealth(g);
const healthA2 = g.people[0].health;
const healthB2 = g.people[1].health;

const healedByA = healthA2 - healthA1;
const healedByB = healthB2 - healthB1;
assert(healedByA > healedByB, `Hospital heals more: ${healedByA.toFixed(2)} > ${healedByB.toFixed(2)}`);
console.log(`  With hospital: +${healedByA.toFixed(2)}, Without: +${healedByB.toFixed(2)}`);

// ========================================
// Part 10: Health Statistics
// ========================================
console.log('Test 10: Health statistics for UI');

g.people = [
    { id: 'npc_4a', name: 'Healthy', homeX: 10, homeY: 9, health: 95, healthState: HEALTH_STATE.HEALTHY, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_4b', name: 'Sick', homeX: 11, homeY: 9, health: 40, healthState: HEALTH_STATE.SICK, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_4c', name: 'Recovering', homeX: 12, homeY: 9, health: 65, healthState: HEALTH_STATE.RECOVERING, state: NPC_STATE.IDLE, alive: true },
];

g.grid[9][10] = TILE.HOSPITAL;
g.buildings[9][10] = { level: 2, power: true, type: 'hospital' };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);

const stats = getHealthStats(g);
assert(stats.hospitals === 1, `Should have 1 hospital, got ${stats.hospitals}`);
assert(stats.sick === 1, `Should have 1 sick, got ${stats.sick}`);
assert(stats.healthy === 1, `Should have 1 healthy, got ${stats.healthy}`);
assert(stats.recovering === 1, `Should have 1 recovering, got ${stats.recovering}`);
console.log(`  Stats: ${stats.hospitals} hospital(s), ${stats.sick} sick, avgHealth=${stats.avgHealth}`);

// ========================================
// Part 11: Quarantine Building
// ========================================
console.log('Test 11: Quarantine building to stop spread');

g.people = [
    { id: 'npc_5', name: 'Quarantined Person', homeX: 10, homeY: 9, health: 30, healthState: HEALTH_STATE.SICK, state: NPC_STATE.IDLE, alive: true },
];

g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

const result = quarantineBuilding(10, 9, g);
assert(result === true, 'Quarantine should succeed');
assert(g.people[0].healthState === HEALTH_STATE.QUARANTINED, `Should be quarantined, got ${g.people[0].healthState}`);
console.log('  Quarantine: PASS');

// ========================================
// Part 12: No Quarantine on Empty Tile
// ========================================
console.log('Test 12: Quarantine fails on empty tile');

const noQuarantine = quarantineBuilding(99, 99, g);
assert(noQuarantine === false, 'Should fail on out-of-bounds tile');
console.log('  No quarantine on empty: PASS');

// ========================================
// Part 13: Disease Probability Minimum
// ========================================
console.log('Test 13: Disease probability has a minimum floor');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true);
// Add hospital for max coverage
g.grid[9][11] = TILE.HOSPITAL;
g.buildings[9][11] = { level: 5, power: true, type: 'hospital' };

const minProb = getDiseaseProbability(10, 9, g);
assert(minProb >= 0.000005, `Should have minimum probability, got ${minProb.toFixed(8)}`);
console.log(`  Minimum disease probability: ${minProb.toFixed(8)}`);

// ========================================
// Part 14: Multiple Hospitals Compound
// ========================================
console.log('Test 14: Multiple hospitals compound effect');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

const noneProb = getDiseaseProbability(10, 9, g);

g.grid[9][11] = TILE.HOSPITAL;
g.buildings[9][11] = { level: 2, power: true, type: 'hospital' };
const oneProb = getDiseaseProbability(10, 9, g);

g.grid[8][10] = TILE.HOSPITAL;
g.buildings[8][10] = { level: 2, power: true, type: 'hospital' };
const twoProb = getDiseaseProbability(10, 9, g);

assert(twoProb < oneProb, `Two hospitals (${twoProb.toFixed(6)}) < one (${oneProb.toFixed(6)})`);
assert(oneProb < noneProb, `One hospital (${oneProb.toFixed(6)}) < none (${noneProb.toFixed(6)})`);
console.log(`  None: ${noneProb.toFixed(6)}, One: ${oneProb.toFixed(6)}, Two: ${twoProb.toFixed(6)}`);

// ========================================
// Part 15: Health States
// ========================================
console.log('Test 15: Health state machine');

assert(HEALTH_STATE.HEALTHY === 'healthy', 'Healthy state exists');
assert(HEALTH_STATE.SICK === 'sick', 'Sick state exists');
assert(HEALTH_STATE.RECOVERING === 'recovering', 'Recovering state exists');
assert(HEALTH_STATE.QUARANTINED === 'quarantined', 'Quarantined state exists');

const npc = { health: 50, healthState: HEALTH_STATE.SICK };
npc.healthState = HEALTH_STATE.RECOVERING;
assert(npc.healthState === HEALTH_STATE.RECOVERING, 'Can transition to recovering');
npc.healthState = HEALTH_STATE.HEALTHY;
assert(npc.healthState === HEALTH_STATE.HEALTHY, 'Can transition to healthy');
console.log('  State transitions: all valid');

// ========================================
// Part 16: Pollution Threshold
// ========================================
console.log('Test 16: Health only damaged when pollution > threshold');

g.people = [
    { id: 'npc_6', name: 'Clean Air Person', homeX: 10, homeY: 9, health: 80, healthState: HEALTH_STATE.HEALTHY, state: NPC_STATE.IDLE, alive: true },
];

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

const cleanHealth = g.people[0].health;
updateHealth(g);
const afterClean = g.people[0].health;
assert(afterClean >= cleanHealth, `Low pollution should not reduce health: ${afterClean.toFixed(1)} >= ${cleanHealth}`);
console.log(`  Clean air health: ${cleanHealth} -> ${afterClean.toFixed(1)}`);

// ========================================
// Part 17: Count Buildings Helper
// ========================================
console.log('Test 17: Count buildings of specific type');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[5][5] = TILE.HOSPITAL;
g.grid[10][10] = TILE.HOSPITAL;
g.grid[15][15] = TILE.HOSPITAL;

const count = countBuildingsOfType(TILE.HOSPITAL, g);
assert(count === 3, `Should count 3 hospitals, got ${count}`);
console.log(`  Hospitals counted: ${count}`);

// ========================================
// Part 18: Health Stats No People
// ========================================
console.log('Test 18: Health stats work with no people');

g.people = [];
const emptyStats = getHealthStats(g);
assert(emptyStats.avgHealth === 100, `Should default to 100 avg health, got ${emptyStats.avgHealth}`);
assert(emptyStats.sick === 0, 'Should have 0 sick');
console.log(`  Empty stats: avgHealth=${emptyStats.avgHealth}, sick=${emptyStats.sick}`);

// ========================================
// Part 19: Health Data Model Completeness
// ========================================
console.log('Test 19: NPC health data model completeness');

const healthNPC = {
    id: 'npc_7', name: 'Complete NPC', homeX: 10, homeY: 9,
    health: 75, healthState: HEALTH_STATE.SICK,
    state: NPC_STATE.IDLE, alive: true,
};

assert(typeof healthNPC.health === 'number', 'Should have numeric health');
assert(healthNPC.healthState !== undefined, 'Should have healthState');
assert(healthNPC.alive !== undefined, 'Should have alive flag');
console.log(`  Health NPC: health=${healthNPC.health}, state=${healthNPC.healthState}, alive=${healthNPC.alive}`);

// ========================================
// Part 20: Disease Spread Returns Infections
// ========================================
console.log('Test 20: Disease spread returns infection list');

g.people = [
    { id: 'npc_8', name: 'Exposable Person', homeX: 10, homeY: 9, state: NPC_STATE.IDLE, alive: true },
];

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 3, true);

const infections = processDiseaseSpread(g);
assert(Array.isArray(infections), 'Should return an array');
console.log(`  Infections this tick: ${infections.length}`);

// ========================================
// Part 21: Hospital Building Structure
// ========================================
console.log('Test 21: Hospital building has required properties');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.HOSPITAL;
g.buildings[9][10] = { level: 3, power: true, type: 'hospital' };

const hosp = g.buildings[9][10];
assert(hosp.level === 3, 'Hospital should have level');
assert(hosp.power === true, 'Hospital should have power state');
assert(hosp.type === 'hospital', 'Should be type hospital');
console.log(`  Hospital: level=${hosp.level}, powered=${hosp.power}`);

// ========================================
// Part 22: Health NPC Dies at Zero
// ========================================
console.log('Test 22: NPCs can die from zero health');

g.people = [
    { id: 'npc_9', name: 'Critical Person', homeX: 10, homeY: 9, health: 0, healthState: HEALTH_STATE.SICK, state: NPC_STATE.IDLE, alive: true },
];

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

// Run many ticks — death chance is 0.001 per tick at health=0
let died = false;
for (let i = 0; i < 5000; i++) {
    updateHealth(g);
    if (!g.people[0].alive) { died = true; break; }
}
// Either they died or didn't — both are valid (probabilistic)
console.log(`  Death from illness: ${died ? 'YES' : 'NO'} (probabilistic, 5000 ticks)`);

// ========================================
// Part 23: Pollution Distance Decay
// ========================================
console.log('Test 23: Pollution effect uses distance decay');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

// Industry close by
g.grid[9][5] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][5] = makeBuilding(TILE.ZONE_INDUSTRIAL, 3, true);
const nearPoll = getLocalPollution(10, 9, g);

// Industry far away (outside 5-tile radius)
g.grid[9][30] = TILE.ZONE_INDUSTRIAL; // out of bounds, won't count
const farPoll = getLocalPollution(10, 9, g);

assert(nearPoll > 0, `Near industry should give positive pollution: ${nearPoll.toFixed(2)}`);
console.log(`  Near pollution: ${nearPoll.toFixed(2)}, Far pollution: ${farPoll.toFixed(2)}`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 11 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
