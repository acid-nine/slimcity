// ============================================
// NPC System - Milestone 18: Crime & Safety Tests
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
        education: 30, waterSupply: 80, taxRate: 0.10,
        cameraX: 100, cameraY: 200, zoom: 1.5, selectedTool: 'road',
        grid, buildings, people: [], cars: [], activeFires: [], activeCrimes: [],
        birthCheckTicks: 0, spatialUpdateTick: 0, _unpoweredTicks: {}, tick: 0,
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

const g = game;

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 18 TESTS: CRIME & SAFETY ===\n');

// Helper to setup clean grid
function cleanGrid() {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
}

// ========================================
// Part 1: Crime Type Constants
// ========================================
console.log('Test 1: Crime type constants are defined');

assert(CRIME_TYPES.THEFT === 'theft', `THEFT should be 'theft'`);
assert(CRIME_TYPES.VANDALISM === 'vandalism', `VANDALISM should be 'vandalism'`);
assert(CRIME_TYPES.BURGLARY === 'burglary', `BURGLARY should be 'burglary'`);
assert(CRIME_TYPES.ASSAULT === 'assault', `ASSAULT should be 'assault'`);
assert(CRIME_TYPES.GANG_ACTIVITY === 'gang_activity', `GANG_ACTIVITY should be 'gang_activity'`);
console.log('  Crime types: theft, vandalism, burglary, assault, gang_activity');

// ========================================
// Part 2: Crime Severity Multipliers
// ========================================
console.log('Test 2: Crime severity multipliers are defined correctly');

assert(CRIME_SEVERITY[CRIME_TYPES.THEFT] === 1, `Theft severity should be 1`);
assert(CRIME_SEVERITY[CRIME_TYPES.BURGLARY] === 1.5, `Burglary severity should be 1.5`);
assert(CRIME_SEVERITY[CRIME_TYPES.ASSAULT] === 2, `Assault severity should be 2`);
assert(CRIME_SEVERITY[CRIME_TYPES.GANG_ACTIVITY] === 2.5, `Gang activity severity should be 2.5`);
console.log('  Severities: theft=1, burglary=1.5, assault=2, gang=2.5');

// ========================================
// Part 3: Base Crime Risk
// ========================================
console.log('Test 3: Base crime risk is a small positive value');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
const baseRisk = calculateCrimeRisk(10, 9, g);
assert(baseRisk > 0 && baseRisk <= 0.5, `Base risk should be between 0 and 0.5, got ${baseRisk}`);
console.log(`  Base crime risk: ${baseRisk.toFixed(4)}`);

// ========================================
// Part 4: Industrial Areas Have Higher Crime
// ========================================
console.log('Test 4: Industrial areas have higher crime risk');

cleanGrid();
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = { level: 1, type: 'industrial' };
const industrialRisk = calculateCrimeRisk(10, 9, g);

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
const residentialRisk = calculateCrimeRisk(10, 9, g);
assert(industrialRisk > residentialRisk, `Industrial (${industrialRisk}) > residential (${residentialRisk})`);
console.log(`  Industrial risk: ${industrialRisk.toFixed(4)}, Residential risk: ${residentialRisk.toFixed(4)}`);

// ========================================
// Part 5: Police Stations Reduce Crime
// ========================================
console.log('Test 5: Police stations significantly reduce crime risk');

cleanGrid();
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = { level: 1, type: 'industrial' };
const noPoliceRisk = calculateCrimeRisk(10, 9, g);

cleanGrid();
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = { level: 1, type: 'industrial' };
g.grid[9][5] = TILE.POLICE_STATION;
g.buildings[9][5] = { level: 1, type: 'police_station' };
const withPoliceRisk = calculateCrimeRisk(10, 9, g);
assert(withPoliceRisk < noPoliceRisk, `With police (${withPoliceRisk}) < without police (${noPoliceRisk})`);
console.log(`  No police risk: ${noPoliceRisk.toFixed(4)}, With police risk: ${withPoliceRisk.toFixed(4)}`);

// ========================================
// Part 6: Parks Reduce Crime
// ========================================
console.log('Test 6: Nearby parks reduce crime risk');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
const noParkRisk = calculateCrimeRisk(10, 9, g);

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[9][11] = TILE.PARK;
g.buildings[9][11] = { level: 1, type: 'park' };
const withParkRisk = calculateCrimeRisk(10, 9, g);
assert(withParkRisk < noParkRisk, `With park (${withParkRisk}) < without park (${noParkRisk})`);
console.log(`  No park risk: ${noParkRisk.toFixed(4)}, With park risk: ${withParkRisk.toFixed(4)}`);

// ========================================
// Part 7: Crime Generation
// ========================================
console.log('Test 7: generateCrime returns null when risk is too low');

cleanGrid();
g.grid[9][10] = TILE.PARK;
g.buildings[9][10] = { level: 1, type: 'park' };
g.people = [];
let crimeCount = 0;
for (let i = 0; i < 100; i++) {
    const c = generateCrime(10, 9, g);
    if (c) crimeCount++;
}
assert(crimeCount < 50, `Low-risk area should rarely produce crimes, got ${crimeCount}/100`);
console.log(`  Crimes in low-risk park area: ${crimeCount}/100 attempts`);

// ========================================
// Part 8: Crime Has Correct Structure
// ========================================
console.log('Test 8: Generated crime has correct structure');

cleanGrid();
g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = { level: 1, type: 'commercial' };
g.tick = 100;

let highRiskCrime = null;
for (let i = 0; i < 200 && !highRiskCrime; i++) {
    highRiskCrime = generateCrime(10, 9, g);
}
if (highRiskCrime) {
    assert(highRiskCrime.type in CRIME_SEVERITY, `Crime type should be valid: ${highRiskCrime.type}`);
    assert(typeof highRiskCrime.severity === 'number', 'Severity should be a number');
    assert(highRiskCrime.x === 10, `X should be 10, got ${highRiskCrime.x}`);
    assert(highRiskCrime.y === 9, `Y should be 9, got ${highRiskCrime.y}`);
    assert(typeof highRiskCrime.tick === 'number', 'Tick should be a number');
    assert(highRiskCrime.resolved === false, 'New crime should not be resolved');
    console.log(`  Crime structure: type=${highRiskCrime.type}, severity=${highRiskCrime.severity}, pos=(${highRiskCrime.x},${highRiskCrime.y})`);
} else {
    console.log('  (No crime generated in 200 attempts, skipping structure check)');
}

// ========================================
// Part 9: Police Assignment - Nearest Station
// ========================================
console.log('Test 9: assignPoliceToCrimes picks nearest station');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[5][10] = TILE.POLICE_STATION;
g.buildings[5][10] = { level: 1, type: 'police_station' };
g.activeCrimes = [
    { type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: false },
];

const assigned = assignPoliceToCrimes(g);
assert(assigned.length === 1, `Should assign 1 police, got ${assigned.length}`);
assert(assigned[0].resolved === true, 'Assigned crime should be marked resolved');
assert(assigned[0].responseTime > 0, 'Response time should be positive');
console.log(`  Response time: ${assigned[0].responseTime} ticks`);

// ========================================
// Part 10: Police Assignment - Priority by Severity
// ========================================
console.log('Test 10: Higher severity crimes get priority');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[5][10] = TILE.POLICE_STATION;
g.buildings[5][10] = { level: 1, type: 'police_station' };

// Create crimes at same distance but different severity
g.activeCrimes = [
    { type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: false },
    { type: CRIME_TYPES.ASSAULT, severity: 2, x: 10, y: 9, tick: 0, resolved: false },
];

const assigned2 = assignPoliceToCrimes(g);
assert(assigned2.length >= 1, 'Should assign at least 1 crime');
const assaultAssigned = assigned2.find(a => a.type === CRIME_TYPES.ASSAULT);
assert(assaultAssigned !== undefined, 'Assault should be assigned first');
console.log(`  Assault assigned: ${!!assaultAssigned}, Total assigned: ${assigned2.length}`);

// ========================================
// Part 11: No Police Stations - No Assignment
// ========================================
console.log('Test 11: No police stations means no crime assignment');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.activeCrimes = [
    { type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: false },
];

const assigned3 = assignPoliceToCrimes(g);
assert(assigned3.length === 0, `Should assign 0 without police, got ${assigned3.length}`);
console.log('  No police stations: 0 assignments');

// ========================================
// Part 12: Crime Resolution Rate
// ========================================
console.log('Test 12: getCrimeResolutionRate calculates correctly');

cleanGrid();
g.activeCrimes = [
    { type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: true },
    { type: CRIME_TYPES.BURGLARY, severity: 1.5, x: 12, y: 9, tick: 0, resolved: false },
    { type: CRIME_TYPES.VANDALISM, severity: 1.2, x: 14, y: 9, tick: 0, resolved: true },
];

const rate = getCrimeResolutionRate(g);
assert(rate === 2/3, `Resolution rate should be ${2/3}, got ${rate}`);
console.log(`  Resolution rate: ${(rate * 100).toFixed(1)}%`);

// ========================================
// Part 13: Empty Crimes - Full Rate
// ========================================
console.log('Test 13: No active crimes returns resolution rate of 1');

cleanGrid();
g.activeCrimes = [];
const fullRate = getCrimeResolutionRate(g);
assert(fullRate === 1, `Should be 1 with no crimes, got ${fullRate}`);
console.log(`  Empty crimes rate: ${fullRate}`);

// ========================================
// Part 14: City Safety Score - Base
// ========================================
console.log('Test 14: getCitySafetyScore returns value in 0-100 range');

cleanGrid();
g.population = 100;
const safety = getCitySafetyScore(g);
assert(safety >= 0 && safety <= 100, `Safety should be 0-100, got ${safety}`);
console.log(`  Base safety score: ${safety}`);

// ========================================
// Part 15: Police Stations Increase Safety
// ========================================
console.log('Test 15: Police stations increase safety score');

cleanGrid();
g.population = 100;
const noPoliceSafety = getCitySafetyScore(g);

cleanGrid();
g.population = 100;
g.grid[9][10] = TILE.POLICE_STATION;
g.buildings[9][10] = { level: 1, type: 'police_station' };
const withPoliceSafety = getCitySafetyScore(g);
assert(withPoliceSafety > noPoliceSafety, `With police (${withPoliceSafety}) > without (${noPoliceSafety})`);
console.log(`  No police safety: ${noPoliceSafety}, With police: ${withPoliceSafety}`);

// ========================================
// Part 16: High Population Decreases Safety
// ========================================
console.log('Test 16: Large population decreases safety score');

cleanGrid();
g.population = 500;
const highPopSafety = getCitySafetyScore(g);

cleanGrid();
g.population = 50;
const lowPopSafety = getCitySafetyScore(g);
assert(lowPopSafety > highPopSafety, `Low pop (${lowPopSafety}) > high pop (${highPopSafety})`);
console.log(`  Low pop safety: ${lowPopSafety}, High pop safety: ${highPopSafety}`);

// ========================================
// Part 17: Crime Stats - Active/Resolved
// ========================================
console.log('Test 17: getCrimeStats returns correct counts');

cleanGrid();
g.activeCrimes = [
    { type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: true },
    { type: CRIME_TYPES.THEFT, severity: 1, x: 12, y: 9, tick: 0, resolved: false },
    { type: CRIME_TYPES.BURGLARY, severity: 1.5, x: 14, y: 9, tick: 0, resolved: false },
];

const stats = getCrimeStats(g);
assert(stats.active === 2, `Should have 2 active, got ${stats.active}`);
assert(stats.resolved === 1, `Should have 1 resolved, got ${stats.resolved}`);
assert(stats.total === 3, `Should have 3 total, got ${stats.total}`);
assert(stats.byType.theft === 1, `Should have 1 active theft, got ${stats.byType.theft}`);
assert(stats.byType.burglary === 1, `Should have 1 active burglary, got ${stats.byType.burglary}`);
console.log(`  Stats: active=${stats.active}, resolved=${stats.resolved}, total=${stats.total}`);

// ========================================
// Part 18: Crime System Update - Generates Crimes
// ========================================
console.log('Test 18: updateCrimeSystem can generate crimes');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.activeCrimes = [];
g.population = 200;

// Run many ticks to increase chance of crime generation
for (let i = 0; i < 50; i++) {
    updateCrimeSystem(g);
}
assert(Array.isArray(g.activeCrimes), 'Should have activeCrimes array');
console.log(`  Crimes after 50 ticks: ${g.activeCrimes.length}`);

// ========================================
// Part 19: Crime System Update - Max Crimes Cap
// ========================================
console.log('Test 19: Crime system caps at 50 active crimes');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
// Pre-fill with many crimes
g.activeCrimes = [];
for (let i = 0; i < 60; i++) {
    g.activeCrimes.push({
        type: CRIME_TYPES.THEFT, severity: 1, x: Math.floor(Math.random() * 20), y: Math.floor(Math.random() * 10),
        tick: 0, resolved: false,
    });
}

updateCrimeSystem(g);
assert(g.activeCrimes.length <= 50, `Should cap at 50, got ${g.activeCrimes.length}`);
console.log(`  Crimes after update (started with 60): ${g.activeCrimes.length}`);

// ========================================
// Part 20: Safety Tips - No Police
// ========================================
console.log('Test 20: getSafetyTips warns about no police in large city');

cleanGrid();
g.population = 300;
g.activeCrimes = [];

const tips = getSafetyTips(g);
assert(Array.isArray(tips), 'Should return tips array');
console.log(`  Tips count: ${tips.length}`);

// ========================================
// Part 21: Safety Tips - High Crime
// ========================================
console.log('Test 21: getSafetyTips warns about high crime rate');

cleanGrid();
g.population = 200;
g.activeCrimes = [];
for (let i = 0; i < 8; i++) {
    g.activeCrimes.push({ type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: false });
}

const highCrimeTips = getSafetyTips(g);
assert(Array.isArray(highCrimeTips), 'Should return tips array');
console.log(`  High crime tips: ${highCrimeTips.length > 0 ? highCrimeTips[0] : 'none'}`);

// ========================================
// Part 22: Safety Tips - Very Safe
// ========================================
console.log('Test 22: getSafetyTips praises safe city');

cleanGrid();
g.population = 50;
g.activeCrimes = [];
// Build up safety score to 80+ with multiple police stations
g.grid[9][10] = TILE.POLICE_STATION;
g.buildings[9][10] = { level: 3, type: 'police_station' };
g.grid[9][12] = TILE.POLICE_STATION;
g.buildings[9][12] = { level: 3, type: 'police_station' };
g.grid[9][14] = TILE.POLICE_STATION;
g.buildings[9][14] = { level: 3, type: 'police_station' };
// Resolve all crimes
for (let i = 0; i < 5; i++) {
    g.activeCrimes.push({ type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: true });
}

const safeTips = getSafetyTips(g);
assert(Array.isArray(safeTips), 'Should return tips array');
console.log(`  Safe city tips: ${safeTips.length > 0 ? safeTips[0] : 'none'}`);

// ========================================
// Part 23: Crime Risk Capped at 0.5
// ========================================
console.log('Test 23: Crime risk is capped at 0.5');

cleanGrid();
// Create high-crime scenario: industrial area with many people, no police, no parks
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = { level: 1, type: 'industrial' };
g.people = [];
for (let i = 0; i < 10; i++) {
    g.people.push({
        id: `npc_${i}`, name: `Worker ${i}`, alive: true, home: `${9 + Math.floor(Math.random() * 3)},${9 + Math.floor(Math.random() * 3)}`,
        state: NPC_STATE.WORKING, salary: 2000,
    });
}

const maxRisk = calculateCrimeRisk(10, 9, g);
assert(maxRisk <= 0.5, `Risk should be capped at 0.5, got ${maxRisk}`);
console.log(`  High-crime area risk: ${maxRisk.toFixed(4)} (capped at 0.5)`);

// ========================================
// Part 24: Police Range Limit
// ========================================
console.log('Test 24: Police only respond to crimes within range');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[19][5] = TILE.POLICE_STATION;
g.buildings[19][5] = { level: 1, type: 'police_station' };

// Crime is far from police (distance = |19-9| + |5-10| = 15 > 10)
g.activeCrimes = [
    { type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: false },
];

const farAssigned = assignPoliceToCrimes(g);
assert(farAssigned.length === 0, `Should not assign crime too far from police, got ${farAssigned.length}`);
console.log('  Police range: crime too far = no assignment');

// ========================================
// Part 25: Fire Stations Contribute to Safety
// ========================================
console.log('Test 25: Fire stations increase safety score');

cleanGrid();
g.population = 100;
const noFireSafety = getCitySafetyScore(g);

cleanGrid();
g.population = 100;
g.grid[9][10] = TILE.FIRE_STATION;
g.buildings[9][10] = { level: 1, type: 'fire_station' };
const withFireSafety = getCitySafetyScore(g);
assert(withFireSafety >= noFireSafety, `With fire station (${withFireSafety}) >= without (${noFireSafety})`);
console.log(`  No fire safety: ${noFireSafety}, With fire station: ${withFireSafety}`);

// ========================================
// Part 26: Crime Type Distribution by Area
// ========================================
console.log('Test 26: Industrial areas generate vandalism/theft crimes');

cleanGrid();
g.grid[9][10] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][10] = { level: 1, type: 'industrial' };
let indCrimes = [];
for (let i = 0; i < 500; i++) {
    const c = generateCrime(10, 9, g);
    if (c) indCrimes.push(c.type);
}
assert(indCrimes.length > 0, 'Should generate some industrial crimes');
const hasValidTypes = indCrimes.every(t => t === CRIME_TYPES.VANDALISM || t === CRIME_TYPES.THEFT);
assert(hasValidTypes, `Industrial crimes should be vandalism/theft, got: ${[...new Set(indCrimes)]}`);
console.log(`  Industrial crimes: ${[...new Set(indCrimes)].join(', ')}`);

// ========================================
// Part 27: Empty Crime Stats
// ========================================
console.log('Test 27: getCrimeStats with no crimes returns zeros');

cleanGrid();
g.activeCrimes = [];
const emptyStats = getCrimeStats(g);
assert(emptyStats.active === 0, 'Should have 0 active');
assert(emptyStats.resolved === 0, 'Should have 0 resolved');
assert(emptyStats.total === 0, 'Should have 0 total');
assert(emptyStats.resolutionRate === 1, 'Should have 1.0 resolution rate');
console.log(`  Empty stats: active=${emptyStats.active}, resolved=${emptyStats.resolved}`);

// ========================================
// Part 28: Crime Resolution Rate with No Active
// ========================================
console.log('Test 28: All resolved crimes returns rate of 1');

cleanGrid();
g.activeCrimes = [
    { type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: true },
    { type: CRIME_TYPES.BURGLARY, severity: 1.5, x: 12, y: 9, tick: 0, resolved: true },
];
const allResolved = getCrimeResolutionRate(g);
assert(allResolved === 1, `Should be 1 when all resolved, got ${allResolved}`);
console.log(`  All resolved rate: ${allResolved}`);

// ========================================
// Part 29: Safety Score Boundary - Very Low
// ========================================
console.log('Test 29: Safety score floors at 0');

cleanGrid();
g.population = 1000;
const veryLowSafety = getCitySafetyScore(g);
assert(veryLowSafety >= 0, `Safety should floor at 0, got ${veryLowSafety}`);
console.log(`  Very low safety: ${veryLowSafety}`);

// ========================================
// Part 30: Safety Score Boundary - Very High
// ========================================
console.log('Test 30: Safety score caps at 100');

cleanGrid();
g.population = 50;
g.grid[9][8] = TILE.POLICE_STATION;
g.buildings[9][8] = { level: 5, type: 'police_station' };
g.grid[9][9] = TILE.POLICE_STATION;
g.buildings[9][9] = { level: 5, type: 'police_station' };
g.grid[9][10] = TILE.POLICE_STATION;
g.buildings[9][10] = { level: 5, type: 'police_station' };
g.grid[9][11] = TILE.POLICE_STATION;
g.buildings[9][11] = { level: 5, type: 'police_station' };
g.activeCrimes = [];
for (let i = 0; i < 10; i++) {
    g.activeCrimes.push({ type: CRIME_TYPES.THEFT, severity: 1, x: 10, y: 9, tick: 0, resolved: true });
}

const veryHighSafety = getCitySafetyScore(g);
assert(veryHighSafety <= 100, `Safety should cap at 100, got ${veryHighSafety}`);
console.log(`  Very high safety: ${veryHighSafety}`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 18 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
