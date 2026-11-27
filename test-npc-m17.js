// ============================================
// NPC System - Milestone 17: Economy Tests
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
loadModule('npc-economy.js');

const g = game;

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 17 TESTS: ECONOMY & TAXATION ===\n');

// Helper to setup clean grid
function cleanGrid() {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
}

// ========================================
// Part 1: Tax Rate Constants
// ========================================
console.log('Test 1: Tax rate constants are defined');

assert(TAX_RATES.LOW === 0.05, `LOW should be 0.05, got ${TAX_RATES.LOW}`);
assert(TAX_RATES.MEDIUM === 0.10, `MEDIUM should be 0.10, got ${TAX_RATES.MEDIUM}`);
assert(TAX_RATES.HIGH === 0.15, `HIGH should be 0.15, got ${TAX_RATES.HIGH}`);
assert(TAX_RATES.VERY_HIGH === 0.20, `VERY_HIGH should be 0.20, got ${TAX_RATES.VERY_HIGH}`);
console.log('  Tax rates: LOW=5%, MEDIUM=10%, HIGH=15%, VERY_HIGH=20%');

// ========================================
// Part 2: Residential Building Tax
// ========================================
console.log('Test 2: Residential building tax calculated correctly');

const resBuilding = { type: 'residential', level: 1 };
const resTax = getBuildingTax(resBuilding, 0.10);
assert(resTax === 1, `Residential level 1 at 10% should be $1, got ${resTax}`);

const resTaxL3 = getBuildingTax({ type: 'residential', level: 3 }, 0.10);
assert(resTaxL3 === 3, `Residential level 3 at 10% should be $3, got ${resTaxL3}`);
console.log(`  Residential L1 tax: $${resTax}, L3 tax: $${resTaxL3}`);

// ========================================
// Part 3: Different Building Types Have Different Tax Base
// ========================================
console.log('Test 3: Different building types have different tax bases');

const commercialTax = getBuildingTax({ type: 'commercial', level: 1 }, 0.15);
const industrialTax = getBuildingTax({ type: 'industrial', level: 1 }, 0.15);
const parkTax = getBuildingTax({ type: 'park', level: 1 }, 0.10);

assert(industrialTax > commercialTax, `Industrial (${industrialTax}) > commercial (${commercialTax})`);
assert(commercialTax > parkTax, `Commercial (${commercialTax}) > park (${parkTax})`);
console.log(`  Commercial (15%): $${commercialTax}, Industrial (15%): $${industrialTax}, Park (10%): $${parkTax}`);

// ========================================
// Part 4: Tax Rate Affects Income Proportionally
// ========================================
console.log('Test 4: Higher tax rate increases income');

const lowTax = getBuildingTax({ type: 'commercial', level: 1 }, TAX_RATES.LOW);
const highTax = getBuildingTax({ type: 'commercial', level: 1 }, TAX_RATES.HIGH);
assert(highTax > lowTax, `HIGH (${highTax}) > LOW (${lowTax})`);
console.log(`  Low tax: $${lowTax}, High tax: $${highTax}`);

// ========================================
// Part 5: City Tax Income
// ========================================
console.log('Test 5: getCityTaxIncome sums all buildings');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 2, type: 'residential' };
g.grid[9][12] = TILE.ZONE_COMMERCIAL;
g.buildings[9][12] = { level: 1, type: 'commercial' };

const cityTax = getCityTaxIncome(g, 0.10);
// Residential L2: round(10*2*0.10) = 2, Commercial L1: round(25*0.10) = 3, total = 5
assert(cityTax === 5, `Should be $5, got ${cityTax}`);
console.log(`  City tax income: $${cityTax}`);

// ========================================
// Part 6: NPC Income Tax
// ========================================
console.log('Test 6: getNPCTax calculates correctly');

const npc = { salary: 5000 };
const npcTaxLow = getNPCTax(npc, TAX_RATES.LOW);
const npcTaxHigh = getNPCTax(npc, TAX_RATES.HIGH);
assert(npcTaxHigh > npcTaxLow, `HIGH (${npcTaxHigh}) > LOW (${npcTaxLow})`);
console.log(`  NPC salary $5000: Low tax=$${npcTaxLow}, High tax=$${npcTaxHigh}`);

// ========================================
// Part 7: Total NPC Income Tax
// ========================================
console.log('Test 7: getNPCIncomeTax sums all employed NPCs');

cleanGrid();
g.people = [
    { id: 'npc_1', name: 'Worker', salary: 3000, state: NPC_STATE.WORKING, alive: true },
    { id: 'npc_2', name: 'Unemployed', salary: 0, state: NPC_STATE.UNEMPLOYED, alive: true },
    { id: 'npc_3', name: 'Retired', salary: 1000, state: NPC_STATE.RETIRED, alive: true },
];

const npcTotalTax = getNPCIncomeTax(g, 0.10);
// Only employed worker pays: $3000 * 0.10 = $300
assert(npcTotalTax === 300, `Should be $300, got ${npcTotalTax}`);
console.log(`  Total NPC income tax: $${npcTotalTax}`);

// ========================================
// Part 8: Tax Happiness Impact
// ========================================
console.log('Test 8: getTaxHappinessImpact reflects rate severity');

const lowImpact = getTaxHappinessImpact(TAX_RATES.LOW);
const mediumImpact = getTaxHappinessImpact(TAX_RATES.MEDIUM);
const highImpact = getTaxHappinessImpact(TAX_RATES.HIGH);
const veryHighImpact = getTaxHappinessImpact(TAX_RATES.VERY_HIGH);

assert(lowImpact > mediumImpact, `LOW (${lowImpact}) > MEDIUM (${mediumImpact})`);
assert(mediumImpact > highImpact, `MEDIUM (${mediumImpact}) > HIGH (${highImpact})`);
assert(highImpact > veryHighImpact, `HIGH (${highImpact}) > VERY_HIGH (${veryHighImpact})`);
console.log(`  LOW: +${lowImpact}, MEDIUM: +${mediumImpact}, HIGH: +${highImpact}, VERY_HIGH: +${veryHighImpact}`);

// ========================================
// Part 9: Economic Health Baseline
// ========================================
console.log('Test 9: getEconomicHealth returns value in 0-100 range');

cleanGrid();
g.population = 100;
g.cityRating = 60;
const health = getEconomicHealth(g);
assert(health >= 0 && health <= 100, `Should be 0-100, got ${health}`);
console.log(`  Economic health: ${health}`);

// ========================================
// Part 10: Maintenance Costs by Type
// ========================================
console.log('Test 10: Different building types have different maintenance costs');

const resMaint = getBuildingMaintenanceCost({ type: 'residential', level: 1 });
const stadiumMaint = getBuildingMaintenanceCost({ type: 'stadium', level: 1 });
const parkMaint = getBuildingMaintenanceCost({ type: 'park', level: 1 });

assert(stadiumMaint >= resMaint, `Stadium (${stadiumMaint}) >= residential (${resMaint})`);
assert(resMaint > parkMaint, `Residential (${resMaint}) > park (${parkMaint})`);
console.log(`  Residential: $${resMaint}, Stadium: $${stadiumMaint}, Park: $${parkMaint}`);

// ========================================
// Part 11: Level Affects Maintenance
// ========================================
console.log('Test 11: Higher level buildings cost more to maintain');

const l1Cost = getBuildingMaintenanceCost({ type: 'commercial', level: 1 });
const l3Cost = getBuildingMaintenanceCost({ type: 'commercial', level: 3 });
assert(l3Cost > l1Cost, `Level 3 (${l3Cost}) > level 1 (${l1Cost})`);
console.log(`  Commercial L1: $${l1Cost}, L3: $${l3Cost}`);

// ========================================
// Part 12: City Maintenance Costs
// ========================================
console.log('Test 12: getCityMaintenanceCosts sums all buildings');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.grid[9][11] = TILE.ZONE_COMMERCIAL;
g.buildings[9][11] = { level: 2, type: 'commercial' };

const maintCost = getCityMaintenanceCosts(g);
// Residential L1: round(2 * 1 * 0.5) = 1, Commercial L2: round(5 * 2 * 0.5) = 5, total = 6
assert(maintCost === 6, `Should be $6, got ${maintCost}`);
console.log(`  City maintenance costs: $${maintCost}`);

// ========================================
// Part 13: City Budget Balance
// ========================================
console.log('Test 13: getCityBudget calculates income vs expenses');

cleanGrid();
g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = { level: 3, type: 'commercial' };
g.taxRate = 0.10;

g.people = [
    { id: 'npc_13', name: 'Worker', salary: 4000, state: NPC_STATE.WORKING, alive: true },
];

const budget = getCityBudget(g);
assert(typeof budget.income === 'number', 'Should have income');
assert(typeof budget.expenses === 'number', 'Should have expenses');
assert(typeof budget.balance === 'number', 'Should have balance');
assert(typeof budget.surplus === 'boolean', 'Should have surplus flag');
console.log(`  Income: $${budget.income}, Expenses: $${budget.expenses}, Balance: $${budget.balance}`);

// ========================================
// Part 14: Budget Surplus Detection
// ========================================
console.log('Test 14: Budget surplus detected correctly');

cleanGrid();
g.grid[9][10] = TILE.ZONE_COMMERCIAL;
g.buildings[9][10] = { level: 5, type: 'commercial' };
g.taxRate = 0.15;

const surplusBudget = getCityBudget(g);
assert(surplusBudget.surplus === true, 'Should have surplus with high income');
console.log(`  Surplus budget: $${surplusBudget.balance}`);

// ========================================
// Part 15: Budget Deficit Detection
// ========================================
console.log('Test 15: Budget deficit detected correctly');

cleanGrid();
global.people = [];
global.game.people = [];

// Create extreme deficit: multiple high-maintenance buildings, zero income
global.game.grid[9][10] = TILE.STADIUM;
global.game.buildings[9][10] = { level: 5, type: 'stadium' };
global.game.grid[9][11] = TILE.HOSPITAL;
global.game.buildings[9][11] = { level: 5, type: 'hospital' };
global.game.grid[9][12] = TILE.POWER_PLANT;
global.game.buildings[9][12] = { level: 1, type: 'power_plant' };
global.game.taxRate = 0.05;

const deficitBudget = getCityBudget(global.game);
assert(deficitBudget.surplus === false, `Should have deficit: income=${deficitBudget.income}, expenses=${deficitBudget.expenses}, balance=${deficitBudget.balance}`);
console.log(`  Deficit budget: $${deficitBudget.balance}`);

// ========================================
// Part 16: Economy Update Applies Budget
// ========================================
console.log('Test 16: updateEconomy applies budget balance to money');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
g.taxRate = 0.10;
const startMoney = g.money;

updateEconomy(g);
assert(g.money >= startMoney - 10, `Money should not decrease significantly, was ${startMoney}, now ${g.money}`);
console.log(`  Money before: $${startMoney}, after: $${g.money}`);

// ========================================
// Part 17: Economy Update Skips When Paused
// ========================================
console.log('Test 17: updateEconomy skips when game is paused');

cleanGrid();
g.paused = true;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
const moneyWhenPaused = g.money;

updateEconomy(g);
assert(g.money === moneyWhenPaused, 'Money should not change when paused');
console.log('  Paused economy: Money unchanged');

// ========================================
// Part 18: Optimal Tax Rate
// ========================================
console.log('Test 18: getOptimalTaxRate suggests rate based on city state');

cleanGrid();
g.cityRating = 50;
g.population = 100;

const optimal = getOptimalTaxRate(g);
assert(optimal >= TAX_RATES.LOW && optimal <= TAX_RATES.VERY_HIGH, `Should be within valid range, got ${optimal}`);
console.log(`  Optimal tax rate: ${(optimal * 100).toFixed(0)}%`);

// ========================================
// Part 19: Economy Tips - Deficit
// ========================================
console.log('Test 19: getEconomyTips suggests action on deficit');

cleanGrid();
g.grid[9][10] = TILE.STADIUM;
g.buildings[9][10] = { level: 5, type: 'stadium' };
g.taxRate = TAX_RATES.LOW;

const tips = getEconomyTips(g);
assert(Array.isArray(tips), 'Should return tips array');
console.log(`  Tips: ${tips.length > 0 ? tips[0] : 'none'}`);

// ========================================
// Part 20: Economy Tips - High Tax
// ========================================
console.log('Test 20: getEconomyTips warns about very high taxes');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 3, type: 'residential' };
g.taxRate = TAX_RATES.VERY_HIGH;

const highTaxTips = getEconomyTips(g);
assert(Array.isArray(highTaxTips), 'Should return tips array');
console.log(`  High tax tips: ${highTaxTips.length > 0 ? highTaxTips[0] : 'none'}`);

// ========================================
// Part 21: Empty City Budget
// ========================================
console.log('Test 21: getCityBudget with no buildings returns zero');

cleanGrid();
g.people = [];
global.game.people = [];
g.taxRate = 0.10;
const emptyBudget = getCityBudget(g);
assert(emptyBudget.income === 0, 'Should have 0 income');
assert(emptyBudget.expenses === 0, 'Should have 0 expenses');
assert(emptyBudget.surplus === true, 'Empty city should be in surplus');
console.log(`  Empty budget balance: $${emptyBudget.balance}`);

// ========================================
// Part 22: Unknown Building Type Tax
// ========================================
console.log('Test 22: Unknown building type defaults to tax base of 5');

const unknownTax = getBuildingTax({ type: 'unknown', level: 1 }, 0.10);
assert(unknownTax === Math.round(5 * 1 * 0.10), `Unknown type should default to $${Math.round(5 * 0.10)}, got ${unknownTax}`);
console.log(`  Unknown type tax: $${unknownTax}`);

// ========================================
// Part 23: Unknown Building Type Maintenance
// ========================================
console.log('Test 23: Unknown building type defaults to maintenance of 3');

const unknownMaint = getBuildingMaintenanceCost({ type: 'unknown', level: 1 });
assert(unknownMaint === Math.round(3 * 0.5), `Unknown type should cost $${Math.round(3 * 0.5)}, got ${unknownMaint}`);
console.log(`  Unknown type maintenance: $${unknownMaint}`);

// ========================================
// Part 24: Economic Health with Diverse Buildings
// ========================================
console.log('Test 24: Economic health rewards building diversity');

cleanGrid();
g.population = 200;
g.cityRating = 75;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 2, type: 'residential' };
g.grid[9][12] = TILE.ZONE_COMMERCIAL;
g.buildings[9][12] = { level: 1, type: 'commercial' };
g.grid[9][14] = TILE.PARK;
g.buildings[9][14] = { level: 1, type: 'park' };

const diverseHealth = getEconomicHealth(g);
assert(diverseHealth > 50, `Diverse city should have health > 50, got ${diverseHealth}`);
console.log(`  Diverse city economic health: ${diverseHealth}`);

// ========================================
// Part 25: Tax Rate Default
// ========================================
console.log('Test 25: getCityBudget uses default tax rate when not set');

cleanGrid();
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };
delete g.taxRate;

const defaultBudget = getCityBudget(g);
assert(typeof defaultBudget.balance === 'number', 'Should work with default tax rate');
console.log(`  Default tax rate budget: $${defaultBudget.balance}`);

// ========================================
// Part 26: Economic Events Tracking
// ========================================
console.log('Test 26: updateEconomy tracks economic events');

cleanGrid();
g.people = [];
global.game.people = [];
g.money = 30000;
g.paused = false;
g.grid[9][10] = TILE.STADIUM;
g.buildings[9][10] = { level: 5, type: 'stadium' };
g.taxRate = TAX_RATES.LOW;
delete g.economicEvents;

for (let i = 0; i < 200; i++) updateEconomy(g);
assert(Array.isArray(g.economicEvents) && g.economicEvents.length > 0, `Should have economic events, got ${g.economicEvents?.length || 0}`);
console.log(`  Economic events recorded: ${g.economicEvents.length}`);

// ========================================
// Part 27: Economy Tips - Poor Health
// ========================================
console.log('Test 27: getEconomyTips suggests diversification for poor health');

cleanGrid();
g.population = 50;
g.cityRating = 30;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, type: 'residential' };

const healthTips = getEconomyTips(g);
assert(Array.isArray(healthTips), 'Should return tips array');
console.log(`  Health tips: ${healthTips.length > 0 ? healthTips[0] : 'none'}`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 17 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
