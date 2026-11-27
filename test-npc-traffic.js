// ============================================
// NPC System - Traffic System Tests
// ============================================

const fs = require('fs');

// ---- Load npc-system.js via require ----
const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;
const createNPC = npcMod.createNPC;

// ---- Mock globals ----
const TILE = {
    EMPTY: 0, ROAD: 1,
    ZONE_RESIDENTIAL: 2, ZONE_COMMERCIAL: 3, ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5, PARK: 6, FIRE_STATION: 7, POLICE_STATION: 8,
    HOSPITAL: 9, STADIUM: 10, WATER: 11,
};
const GRID_W = 80, GRID_H = 50;
const CELL_SIZE = 16;

const mockCtx = {
    fillStyle: null, strokeStyle: null, lineWidth: 1,
    beginPath: () => {}, arc: () => {}, fill: () => {}, stroke: () => {},
    moveTo: () => {}, lineTo: () => {}, closePath: () => {},
    save: () => {}, restore: () => {}, setTransform: () => {},
    clearRect: () => {}, fillRect: () => {}, clip: () => {},
    globalAlpha: 1, textAlign: 'center', textBaseline: 'middle',
    font: '', fillText: () => {}, strokeText: () => {},
    translate: () => {}, rotate: () => {},
    rect: () => {}, fillRect: () => {},
    beginPath: () => {}, ellipse: () => {},
};
global.ctx = mockCtx;
global.canvas = { width: 800, height: 600 };

function createMockGame() {
    const grid = Array.from({length: GRID_H}, (_, y) =>
        Array.from({length: GRID_W}, () => TILE.EMPTY)
    );
    const buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));
    
    // Create a simple road network for testing
    for (let x = 5; x <= 30; x++) {
        grid[24][x] = TILE.ROAD;
    }
    for (let y = 20; y <= 28; y++) {
        grid[y][15] = TILE.ROAD;
    }
    
    return {
        money: 30000, population: 100, month: 6, year: 2,
        paused: false, cityRating: 65, pollution: 15, trash: 10,
        education: 30, waterSupply: 80,
        cameraX: 100, cameraY: 200, zoom: 1.5, selectedTool: 'road',
        grid, buildings, people: [], cars: [],
        birthCheckTicks: 0, spatialUpdateTick: 0,
    };
}

global.game = createMockGame();
global.NPC_STATE = NPC_STATE;
global.GRID_W = GRID_W;
global.GRID_H = GRID_H;
global.TILE = TILE;
global.CELL_SIZE = CELL_SIZE;

// ---- Load modules in order ----
const vm = require('vm');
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
loadModule('npc-traffic.js');

// ---- Helper to create NPCs ----
function makeNPC(id, firstName, lastName, state, employed, props = {}) {
    const npc = createNPC({x: props.x || 0, y: props.y || 0});
    npc.id = id;
    npc.firstName = firstName;
    npc.lastName = lastName;
    npc.fullName = `${firstName} ${lastName}`;
    npc.state = state;
    npc.employed = employed;
    Object.assign(npc, props);
    return npc;
}

// ---- Setup test city ----
game.grid[24][10] = TILE.ZONE_RESIDENTIAL;
game.buildings[24][10] = {
    x: 10, y: 24, level: 3, population: 5, maxResidents: 30, maxWorkers: 0,
    residents: [], workers: [], jobs: 0, taxIncome: 60,
    powered: true, growthProgress: 100, tile: TILE.ZONE_RESIDENTIAL,
};

game.grid[24][20] = TILE.ZONE_COMMERCIAL;
game.buildings[24][20] = {
    x: 20, y: 24, level: 2, population: 0, maxResidents: 0, maxWorkers: 16,
    residents: [], workers: [], jobs: 16, taxIncome: 60,
    powered: true, growthProgress: 50, tile: TILE.ZONE_COMMERCIAL,
};

game.grid[24][30] = TILE.ZONE_INDUSTRIAL;
game.buildings[24][30] = {
    x: 30, y: 24, level: 2, population: 0, maxResidents: 0, maxWorkers: 20,
    residents: [], workers: [], jobs: 20, taxIncome: 60,
    powered: true, growthProgress: 50, tile: TILE.ZONE_INDUSTRIAL,
};

// ---- Test runner ----
let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== TRAFFIC SYSTEM TESTS ===\n');

// ========================================
// Part 1: Car Creation & Types
// ========================================
console.log('Test 1: Car creation and types');

const residentialWorker = makeNPC('car_test_1', 'Alice', 'Driver', NPC_STATE.IDLE, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'commercial', salary: 3000, x: 10.5, y: 24.5,
});
game.people = [residentialWorker];
game.cars = [];

const car1 = createCar(residentialWorker, 'to_work');
assert(car1 !== null, 'Should create a car for commercial worker');
assert(car1.carType === 'sedan', `Commercial worker should get sedan, got ${car1.carType}`);
assert(car1.state === CAR_STATE.DRIVING, 'New car should be in DRIVING state');
assert(car1.ownerId === 'car_test_1', 'Car should reference owner NPC');
assert(car1.direction === 'to_work', 'Direction should be to_work');
assert(car1.color !== undefined && car1.color.startsWith('#'), 'Car should have a color');
console.log(`  Sedan created: ${car1.carType}, color: ${car1.color}`);

const industrialWorker = makeNPC('car_test_2', 'Bob', 'Factory', NPC_STATE.IDLE, true, {
    workX: 30, workY: 24, homeX: 10, homeY: 24,
    jobType: 'industrial', salary: 2800, x: 10.5, y: 24.5,
});
game.people.push(industrialWorker);

const car2 = createCar(industrialWorker, 'to_work');
assert(car2 !== null, 'Should create a car for industrial worker');
assert(car2.carType === 'truck', `Industrial worker should get truck, got ${car2.carType}`);
console.log(`  Truck created: ${car2.carType}, color: ${car2.color}`);

// ========================================
// Part 2: Car Movement
// ========================================
console.log('Test 2: Car movement along path');

game.cars = [];
const mover1 = makeNPC('move_test_1', 'Moving', 'One', NPC_STATE.COMMUTING_TO_WORK, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'commercial', salary: 3000, x: 10.5, y: 24.5,
});
const mover2 = makeNPC('move_test_2', 'Moving', 'Two', NPC_STATE.COMMUTING_TO_WORK, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'industrial', salary: 2800, x: 10.5, y: 24.5,
});
game.people = [mover1, mover2];

const carM1 = createCar(mover1, 'to_work');
carM1.path = [{x:10,y:24},{x:11,y:24},{x:12,y:24},{x:15,y:24},{x:20,y:24}];
carM1.currentWaypoint = 0;
carM1.x = 10.0; // Start slightly before waypoint so it has distance to travel
carM1.y = 24.0;

const carM2 = createCar(mover2, 'to_work');
carM2.path = [{x:10,y:24},{x:11,y:24},{x:12,y:24},{x:15,y:24},{x:30,y:24}];
carM2.currentWaypoint = 0;
carM2.x = 10.0;
carM2.y = 24.0;

game.cars = [carM1, carM2];

// Simulate movement
const initialX = carM1.x;
updateCars(game.people);
assert(carM1.x > initialX || carM1.currentWaypoint > 0, `Car should move or advance waypoint: x=${carM1.x.toFixed(2)} (was ${initialX.toFixed(2)}), wp=${carM1.currentWaypoint}`);

// Verify bob phase animates
const initialBob = carM1.bobPhase;
updateCars(game.people);
assert(carM1.bobPhase !== initialBob, 'Bob phase should animate');

console.log(`  Car movement: ${initialX.toFixed(2)} -> ${carM1.x.toFixed(2)}, waypoint ${0} -> ${carM1.currentWaypoint}`);
console.log(`  Bob phase animates: ${initialBob.toFixed(2)} -> ${carM1.bobPhase.toFixed(2)}`);

// ========================================
// Part 3: Car Lifecycle - Arrive & Park
// ========================================
console.log('Test 3: Car lifecycle (drive → park → despawn)');

game.cars = [];
const commuter3 = makeNPC('car_test_3', 'Commuter', 'Joe', NPC_STATE.COMMUTING_TO_WORK, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'commercial', salary: 3000, x: 10.5, y: 24.5,
    commutePath: [{x:10,y:24},{x:11,y:24},{x:12,y:24},{x:15,y:24},{x:20,y:24}],
    currentWaypoint: 4, // Almost at destination
});
game.people = [commuter3];

const car3 = createCar(commuter3, 'to_work');
car3.path = commuter3.commutePath;
car3.currentWaypoint = 4;
car3.x = 20.2; // Very close to destination (20.5, 24.5), distance < 0.4 so it advances past last waypoint
car3.y = 24.5;
game.cars = [car3];

// Move to destination (arrives and parks on this call)
updateCars(game.people);
assert(car3.state === CAR_STATE.PARKED, `Car should be parked at destination, was ${car3.state}`);
assert(car3._parkedTicks === 1, `Parked car should have tick counter = 1, was ${car3._parkedTicks}`);

// Simulate parked time (60 more ticks to trigger despawn)
for (let i = 0; i < 65; i++) {
    updateCars(game.people);
}
const stillThere = game.cars.find(c => c.id === car3.id);
assert(stillThere === undefined, 'Parked car should despawn after ~60 ticks');
console.log('  Car arrived, parked, and despawned: PASS');

// ========================================
// Part 4: Spawn Cars for Commuters
// ========================================
console.log('Test 4: Auto-spawn cars for commuting NPCs');

game.cars = [];
const commuter1 = makeNPC('spawn_test_1', 'Morning', 'Commuter', NPC_STATE.COMMUTING_TO_WORK, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'commercial', salary: 3000, x: 10.5, y: 24.5,
});
const commuter2 = makeNPC('spawn_test_2', 'Evening', 'Commuter', NPC_STATE.COMMUTING_HOME, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'industrial', salary: 2800, x: 20.5, y: 24.5,
});
const worker = makeNPC('spawn_test_3', 'Office', 'Worker', NPC_STATE.WORKING, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'commercial', salary: 3000, x: 20.5, y: 24.5,
});
game.people = [commuter1, commuter2, worker];

spawnCarsForCommuters(game.people);
assert(game.cars.length === 2, `Should spawn 2 cars (for commuters), got ${game.cars.length}`);

const commutingCar = game.cars.find(c => c.ownerId === 'spawn_test_1');
assert(commutingCar !== undefined, 'Should find car for commuter1');
if (commutingCar) {
    assert(commutingCar.direction === 'to_work', 'Commuter1 direction should be to_work');
}

const homeCar = game.cars.find(c => c.ownerId === 'spawn_test_2');
assert(homeCar !== undefined, 'Should find car for commuter2 (going home)');
if (homeCar) {
    assert(homeCar.direction === 'home', 'Commuter2 direction should be home');
}

const workerCar = game.cars.find(c => c.ownerId === 'spawn_test_3');
assert(workerCar === undefined, 'Working NPC should NOT get a car');
console.log('  Auto-spawn: 2 commuters → 2 cars, 1 worker → 0 cars: PASS');

// ========================================
// Part 5: Car Removal When NPC Stops Commuting
// ========================================
console.log('Test 5: Car cleanup when NPC stops commuting');

game.cars = [];
const oldCommuter = makeNPC('cleanup_test', 'Old', 'Timer', NPC_STATE.COMMUTING_TO_WORK, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'commercial', salary: 3000, x: 12.0, y: 24.5,
});
game.people = [oldCommuter];

const testCar = createCar(oldCommuter, 'to_work');
testCar.x = 12.0;
testCar.y = 24.5;

// NPC transitions to WORKING (car should be removed)
oldCommuter.state = NPC_STATE.WORKING;
updateCars(game.people);

assert(game.cars.length === 0, `Car should be removed when NPC stops commuting, got ${game.cars.length}`);
console.log('  Car cleanup on state change: PASS');

// ========================================
// Part 6: Car Stats UI
// ========================================
console.log('Test 6: Car statistics for UI');

game.cars = [];
const c1 = makeNPC('stats_1', 'Driving', 'Person', NPC_STATE.COMMUTING_TO_WORK, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24, jobType: 'commercial', salary: 3000, x: 12.0, y: 24.5,
});
const c2 = makeNPC('stats_2', 'Going Home', 'Person', NPC_STATE.COMMUTING_HOME, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24, jobType: 'commercial', salary: 3000, x: 18.0, y: 24.5,
});
const c3 = makeNPC('stats_3', 'Parked', 'Person', NPC_STATE.WORKING, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24, jobType: 'commercial', salary: 3000, x: 20.5, y: 24.5,
});
game.people = [c1, c2, c3];

spawnCarsForCommuters(game.people);
// Simulate one of the cars reaching destination and parking
if (game.cars.length >= 1) {
    game.cars[0].state = CAR_STATE.PARKED;
    game.cars[0]._parkedTicks = 10;
}

const stats = getCarStats();
assert(stats.total === 2, `Should have 2 total cars, got ${stats.total}`);
assert(stats.driving === 1, `Should have 1 driving car, got ${stats.driving}`);
assert(stats.parked === 1, `Should have 1 parked car, got ${stats.parked}`);
console.log(`  Stats: ${stats.total} total, ${stats.driving} driving, ${stats.parked} parked`);

// ========================================
// Part 7: MAX_CARS Limit
// ========================================
console.log('Test 7: MAX_CARS limit enforcement');

game.cars = [];
game.people = [];

for (let i = 0; i < MAX_CARS + 10; i++) {
    const npc = makeNPC(`limit_test_${i}`, `Limit`, `Test${i}`, NPC_STATE.COMMUTING_TO_WORK, true, {
        workX: 20, workY: 24, homeX: 10, homeY: 24,
        jobType: 'commercial', salary: 3000, x: 10.5, y: 24.5,
    });
    game.people.push(npc);
}

spawnCarsForCommuters(game.people);
assert(game.cars.length <= MAX_CARS, `Should not exceed MAX_CARS (${MAX_CARS}), got ${game.cars.length}`);
console.log(`  MAX_CARS limit: ${game.cars.length}/${MAX_CARS} (excess replaced oldest idle cars)`);

// ========================================
// Part 8: updateTrafficSystem Integration
// ========================================
console.log('Test 8: Full integration via updateTrafficSystem');

game.cars = [];
const integrator = makeNPC('int_test', 'Integration', 'Tester', NPC_STATE.IDLE, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'commercial', salary: 3000, x: 10.5, y: 24.5,
});
game.people = [integrator];

// Simulate NPC starting to commute
integrator.state = NPC_STATE.COMMUTING_TO_WORK;
integrator.commutePath = [{x:10,y:24},{x:11,y:24},{x:12,y:24},{x:15,y:24},{x:20,y:24}];
integrator.currentWaypoint = 0;

try {
    updateTrafficSystem(game.people);
    assert(true, 'updateTrafficSystem should not throw');
    assert(game.cars.length === 1, `Should have 1 car after integration update, got ${game.cars.length}`);
    console.log('  Integration update: PASS');
} catch (e) {
    assert(false, `updateTrafficSystem threw: ${e.message}`);
}

// ========================================
// Part 9: Car Drawing (no crash test)
// ========================================
console.log('Test 9: Car rendering (no crash)');

game.cars = [];
const drawCar = makeNPC('draw_test', 'Drawing', 'Tester', NPC_STATE.COMMUTING_TO_WORK, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    jobType: 'commercial', salary: 3000, x: 12.0, y: 24.5,
});
game.people = [drawCar];
spawnCarsForCommuters(game.people);

try {
    drawCars(1.0);
    assert(true, 'drawCars should not crash');
    console.log('  Car rendering: PASS (no crashes)');
} catch (e) {
    assert(false, `drawCars crashed: ${e.message}`);
}

// ========================================
// Part 10: Color Diversity
// ========================================
console.log('Test 10: Car color variety');

const colors = new Set();
for (let i = 0; i < 50; i++) {
    const npc = makeNPC(`color_${i}`, 'Color', `Test${i}`, NPC_STATE.IDLE, true, {
        jobType: i % 3 === 0 ? 'industrial' : (i % 2 === 0 ? 'commercial' : 'residential'),
        salary: 3000, x: 10.5, y: 24.5,
    });
    const car = createCar(npc, 'to_work');
    if (car) colors.add(car.color);
}

assert(colors.size >= 8, `Should have at least 8 unique colors, got ${colors.size}`);
console.log(`  Unique colors: ${colors.size} from ${game.cars.length} cars`);

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL TRAFFIC SYSTEM TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
