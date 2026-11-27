// ============================================
// NPC System - Milestone 12: Road Access Tests
// ============================================

const fs = require('fs');
const vm = require('vm');

const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;

const TILE = {
    EMPTY: 0, ROAD: 1,
    ZONE_RESIDENTIAL: 2, ZONE_COMMERCIAL: 3, ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5, PARK: 6, FIRE_STATION: 7, POLICE_STATION: 8,
    HOSPITAL: 9, STADIUM: 10, WATER: 11,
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

loadModule('npc-road-access.js');

const g = game;

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== MILESTONE 12 TESTS: ROAD ACCESS & CONNECTIVITY ===\n');

// Helper to set up a clean grid with road and building
function setupTile(roadX, roadY, buildX, buildY) {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
    g.grid[roadY][roadX] = TILE.ROAD;
    g.grid[buildY][buildX] = TILE.ZONE_RESIDENTIAL;
    g.buildings[buildY][buildX] = { level: 1, power: true, type: 'residential', population: 20 };
}

// ========================================
// Part 1: Building Adjacent to Road Has Access
// ========================================
console.log('Test 1: Building adjacent to road has road access');

setupTile(10, 10, 10, 9);
assert(hasRoadAccess(10, 9, g), 'Building above road should have access');
assert(!hasRoadAccess(5, 5, g), 'Building not near road should lack access');
console.log('  Adjacent to road: PASS');

// ========================================
// Part 2: Diagonal Road Access
// ========================================
console.log('Test 2: Diagonal adjacency also provides road access');

setupTile(10, 10, 11, 9); // Road at (10,10), building at (11,9) — diagonal
assert(hasRoadAccess(11, 9, g), 'Diagonally adjacent to road should have access');
console.log('  Diagonal access: PASS');

// ========================================
// Part 3: No Road Access Without Adjacent Road
// ========================================
console.log('Test 3: Building not near any road lacks access');

setupTile(20, 15, 10, 10); // Road far away
assert(!hasRoadAccess(10, 10, g), 'Building far from road should lack access');
console.log('  No access without nearby road: PASS');

// ========================================
// Part 4: Road Connection Between Two Points
// ========================================
console.log('Test 4: Two road tiles are connected if linked by roads');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
// Straight road
for (let x = 5; x <= 15; x++) g.grid[10][x] = TILE.ROAD;

assert(isRoadConnected(5, 10, 15, 10, g), 'Tiles on same straight road should be connected');
assert(!isRoadConnected(5, 10, 5, 5, g), 'Tiles on different roads should not be connected');
console.log('  Road connection: PASS');

// ========================================
// Part 5: L-Shaped Road Connection
// ========================================
console.log('Test 5: L-shaped road path connects tiles');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
for (let x = 5; x <= 15; x++) g.grid[10][x] = TILE.ROAD; // Horizontal
for (let y = 5; y <= 10; y++) g.grid[y][15] = TILE.ROAD; // Vertical

assert(isRoadConnected(5, 10, 15, 5, g), 'L-shaped road should connect corners');
console.log('  L-shaped connection: PASS');

// ========================================
// Part 6: Disconnected Road Segments
// ========================================
console.log('Test 6: Disconnected road segments are not connected');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[10][5] = TILE.ROAD; g.grid[10][6] = TILE.ROAD; // Segment 1
g.grid[5][10] = TILE.ROAD; g.grid[5][11] = TILE.ROAD; // Segment 2

assert(!isRoadConnected(5, 10, 10, 5, g), 'Disconnected segments should not be connected');
console.log('  Disconnected segments: PASS');

// ========================================
// Part 7: Connected to Network Requires Other Buildings
// ========================================
console.log('Test 7: isConnectedToNetwork requires other connected buildings');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[10][10] = TILE.ROAD;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };

assert(!isConnectedToNetwork(10, 9, g), 'Single building with road should not be connected to network');
console.log('  Single building not connected: PASS');

// ========================================
// Part 8: Network Connection with Multiple Buildings
// ========================================
console.log('Test 8: Multiple buildings on same road network are connected');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[10][10] = TILE.ROAD;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };
g.grid[11][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[11][10] = { level: 1, power: true };

assert(isConnectedToNetwork(10, 9, g), 'Building connected via road to another building should be in network');
console.log('  Network with multiple buildings: PASS');

// ========================================
// Part 9: Find Road Path
// ========================================
console.log('Test 9: findRoadPath returns path between two points');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
// Road connecting both buildings
for (let x = 10; x <= 15; x++) g.grid[10][x] = TILE.ROAD;
g.grid[9][12] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][12] = { level: 1, power: true };
g.grid[9][15] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][15] = { level: 1, power: true };

const path = findRoadPath(12, 9, 15, 9, g);
assert(path !== null, 'Should find a road path');
assert(path.distance >= 3, 'Path should have reasonable length');
console.log(`  Path found: distance=${path.distance}, tiles=[${path.path.length}]`);

// ========================================
// Part 10: No Path When Disconnected
// ========================================
console.log('Test 10: findRoadPath returns null when disconnected');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[10][10] = TILE.ROAD;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };
g.grid[19][25] = TILE.ROAD;
g.grid[18][25] = TILE.ZONE_RESIDENTIAL;
g.buildings[18][25] = { level: 1, power: true };

const noPath = findRoadPath(10, 9, 25, 18, g);
assert(noPath === null, 'Should return null when no road path exists');
console.log('  No path when disconnected: PASS');

// ========================================
// Part 11: Nearest Road Finder
// ========================================
console.log('Test 11: findNearestRoad finds closest adjacent road');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[10][10] = TILE.ROAD;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };

const nearest = findNearestRoad(10, 9, g);
assert(nearest !== null, 'Should find nearest road');
assert(nearest.x === 10 && nearest.y === 10, `Nearest road should be at (10,10), got (${nearest.x},${nearest.y})`);
console.log(`  Nearest road: (${nearest.x},${nearest.y})`);

// ========================================
// Part 12: No Nearest Road
// ========================================
console.log('Test 12: findNearestRoad returns null when no road exists');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[10][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[10][10] = { level: 1, power: true };

const noNearest = findNearestRoad(10, 10, g);
assert(noNearest === null, 'Should return null when no road exists');
console.log('  No nearest road: PASS');

// ========================================
// Part 13: Connected Building Count
// ========================================
console.log('Test 13: getConnectedBuildingCount returns correct count');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[10][10] = TILE.ROAD;
g.grid[9][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][10] = { level: 1, power: true };
g.grid[11][10] = TILE.ZONE_RESIDENTIAL;
g.buildings[11][10] = { level: 1, power: true };
g.grid[10][9] = TILE.ZONE_COMMERCIAL;
g.buildings[10][9] = { level: 1, power: true };

const count = getConnectedBuildingCount(10, 9, g);
assert(count === 2, `Should count 2 connected buildings, got ${count}`);
console.log(`  Connected buildings: ${count}`);

// ========================================
// Part 14: Road Stats
// ========================================
console.log('Test 14: getRoadStats returns correct statistics');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
// Road segment
for (let x = 5; x <= 10; x++) g.grid[10][x] = TILE.ROAD;
// Buildings on road
g.grid[9][7] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][7] = { level: 1, power: true };
g.grid[9][9] = TILE.ZONE_RESIDENTIAL;
g.buildings[9][9] = { level: 1, power: true };
// Building without road
g.grid[5][5] = TILE.ZONE_RESIDENTIAL;
g.buildings[5][5] = { level: 1, power: true };

const stats = getRoadStats(g);
assert(stats.totalRoads === 6, `Should have 6 roads, got ${stats.totalRoads}`);
assert(stats.totalBuildings === 3, `Should have 3 buildings, got ${stats.totalBuildings}`);
assert(stats.buildingsWithRoadAccess === 2, `Should have 2 with road access, got ${stats.buildingsWithRoadAccess}`);
assert(stats.roadCoverage === '66.7', `Road coverage should be 66.7%, got ${stats.roadCoverage}`);
console.log(`  Roads: ${stats.totalRoads}, Buildings: ${stats.totalBuildings}, Access: ${stats.buildingsWithRoadAccess}, Coverage: ${stats.roadCoverage}%`);

// ========================================
// Part 15: Same Tile Connected to Itself
// ========================================
console.log('Test 15: A tile is connected to itself');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[10][10] = TILE.ROAD;

assert(isRoadConnected(10, 10, 10, 10, g), 'Same tile should be connected to itself');
console.log('  Self-connection: PASS');

// ========================================
// Part 16: Road Network Largest Component
// ========================================
console.log('Test 16: Road stats report largest network size');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
// Large network: 10-road segment
for (let x = 5; x <= 14; x++) g.grid[10][x] = TILE.ROAD;
// Small network: 2-road segment
g.grid[5][5] = TILE.ROAD; g.grid[5][6] = TILE.ROAD;

const netStats = getRoadStats(g);
assert(netStats.largestNetwork >= 10, `Largest network should be >= 10, got ${netStats.largestNetwork}`);
console.log(`  Largest network: ${netStats.largestNetwork} tiles`);

// ========================================
// Part 17: Road Stats Empty City
// ========================================
console.log('Test 17: Road stats work with empty city');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
const emptyStats = getRoadStats(g);
assert(emptyStats.totalRoads === 0, 'Should have 0 roads');
assert(emptyStats.totalBuildings === 0, 'Should have 0 buildings');
assert(emptyStats.roadCoverage == '0', `Should have 0% coverage, got '${emptyStats.roadCoverage}'`);
console.log(`  Empty city: ${emptyStats.totalRoads} roads, ${emptyStats.totalBuildings} buildings`);

// ========================================
// Part 18: Corner Road Access
// ========================================
console.log('Test 18: Corner building with road access');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[1][1] = TILE.ROAD;
g.grid[0][0] = TILE.ZONE_RESIDENTIAL;
g.buildings[0][0] = { level: 1, power: true };

assert(hasRoadAccess(0, 0, g), 'Corner building adjacent to road should have access');
console.log('  Corner access: PASS');

// ========================================
// Part 19: Building on Road Tile
// ========================================
console.log('Test 19: Building placed on road tile has access');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
g.grid[10][10] = TILE.ROAD;
g.grid[10][9] = TILE.ZONE_RESIDENTIAL;
g.buildings[10][9] = { level: 1, power: true };

assert(hasRoadAccess(10, 9, g), 'Building adjacent to road should have access');
console.log('  Adjacent building on road: PASS');

// ========================================
// Part 20: Path Through Intersection
// ========================================
console.log('Test 20: Road path through intersection');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
// Cross intersection
for (let x = 5; x <= 15; x++) g.grid[10][x] = TILE.ROAD;
for (let y = 5; y <= 15; y++) g.grid[y][10] = TILE.ROAD;

assert(isRoadConnected(5, 10, 10, 5, g), 'Should connect through intersection');
assert(isRoadConnected(5, 10, 15, 10, g), 'Should connect along horizontal');
assert(isRoadConnected(10, 5, 10, 15, g), 'Should connect along vertical');
console.log('  Intersection routing: PASS');

// ========================================
// Part 21: Road Stats with No Buildings
// ========================================
console.log('Test 21: Road stats with roads but no buildings');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }
for (let x = 5; x <= 14; x++) g.grid[10][x] = TILE.ROAD;

const roadOnlyStats = getRoadStats(g);
assert(roadOnlyStats.totalRoads === 10, `Should have 10 roads, got ${roadOnlyStats.totalRoads}`);
assert(roadOnlyStats.totalBuildings === 0, 'Should have 0 buildings');
assert(roadOnlyStats.buildingsWithRoadAccess === 0, 'Should have 0 buildings with access');
console.log(`  Roads only: ${roadOnlyStats.totalRoads} roads, coverage=${roadOnlyStats.roadCoverage}%`);

// ========================================
// Part 22: Grid Boundary Checks
// ========================================
console.log('Test 22: Boundary checks prevent crashes');

for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { g.grid[y][x] = TILE.EMPTY; g.buildings[y][x] = null; }

assert(!hasRoadAccess(-1, -1, g), 'Out of bounds should not crash');
assert(!hasRoadAccess(GRID_W, GRID_H, g), 'Out of bounds (max) should not crash');
assert(!isRoadConnected(-1, 0, 0, 0, g), 'Negative coords should not crash');
console.log('  Boundary safety: PASS');

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 12 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
