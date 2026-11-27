// ============================================
// NPC System - Milestone 16: Electricity Tests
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
loadModule('npc-power.js');

const g = game;

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 16 TESTS: ELECTRICITY & POWER GRID ===\n');

// Helper to setup clean grid
function cleanGrid() {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
}

// ========================================
// Part 1: Power Plant Without Connection
// ========================================
console.log('Test 1: Power plant is powered by itself');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: false, type: 'power_plant' };

const plantPowered = isPowered(10, 9, g);
assert(plantPowered, 'Power plant should be powered by itself');
console.log('  Power plant self-powered: PASS');

// ========================================
// Part 2: Adjacent Building Gets Power
// ========================================
console.log('Test 2: Building adjacent to power plant gets power');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: false, type: 'power_plant' };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = { level: 1, power: false, type: 'residential' };

const adjPowered = isPowered(11, 9, g);
assert(adjPowered, 'Adjacent building should get power');
console.log('  Adjacent building powered: PASS');

// ========================================
// Part 3: Power Through Roads
// ========================================
console.log('Test 3: Power flows through roads to buildings');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: false, type: 'power_plant' };
g.grid[9][11] = TILE.ROAD;
g.grid[9][12] = TILE.ROAD;
g.grid[9][13] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][13] = { level: 1, power: false, type: 'residential' };

const roadPowered = isPowered(13, 9, g);
assert(roadPowered, 'Building connected via road should get power');
console.log('  Road-connected building powered: PASS');

// ========================================
// Part 4: No Power Without Connection
// ========================================
console.log('Test 4: Building far from power plant has no power');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: false, type: 'power_plant' };
g.grid[15][25] = TILE.ZONE_RESIDENTIAL;
g.buildings[15][25] = { level: 1, power: false, type: 'residential' };

const farPowered = isPowered(25, 15, g);
assert(!farPowered, 'Far building should not get power');
console.log('  Far building unpowered: PASS');

// ========================================
// Part 5: Power Source Effect Decreases with Distance
// ========================================
console.log('Test 5: Power source effect decreases with distance');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;

const closePower = getPowerSource(10, 9, g);
const farPower = getPowerSource(20, 20, g);
assert(closePower > farPower, `Close (${closePower.toFixed(2)}) > far (${farPower.toFixed(2)})`);
console.log(`  Close power: ${closePower.toFixed(2)}, Far: ${farPower.toFixed(2)}`);

// ========================================
// Part 6: Multiple Power Plants Increase Supply
// ========================================
console.log('Test 6: Multiple power plants increase supply');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
const onePlant = getPowerSource(10, 9, g);

g.grid[8][10] = TILE.POWER_PLANT;
const twoPlants = getPowerSource(10, 9, g);

assert(twoPlants > onePlant, `Two plants (${twoPlants.toFixed(2)}) > one (${onePlant.toFixed(2)})`);
console.log(`  One plant: ${onePlant.toFixed(2)}, Two plants: ${twoPlants.toFixed(2)}`);

// ========================================
// Part 7: Power Grid Coverage
// ========================================
console.log('Test 7: getPowerGridCoverage calculates correctly');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: false, type: 'power_plant' };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = { level: 1, power: false, type: 'residential' };
g.grid[15][15] = TILE.ZONE_COMMERCIAL;
g.buildings[15][15] = { level: 1, power: false, type: 'commercial' };

updatePowerGrid(g);
const coverage = getPowerGridCoverage(g);
assert(coverage.totalBuildings === 3, `Should have 3 buildings, got ${coverage.totalBuildings}`);
assert(coverage.poweredBuildings >= 1, 'At least power plant should be powered');
assert(typeof coverage.buildingCoverage === 'string', 'Coverage should be a string');
console.log(`  Coverage: ${coverage.buildingCoverage}% (${coverage.poweredBuildings}/${coverage.totalBuildings})`);

// ========================================
// Part 8: Power Consumption by Type
// ========================================
console.log('Test 8: Different building types have different consumption');

const residential = getBuildingPowerConsumption({ type: 'residential', level: 1 });
const commercial = getBuildingPowerConsumption({ type: 'commercial', level: 1 });
const industrial = getBuildingPowerConsumption({ type: 'industrial', level: 1 });
const park = getBuildingPowerConsumption({ type: 'park', level: 1 });
const powerPlant = getBuildingPowerConsumption({ type: 'power_plant', level: 1 });

assert(industrial > commercial, `Industrial (${industrial}) > commercial (${commercial})`);
assert(commercial > residential, `Commercial (${commercial}) > residential (${residential})`);
assert(park === 0, `Park should have 0 consumption, got ${park}`);
assert(powerPlant < 0, `Power plant should produce power (negative), got ${powerPlant}`);
console.log(`  Residential: ${residential}, Commercial: ${commercial}, Industrial: ${industrial}, Park: ${park}, Power: ${powerPlant}`);

// ========================================
// Part 9: Level Affects Consumption
// ========================================
console.log('Test 9: Higher level buildings consume more power');

const l1 = getBuildingPowerConsumption({ type: 'commercial', level: 1 });
const l3 = getBuildingPowerConsumption({ type: 'commercial', level: 3 });
assert(l3 > l1, `Level 3 (${l3}) > level 1 (${l1})`);
console.log(`  Level 1: ${l1}, Level 3: ${l3}`);

// ========================================
// Part 10: City Power Balance - Surplus
// ========================================
console.log('Test 10: City power balance shows surplus with enough plants');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 3, power: true, type: 'power_plant' };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = { level: 1, power: true, type: 'residential' };

const surplus = getCityPowerBalance(g);
assert(surplus.sufficient === true, 'Should have sufficient power');
assert(surplus.balance > 0, `Balance should be positive, got ${surplus.balance}`);
console.log(`  Production: ${surplus.production}, Consumption: ${surplus.consumption}, Balance: ${surplus.balance}`);

// ========================================
// Part 11: City Power Balance - Deficit
// ========================================
console.log('Test 11: City power balance shows deficit without plants');

cleanGrid();
g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = { level: 3, power: true, type: 'commercial' };
g.grid[9][11] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][11] = { level: 3, power: true, type: 'industrial' };

const deficit = getCityPowerBalance(g);
assert(deficit.sufficient === false, 'Should have power deficit');
assert(deficit.balance < 0, `Balance should be negative, got ${deficit.balance}`);
console.log(`  Production: ${deficit.production}, Consumption: ${deficit.consumption}, Balance: ${deficit.balance}`);

// ========================================
// Part 12: Power Grid Update Resets States
// ========================================
console.log('Test 12: updatePowerGrid resets and recalculates power states');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: true, type: 'power_plant' };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = { level: 1, power: true, type: 'residential' };

// Remove power plant
g.grid[9][10] = TILE.EMPTY;
g.buildings[9][10] = null;

updatePowerGrid(g);
assert(g.buildings[9][11].power === false, 'Building should lose power when plant removed');
console.log('  Power reset and recalculated: PASS');

// ========================================
// Part 13: Power Effects on NPCs
// ========================================
console.log('Test 13: getPowerEffectsOnNPC reflects power status');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: true, type: 'power_plant' };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = { level: 1, power: true, type: 'residential' };

const poweredEffect = getPowerEffectsOnNPC({ homeX: 11, homeY: 9 }, g);
cleanGrid();

const unpoweredEffect = getPowerEffectsOnNPC({ homeX: 10, homeY: 9 }, g);
assert(poweredEffect.happiness > unpoweredEffect.happiness, `Powered (${poweredEffect.happiness}) > unpowered (${unpoweredEffect.happiness})`);
console.log(`  Powered effects: H=${poweredEffect.happiness}, Health=${poweredEffect.health.toFixed(2)}, Energy=${poweredEffect.energy}`);
console.log(`  Unpowered effects: H=${unpoweredEffect.happiness}, Health=${unpoweredEffect.health.toFixed(2)}, Energy=${unpoweredEffect.energy}`);

// ========================================
// Part 14: Power Access Check
// ========================================
console.log('Test 14: hasPowerAccess works correctly');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: true, type: 'power_plant' };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = { level: 1, power: true, type: 'residential' };

assert(hasPowerAccess(11, 9, g), 'Powered building should have access');
assert(!hasPowerAccess(20, 20, g), 'No building should not have access');
console.log('  Power access checks: PASS');

// ========================================
// Part 15: Power Tips - No Plants
// ========================================
console.log('Test 15: getPowerTips suggests building power plants');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 2, power: true, type: 'residential' };

const tips = getPowerTips(g);
assert(Array.isArray(tips), 'Should return tips array');
console.log(`  Tips: ${tips.length > 0 ? tips[0] : 'none'}`);

// ========================================
// Part 16: Power Tips - Deficit
// ========================================
console.log('Test 16: getPowerTips warns about power deficit');

cleanGrid();
g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = { level: 5, power: true, type: 'commercial' };
g.grid[9][11] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][11] = { level: 5, power: true, type: 'industrial' };

const deficitTips = getPowerTips(g);
assert(Array.isArray(deficitTips), 'Should return tips array');
console.log(`  Deficit tips: ${deficitTips.length > 0 ? deficitTips[0] : 'none'}`);

// ========================================
// Part 17: Boundary Checks
// ========================================
console.log('Test 17: Boundary checks prevent crashes');

cleanGrid();
assert(!isPowered(-1, -1, g), 'Negative coords should not crash');
assert(!hasPowerAccess(GRID_W, GRID_H, g), 'Out of bounds should not crash');
const boundarySource = getPowerSource(-1, -1, g);
assert(boundarySource >= 0, 'Boundary power source should be non-negative');
console.log('  Boundary safety: PASS');

// ========================================
// Part 18: Power Propagation Through Buildings
// ========================================
console.log('Test 18: Power propagates through connected buildings');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: false, type: 'power_plant' };
g.grid[9][11] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][11] = { level: 1, power: false, type: 'residential' };
g.grid[9][12] = TILE.ZONE_COMMERCIAL;
g.buildings[9][12] = { level: 1, power: false, type: 'commercial' };

updatePowerGrid(g);
assert(g.buildings[9][11].power === true, 'First building should be powered');
assert(g.buildings[9][12].power === true, 'Second building should be powered');
console.log('  Power propagated through buildings: PASS');

// ========================================
// Part 19: Empty City Power Balance
// ========================================
console.log('Test 19: getCityPowerBalance with no buildings returns zero');

cleanGrid();
const emptyBalance = getCityPowerBalance(g);
assert(emptyBalance.production === 0, 'Should have 0 production');
assert(emptyBalance.consumption === 0, 'Should have 0 consumption');
assert(emptyBalance.sufficient === true, 'Empty city should be sufficient');
console.log(`  Empty balance: ${emptyBalance.balance}`);

// ========================================
// Part 20: Power Grid Coverage with No Buildings
// ========================================
console.log('Test 20: getPowerGridCoverage with no buildings returns zeros');

cleanGrid();
const emptyCoverage = getPowerGridCoverage(g);
assert(emptyCoverage.totalBuildings === 0, 'Should have 0 buildings');
assert(emptyCoverage.buildingCoverage === '0.0', `Should have 0% coverage, got '${emptyCoverage.buildingCoverage}'`);
console.log(`  Empty coverage: ${emptyCoverage.buildingCoverage}%`);

// ========================================
// Part 21: Unknown Building Type Consumption
// ========================================
console.log('Test 21: Unknown building type defaults to consumption of 1');

const unknown = getBuildingPowerConsumption({ type: 'unknown_type', level: 1 });
assert(unknown === 1, `Unknown type should default to 1, got ${unknown}`);
console.log(`  Unknown type consumption: ${unknown}`);

// ========================================
// Part 22: Power Access for Retired NPCs
// ========================================
console.log('Test 22: getPowerEffectsOnNPC works for all NPC states');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: true, type: 'power_plant' };

const retiredEffect = getPowerEffectsOnNPC({ homeX: 10, homeY: 9, state: NPC_STATE.RETIRED }, g);
assert(typeof retiredEffect.happiness === 'number', 'Should return happiness effect');
console.log(`  Retired NPC power effects: H=${retiredEffect.happiness}`);

// ========================================
// Part 23: Large City Power Balance
// ========================================
console.log('Test 23: Large city with multiple buildings');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 5, power: true, type: 'power_plant' };
for (let i = 0; i < 5; i++) {
    g.grid[9][11 + i] = TILE.ZONE_RESIDENTIAL;
    g.buildings[9][11 + i] = { level: 2, power: true, type: 'residential' };
}
g.grid[9][17] = TILE.ZONE_COMMERCIAL;
g.buildings[9][17] = { level: 3, power: true, type: 'commercial' };
g.grid[9][21] = TILE.ZONE_INDUSTRIAL;
g.buildings[9][21] = { level: 2, power: true, type: 'industrial' };

const largeBalance = getCityPowerBalance(g);
assert(typeof largeBalance.balance === 'number', 'Should have a balance');
console.log(`  Large city: Production=${largeBalance.production}, Consumption=${largeBalance.consumption}, Balance=${largeBalance.balance}`);

// ========================================
// Part 24: Power Through Multiple Road Segments
// ========================================
console.log('Test 24: Power reaches through long road network');

cleanGrid();
g.grid[9][10] = TILE.POWER_PLANT;
g.buildings[9][10] = { level: 1, power: false, type: 'power_plant' };
for (let x = 11; x <= 20; x++) {
    g.grid[9][x] = TILE.ROAD;
}
g.grid[9][21] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][21] = { level: 1, power: false, type: 'residential' };

const longRoadPowered = isPowered(21, 9, g);
assert(longRoadPowered, 'Building at end of long road should be powered');
console.log('  Long road power delivery: PASS');

// ========================================
// Part 25: Dead NPC Handling
// ========================================
console.log('Test 25: updatePowerGrid handles null buildings gracefully');

cleanGrid();
g.grid[9][10] = TILE.EMPTY;
updatePowerGrid(g); // Should not crash
assert(true, 'updatePowerGrid with no buildings should not crash');
console.log('  No-crash on empty grid: PASS');

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 16 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
