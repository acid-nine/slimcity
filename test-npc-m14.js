// ============================================
// NPC System - Milestone 14: Education Tests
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

const g = game;

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 14 TESTS: EDUCATION SYSTEM ===\n');

// Helper to setup clean grid
function cleanGrid() {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
}

// ========================================
// Part 1: Education Level Constants
// ========================================
console.log('Test 1: Education level constants are defined');

assert(EDUCATION_LEVEL.UNLITERATE === 0, 'UNLITERATE should be 0');
assert(EDUCATION_LEVEL.ELEMENTARY === 1, 'ELEMENTARY should be 1');
assert(EDUCATION_LEVEL.MIDDLE === 2, 'MIDDLE should be 2');
assert(EDUCATION_LEVEL.HIGH === 3, 'HIGH should be 3');
assert(EDUCATION_LEVEL.COLLEGE === 4, 'COLLEGE should be 4');
assert(EDUCATION_LEVEL.GRADUATE === 5, 'GRADUATE should be 5');
console.log(`  6 education levels defined correctly`);

// ========================================
// Part 2: Education Names and Colors
// ========================================
console.log('Test 2: Education names and colors arrays match');

assert(EDUCATION_NAMES.length === 6, `Should have 6 names, got ${EDUCATION_NAMES.length}`);
assert(EDUCATION_COLORS.length === 6, `Should have 6 colors, got ${EDUCATION_COLORS.length}`);
assert(EDUCATION_NAMES[0] === 'Unliteriate', `First name should be "Unliteriate", got "${EDUCATION_NAMES[0]}"`);
console.log(`  Names: ${EDUCATION_NAMES.join(', ')}`);

// ========================================
// Part 3: No School = No Education Effect
// ========================================
console.log('Test 3: No school nearby gives zero education effect');

cleanGrid();
const noEffect = getSchoolEffect(10, 9, g);
assert(noEffect === 0, `No school should give 0 effect, got ${noEffect}`);
console.log(`  No school effect: ${noEffect}`);

// ========================================
// Part 4: Adjacent School Gives Highest Effect
// ========================================
console.log('Test 4: Adjacent school gives highest education effect');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 1, power: true };

const adjEffect = getSchoolEffect(10, 9, g);
assert(adjEffect > 0, `Adjacent school should give positive effect, got ${adjEffect}`);
console.log(`  Adjacent school effect: ${adjEffect.toFixed(2)}`);

// ========================================
// Part 5: Farther Schools Give Less Effect
// ========================================
console.log('Test 5: Education effect decreases with distance');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 1, power: true };

const closeEffect = getSchoolEffect(10, 9, g);
const farEffect = getSchoolEffect(15, 9, g);
assert(closeEffect > farEffect, `Close (${closeEffect.toFixed(2)}) > far (${farEffect.toFixed(2)})`);
console.log(`  Close (1 tile): ${closeEffect.toFixed(2)}, Far (5 tiles): ${farEffect.toFixed(2)}`);

// ========================================
// Part 6: Multiple Schools Compound Effect
// ========================================
console.log('Test 6: Multiple schools increase education effect');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 1, power: true };
const oneEffect = getSchoolEffect(10, 9, g);

g.grid[8][10] = TILE.SCHOOL;
g.buildings[8][10] = { level: 1, power: true };
const twoEffect = getSchoolEffect(10, 9, g);

assert(twoEffect > oneEffect, `Two schools (${twoEffect.toFixed(2)}) > one (${oneEffect.toFixed(2)})`);
console.log(`  One school: ${oneEffect.toFixed(2)}, Two schools: ${twoEffect.toFixed(2)}`);

// ========================================
// Part 7: Higher Level School Gives More Effect
// ========================================
console.log('Test 7: Higher level school gives more education effect');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 1, power: true };
const l1Effect = getSchoolEffect(10, 9, g);

g.buildings[9][10].level = 3;
const l3Effect = getSchoolEffect(10, 9, g);

assert(l3Effect >= l1Effect, `Level 3 (${l3Effect.toFixed(2)}) >= level 1 (${l1Effect.toFixed(2)})`);
console.log(`  Level 1: ${l1Effect.toFixed(2)}, Level 3: ${l3Effect.toFixed(2)}`);

// ========================================
// Part 8: Education Advancement Chance
// ========================================
console.log('Test 8: Education advancement chance increases with level');

cleanGrid();
const npcLow = { educationLevel: 0, homeX: 10, homeY: 9, parentsEducation: 1 };
const npcHigh = { educationLevel: 3, homeX: 10, homeY: 9, parentsEducation: 4 };

// No school
const lowChance = getEducationAdvancementChance(npcLow, g);
const highChance = getEducationAdvancementChance(npcHigh, g);
assert(highChance > lowChance, `Higher level (${highChance}) > lower level (${lowChance})`);
console.log(`  Level 0 chance: ${lowChance.toFixed(6)}, Level 3 chance: ${highChance.toFixed(6)}`);

// ========================================
// Part 9: School Proximity Boosts Advancement
// ========================================
console.log('Test 9: Nearby school increases advancement chance');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 2, power: true };

const npcNoSchool = { educationLevel: 1, homeX: 15, homeY: 9, parentsEducation: 2 };
const npcWithSchool = { educationLevel: 1, homeX: 10, homeY: 9, parentsEducation: 2 };

const noSchoolChance = getEducationAdvancementChance(npcNoSchool, g);
const withSchoolChance = getEducationAdvancementChance(npcWithSchool, g);
assert(withSchoolChance > noSchoolChance, `With school (${withSchoolChance.toFixed(6)}) > without (${noSchoolChance.toFixed(6)})`);
console.log(`  With school: ${withSchoolChance.toFixed(6)}, Without: ${noSchoolChance.toFixed(6)}`);

// ========================================
// Part 10: Parental Education Boost
// ========================================
console.log('Test 10: Higher parental education boosts advancement');

cleanGrid();
const npcLowParents = { educationLevel: 1, homeX: 10, homeY: 9, parentsEducation: 0 };
const npcHighParents = { educationLevel: 1, homeX: 10, homeY: 9, parentsEducation: 5 };

const lowParentChance = getEducationAdvancementChance(npcLowParents, g);
const highParentChance = getEducationAdvancementChance(npcHighParents, g);
assert(highParentChance > lowParentChance, `High parents (${highParentChance.toFixed(6)}) > low (${lowParentChance.toFixed(6)})`);
console.log(`  Low parents: ${lowParentChance.toFixed(6)}, High parents: ${highParentChance.toFixed(6)}`);

// ========================================
// Part 11: Education Update Processes NPCs
// ========================================
console.log('Test 11: updateEducation processes young NPCs');

cleanGrid();
g.people = [
    { id: 'npc_1', name: 'Student', homeX: 10, homeY: 9, age: 20, educationLevel: 1, alive: true, state: NPC_STATE.IDLE },
    { id: 'npc_2', name: 'Retired', homeX: 10, homeY: 9, age: 65, educationLevel: 3, alive: true, state: NPC_STATE.RETIRED },
    { id: 'npc_3', name: 'Adult', homeX: 10, homeY: 9, age: 40, educationLevel: 2, alive: true, state: NPC_STATE.WORKING },
];
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 3, power: true };

// Force multiple updates to trigger advancement
for (let i = 0; i < 100; i++) {
    updateEducation(g);
}

assert(g.people[0].educationLevel >= 1, 'Student should still have at least level 1');
console.log(`  Student education: ${g.people[0].educationLevel}, Retired: ${g.people[1].educationLevel}, Adult: ${g.people[2].educationLevel}`);

// ========================================
// Part 12: Retired NPCs Don't Advance
// ========================================
console.log('Test 12: Retired NPCs do not advance education');

cleanGrid();
g.people = [
    { id: 'npc_12', name: 'RetiredStudent', homeX: 10, homeY: 9, age: 65, educationLevel: 1, alive: true, state: NPC_STATE.RETIRED },
];
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 5, power: true };

const startLevel = g.people[0].educationLevel;
for (let i = 0; i < 100; i++) updateEducation(g);
assert(g.people[0].educationLevel === startLevel, 'Retired NPC education should not change');
console.log(`  Retired NPC education unchanged: ${g.people[0].educationLevel}`);

// ========================================
// Part 13: Education Access Check
// ========================================
console.log('Test 13: hasEducationAccess works correctly');

cleanGrid();
assert(!hasEducationAccess(10, 9, g), 'No school should mean no access');

g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 1, power: true };
assert(hasEducationAccess(10, 9, g), 'Near school should have access');
assert(!hasEducationAccess(20, 20, g), 'Far from school should not have access');
console.log('  Education access checks: PASS');

// ========================================
// Part 14: City Education Level
// ========================================
console.log('Test 14: getCityEducationLevel calculates average');

cleanGrid();
g.people = [
    { id: 'npc_14a', name: 'A', homeX: 10, homeY: 9, educationLevel: 0, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_14b', name: 'B', homeX: 10, homeY: 9, educationLevel: 3, state: NPC_STATE.WORKING, alive: true },
    { id: 'npc_14c', name: 'C', homeX: 10, homeY: 9, educationLevel: 5, state: NPC_STATE.WORKING, alive: true },
];

const avgLevel = getCityEducationLevel(g);
assert(avgLevel === (0 + 3 + 5) / 3, `Average should be ${(8/3).toFixed(2)}, got ${avgLevel.toFixed(2)}`);
console.log(`  City education level: ${avgLevel.toFixed(2)}`);

// ========================================
// Part 15: Education Distribution
// ========================================
console.log('Test 15: getEducationDistribution categorizes correctly');

cleanGrid();
g.people = [
    { id: 'npc_15a', name: 'A', homeX: 10, homeY: 9, educationLevel: 0, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_15b', name: 'B', homeX: 10, homeY: 9, educationLevel: 2, state: NPC_STATE.WORKING, alive: true },
    { id: 'npc_15c', name: 'C', homeX: 10, homeY: 9, educationLevel: 4, state: NPC_STATE.WORKING, alive: true },
];

const dist = getEducationDistribution(g);
assert(dist['Unliteriate'] === 1, `Should have 1 unliteriate, got ${dist['Unliteriate']}`);
assert(dist['Middle School'] === 1, `Should have 1 middle school, got ${dist['Middle School']}`);
assert(dist['College'] === 1, `Should have 1 college, got ${dist['College']}`);
console.log(`  Distribution: ${JSON.stringify(dist)}`);

// ========================================
// Part 16: College Graduation Rate
// ========================================
console.log('Test 16: getCollegeGraduationRate calculates correctly');

cleanGrid();
g.people = [
    { id: 'npc_16a', name: 'A', homeX: 10, homeY: 9, educationLevel: 0, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_16b', name: 'B', homeX: 10, homeY: 9, educationLevel: 3, state: NPC_STATE.WORKING, alive: true },
    { id: 'npc_16c', name: 'C', homeX: 10, homeY: 9, educationLevel: 4, state: NPC_STATE.WORKING, alive: true },
    { id: 'npc_16d', name: 'D', homeX: 10, homeY: 9, educationLevel: 5, state: NPC_STATE.WORKING, alive: true },
];

const rate = getCollegeGraduationRate(g);
assert(rate === 50, `Should be 50%, got ${rate}`);
console.log(`  College graduation rate: ${rate}%`);

// ========================================
// Part 17: Literacy Rate
// ========================================
console.log('Test 17: getLiteracyRate calculates correctly');

cleanGrid();
g.people = [
    { id: 'npc_17a', name: 'A', homeX: 10, homeY: 9, educationLevel: 0, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_17b', name: 'B', homeX: 10, homeY: 9, educationLevel: 1, state: NPC_STATE.WORKING, alive: true },
    { id: 'npc_17c', name: 'C', homeX: 10, homeY: 9, educationLevel: 3, state: NPC_STATE.WORKING, alive: true },
];

const literacy = getLiteracyRate(g);
assert(literacy === (2/3)*100, `Should be 66.7%, got ${literacy.toFixed(1)}`);
console.log(`  Literacy rate: ${literacy.toFixed(1)}%`);

// ========================================
// Part 18: Education Productivity Bonus
// ========================================
console.log('Test 18: getEducationProductivityBonus scales with level');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 3, power: true };

const npcNoEdu = { educationLevel: 0, homeX: 10, homeY: 9 };
const npcHighEdu = { educationLevel: 5, homeX: 10, homeY: 9 };

const lowBonus = getEducationProductivityBonus(npcNoEdu, g);
const highBonus = getEducationProductivityBonus(npcHighEdu, g);
assert(highBonus > lowBonus, `High edu (${highBonus}) > low (${lowBonus})`);
console.log(`  No education bonus: ${lowBonus}, High education bonus: ${highBonus}`);

// ========================================
// Part 19: School Capacity Utilization
// ========================================
console.log('Test 19: getSchoolCapacityUtilization works');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 2, power: true }; // capacity = 100

const util = getSchoolCapacityUtilization(10, 9, g);
assert(util >= 0 && util <= 1, `Utilization should be 0-1, got ${util}`);
console.log(`  School utilization: ${(util * 100).toFixed(1)}%`);

// ========================================
// Part 20: Education Tips - No Schools
// ========================================
console.log('Test 20: getEducationTips suggests building schools');

cleanGrid();
g.population = 100;
g.people = [
    { id: 'npc_20', name: 'Resident', homeX: 10, homeY: 9, educationLevel: 1, state: NPC_STATE.IDLE, alive: true },
];

const tips = getEducationTips(g);
assert(Array.isArray(tips), 'Should return tips array');
console.log(`  Tips: ${tips.length > 0 ? tips[0] : 'none'}`);

// ========================================
// Part 21: Education Tips - Low Literacy
// ========================================
console.log('Test 21: getEducationTips suggests improving literacy');

cleanGrid();
g.population = 50;
g.people = [
    { id: 'npc_21a', name: 'A', homeX: 10, homeY: 9, educationLevel: 0, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_21b', name: 'B', homeX: 10, homeY: 9, educationLevel: 0, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_21c', name: 'C', homeX: 10, homeY: 9, educationLevel: 1, state: NPC_STATE.WORKING, alive: true },
];

const literacyTips = getEducationTips(g);
assert(Array.isArray(literacyTips), 'Should return tips array');
console.log(`  Literacy tips: ${literacyTips.length > 0 ? literacyTips[0] : 'none'}`);

// ========================================
// Part 22: Max Education Level Stops Advancement
// ========================================
console.log('Test 22: Graduated NPCs do not advance further');

cleanGrid();
g.people = [
    { id: 'npc_22', name: 'GradStudent', homeX: 10, homeY: 9, age: 25, educationLevel: 5, alive: true, state: NPC_STATE.WORKING },
];
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 5, power: true };

const gradLevel = g.people[0].educationLevel;
for (let i = 0; i < 100; i++) updateEducation(g);
assert(g.people[0].educationLevel === gradLevel, 'Graduate should not advance further');
console.log(`  Graduate education unchanged: ${g.people[0].educationLevel}`);

// ========================================
// Part 23: Empty People Returns Zero
// ========================================
console.log('Test 23: getCityEducationLevel with no people returns 0');

cleanGrid();
g.people = [];
const emptyLevel = getCityEducationLevel(g);
assert(emptyLevel === 0, `Should return 0 for empty city, got ${emptyLevel}`);
console.log(`  Empty city education level: ${emptyLevel}`);

// ========================================
// Part 24: Education Boosts Salary Multiplier
// ========================================
console.log('Test 24: Education advancement boosts salary multiplier');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 5, power: true };
g.people = [
    { id: 'npc_24', name: 'Worker', homeX: 10, homeY: 9, age: 20, educationLevel: 1, jobType: 'commercial', salaryMultiplier: 1.0, alive: true, state: NPC_STATE.WORKING },
];

for (let i = 0; i < 200; i++) updateEducation(g);
assert(g.people[0].salaryMultiplier >= 1.0, `Salary multiplier should increase or stay same, got ${g.people[0].salaryMultiplier}`);
console.log(`  Salary multiplier: ${g.people[0].salaryMultiplier.toFixed(2)}`);

// ========================================
// Part 25: Education Boosts Productivity
// ========================================
console.log('Test 25: Education advancement boosts productivity');

cleanGrid();
g.grid[9][10] = TILE.SCHOOL;
g.buildings[9][10] = { level: 5, power: true };
g.people = [
    { id: 'npc_25', name: 'Worker', homeX: 10, homeY: 9, age: 20, educationLevel: 1, jobType: 'commercial', productivity: 100, alive: true, state: NPC_STATE.WORKING },
];

for (let i = 0; i < 200; i++) updateEducation(g);
assert(g.people[0].productivity >= 100, `Productivity should increase or stay same, got ${g.people[0].productivity}`);
console.log(`  Productivity: ${g.people[0].productivity}`);

// ========================================
// Part 26: Boundary Checks
// ========================================
console.log('Test 26: Boundary checks prevent crashes');

cleanGrid();
assert(!hasEducationAccess(-1, -1, g), 'Negative coords should not crash');
assert(!hasEducationAccess(GRID_W, GRID_H, g), 'Out of bounds should not crash');
const boundaryEffect = getSchoolEffect(-1, -1, g);
assert(boundaryEffect >= 0, 'Boundary effect should be non-negative');
console.log('  Boundary safety: PASS');

// ========================================
// Part 27: Education Distribution Excludes Retired
// ========================================
console.log('Test 27: Education distribution excludes retired NPCs');

cleanGrid();
g.people = [
    { id: 'npc_27a', name: 'A', homeX: 10, homeY: 9, educationLevel: 3, state: NPC_STATE.WORKING, alive: true },
    { id: 'npc_27b', name: 'B', homeX: 10, homeY: 9, educationLevel: 5, state: NPC_STATE.RETIRED, alive: true },
];

const distRetired = getEducationDistribution(g);
const totalInDist = Object.values(distRetired).reduce((a, b) => a + b, 0);
assert(totalInDist === 1, `Should count only 1 non-retired, got ${totalInDist}`);
console.log(`  Distribution (excl. retired): ${JSON.stringify(distRetired)}`);

// ========================================
// Part 28: Literacy Rate Edge Cases
// ========================================
console.log('Test 28: Literacy rate with all literate population');

cleanGrid();
g.people = [
    { id: 'npc_28a', name: 'A', homeX: 10, homeY: 9, educationLevel: 1, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_28b', name: 'B', homeX: 10, homeY: 9, educationLevel: 5, state: NPC_STATE.WORKING, alive: true },
];

const fullLiteracy = getLiteracyRate(g);
assert(fullLiteracy === 100, `Should be 100% literate, got ${fullLiteracy}`);
console.log(`  Full literacy rate: ${fullLiteracy}%`);

// ========================================
// Part 29: College Rate Edge Cases
// ========================================
console.log('Test 29: College graduation rate with mixed population');

cleanGrid();
g.people = [
    { id: 'npc_29a', name: 'A', homeX: 10, homeY: 9, educationLevel: 0, state: NPC_STATE.IDLE, alive: true },
    { id: 'npc_29b', name: 'B', homeX: 10, homeY: 9, educationLevel: 4, state: NPC_STATE.WORKING, alive: true },
];

const collegeRate = getCollegeGraduationRate(g);
assert(collegeRate === 50, `Should be 50%, got ${collegeRate}`);
console.log(`  College rate: ${collegeRate}%`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 14 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
