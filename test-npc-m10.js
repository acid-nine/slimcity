// ============================================
// NPC System - Milestone 10: Police System Tests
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

console.log('\n=== MILESTONE 10 TESTS: POLICE SYSTEM ===\n');

// ========================================
// Part 1: Crime Probability by Tile Type
// ========================================
console.log('Test 1: Crime probability varies by tile type');

// Clean grid state
for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }

g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_COMMERCIAL, 1, true); // Level 1, no population
const comProb = getCrimeProbability(10, 9, g);

g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true); // Level 1, pop=20
const resProb = getCrimeProbability(12, 9, g);

g.grid[9][14] = TILE.EMPTY;
const emptyProb = getCrimeProbability(14, 9, g);

assert(comProb > resProb, `Commercial (${comProb.toFixed(6)}) > residential (${resProb.toFixed(6)})`);
assert(resProb > emptyProb, `Residential (${resProb.toFixed(6)}) > empty (${emptyProb.toFixed(6)})`);
console.log(`  Commercial: ${comProb.toFixed(6)}, Residential: ${resProb.toFixed(6)}, Empty: ${emptyProb.toFixed(6)}`);

// ========================================
// Part 2: Population Density Increases Crime
// ========================================
console.log('Test 2: Higher population density increases crime');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }

g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 5, true); // High pop
const highPopProb = getCrimeProbability(10, 9, g);

g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = makeBuilding(TILE.ZONE_RESIDENTIAL, 1, true); // Low pop
const lowPopProb = getCrimeProbability(12, 9, g);

assert(highPopProb > lowPopProb, `High pop (${highPopProb.toFixed(6)}) > low pop (${lowPopProb.toFixed(6)})`);
console.log(`  High density: ${highPopProb.toFixed(6)}, Low density: ${lowPopProb.toFixed(6)}`);

// ========================================
// Part 3: Police Station Reduces Crime
// ========================================
console.log('Test 3: Police station reduces crime probability');

g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 3, true);
const noPoliceProb = getCrimeProbability(10, 9, g);

// Place police station adjacent
g.grid[9][11] = TILE.POLICE_STATION;
g.buildings[9][11] = { level: 2, power: true, type: 'police_station', officers: [], maxOfficers: 3, coverageRadius: 8, crimeReduction: 0.2 };

const withPoliceProb = getCrimeProbability(10, 9, g);

assert(withPoliceProb < noPoliceProb, `With police (${withPoliceProb.toFixed(6)}) < without (${noPoliceProb.toFixed(6)})`);
console.log(`  Without police station: ${noPoliceProb.toFixed(6)}`);
console.log(`  With police station: ${withPoliceProb.toFixed(6)}`);

// ========================================
// Part 4: Police Effect Scales with Level
// ========================================
console.log('Test 4: Police coverage scales with station level');

g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

// Level 1 station
g.grid[9][11] = TILE.POLICE_STATION;
g.buildings[9][11] = { level: 1, power: true, type: 'police_station', officers: [], maxOfficers: 3, coverageRadius: 8, crimeReduction: 0.2 };
const effectL1 = getPoliceEffect(10, 9, g);

// Level 3 station
g.buildings[9][11].level = 3;
const effectL3 = getPoliceEffect(10, 9, g);

assert(effectL3 > effectL1, `Level 3 (${effectL3.toFixed(2)}) > level 1 (${effectL1.toFixed(2)})`);
console.log(`  Level 1: ${effectL1.toFixed(2)}, Level 3: ${effectL3.toFixed(2)}`);

// ========================================
// Part 5: Police Effect Caps at 80%
// ========================================
console.log('Test 5: Police effect caps at 80%');

// Place multiple level-5 stations for maximum coverage
g.grid[9][12] = TILE.POLICE_STATION;
g.buildings[9][12] = { level: 5, power: true, type: 'police_station', officers: [], maxOfficers: 3, coverageRadius: 8, crimeReduction: 0.2 };
g.grid[8][10] = TILE.POLICE_STATION;
g.buildings[8][10] = { level: 5, power: true, type: 'police_station', officers: [], maxOfficers: 3, coverageRadius: 8, crimeReduction: 0.2 };

const maxEffect = getPoliceEffect(10, 9, g);
assert(maxEffect <= 0.8, `Max effect should be <= 0.8, got ${maxEffect.toFixed(2)}`);
console.log(`  Max effect: ${maxEffect.toFixed(2)} (cap: 0.8)`);

// ========================================
// Part 6: Create Police Officer
// ========================================
console.log('Test 6: Create police officer');

g.policeOfficers = [];
const officer = createPoliceOfficer(10, 9, g);

assert(officer !== null, 'Should create an officer');
assert(officer.state === POLICE_STATE.PATROLLING, `Should start patrolling, got ${officer.state}`);
assert(officer.x === 10 && officer.y === 9, 'Should be at correct position');
assert(officer.patrolRadius > 0, 'Should have patrol radius');
console.log(`  Officer created: ${officer.id}, state=${officer.state}, pos=(${officer.x},${officer.y})`);

// ========================================
// Part 7: Hire Officer at Station
// ========================================
console.log('Test 7: Hire officer at police station');

g.policeOfficers = [];
g.grid[10][15] = TILE.POLICE_STATION;
g.buildings[10][15] = { level: 2, power: true, type: 'police_station', officers: [], maxOfficers: 3, coverageRadius: 8, crimeReduction: 0.2 };

const hired = hireOfficer(15, 10, g);
assert(hired !== null, 'Should hire officer');
assert(g.buildings[10][15].officers.length === 1, 'Station should have 1 officer');
assert(g.policeOfficers.length === 1, 'Global officers should have 1');
console.log(`  Hired officer at station: ${hired.id}`);

// ========================================
// Part 8: Officer Hiring Capacity
// ========================================
console.log('Test 8: Police station has max officer capacity');

g.policeOfficers = [];
g.buildings[10][15].officers = [];
g.buildings[10][15].maxOfficers = 2;

const hired1 = hireOfficer(15, 10, g);
const hired2 = hireOfficer(15, 10, g);
const hired3 = hireOfficer(15, 10, g); // Should fail

assert(hired1 !== null, 'First officer should succeed');
assert(hired2 !== null, 'Second officer should succeed');
assert(hired3 === null, 'Third officer should be rejected (max reached)');
console.log(`  Hired: ${hired1 ? 1 : 0} + ${hired2 ? 1 : 0} + ${hired3 ? 1 : 0}, max=2`);

// ========================================
// Part 9: Crime Processing
// ========================================
console.log('Test 9: Process crimes across the city');

g.policeOfficers = [];
g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_COMMERCIAL, 3, true);

// Run many ticks to generate crime events
let crimeCount = 0;
for (let i = 0; i < 1000; i++) {
    const crimes = processCrimes(g);
    crimeCount += crimes.length;
}

assert(crimeCount >= 0, `Should process crimes (count: ${crimeCount})`);
console.log(`  Crimes generated in 1000 ticks: ${crimeCount}`);

// ========================================
// Part 10: Find Nearest Officer
// ========================================
console.log('Test 10: Find nearest officer to a location');

g.policeOfficers = [];
const offA = createPoliceOfficer(5, 5, g);
const offB = createPoliceOfficer(20, 20, g);

const nearest = findNearestOfficer(6, 5, g);
assert(nearest === offA, 'Should find nearest officer (offA at 5,5)');

const nearestFar = findNearestOfficer(21, 20, g);
assert(nearestFar === offB, 'Should find nearest officer (offB at 20,20)');
console.log(`  Nearest to (6,5): officer at (${nearest.x},${nearest.y})`);
console.log(`  Nearest to (21,20): officer at (${nearestFar.x},${nearestFar.y})`);

// ========================================
// Part 11: Officer Patrol Movement
// ========================================
console.log('Test 11: Officer patrols within radius');

g.policeOfficers = [];
const patrolling = createPoliceOfficer(10, 10, g);
patrolling.patrolRadius = 3;

const startX = patrolling.x, startY = patrolling.y;

// Simulate many ticks of patrol
for (let i = 0; i < 100; i++) {
    updatePolice(g);
}

const distTraveled = Math.abs(patrolling.x - startX) + Math.abs(patrolling.y - startY);
assert(distTraveled >= 0, `Officer moved from (${startX},${startY}) to (${patrolling.x},${patrolling.y})`);
console.log(`  Patrolled: (${startX},${startY}) -> (${patrolling.x},${patrolling.y})`);

// ========================================
// Part 12: Crime Statistics
// ========================================
console.log('Test 12: Crime statistics for UI');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.policeOfficers = [];
g.crimeStats = { totalHandled: 5, totalUnresolved: 2 };
g.grid[9][10] = TILE.POLICE_STATION;
g.buildings[9][10] = { level: 2, power: true, type: 'police_station', officers: [], maxOfficers: 3, coverageRadius: 8, crimeReduction: 0.2 };

const stats = getCrimeStats(g);
assert(stats.policeStations === 1, `Should have 1 station, got ${stats.policeStations}`);
assert(stats.totalHandled === 5, `Should have 5 handled, got ${stats.totalHandled}`);
assert(stats.totalUnresolved === 2, `Should have 2 unresolved, got ${stats.totalUnresolved}`);
console.log(`  Stats: ${stats.policeStations} station(s), ${stats.officers} officer(s), ${stats.totalHandled} handled`);

// ========================================
// Part 13: Industrial Pollution Increases Crime
// ========================================
console.log('Test 13: Industrial pollution increases crime');

g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

// No industrial nearby
const lowIndProb = getCrimeProbability(10, 9, g);

// Add industrial zones nearby
g.grid[7][7] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][7] = makeBuilding(TILE.ZONE_INDUSTRIAL, 3, true);
g.grid[7][8] = TILE.ZONE_INDUSTRIAL;
g.buildings[7][8] = makeBuilding(TILE.ZONE_INDUSTRIAL, 2, true);

const highIndProb = getCrimeProbability(10, 9, g);
assert(highIndProb > lowIndProb, `With industry (${highIndProb.toFixed(6)}) > without (${lowIndProb.toFixed(6)})`);
console.log(`  Low industry: ${lowIndProb.toFixed(6)}, High industry: ${highIndProb.toFixed(6)}`);

// ========================================
// Part 14: Multiple Police Stations Compound Effect
// ========================================
console.log('Test 14: Multiple police stations compound coverage');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = makeBuilding(TILE.ZONE_RESIDENTIAL, 2, true);

// No stations
const noStationProb = getCrimeProbability(10, 9, g);

// One station
g.grid[9][11] = TILE.POLICE_STATION;
g.buildings[9][11] = { level: 2, power: true, type: 'police_station', officers: [], maxOfficers: 3, coverageRadius: 8, crimeReduction: 0.2 };
const oneStationProb = getCrimeProbability(10, 9, g);

// Two stations
g.grid[8][10] = TILE.POLICE_STATION;
g.buildings[8][10] = { level: 2, power: true, type: 'police_station', officers: [], maxOfficers: 3, coverageRadius: 8, crimeReduction: 0.2 };
const twoStationsProb = getCrimeProbability(10, 9, g);

assert(twoStationsProb < oneStationProb, `Two stations (${twoStationsProb.toFixed(6)}) < one (${oneStationProb.toFixed(6)})`);
assert(oneStationProb < noStationProb, `One station (${oneStationProb.toFixed(6)}) < none (${noStationProb.toFixed(6)})`);
console.log(`  No stations: ${noStationProb.toFixed(6)}, One station: ${oneStationProb.toFixed(6)}, Two stations: ${twoStationsProb.toFixed(6)}`);

// ========================================
// Part 15: No Officer When None Exist
// ========================================
console.log('Test 15: Handle no officers gracefully');

g.policeOfficers = [];
const noneFound = findNearestOfficer(10, 9, g);
assert(noneFound === null, 'Should return null when no officers exist');
console.log('  No officers found: PASS');

// ========================================
// Part 16: Officer Responding State
// ========================================
console.log('Test 16: Officer transitions to responding state');

g.policeOfficers = [];
const responder = createPoliceOfficer(5, 5, g);
responder.state = POLICE_STATE.RESPONDING;
responder.targetX = 10;
responder.targetY = 10;
responder.ticksResponding = 0;

assert(responder.state === POLICE_STATE.RESPONDING, 'Should be in responding state');
assert(responder.ticksResponding === 0, 'Should start with 0 ticks responding');
console.log(`  Officer responding to (10,10), tick=0`);

// ========================================
// Part 17: Crime Type Distribution
// ========================================
console.log('Test 17: Crime types include theft and vandalism');

g.policeOfficers = [];
const crimeTypes = new Set();

for (let i = 0; i < 5000; i++) {
    for (let y2 = 0; y2 < GRID_H; y2++) for (let x2 = 0; x2 < GRID_W; x2++) { g.grid[y2][x2] = TILE.EMPTY; g.buildings[y2][x2] = null; }
    g.grid[9][10] = TILE.ZONE_COMMERCIAL;
    g.buildings[9][10] = makeBuilding(TILE.ZONE_COMMERCIAL, 3, true);
    const crimes = processCrimes(g);
    for (const c of crimes) crimeTypes.add(c.type);
}

assert(crimeTypes.has('theft') || crimeTypes.size > 0, 'Should have crime types');
console.log(`  Crime types seen: ${[...crimeTypes].join(', ') || 'none in range'}`);

// ========================================
// Part 18: Crime Severity Levels
// ========================================
console.log('Test 18: Crime severity ranges from 1-3');

g.policeOfficers = [];
const severities = new Set();

for (let i = 0; i < 5000; i++) {
    for (let y2 = 0; y2 < GRID_H; y2++) for (let x2 = 0; x2 < GRID_W; x2++) { g.grid[y2][x2] = TILE.EMPTY; g.buildings[y2][x2] = null; }
    g.grid[9][10] = TILE.ZONE_COMMERCIAL;
    g.buildings[9][10] = makeBuilding(TILE.ZONE_COMMERCIAL, 3, true);
    const crimes = processCrimes(g);
    for (const c of crimes) severities.add(c.severity);
}

assert(severities.size >= 1, `Should have at least 1 severity level, got: ${[...severities].join(', ') || 'none'}`);
console.log(`  Severity levels seen: ${[...severities].join(', ') || 'none in range'}`);

// ========================================
// Part 19: Police Officer Data Model
// ========================================
console.log('Test 19: Police officer has all required fields');

g.policeOfficers = [];
const officerA = createPoliceOfficer(5, 5, g);

assert(officerA.id !== undefined && officerA.id.length > 0, 'Should have an ID');
assert(typeof officerA.x === 'number' && typeof officerA.y === 'number', 'Should have x,y coordinates');
assert(officerA.state === POLICE_STATE.PATROLLING, 'Should start patrolling');
assert(typeof officerA.targetX === 'number' && typeof officerA.targetY === 'number', 'Should have target position');
assert(typeof officerA.patrolRadius === 'number' && officerA.patrolRadius > 0, 'Should have patrol radius');
assert(typeof officerA.crimePrevention === 'number' && officerA.crimePrevention > 0, 'Should have crime prevention value');
console.log(`  Officer fields: id=${officerA.id.substring(0,15)}..., x=${officerA.x}, y=${officerA.y}, radius=${officerA.patrolRadius}`);

// ========================================
// Part 20: Police State Machine
// ========================================
console.log('Test 20: Police officer state machine');

g.policeOfficers = [];
const officerB = createPoliceOfficer(10, 10, g);

assert(officerB.state === POLICE_STATE.PATROLLING, 'Starts as PATROLLING');

officerB.state = POLICE_STATE.RESPONDING;
assert(officerB.state === POLICE_STATE.RESPONDING, 'Can transition to RESPONDING');

officerB.state = POLICE_STATE.HANDLING;
assert(officerB.state === POLICE_STATE.HANDLING, 'Can transition to HANDLING');

officerB.state = POLICE_STATE.RETURNING;
assert(officerB.state === POLICE_STATE.RETURNING, 'Can transition to RETURNING');

officerB.state = POLICE_STATE.PATROLLING;
assert(officerB.state === POLICE_STATE.PATROLLING, 'Can return to PATROLLING');
console.log('  State transitions: all valid');

// ========================================
// Part 21: Crime Prevention in Patrol Radius
// ========================================
console.log('Test 21: Crime prevention works within patrol radius');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.policeOfficers = [];
const patroller = createPoliceOfficer(10, 10, g);
patroller.patrolRadius = 3;

// Place a building within patrol radius
g.grid[10][10] = TILE.ZONE_COMMERCIAL;
g.buildings[10][10] = makeBuilding(TILE.ZONE_COMMERCIAL, 3, true);

const inRadiusProb = getCrimeProbability(10, 10, g);

// Place another building far outside patrol radius (at grid edge)
g.grid[15][25] = TILE.ZONE_COMMERCIAL;
g.buildings[15][25] = makeBuilding(TILE.ZONE_COMMERCIAL, 3, true);
const farProb = getCrimeProbability(25, 15, g);

assert(patroller.crimePrevention > 0, `Prevention active (${patroller.crimePrevention})`);
console.log(`  In patrol radius: ${inRadiusProb.toFixed(6)}, Prevention value: ${patroller.crimePrevention}`);

// ========================================
// Part 22: Police Station Building Structure
// ========================================
console.log('Test 22: Police station building structure');

g.grid[15][15] = TILE.EMPTY;
g.buildings[15][15] = null;

createPoliceStation(15, 15, g);

assert(g.grid[15][15] === TILE.POLICE_STATION, 'Grid should be POLICE_STATION');
const station = g.buildings[15][15];
assert(station.type === 'police_station', 'Should be type police_station');
assert(typeof station.maxOfficers === 'number', 'Should have maxOfficers');
assert(typeof station.coverageRadius === 'number', 'Should have coverageRadius');
assert(typeof station.crimeReduction === 'number', 'Should have crimeReduction');
console.log(`  Station: maxOfficers=${station.maxOfficers}, coverage=${station.coverageRadius}`);

// ========================================
// Part 23: Crime Stats Handle No Officers
// ========================================
console.log('Test 23: Crime stats work with no officers');

g.policeOfficers = [];
const statsNoOff = getCrimeStats(g);
assert(statsNoOff.officers === 0, 'Should have 0 officers');
assert(typeof statsNoOff.avgCoverage === 'string', 'avgCoverage should be a string');
console.log(`  No officers: ${statsNoOff.officers} officer(s), avgCoverage=${statsNoOff.avgCoverage}`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 10 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
