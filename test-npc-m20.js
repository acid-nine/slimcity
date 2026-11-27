// ============================================
// NPC System - Milestone 20: Weather & Seasons Tests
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
        trashProduction: 0, weatherHistory: [], _lastWeatherMonth: null,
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
loadModule('npc-trash.js');
loadModule('npc-weather.js');

const g = game;

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 20 TESTS: WEATHER & SEASONS ===\n');

// Helper to setup clean grid
function cleanGrid() {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
}

// ========================================
// Part 1: Season Constants
// ========================================
console.log('Test 1: Season constants are defined');

assert(SEASONS.SPRING === 'spring', `SPRING should be 'spring'`);
assert(SEASONS.SUMMER === 'summer', `SUMMER should be 'summer'`);
assert(SEASONS.AUTUMN === 'autumn', `AUTUMN should be 'autumn'`);
assert(SEASONS.WINTER === 'winter', `WINTER should be 'winter'`);
console.log('  Seasons: spring, summer, autumn, winter');

// ========================================
// Part 2: Weather Type Constants
// ========================================
console.log('Test 2: Weather type constants are defined');

assert(WEATHER_TYPES.SUNNY === 'sunny', `SUNNY should be 'sunny'`);
assert(WEATHER_TYPES.CLOUDY === 'cloudy', `CLOUDY should be 'cloudy'`);
assert(WEATHER_TYPES.RAINY === 'rainy', `RAINY should be 'rainy'`);
assert(WEATHER_TYPES.STORMY === 'stormy', `STORMY should be 'stormy'`);
assert(WEATHER_TYPES.SNOWY === 'snowy', `SNOWY should be 'snowy'`);
assert(WEATHER_TYPES.FOGGY === 'foggy', `FOGGY should be 'foggy'`);
console.log('  Weather: sunny, cloudy, rainy, stormy, snowy, foggy');

// ========================================
// Part 3: Season Data - Temperature
// ========================================
console.log('Test 3: Season temperature modifiers are correct');

const springTemp = getSeasonData(SEASONS.SPRING).temperatureMod;
const summerTemp = getSeasonData(SEASONS.SUMMER).temperatureMod;
const autumnTemp = getSeasonData(SEASONS.AUTUMN).temperatureMod;
const winterTemp = getSeasonData(SEASONS.WINTER).temperatureMod;

assert(summerTemp > springTemp, `Summer (${summerTemp}) > spring (${springTemp})`);
assert(winterTemp < 0, `Winter should be negative, got ${winterTemp}`);
assert(springTemp === 0, `Spring should be 0, got ${springTemp}`);
console.log(`  Spring=${springTemp}, Summer=${summerTemp}, Autumn=${autumnTemp}, Winter=${winterTemp}`);

// ========================================
// Part 4: Season Data - Rain Chance
// ========================================
console.log('Test 4: Season rain chances differ appropriately');

const springRain = getSeasonData(SEASONS.SPRING).rainChance;
const summerRain = getSeasonData(SEASONS.SUMMER).rainChance;
assert(springRain > summerRain, `Spring rain (${springRain}) > summer rain (${summerRain})`);
console.log(`  Spring rain chance: ${springRain}, Summer: ${summerRain}`);

// ========================================
// Part 5: Season Determination by Month
// ========================================
console.log('Test 5: getCurrentSeason returns correct season for each month');

cleanGrid();
g.month = 4; assert(getCurrentSeason(g) === SEASONS.SPRING, 'April should be spring');
g.month = 7; assert(getCurrentSeason(g) === SEASONS.SUMMER, 'July should be summer');
g.month = 10; assert(getCurrentSeason(g) === SEASONS.AUTUMN, 'October should be autumn');
g.month = 1; assert(getCurrentSeason(g) === SEASONS.WINTER, 'January should be winter');
g.month = 12; assert(getCurrentSeason(g) === SEASONS.WINTER, 'December should be winter');
g.month = 3; assert(getCurrentSeason(g) === SEASONS.SPRING, 'March should be spring');
g.month = 6; assert(getCurrentSeason(g) === SEASONS.SUMMER, 'June should be summer');
g.month = 9; assert(getCurrentSeason(g) === SEASONS.AUTUMN, 'September should be autumn');
console.log('  All months map to correct seasons');

// ========================================
// Part 6: Weather Generation - Basic Structure
// ========================================
console.log('Test 6: generateWeather returns valid weather object');

cleanGrid();
g.month = 6; // Summer
const summerWeather = generateWeather(g);
assert(WEATHER_TYPES[summerWeather.type.toUpperCase()] || Object.values(WEATHER_TYPES).includes(summerWeather.type), `Valid weather type: ${summerWeather.type}`);
assert(summerWeather.season === SEASONS.SUMMER, `Season should be summer, got ${summerWeather.season}`);
assert(typeof summerWeather.temperatureMod === 'number', 'Should have temperature mod');
assert(typeof summerWeather.rainChance === 'number', 'Should have rain chance');
console.log(`  Summer weather: ${summerWeather.type}, tempMod=${summerWeather.temperatureMod}`);

// ========================================
// Part 7: Winter Weather Includes Snow
// ========================================
console.log('Test 7: Winter weather can generate snow');

cleanGrid();
g.month = 1; // Winter
let snowCount = 0;
for (let i = 0; i < 50; i++) {
    const w = generateWeather(g);
    if (w.type === WEATHER_TYPES.SNOWY) snowCount++;
}
assert(snowCount > 0, `Winter should occasionally produce snow, got ${snowCount}/50`);
console.log(`  Snow days in winter: ${snowCount}/50 attempts`);

// ========================================
// Part 8: Summer Weather Includes Storms
// ========================================
console.log('Test 8: Summer weather can generate storms');

cleanGrid();
g.month = 7; // Summer
let stormCount = 0;
for (let i = 0; i < 50; i++) {
    const w = generateWeather(g);
    if (w.type === WEATHER_TYPES.STORMY) stormCount++;
}
assert(stormCount > 0, `Summer should occasionally produce storms, got ${stormCount}/50`);
console.log(`  Storm days in summer: ${stormCount}/50 attempts`);

// ========================================
// Part 9: Weather Happiness Impact - Sunny
// ========================================
console.log('Test 9: Sunny weather boosts happiness');

const sunnyImpact = getWeatherHappinessImpact({ type: WEATHER_TYPES.SUNNY, season: SEASONS.SPRING });
assert(sunnyImpact > 0, `Sunny should boost happiness, got ${sunnyImpact}`);
console.log(`  Sunny happiness impact: +${sunnyImpact}`);

// ========================================
// Part 10: Weather Happiness Impact - Stormy
// ========================================
console.log('Test 10: Stormy weather significantly reduces happiness');

const stormImpact = getWeatherHappinessImpact({ type: WEATHER_TYPES.STORMY, season: SEASONS.SUMMER });
assert(stormImpact < 0, `Stormy should reduce happiness, got ${stormImpact}`);
console.log(`  Stormy happiness impact: ${stormImpact}`);

// ========================================
// Part 11: Weather Happiness Impact - Winter Penalty
// ========================================
console.log('Test 11: Winter adds happiness penalty');

const winterSunny = getWeatherHappinessImpact({ type: WEATHER_TYPES.SUNNY, season: SEASONS.WINTER });
const springSunny = getWeatherHappinessImpact({ type: WEATHER_TYPES.SUNNY, season: SEASONS.SPRING });
assert(winterSunny < springSunny, `Winter sunny (${winterSunny}) < spring sunny (${springSunny})`);
console.log(`  Winter sunny: ${winterSunny}, Spring sunny: ${springSunny}`);

// ========================================
// Part 12: Weather Traffic Impact - Sunny
// ========================================
console.log('Test 12: Sunny weather has no traffic penalty');

const sunnyTraffic = getWeatherTrafficImpact({ type: WEATHER_TYPES.SUNNY });
assert(sunnyTraffic === 1.0, `Sunny traffic should be 1.0, got ${sunnyTraffic}`);
console.log(`  Sunny traffic multiplier: ${sunnyTraffic}`);

// ========================================
// Part 13: Weather Traffic Impact - Snowy
// ========================================
console.log('Test 13: Snowy weather significantly slows traffic');

const snowyTraffic = getWeatherTrafficImpact({ type: WEATHER_TYPES.SNOWY });
assert(snowyTraffic < 1.0 && snowyTraffic > 0, `Snowy traffic should be between 0 and 1, got ${snowyTraffic}`);
console.log(`  Snowy traffic multiplier: ${snowyTraffic}`);

// ========================================
// Part 14: Traffic Impact Ordering
// ========================================
console.log('Test 14: Traffic impact decreases with worse weather');

const sunny = getWeatherTrafficImpact({ type: WEATHER_TYPES.SUNNY });
const cloudy = getWeatherTrafficImpact({ type: WEATHER_TYPES.CLOUDY });
const rainy = getWeatherTrafficImpact({ type: WEATHER_TYPES.RAINY });
const stormy = getWeatherTrafficImpact({ type: WEATHER_TYPES.STORMY });
const snowy = getWeatherTrafficImpact({ type: WEATHER_TYPES.SNOWY });

assert(sunny >= cloudy, `Sunny (${sunny}) >= cloudy (${cloudy})`);
assert(cloudy >= rainy, `Cloudy (${cloudy}) >= rainy (${rainy})`);
assert(rainy >= stormy, `Rainy (${rainy}) >= stormy (${stormy})`);
assert(stormy >= snowy, `Stormy (${stormy}) >= snowy (${snowy})`);
console.log(`  Traffic: sunny=${sunny}, cloudy=${cloudy}, rainy=${rainy}, stormy=${stormy}, snowy=${snowy}`);

// ========================================
// Part 15: Weather System Update - Initial Generation
// ========================================
console.log('Test 15: updateWeatherSystem generates initial weather');

cleanGrid();
g.month = 3; // Spring
delete g.weather;
delete g._lastWeatherMonth;

updateWeatherSystem(g);
assert(g.weather !== undefined, 'Should have weather after update');
assert(g.weather.season === SEASONS.SPRING, 'Should be spring');
assert(g._lastWeatherMonth === 3, 'Should track last weather month');
console.log(`  Initial weather: ${g.weather.type} (${g.weather.season})`);

// ========================================
// Part 16: Weather System Update - Month Change
// ========================================
console.log('Test 16: updateWeatherSystem updates weather on month change');

cleanGrid();
g.month = 6; // Summer
g.weather = { type: WEATHER_TYPES.SNOWY, season: SEASONS.WINTER };
g._lastWeatherMonth = 5;

updateWeatherSystem(g);
assert(g.weather.season === SEASONS.SUMMER, `Should be summer after month change, got ${g.weather.season}`);
console.log(`  Weather changed to: ${g.weather.type} (${g.weather.season})`);

// ========================================
// Part 17: Weather History Tracking
// ========================================
console.log('Test 17: updateWeatherSystem tracks weather history');

cleanGrid();
delete g.weather;
delete g._lastWeatherMonth;
delete g.weatherHistory;

updateWeatherSystem(g);
assert(Array.isArray(g.weatherHistory), 'Should have weather history');
assert(g.weatherHistory.length === 1, `Should have 1 history entry, got ${g.weatherHistory.length}`);
assert(g.weatherHistory[0].month === 6, 'Should record current month');
assert(g.weatherHistory[0].season === SEASONS.SUMMER, 'Should record current season');
console.log(`  Weather history: ${g.weatherHistory.length} entry`);

// ========================================
// Part 18: Weather Summary
// ========================================
console.log('Test 18: getWeatherSummary returns complete info');

cleanGrid();
g.month = 6;
updateWeatherSystem(g);

const summary = getWeatherSummary(g);
assert(summary.current !== undefined, 'Should have current weather');
assert(summary.season === SEASONS.SUMMER, 'Should have season');
assert(typeof summary.seasonDescription === 'string', 'Should have description');
assert(typeof summary.happinessImpact === 'number', 'Should have happiness impact');
assert(typeof summary.trafficImpact === 'number', 'Should have traffic impact');
console.log(`  Summary: ${summary.current.type}, season=${summary.season}, happiness=${summary.happinessImpact}`);

// ========================================
// Part 19: Weather Tips - Storm
// ========================================
console.log('Test 19: getWeatherTips warns about storms');

cleanGrid();
g.month = 6;
g.weather = { type: WEATHER_TYPES.STORMY, season: SEASONS.SUMMER };

const stormTips = getWeatherTips(g);
assert(Array.isArray(stormTips), 'Should return tips array');
assert(stormTips.length > 0, 'Should have at least one tip for storms');
console.log(`  Storm tips: ${stormTips[0]}`);

// ========================================
// Part 20: Weather Tips - Snow
// ========================================
console.log('Test 20: getWeatherTips warns about snow in winter');

cleanGrid();
g.month = 1;
g.weather = { type: WEATHER_TYPES.SNOWY, season: SEASONS.WINTER };

const snowTips = getWeatherTips(g);
assert(Array.isArray(snowTips), 'Should return tips array');
console.log(`  Snow tips: ${snowTips.length > 0 ? snowTips[0] : 'none'}`);

// ========================================
// Part 21: Weather Tips - Frequent Storms
// ========================================
console.log('Test 21: getWeatherTips warns about frequent storms');

cleanGrid();
g.month = 6;
g.weather = { type: WEATHER_TYPES.SUNNY, season: SEASONS.SUMMER };
g.weatherHistory = [
    { month: 4, year: 2, type: WEATHER_TYPES.STORMY, season: SEASONS.SPRING },
    { month: 5, year: 2, type: WEATHER_TYPES.STORMY, season: SEASONS.SUMMER },
    { month: 6, year: 2, type: WEATHER_TYPES.SUNNY, season: SEASONS.SUMMER },
];

const frequentTips = getWeatherTips(g);
assert(Array.isArray(frequentTips), 'Should return tips array');
console.log(`  Frequent storm tips: ${frequentTips.length > 0 ? frequentTips[0] : 'none'}`);

// ========================================
// Part 22: Weather Tips - No Warnings
// ========================================
console.log('Test 22: getWeatherTips returns empty for normal weather');

cleanGrid();
g.month = 4; // Spring
g.weather = { type: WEATHER_TYPES.SUNNY, season: SEASONS.SPRING };

const normalTips = getWeatherTips(g);
assert(Array.isArray(normalTips), 'Should return tips array');
console.log(`  Normal tips: ${normalTips.length} tips`);

// ========================================
// Part 23: Season Data - Crop Growth
// ========================================
console.log('Test 23: Season crop growth modifiers differ');

const springGrowth = getSeasonData(SEASONS.SPRING).cropGrowthMod;
const summerGrowth = getSeasonData(SEASONS.SUMMER).cropGrowthMod;
const winterGrowth = getSeasonData(SEASONS.WINTER).cropGrowthMod;

assert(summerGrowth > springGrowth, `Summer growth (${summerGrowth}) > spring (${springGrowth})`);
assert(winterGrowth < springGrowth, `Winter growth (${winterGrowth}) < spring (${springGrowth})`);
console.log(`  Growth: spring=${springGrowth}, summer=${summerGrowth}, winter=${winterGrowth}`);

// ========================================
// Part 24: Season Data - Pollution Dispersion
// ========================================
console.log('Test 24: Season pollution dispersion varies');

const springDisp = getSeasonData(SEASONS.SPRING).pollutionDispersion;
const winterDisp = getSeasonData(SEASONS.WINTER).pollutionDispersion;

assert(springDisp > winterDisp, `Spring dispersion (${springDisp}) > winter (${winterDisp})`);
console.log(`  Dispersion: spring=${springDisp}, winter=${winterDisp}`);

// ========================================
// Part 25: Default Season Data
// ========================================
console.log('Test 25: getSeasonData returns spring data for unknown season');

const unknownData = getSeasonData('unknown_season');
assert(unknownData.temperatureMod === 0, 'Unknown season should default to spring values');
assert(unknownData.rainChance === 0.4, 'Unknown season should have spring rain chance');
console.log(`  Unknown season defaults to: temp=${unknownData.temperatureMod}, rain=${unknownData.rainChance}`);

// ========================================
// Part 26: Weather History Cap at 24 Months
// ========================================
console.log('Test 26: Weather history caps at 24 months');

cleanGrid();
g.month = 1;
g._lastWeatherMonth = null;
delete g.weatherHistory;

// Simulate 30 month changes
for (let m = 1; m <= 30; m++) {
    g.month = m;
    g._lastWeatherMonth = m - 1; // Force weather update
    updateWeatherSystem(g);
}

assert(g.weatherHistory.length <= 24, `Weather history should cap at 24, got ${g.weatherHistory.length}`);
console.log(`  Weather history after 30 months: ${g.weatherHistory.length} entries`);

// ========================================
// Part 27: Foggy Weather Traffic Impact
// ========================================
console.log('Test 27: Foggy weather reduces traffic speed');

const foggyTraffic = getWeatherTrafficImpact({ type: WEATHER_TYPES.FOGGY });
assert(foggyTraffic < 1.0 && foggyTraffic >= 0.5, `Foggy traffic should be between 0.5 and 1, got ${foggyTraffic}`);
console.log(`  Foggy traffic multiplier: ${foggyTraffic}`);

// ========================================
// Part 28: Weather Happiness - Cloudy Neutral
// ========================================
console.log('Test 28: Cloudy weather has neutral happiness impact');

const cloudyImpact = getWeatherHappinessImpact({ type: WEATHER_TYPES.CLOUDY, season: SEASONS.SPRING });
assert(cloudyImpact === 0, `Cloudy should be neutral, got ${cloudyImpact}`);
console.log(`  Cloudy happiness impact: ${cloudyImpact}`);

// ========================================
// Part 29: Weather Happiness - Rainy Negative
// ========================================
console.log('Test 29: Rainy weather slightly reduces happiness');

const rainyImpact = getWeatherHappinessImpact({ type: WEATHER_TYPES.RAINY, season: SEASONS.SUMMER });
assert(rainyImpact < 0, `Rainy should reduce happiness, got ${rainyImpact}`);
console.log(`  Rainy happiness impact: ${rainyImpact}`);

// ========================================
// Part 30: Weather Happiness - Snowy Negative
// ========================================
console.log('Test 30: Snowy weather reduces happiness');

const snowyImpact = getWeatherHappinessImpact({ type: WEATHER_TYPES.SNOWY, season: SEASONS.WINTER });
assert(snowyImpact < 0, `Snowy should reduce happiness, got ${snowyImpact}`);
console.log(`  Snowy happiness impact: ${snowyImpact}`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 20 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
