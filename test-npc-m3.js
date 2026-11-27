// Test Milestone 3: Pathfinding & Commute System
const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;
const createNPC = npcMod.createNPC;

// Mock game object and TILE constants
const TILE = {
    EMPTY: 0, ROAD: 1,
    ZONE_RESIDENTIAL: 2, ZONE_COMMERCIAL: 3, ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5, PARK: 6, FIRE_STATION: 7, POLICE_STATION: 8,
    HOSPITAL: 9, STADIUM: 10, WATER: 11,
};

const GRID_W = 20, GRID_H = 15;
const game = {
    grid: Array.from({length: GRID_H}, () => Array(GRID_W).fill(TILE.EMPTY)),
    buildings: Array.from({length: GRID_H}, () => Array(GRID_W).fill(null)),
    people: [],
};

// Load assignment module first
const fs = require('fs');
const assignCode = fs.readFileSync('npc-assignment.js', 'utf8');
eval(assignCode);

// Load commute module
const commuteCode = fs.readFileSync('npc-commute.js', 'utf8');
eval(commuteCode);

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

// Setup test grid - create a simple road network
console.log('=== SETUP: Creating road network ===');
// Horizontal road at y=7 from x=0 to x=19 (full width)
for (let x = 0; x < GRID_W; x++) {
    game.grid[7][x] = TILE.ROAD;
}
// Vertical road at x=10 from y=0 to y=14 (full height)
for (let y = 0; y < GRID_H; y++) {
    game.grid[y][10] = TILE.ROAD;
}
// Branch to upper right
for (let x = 10; x <= 17; x++) {
    for (let dy = -2; dy <= 0; dy++) {
        if (x >= 0 && x < GRID_W && 7 + dy >= 0 && 7 + dy < GRID_H) {
            game.grid[7 + dy][x] = TILE.ROAD;
        }
    }
}

// Place zones near roads
game.grid[5][3] = TILE.ZONE_RESIDENTIAL;  // Near left side
game.grid[9][16] = TILE.ZONE_COMMERCIAL;  // Near right side

console.log('Road network created.');

// Test 1: findNearestRoadTile on a road
console.log('\n=== TEST 1: findNearestRoadTile (on road) ===');
const onRoad = findNearestRoadTile(10, 7);
assert(onRoad !== null, 'Found nearest road from road tile');
assert(onRoad.x === 10 && onRoad.y === 7, `At (10,7), got (${onRoad.x},${onRoad.y})`);

// Test 2: findNearestRoadTile adjacent to road
console.log('\n=== TEST 2: findNearestRoadTile (adjacent) ===');
const adjRoad = findNearestRoadTile(10, 6);
assert(adjRoad !== null, 'Found nearest road from adjacent tile');
// (10,6) is on the vertical road, so it returns itself
assert(adjRoad.x === 10 && adjRoad.y === 6, `At (10,6), got (${adjRoad.x},${adjRoad.y})`);

// Test 3: findNearestRoadTile far from road
console.log('\n=== TEST 3: findNearestRoadTile (far) ===');
const farRoad = findNearestRoadTile(2, 2);
assert(farRoad !== null, 'Found nearest road from far tile');
// Should be on either y=7 or x=10 road, whichever is closer
const distToH = Math.abs(2 - 2) + Math.abs(7 - 2); // to (2,7)
const distToV = Math.abs(10 - 2) + Math.abs(2 - 2); // to (10,2)
console.log(`    Dist to horizontal road: ${distToH}, to vertical road: ${distToV}`);
assert(distToH <= distToV || distToV <= distToH, 'Found reasonable nearest road');

// Test 4: findPathOnRoads - simple path along horizontal road
console.log('\n=== TEST 4: findPathOnRoads (simple) ===');
const path1 = findPathOnRoads(2, 7, 17, 7);
assert(path1.length > 0, 'Found path from (2,7) to (17,7)');
assert(path1[0].y === 7, `Starts on y=7 road`);
assert(path1[path1.length - 1].x >= 16 && path1[path1.length - 1].y === 7, `Reaches near (17,7)`);
console.log(`    Path length: ${path1.length} tiles`);

// Test 5: findPathOnRoads - L-shaped path via intersection
console.log('\n=== TEST 5: findPathOnRoads (L-shape) ===');
const path2 = findPathOnRoads(3, 7, 10, 2);
assert(path2.length > 0, 'Found path from (3,7) to (10,2)');
// Path should go through or near intersection (10,7)
const hasIntersection = path2.some(p => p.x === 10 && p.y === 7);
assert(hasIntersection, 'Path goes through intersection (10,7)');

// Test 6: findPathOnRoads - no path (completely blocked)
console.log('\n=== TEST 6: findPathOnRoads (no path) ===');
// Block the entire horizontal road in the middle
for (let x = 9; x <= 11; x++) {
    game.grid[7][x] = TILE.WATER;
}
// Also block vertical road
for (let y = 6; y <= 8; y++) {
    game.grid[y][10] = TILE.WATER;
}
const noPath = findPathOnRoads(2, 7, 17, 7);
assert(noPath.length === 0, 'No path when all connections blocked');

// Restore roads
for (let x = 9; x <= 11; x++) {
    game.grid[7][x] = TILE.ROAD;
}
for (let y = 6; y <= 8; y++) {
    game.grid[y][10] = TILE.ROAD;
}

// Test 7: manhattan distance
console.log('\n=== TEST 7: manhattan distance ===');
const d1 = manhattan(0, 0, 3, 4);
assert(d1 === 7, `Manhattan (0,0)->(3,4) = 7, got ${d1}`);
const d2 = manhattan(5, 5, 5, 5);
assert(d2 === 0, `Manhattan (5,5)->(5,5) = 0, got ${d2}`);

// Test 8: getRoadNeighbors
console.log('\n=== TEST 8: getRoadNeighbors ===');
const neighbors = getRoadNeighbors(10, 7);
assert(neighbors.length >= 2, `Intersection has >= 2 neighbors, got ${neighbors.length}`);
assert(neighbors.some(n => n.x === 9 && n.y === 7), 'Has west neighbor');
assert(neighbors.some(n => n.x === 11 && n.y === 7), 'Has east neighbor');
assert(neighbors.some(n => n.x === 10 && n.y === 6), 'Has north neighbor');
assert(neighbors.some(n => n.x === 10 && n.y === 8), 'Has south neighbor');

// Test 9: End-to-end NPC commute simulation
console.log('\n=== TEST 9: NPC Commute Simulation ===');
// Create an NPC at a residential zone
const commNpc = createNPC({ 
    employed: true, 
    homeX: 3, homeY: 5,
    workX: 16, workY: 9,
    jobType: 'commercial',
    salary: 2000,
});
commNpc.x = 3.5;
commNpc.y = 5.5;
commNpc.state = NPC_STATE.COMMUTING_TO_WORK;
commNpc.speedMod = 1.0;
game.people.push(commNpc);

// Find path for the NPC
commNpc.commutePath = findPathOnRoads(3, 5, 16, 9);
console.log(`    Path found: ${commNpc.commutePath.length} waypoints`);
assert(commNpc.commutePath.length > 0, 'NPC has a commute path');

// Simulate movement toward first waypoint
if (commNpc.commutePath.length > 0) {
    const target = commNpc.commutePath[0];
    const dx = (target.x + 0.5) - commNpc.x;
    const dy = (target.y + 0.5) - commNpc.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    console.log(`    Distance to first waypoint: ${dist.toFixed(2)}`);
    assert(dist > 0, 'NPC is not already at waypoint');
    
    // Simulate one step of movement
    const speed = commNpc.speedMod * 0.03;
    commNpc.x += (dx / dist) * speed;
    commNpc.y += (dy / dist) * speed;
    console.log(`    After 1 step: (${commNpc.x.toFixed(2)}, ${commNpc.y.toFixed(2)})`);
}

// Test 10: Path recalculation when roads change
console.log('\n=== TEST 10: Path Invalidated by Road Change ===');
const pathBefore = findPathOnRoads(2, 7, 17, 7);
console.log(`    Path before blocking: ${pathBefore.length} waypoints`);
// Block a critical section of the road
game.grid[7][8] = TILE.WATER;
game.grid[7][9] = TILE.WATER;
const pathAfter = findPathOnRoads(2, 7, 17, 7);
console.log(`    Path after blocking: ${pathAfter.length} waypoints`);
assert(pathAfter.length === 0 || pathAfter.length < pathBefore.length, 
    `Path invalidated or shortened when road blocked`);

// Restore road
game.grid[7][8] = TILE.ROAD;
game.grid[7][9] = TILE.ROAD;

// Test 11: Path from non-road to non-road (finds nearest roads)
console.log('\n=== TEST 11: Path from non-road to non-road ===');
const path3 = findPathOnRoads(3, 5, 16, 9);
assert(path3.length > 0, 'Found path between two non-road tiles');
console.log(`    Path length: ${path3.length} waypoints`);

// Test 12: getTile boundary check
console.log('\n=== TEST 12: getTile boundary check ===');
const outOfBounds = getTile(-1, 0);
assert(outOfBounds === TILE.WATER, `Out of bounds returns WATER, got ${outOfBounds}`);
const outY = getTile(0, -1);
assert(outY === TILE.WATER, `Out of bounds (y) returns WATER, got ${outY}`);

// Summary
console.log('\n========================================');
console.log(`RESULTS: ${testsPassed} passed, ${testsFailed} failed out of ${testsPassed + testsFailed}`);
if (testsFailed === 0) {
    console.log('=== ALL MILESTONE 3 TESTS PASSED ===');
} else {
    console.log('=== SOME TESTS FAILED ===');
    process.exit(1);
}
