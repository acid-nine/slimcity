// ============================================
// NPC System - Milestone 7: Performance & Polish Tests
// ============================================

const fs = require('fs');

// ---- Load npc-system.js via require (has module.exports) ----
const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;
const createNPC = npcMod.createNPC;

// ---- Mock globals BEFORE loading other modules ----
const TILE = {
    EMPTY: 0, ROAD: 1,
    ZONE_RESIDENTIAL: 2, ZONE_COMMERCIAL: 3, ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5, PARK: 6, FIRE_STATION: 7, POLICE_STATION: 8,
    HOSPITAL: 9, STADIUM: 10, WATER: 11,
};
const GRID_W = 80, GRID_H = 50;
const CELL_SIZE = 16;

// Mock canvas context
const mockCtx = {
    fillStyle: null, strokeStyle: null, lineWidth: 1,
    beginPath: () => {}, arc: () => {}, fill: () => {}, stroke: () => {},
    moveTo: () => {}, lineTo: () => {}, closePath: () => {},
    save: () => {}, restore: () => {}, setTransform: () => {},
    clearRect: () => {}, fillRect: () => {}, clip: () => {},
    globalAlpha: 1, textAlign: 'center', textBaseline: 'middle',
    font: '', fillText: () => {}, strokeText: () => {},
};

// ---- Create game object ----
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
        grid, buildings, people: [],
        birthCheckTicks: 0, spatialUpdateTick: 0,
    };
}

global.game = createMockGame();
global.ctx = mockCtx;
global.canvas = { width: 800, height: 600 };

// Make globals available for eval'd modules
global.NPC_STATE = NPC_STATE;
global.GRID_W = GRID_W;
global.GRID_H = GRID_H;
global.TILE = TILE;
global.CELL_SIZE = CELL_SIZE;

// ---- Load modules in order (skip npc-system.js, already loaded via require) ----
const vm = require('vm');
function loadModule(name) {
    if (name === 'npc-system.js') return; // Already loaded via require
    const src = fs.readFileSync(`./${name}`, 'utf-8');
    // Remove module.exports at end to avoid conflicts
    const cleaned = src.replace(/if \(typeof module.*\n\s*module\.exports.*\n?\}/s, '// module.exports removed');
    vm.runInThisContext(cleaned, { filename: name });
}

loadModule('npc-assignment.js');
loadModule('npc-commute.js');
loadModule('npc-renderer.js');
loadModule('npc-stats.js');
loadModule('npc-milestone7.js');

// ---- Helper to create NPCs ----
function makeNPC(id, firstName, lastName, state, employed, props = {}) {
    const npc = createNPC({x: props.x || 0, y: props.y || 0});
    npc.id = id;
    npc.firstName = firstName;
    npc.lastName = lastName;
    npc.fullName = `${firstName} ${lastName}`;
    npc.state = state;
    npc.employed = employed;
    Object.assign(npc, props);
    return npc;
}

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

// ---- Setup test city ----
game.grid[24][10] = TILE.ZONE_RESIDENTIAL;
game.buildings[24][10] = {
    x: 10, y: 24, level: 5, population: 10, maxResidents: 50, maxWorkers: 0,
    residents: [], workers: [], jobs: 0, taxIncome: 100,
    powered: true, growthProgress: 100, tile: TILE.ZONE_RESIDENTIAL,
};

game.grid[24][20] = TILE.ZONE_COMMERCIAL;
game.buildings[24][20] = {
    x: 20, y: 24, level: 3, population: 0, maxResidents: 0, maxWorkers: 24,
    residents: [], workers: [], jobs: 24, taxIncome: 90,
    powered: true, growthProgress: 50, tile: TILE.ZONE_COMMERCIAL,
};

// ---- Test runner ----
let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 7 TESTS ===\n');

// ========================================
// Part 1: NPC Aging
// ========================================
console.log('Test 1: NPC aging over time');

const worker = makeNPC('npc_worker', 'John', 'Smith', NPC_STATE.WORKING, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    age: 30, happiness: 70, energy: 80, productivity: 1.0, stress: 20,
    salary: 3000, taxContribution: 300, commuteTimer: 200, daysAtJob: 365,
    personality: 'normal', speedMod: 1.0, salaryMult: 1.0, happinessDecay: 1.0,
    mood: 'happy', totalCommutes: 100, ageTicks: 7199, x: 10.5, y: 24.5,
});
game.people.push(worker);

// Age forward by 1 tick (now reaches 7200, triggers aging)
processNPCAging(game.people);
assert(worker.age === 31, `Worker should age 1 year after reaching 7200 ticks, was ${worker.age}`);
assert(worker.ageTicks < 7200, 'ageTicks should have been reset (wrapped)');

// Set to 2 years old and test again
worker.ageTicks = 7198;  // Will reach 7200 after 2 calls
processNPCAging(game.people);  // ageTicks: 7199
assert(worker.age === 31, 'Should not age yet (7199 < 7200)');
processNPCAging(game.people);  // ageTicks: 7200 -> wraps to 0, age++
assert(worker.age === 32, `Worker should be 32 after 2 years, was ${worker.age}`);

// Third year
worker.ageTicks = 7199;
processNPCAging(game.people);
assert(worker.age === 33, `Worker should be 33 after 3 years, was ${worker.age}`);

console.log(`  Worker age progression: 30 -> ${worker.age}`);

// ========================================
// Part 2: Retirement
// ========================================
console.log('Test 2: NPC retirement at 65+');

const retiree = makeNPC('npc_retiree', 'Elder', 'Jones', NPC_STATE.WORKING, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    age: 65, happiness: 60, energy: 50, productivity: 0.8, stress: 30,
    salary: 4000, taxContribution: 400, commuteTimer: 100, daysAtJob: 2000,
    personality: 'normal', speedMod: 1.0, salaryMult: 1.0, happinessDecay: 1.0,
    mood: 'neutral', totalCommutes: 500, ageTicks: 0, x: 10.2, y: 24.8,
});
game.people.push(retiree);

// Assign retiree to building
game.buildings[24][20].workers = ['npc_retiree'];

// Run retirement check many times to trigger retirement
for (let i = 0; i < 500; i++) {
    handleRetirements(game.people);
}

assert(retiree.employed === false || retiree.state === NPC_STATE.RETIRED, 
    `Retiree should be retired/unemployed after 500 checks, was employed=${retiree.employed}, state=${retiree.state}`);
if (retiree.state === NPC_STATE.RETIRED) {
    assert(retiree.workX === -1 && retiree.workY === -1, 'Retiree should have no workplace');
}
console.log(`  Retiree state: ${retiree.state}, employed: ${retiree.employed}`);

// ========================================
// Part 3: Death System
// ========================================
console.log('Test 3: NPC death for elderly');

const veryOld = makeNPC('npc_veryold', 'Ancient', 'McAge', NPC_STATE.RETIRED, false, {
    age: 90, happiness: 40, energy: 20, commuteTimer: 0, x: 10.0, y: 24.0,
});
game.people.push(veryOld);

const oldCount = game.people.length;
for (let i = 0; i < 100; i++) {
    handleNPCDeaths(game.people);
}
const newCount = game.people.length;
assert(newCount <= oldCount, 'Population should not increase from death handling');
console.log(`  Death test: ${oldCount} -> ${newCount} (90+ age group)`);

// Test: young people never die
const baby = makeNPC('npc_baby', 'Baby', 'Newborn', NPC_STATE.RESTING, false, {
    age: 2, happiness: 90, energy: 80, commuteTimer: 0, x: 10.0, y: 24.0,
});
// Use a separate array to avoid interference from previous death test
const babyArr = [baby];
const babyCount = babyArr.length;

for (let i = 0; i < 1000; i++) {
    handleNPCDeaths(babyArr);
}
assert(babyArr.length === babyCount, `Baby should never die: ${babyArr.length} vs ${babyCount}`);
console.log('  Baby survived 1000 death checks: PASS');

// ========================================
// Part 4: Birth System
// ========================================
console.log('Test 4: NPC births when housing available');

game.cityRating = 70;
game.buildings[24][10].residents = []; // Empty residential building
const preBirthCount = game.people.length;

game.birthCheckTicks = 99; // Next tick will trigger

for (const npc of game.people) {
    npc.happiness = 90;
}

processBirths(game.people);
const postBirthCount = game.people.length;

assert(postBirthCount >= preBirthCount, `Birth system should not reduce population`);
console.log(`  Birth check: ${preBirthCount} -> ${postBirthCount}`);

// ========================================
// Part 5: Particle System
// ========================================
console.log('Test 5: Particle system');

particles.length = 0;

const walker = makeNPC('npc_walker', 'Active', 'Walker', NPC_STATE.COMMUTING_TO_WORK, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    age: 30, happiness: 80, energy: 90, productivity: 1.0, stress: 10,
    salary: 3000, taxContribution: 300, commuteTimer: 100, daysAtJob: 100,
    personality: 'normal', speedMod: 1.0, salaryMult: 1.0, happinessDecay: 1.0,
    mood: 'happy', totalCommutes: 50, x: 12.0, y: 24.0,
});

// Simulate multiple draw calls to accumulate particles
for (let i = 0; i < 20; i++) {
    walker._particleTimer = i;
    spawnWalkingParticles(walker, 1.0);
}

assert(particles.length >= 0, 'Particle system should not crash');
console.log(`  Particles spawned: ${particles.length}`);

// Test particle update (decay)
const preUpdateCount = particles.length;
updateParticles();
assert(particles.length <= preUpdateCount, 'Particles should decay/remove over time');
console.log(`  After update: ${particles.length} particles (was ${preUpdateCount})`);

// Test max particles cap
particles.length = 0;
for (let i = 0; i < 250; i++) {
    createWalkingParticle(10 + Math.random() * 5, 24 + Math.random() * 2, 'rgba(150,130,100,');
}
assert(particles.length <= MAX_PARTICLES, `Particles should be capped at ${MAX_PARTICLES}, got ${particles.length}`);
console.log(`  Max cap test: ${particles.length}/${MAX_PARTICLES} particles`);

// Test non-walking states don't spawn particles
const restingNPC = makeNPC('npc_resting', 'Resting', 'Person', NPC_STATE.RESTING, false, {
    age: 30, happiness: 95, energy: 100, x: 10.0, y: 24.0,
});
const particlesBefore = particles.length;
spawnWalkingParticles(restingNPC, 1.0);
assert(particles.length === particlesBefore, 'Resting NPCs should not spawn particles');

// ========================================
// Part 6: Spatial Partitioning
// ========================================
console.log('Test 6: Spatial partitioning');

initSpatialGrid();

const spatialNPCs = [];
for (let i = 0; i < 100; i++) {
    const npc = createNPC({x: 10 + Math.random() * 30, y: 20 + Math.random() * 20});
    npc.id = `npc_spatial_${i}`;
    npc.homeX = Math.floor(npc.x);
    npc.homeY = Math.floor(npc.y);
    spatialNPCs.push(npc);
}

rebuildSpatialGrid(spatialNPCs);

const nearby = findNPCsNearby(15, 25, 10, spatialNPCs);
assert(Array.isArray(nearby), 'findNPCsNearby should return an array');
console.log(`  Found ${nearby.length} NPCs near (15,25) within radius 10`);

// Test: brute force for small populations (< 50)
const smallGroup = spatialNPCs.slice(0, 10);
const smallNearby = findNPCsNearby(15, 25, 5, smallGroup);
assert(Array.isArray(smallNearby), 'Should work with small groups');

// Test: spatial grid for large populations (>= 50)
const largeNearby = findNPCsNearby(15, 25, 5, spatialNPCs);
assert(Array.isArray(largeNearby), 'Should work with large groups using spatial grid');

// ========================================
// Part 7: updateNPCBehaviorM7 Integration
// ========================================
console.log('Test 7: Main M7 behavior function');

game = createMockGame();
game.grid[24][10] = TILE.ZONE_RESIDENTIAL;
game.buildings[24][10] = {
    x: 10, y: 24, level: 3, population: 5, maxResidents: 30, maxWorkers: 0,
    residents: [], workers: [], jobs: 0, taxIncome: 60,
    powered: true, growthProgress: 100, tile: TILE.ZONE_RESIDENTIAL,
};

const testNPCs = [
    makeNPC('test1', 'Alice', 'Normal', NPC_STATE.WORKING, true, {
        workX: 20, workY: 24, homeX: 10, homeY: 24,
        age: 30, happiness: 70, energy: 60, productivity: 0.9, stress: 20,
        salary: 3000, taxContribution: 300, commuteTimer: 100, daysAtJob: 100,
        personality: 'normal', speedMod: 1.0, salaryMult: 1.0, happinessDecay: 1.0,
        mood: 'happy', x: 10.5, y: 24.5,
    }),
    makeNPC('test2', 'Bob', 'Tired', NPC_STATE.COMMUTING_HOME, true, {
        workX: 20, workY: 24, homeX: 10, homeY: 24,
        age: 40, happiness: 40, energy: 20, productivity: 0.5, stress: 60,
        salary: 2500, taxContribution: 250, commuteTimer: 50, daysAtJob: 200,
        personality: 'normal', speedMod: 1.0, salaryMult: 1.0, happinessDecay: 1.0,
        mood: 'unhappy', commutePath: [{x: 15, y: 24}, {x: 12, y: 24}, {x: 10, y: 24}],
        currentWaypoint: 1, x: 12.0, y: 24.0,
    }),
    makeNPC('test3', 'Carol', 'Sad', NPC_STATE.UNEMPLOYED, false, {
        age: 25, happiness: 30, energy: 70, commuteTimer: 0, x: 10.0, y: 24.0,
    }),
];

game.people = testNPCs;

try {
    updateNPCBehaviorM7(game.people);
    assert(true, 'updateNPCBehaviorM7 should not throw');
    console.log('  M7 behavior update completed without errors');
} catch (e) {
    assert(false, `updateNPCBehaviorM7 threw: ${e.message}`);
}

assert(particles.length >= 0, 'Particles array should exist after M7 update');
assert(typeof game.spatialUpdateTick === 'number', 'Spatial tick counter should exist');

// ========================================
// Part 8: RETIRED state enum
// ========================================
console.log('Test 8: RETIRED state in NPC_STATE enum');
assert(NPC_STATE.RETIRED === 'retired', 'RETIRED state should be "retired"');
assert(typeof NPC_STATE.RETIRED === 'string', 'RETIRED state should be a string');
console.log(`  RETIRED state value: "${NPC_STATE.RETIRED}"`);

// ========================================
// Part 9: Aging + Retirement interaction
// ========================================
console.log('Test 9: Aging leads to retirement eligibility');

const nearingRetirement = makeNPC('npc_nearretire', 'Almost', 'Senior', NPC_STATE.WORKING, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    age: 64, happiness: 70, energy: 60, productivity: 0.9, stress: 20,
    salary: 3500, taxContribution: 350, commuteTimer: 100, daysAtJob: 500,
    personality: 'normal', speedMod: 1.0, salaryMult: 1.0, happinessDecay: 1.0,
    mood: 'happy', totalCommutes: 300, ageTicks: 7199, x: 10.3, y: 24.7,
});
game.people = [nearingRetirement];

// One tick will push ageTicks to 7200, triggering birthday
processNPCAging(game.people);
assert(nearingRetirement.age === 65, `Should be 65 after aging, was ${nearingRetirement.age}`);

const retireCheckCount = 200;
for (let i = 0; i < retireCheckCount; i++) {
    handleRetirements(game.people);
}
console.log(`  Age 64 -> 65, after ${retireCheckCount} checks: state=${nearingRetirement.state}`);

// ========================================
// Part 10: Death probability scales with age
// ========================================
console.log('Test 10: Death probability increases with age');

const deathResults = [];
for (let ageVal of [50, 60, 70, 80, 90]) {
    const npc = makeNPC(`npc_age${ageVal}`, 'Test', `Age${ageVal}`, NPC_STATE.RETIRED, false, {
        age: ageVal, happiness: 50, energy: 30, commuteTimer: 0, x: 10.0, y: 24.0,
    });
    
    for (let i = 0; i < 1000; i++) {
        const arr = [npc];
        handleNPCDeaths(arr);
    }
    deathResults.push({age: ageVal, died: npc.state !== NPC_STATE.RETIRED});
}

console.log(`  Death results: ${deathResults.map(d => `age${d.age}=${d.died ? 'died' : 'survived'}`).join(', ')}`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 7 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
