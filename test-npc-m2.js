// Test Milestone 2: Home & Job Assignment System
const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;
const createNPC = npcMod.createNPC;

// Mock the game object and TILE constants
const TILE = {
    EMPTY: 0, ROAD: 1,
    ZONE_RESIDENTIAL: 2, ZONE_COMMERCIAL: 3, ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5, PARK: 6, FIRE_STATION: 7, POLICE_STATION: 8,
    HOSPITAL: 9, STADIUM: 10, WATER: 11,
};

// Create a mock game object
const GRID_W = 20, GRID_H = 15;
const game = {
    grid: Array.from({length: GRID_H}, () => Array(GRID_W).fill(TILE.EMPTY)),
    buildings: Array.from({length: GRID_H}, () => Array(GRID_W).fill(null)),
    people: [],
};

// Load the assignment module (eval since it expects 'game' global)
const fs = require('fs');
const assignCode = fs.readFileSync('npc-assignment.js', 'utf8');
eval(assignCode);

let testsPassed = 0;
let testsFailed = 0;

function assert(condition, msg) {
    if (condition) {
        console.log(`  PASS: ${msg}`);
        testsPassed++;
    } else {
        console.log(`  FAIL: ${msg}`);
        testsFailed++;
    }
}

// Setup test grid
console.log('=== SETUP: Creating test grid ===');
game.grid[5][5] = TILE.ZONE_RESIDENTIAL;  // y=5, x=5 - Residential
game.grid[5][6] = TILE.ZONE_COMMERCIAL;   // y=5, x=6 - Commercial
game.grid[7][5] = TILE.ZONE_INDUSTRIAL;   // y=7, x=5 - Industrial

// Test 1: initBuildingCapacity for residential (x=5, y=5)
console.log('\n=== TEST 1: initBuildingCapacity (Residential) ===');
game.buildings[5][5] = { level: 1, power: true, growthProgress: 0, tile: TILE.ZONE_RESIDENTIAL };
initBuildingCapacity(5, 5);  // bx=5, by=5
const resBldg = game.buildings[5][5];
assert(resBldg !== null, 'Building exists');
assert(Array.isArray(resBldg.residents), 'Has residents array');
assert(resBldg.maxResidents === 10, `maxResidents is 10 (level 1), got ${resBldg.maxResidents}`);

// Test 2: initBuildingCapacity for commercial (x=6, y=5)
console.log('\n=== TEST 2: initBuildingCapacity (Commercial) ===');
game.buildings[5][6] = { level: 1, power: true, growthProgress: 0, tile: TILE.ZONE_COMMERCIAL };
initBuildingCapacity(6, 5);  // bx=6, by=5
const comBldg = game.buildings[5][6];
assert(comBldg !== null, 'Building exists');
assert(Array.isArray(comBldg.workers), 'Has workers array');
assert(comBldg.maxWorkers === 8, `maxWorkers is 8 (level 1), got ${comBldg.maxWorkers}`);

// Test 3: initBuildingCapacity for industrial (x=5, y=7)
console.log('\n=== TEST 3: initBuildingCapacity (Industrial) ===');
game.buildings[7][5] = { level: 1, power: true, growthProgress: 0, tile: TILE.ZONE_INDUSTRIAL };
initBuildingCapacity(5, 7);  // bx=5, by=7
const indBldg = game.buildings[7][5];
assert(indBldg !== null, 'Building exists');
assert(indBldg.maxWorkers === 10, `maxWorkers is 10 (level 1), got ${indBldg.maxWorkers}`);

// Test 4: findAvailableHome
console.log('\n=== TEST 4: findAvailableHome ===');
const home = findAvailableHome(5, 5);
assert(home !== null, 'Found available home');
assert(home.x === 5 && home.y === 5, `At (5,5), got (${home.x},${home.y})`);
assert(home.building === resBldg, 'Returns correct building');

// Test 5: findAvailableJob (commercial at x=6, y=5)
console.log('\n=== TEST 5: findAvailableJob ===');
const job = findAvailableJob(6, 5);
assert(job !== null, 'Found available job');
assert(job.x === 6 && job.y === 5, `At (6,5), got (${job.x},${job.y})`);

// Test 6: assignResident
console.log('\n=== TEST 6: assignResident ===');
const testNpc = createNPC({ employed: false });
game.people.push(testNpc);  // Add to game.people so findNPCById can find it
const assigned = assignResident(testNpc.id, 5, 5);
assert(assigned === true, 'Assignment successful');
assert(resBldg.residents.includes(testNpc.id), 'NPC in building residents list');
assert(testNpc.homeX === 5 && testNpc.homeY === 5, `NPC home set to (5,5), got (${testNpc.homeX},${testNpc.homeY})`);

// Test 7: assignWorker (commercial at x=6, y=5)
console.log('\n=== TEST 7: assignWorker ===');
const workerNpc = createNPC({ employed: false });
game.people.push(workerNpc);
const workerAssigned = assignWorker(workerNpc.id, 6, 5);
assert(workerAssigned === true, 'Worker assignment successful');
assert(comBldg.workers.includes(workerNpc.id), 'Worker in building workers list');
assert(workerNpc.workX === 6 && workerNpc.workY === 5, `NPC work set to (6,5), got (${workerNpc.workX},${workerNpc.workY})`);
assert(workerNpc.employed === true, 'NPC marked employed');
assert(workerNpc.salary > 0, `NPC has salary: $${workerNpc.salary}`);

// Test 8: Capacity limit
console.log('\n=== TEST 8: Capacity limits ===');
// Fill up the residential building
for (let i = 0; i < resBldg.maxResidents; i++) {
    const npc = createNPC();
    game.people.push(npc);
    assignResident(npc.id, 5, 5);
}
assert(resBldg.residents.length === resBldg.maxResidents, 
    `Residential full: ${resBldg.residents.length}/${resBldg.maxResidents}`);

// Try to assign another - should fail
const overflowNpc = createNPC();
const overflowResult = assignResident(overflowNpc.id, 5, 5);
assert(overflowResult === false, 'Overflow assignment correctly rejected');

// Test 9: findAvailableHome with no space
console.log('\n=== TEST 9: findAvailableHome (full) ===');
const fullHome = findAvailableHome(5, 5);
assert(fullHome === null, 'No available home when residential is full');

// Test 10: unassignFromBuilding
console.log('\n=== TEST 10: unassignFromBuilding ===');
unassignFromBuilding(testNpc.id, 5, 5);
assert(!resBldg.residents.includes(testNpc.id), 'NPC removed from residents');
assert(testNpc.homeX === -1 && testNpc.homeY === -1, 'NPC home cleared');
assert(testNpc.state === NPC_STATE.UNEMPLOYED, 'NPC state set to UNEMPLOYED');

// Test 11: onZoneDeveloped (residential)
console.log('\n=== TEST 11: onZoneDeveloped (Residential) ===');
// Clear and reset the residential building
game.buildings[5][5] = null;
game.grid[5][5] = TILE.ZONE_RESIDENTIAL;
const peopleBefore = game.people.length;

// Create a building first (simulating zone development)
game.buildings[5][5] = { level: 2, power: true, growthProgress: 0, tile: TILE.ZONE_RESIDENTIAL };
onZoneDeveloped(5, 5);

const resBldg2 = game.buildings[5][5];
assert(resBldg2.residents.length > 0, `Residential has ${resBldg2.residents.length} residents`);
assert(game.people.length > peopleBefore, 'New NPCs created');

// Test 12: onZoneDeveloped (commercial at x=6, y=5)
console.log('\n=== TEST 12: onZoneDeveloped (Commercial) ===');
game.buildings[5][6] = { level: 2, power: true, growthProgress: 0, tile: TILE.ZONE_COMMERCIAL };
initBuildingCapacity(6, 5);
const comBldg2 = game.buildings[5][6];
const workersBefore = comBldg2.workers.length;
onZoneDeveloped(6, 5);
assert(comBldg2.workers.length > workersBefore, `Commercial has ${comBldg2.workers.length} workers (before: ${workersBefore})`);

// Test 13: onBuildingUpgraded (commercial at x=6, y=5)
console.log('\n=== TEST 13: onBuildingUpgraded ===');
game.buildings[5][6].level = 3;
onBuildingUpgraded(6, 5);
assert(game.buildings[5][6].maxWorkers === 24, `maxWorkers upgraded to 24 (3*8), got ${game.buildings[5][6].maxWorkers}`);

// Test 14: onBuildingDestroyed
console.log('\n=== TEST 14: onBuildingDestroyed ===');
const residentsBefore = [...resBldg2.residents];
onBuildingDestroyed(5, 5);
assert(resBldg2.residents.length === 0, 'Residents cleared after destroy');
assert(game.buildings[5][5].maxResidents === 0, 'Capacity cleared');

// Summary
console.log('\n========================================');
console.log(`RESULTS: ${testsPassed} passed, ${testsFailed} failed out of ${testsPassed + testsFailed}`);
if (testsFailed === 0) {
    console.log('=== ALL MILESTONE 2 TESTS PASSED ===');
} else {
    console.log('=== SOME TESTS FAILED ===');
    process.exit(1);
}
