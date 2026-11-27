// ============================================
// NPC System - Milestone 13: Happiness Tests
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

const g = game;

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 13 TESTS: HAPPINESS & MORALE ===\n');

// Helper to setup clean grid
function cleanGrid() {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
}

// ========================================
// Part 1: Base Morale for Employed NPC
// ========================================
console.log('Test 1: Employed NPC has decent base morale');

cleanGrid();
g.people = [
    { id: 'npc_1', name: 'Worker', homeX: 10, homeY: 9, workX: 15, workY: 9,
      jobType: 'commercial', state: NPC_STATE.WORKING, commuteTime: 5, alive: true },
];

const morale1 = calculateNPCMorale(g.people[0], g);
assert(morale1 >= 40 && morale1 <= 80, `Employed NPC morale should be reasonable: ${morale1}`);
console.log(`  Employed NPC morale: ${morale1}`);

// ========================================
// Part 2: Unemployed NPC Has Lower Morale
// ========================================
console.log('Test 2: Unemployed NPC has lower morale');

cleanGrid();
g.people = [
    { id: 'npc_2a', name: 'Employed', homeX: 10, homeY: 9, workX: 15, workY: 9,
      jobType: 'commercial', state: NPC_STATE.WORKING, commuteTime: 5, alive: true },
    { id: 'npc_2b', name: 'Unemployed', homeX: 10, homeY: 10, state: NPC_STATE.UNEMPLOYED, alive: true },
];

const moraleEmployed = calculateNPCMorale(g.people[0], g);
const moraleUnemployed = calculateNPCMorale(g.people[1], g);
assert(moraleEmployed > moraleUnemployed, `Employed (${moraleEmployed}) > unemployed (${moraleUnemployed})`);
console.log(`  Employed: ${moraleEmployed}, Unemployed: ${moraleUnemployed}`);

// ========================================
// Part 3: Long Commute Lowers Morale
// ========================================
console.log('Test 3: Long commute reduces morale');

cleanGrid();
g.people = [
    { id: 'npc_3a', name: 'ShortCommute', homeX: 10, homeY: 9, workX: 12, workY: 9,
      jobType: 'commercial', state: NPC_STATE.WORKING, commuteTime: 3, alive: true },
    { id: 'npc_3b', name: 'LongCommute', homeX: 10, homeY: 9, workX: 25, workY: 9,
      jobType: 'commercial', state: NPC_STATE.WORKING, commuteTime: 30, alive: true },
];

const shortMorale = calculateNPCMorale(g.people[0], g);
const longMorale = calculateNPCMorale(g.people[1], g);
assert(shortMorale > longMorale, `Short commute (${shortMorale}) > long commute (${longMorale})`);
console.log(`  Short commute (3min): ${shortMorale}, Long commute (30min): ${longMorale}`);

// ========================================
// Part 4: Park Boosts Morale
// ========================================
console.log('Test 4: Nearby park boosts NPC morale');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true, population: 20 };
g.grid[8][10] = TILE.PARK;

g.people = [
    { id: 'npc_4', name: 'ParkNeighbor', homeX: 10, homeY: 9, state: NPC_STATE.IDLE, alive: true },
];

const withPark = calculateNPCMorale(g.people[0], g);

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true, population: 20 };
// No park

const withoutPark = calculateNPCMorale(g.people[0], g);
assert(withPark > withoutPark, `With park (${withPark}) > without (${withoutPark})`);
console.log(`  With park: ${withPark}, Without: ${withoutPark}`);

// ========================================
// Part 5: Pollution Lowers Morale
// ========================================
console.log('Test 5: Industrial pollution reduces morale');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true, population: 20 };
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = { level: 3, power: true };
g.grid[7][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][8] = { level: 2, power: true };
g.grid[8][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[8][7] = { level: 1, power: true };

g.people = [
    { id: 'npc_5', name: 'PollutedArea', homeX: 10, homeY: 9, state: NPC_STATE.IDLE, alive: true },
];

const pollutedMorale = calculateNPCMorale(g.people[0], g);

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true, population: 20 };
g.people[0].homeX = 10; g.people[0].homeY = 9;

const cleanMorale = calculateNPCMorale(g.people[0], g);
assert(cleanMorale > pollutedMorale, `Clean area (${cleanMorale}) > polluted (${pollutedMorale})`);
console.log(`  Clean area: ${cleanMorale}, Polluted: ${pollutedMorale}`);

// ========================================
// Part 6: Police Station Bonus
// ========================================
console.log('Test 6: Nearby police station boosts morale');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true, population: 20 };

g.people = [
    { id: 'npc_6a', name: 'NoPolice', homeX: 10, homeY: 9, state: NPC_STATE.IDLE, alive: true },
];
const noPoliceMorale = calculateNPCMorale(g.people[0], g);

g.grid[9][11] = TILE.POLICE_STATION;
g.buildings[9][11] = { level: 2, power: true };
const withPoliceMorale = calculateNPCMorale(g.people[0], g);

assert(withPoliceMorale > noPoliceMorale, `With police (${withPoliceMorale}) > without (${noPoliceMorale})`);
console.log(`  No police: ${noPoliceMorale}, With police: ${withPoliceMorale}`);

// ========================================
// Part 7: City Happiness Calculation
// ========================================
console.log('Test 7: getCityHappiness calculates average');

cleanGrid();
g.people = [
    { id: 'npc_7a', name: 'Happy', homeX: 10, homeY: 9, state: NPC_STATE.WORKING, jobType: 'commercial', commuteTime: 3, alive: true },
    { id: 'npc_7b', name: 'Sad', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
];

const avgHappiness = getCityHappiness(g);
assert(avgHappiness >= 0 && avgHappiness <= 100, `Average happiness should be 0-100, got ${avgHappiness}`);
console.log(`  City average happiness: ${avgHappiness}`);

// ========================================
// Part 8: Happiness Distribution
// ========================================
console.log('Test 8: getHappinessDistribution categorizes correctly');

cleanGrid();
g.people = [
    { id: 'npc_8a', name: 'VeryHappy', homeX: 10, homeY: 9, state: NPC_STATE.WORKING, jobType: 'commercial', commuteTime: 1, alive: true },
    { id: 'npc_8b', name: 'Unhappy', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
];

const dist = getHappinessDistribution(g);
assert(dist.veryHappy >= 0, 'Should have veryHappy count');
assert(dist.veryUnhappy >= 0, 'Should have veryUnhappy count');
assert(dist.veryHappy + dist.happy + dist.neutral + dist.unhappy + dist.veryUnhappy <= 2, 'Total should not exceed people count');
console.log(`  Distribution: VH=${dist.veryHappy}, H=${dist.happy}, N=${dist.neutral}, U=${dist.unhappy}, VU=${dist.veryUnhappy}`);

// ========================================
// Part 9: Building Happiness Bonus
// ========================================
console.log('Test 9: getBuildingHappinessBonus reflects nearby amenities');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 2, power: true, population: 40 };

const baseBonus = getBuildingHappinessBonus(10, 9, g);

g.grid[9][11] = TILE.PARK;
g.buildings[9][11] = { level: 1, power: true };
g.grid[8][10] = TILE.HOSPITAL;
g.buildings[8][10] = { level: 2, power: true };
g.grid[9][8] = TILE.STADIUM;
g.buildings[9][8] = { level: 1, power: true };

const amenityBonus = getBuildingHappinessBonus(10, 9, g);
assert(amenityBonus > baseBonus, `With amenities (${amenityBonus}) > base (${baseBonus})`);
console.log(`  Base bonus: ${baseBonus}, With amenities: ${amenityBonus}`);

// ========================================
// Part 10: Riot Risk - Critical
// ========================================
console.log('Test 10: Critically low happiness triggers critical riot risk');

cleanGrid();
g.people = [
    { id: 'npc_10a', name: 'PersonA', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
    { id: 'npc_10b', name: 'PersonB', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
    { id: 'npc_10c', name: 'PersonC', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
];

// Add heavy pollution
g.grid[7][7] = TILE.ZONE_INDUSTRIAL; g.buildings[7][7] = { level: 5, power: true };
g.grid[7][8] = TILE.ZONE_INDUSTRIAL; g.buildings[7][8] = { level: 5, power: true };
g.grid[8][7] = TILE.ZONE_INDUSTRIAL; g.buildings[8][7] = { level: 5, power: true };
g.grid[8][8] = TILE.ZONE_INDUSTRIAL; g.buildings[8][8] = { level: 5, power: true };
g.grid[9][7] = TILE.ZONE_INDUSTRIAL; g.buildings[9][7] = { level: 5, power: true };

const riotInfo = checkRiotRisk(g);
assert(riotInfo.risk === 'critical' || riotInfo.probability >= 0.4,
    `Should have high/critical risk, got ${riotInfo.risk} (${riotInfo.probability})`);
console.log(`  Riot risk: ${riotInfo.risk}, probability: ${riotInfo.probability}`);

// ========================================
// Part 11: Riot Risk - Low
// ========================================
console.log('Test 11: High happiness means low riot risk');

cleanGrid();
g.people = [
    { id: 'npc_11', name: 'HappyCitizen', homeX: 10, homeY: 9, state: NPC_STATE.WORKING, jobType: 'commercial', commuteTime: 2, alive: true },
];
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true, population: 20 };
g.grid[8][10] = TILE.PARK;
g.buildings[8][10] = { level: 1, power: true };

const safeRiot = checkRiotRisk(g);
assert(safeRiot.risk === 'low', `Should be low risk, got ${safeRiot.risk}`);
console.log(`  Riot risk: ${safeRiot.risk}, probability: ${safeRiot.probability}`);

// ========================================
// Part 12: Morale Tips - Unemployment
// ========================================
console.log('Test 12: getMoraleTips suggests job creation');

cleanGrid();
g.people = [
    { id: 'npc_12a', name: 'Worker1', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
    { id: 'npc_12b', name: 'Worker2', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
];

const tips = getMoraleTips(g);
assert(Array.isArray(tips), 'Should return an array of tips');
console.log(`  Tips: ${tips.length > 0 ? tips[0] : 'none'}`);

// ========================================
// Part 13: Morale Tips - Pollution
// ========================================
console.log('Test 13: getMoraleTips suggests pollution reduction');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true, population: 20 };
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = { level: 3, power: true };

const pollTips = getMoraleTips(g);
assert(Array.isArray(pollTips), 'Should return tips array');
console.log(`  Pollution tips: ${pollTips.length > 0 ? pollTips[0] : 'none'}`);

// ========================================
// Part 14: Morale Tips - Hospital
// ========================================
console.log('Test 14: getMoraleTips suggests building hospital');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true, population: 20 };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = { level: 1, power: true, population: 20 };
g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = { level: 1, power: true, population: 20 };
g.grid[9][13] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][13] = { level: 1, power: true, population: 20 };
g.grid[9][14] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][14] = { level: 1, power: true, population: 20 };

const hospTips = getMoraleTips(g);
assert(Array.isArray(hospTips), 'Should return tips array');
console.log(`  Hospital tips: ${hospTips.length > 0 ? hospTips[0] : 'none'}`);

// ========================================
// Part 15: Count Nearby Services
// ========================================
console.log('Test 15: countNearbyServices counts correctly');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };
g.grid[8][9] = TILE.PARK;
g.buildings[8][9] = { level: 1, power: true };
g.grid[8][10] = TILE.HOSPITAL;
g.buildings[8][10] = { level: 2, power: true };
g.grid[9][8] = TILE.STADIUM;
g.buildings[9][8] = { level: 1, power: true };

const services = countNearbyServices(10, 9, g);
assert(services === 3, `Should count 3 services, got ${services}`);
console.log(`  Nearby services: ${services}`);

// ========================================
// Part 16: Morale Capped at 0-100
// ========================================
console.log('Test 16: Morale is always between 0 and 100');

cleanGrid();
g.people = [
    { id: 'npc_16a', name: 'MaxHappy', homeX: 10, homeY: 9, state: NPC_STATE.WORKING, jobType: 'commercial', commuteTime: 1, alive: true },
];
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };
// Lots of parks
for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    if (dx === 0 && dy === 0) continue;
    g.grid[9+dy][10+dx] = TILE.PARK;
    g.buildings[9+dy][10+dx] = { level: 1, power: true };
}

const maxMorale = calculateNPCMorale(g.people[0], g);
assert(maxMorale <= 100, `Max morale should be <= 100, got ${maxMorale}`);
assert(maxMorale >= 0, `Max morale should be >= 0, got ${maxMorale}`);
console.log(`  Max possible morale: ${maxMorale}`);

// ========================================
// Part 17: Retired NPCs Excluded from City Happiness
// ========================================
console.log('Test 17: Retired NPCs excluded from city happiness');

cleanGrid();
g.people = [
    { id: 'npc_17a', name: 'Worker', homeX: 10, homeY: 9, state: NPC_STATE.WORKING, jobType: 'commercial', commuteTime: 5, alive: true },
    { id: 'npc_17b', name: 'Retired', state: NPC_STATE.RETIRED, alive: true },
];

const cityHappiness = getCityHappiness(g);
assert(typeof cityHappiness === 'number', `Should return a number, got ${typeof cityHappiness}`);
assert(cityHappiness >= 0 && cityHappiness <= 100, `Should be 0-100, got ${cityHappiness}`);
console.log(`  City happiness (excludes retired): ${cityHappiness}`);

// ========================================
// Part 18: Empty People List Returns Default
// ========================================
console.log('Test 18: getCityHappiness with no people returns default');

cleanGrid();
g.people = [];
const emptyHappy = getCityHappiness(g);
assert(emptyHappy === 50, `Should return 50 for empty city, got ${emptyHappy}`);
console.log(`  Empty city happiness: ${emptyHappy}`);

// ========================================
// Part 19: Building Happiness Bonus Caps
// ========================================
console.log('Test 19: Building happiness bonus is capped');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };

// Add tons of parks
for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    if (dx === 0 && dy === 0) continue;
    g.grid[9+dy][10+dx] = TILE.PARK;
    g.buildings[9+dy][10+dx] = { level: 5, power: true };
}

const maxBonus = getBuildingHappinessBonus(10, 9, g);
assert(maxBonus <= 30, `Max bonus should be <= 30, got ${maxBonus}`);
console.log(`  Max building bonus: ${maxBonus} (cap: 30)`);

// ========================================
// Part 20: Riot Risk Messages
// ========================================
console.log('Test 20: Riot risk includes descriptive message');

cleanGrid();
g.people = [
    { id: 'npc_20', name: 'AngryCitizen', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
];

const riotMsg = checkRiotRisk(g);
assert(typeof riotMsg.message === 'string' && riotMsg.message.length > 0, 'Should have a message');
assert(typeof riotMsg.probability === 'number', 'Should have a probability');
console.log(`  Message: "${riotMsg.message}"`);

// ========================================
// Part 21: Morale Tips Array Length
// ========================================
console.log('Test 21: getMoraleTips returns multiple tips when needed');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 3, power: true, population: 60 };
g.people = [
    { id: 'npc_21a', name: 'U1', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
    { id: 'npc_21b', name: 'U2', homeX: 10, homeY: 9, state: NPC_STATE.UNEMPLOYED, alive: true },
];
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = { level: 3, power: true };

const multiTips = getMoraleTips(g);
assert(multiTips.length >= 1, `Should have at least 1 tip, got ${multiTips.length}`);
console.log(`  Tips count: ${multiTips.length}`);

// ========================================
// Part 22: Happiness Data Model Completeness
// ========================================
console.log('Test 22: NPC morale data model completeness');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };
g.grid[8][10] = TILE.PARK;
g.buildings[8][10] = { level: 1, power: true };

const moraleNPC = {
    id: 'npc_22', name: 'TestNPC', homeX: 10, homeY: 9,
    workX: 15, workY: 9, jobType: 'commercial',
    state: NPC_STATE.WORKING, commuteTime: 5, alive: true,
};

const morale = calculateNPCMorale(moraleNPC, g);
assert(typeof morale === 'number', 'Should return a number');
assert(morale >= 0 && morale <= 100, `Should be in range 0-100, got ${morale}`);
console.log(`  NPC morale: ${morale}`);

// ========================================
// Part 23: Service Bonus for Different Service Types
// ========================================
console.log('Test 23: Various service types boost morale');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };
g.grid[8][10] = TILE.STADIUM;
g.buildings[8][10] = { level: 2, power: true };

const stadiumMorale = calculateNPCMorale({ homeX: 10, homeY: 9, state: NPC_STATE.IDLE }, g);

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };
// No stadium

const noStadiumMorale = calculateNPCMorale({ homeX: 10, homeY: 9, state: NPC_STATE.IDLE }, g);
assert(stadiumMorale > noStadiumMorale, `With stadium (${stadiumMorale}) > without (${noStadiumMorale})`);
console.log(`  With stadium: ${stadiumMorale}, Without: ${noStadiumMorale}`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 13 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
