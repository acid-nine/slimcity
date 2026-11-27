// ============================================
// Save/Load System Tests
// ============================================

const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;
const createNPC = npcMod.createNPC;

// ---- Mock localStorage ----
const store = {};
global.localStorage = {
    getItem: (k) => store[k] || null,
    setItem: (k, v) => { store[k] = v; },
    removeItem: (k) => { delete store[k]; },
};

// ---- Mock game object ----
const TILE = {
    EMPTY: 0, ROAD: 1,
    ZONE_RESIDENTIAL: 2, ZONE_COMMERCIAL: 3, ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5, PARK: 6, FIRE_STATION: 7, POLICE_STATION: 8,
    HOSPITAL: 9, STADIUM: 10, WATER: 11,
};
const GRID_W = 80, GRID_H = 50;
const CELL_SIZE = 16;

function createMockGame() {
    const grid = Array.from({length: GRID_H}, (_, y) =>
        Array.from({length: GRID_W}, (_, x) =>
            (x === 0 || x === GRID_W-1 || y === 0 || y === GRID_H-1) ? TILE.WATER : TILE.EMPTY
        )
    );
    const buildings = Array.from({length: GRID_H}, () => Array(GRID_W).fill(null));
    return {
        money: 30000, population: 100, month: 6, year: 2,
        paused: false, cityRating: 65, pollution: 15, trash: 10,
        education: 30, waterSupply: 80,
        cameraX: 100, cameraY: 200, zoom: 1.5, selectedTool: 'inspect',
        grid, buildings, people: [],
    };
}

// ---- Setup test city ----
let game = createMockGame();

game.grid[24][10] = TILE.ZONE_RESIDENTIAL;
game.buildings[24][10] = {
    x: 10, y: 24, level: 3, population: 5, maxResidents: 0, maxWorkers: 0,
    residents: ['npc_1'], workers: [], jobs: 0, taxIncome: 60,
    powered: true, growthProgress: 100, tile: TILE.ZONE_RESIDENTIAL,
};

game.grid[24][20] = TILE.ZONE_COMMERCIAL;
game.buildings[24][20] = {
    x: 20, y: 24, level: 2, population: 0, maxResidents: 0, maxWorkers: 0,
    residents: [], workers: ['npc_2'], jobs: 16, taxIncome: 60,
    powered: true, growthProgress: 50, tile: TILE.ZONE_COMMERCIAL,
};

// Create test NPCs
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

const npc1 = makeNPC('npc_1', 'Alice', 'Smith', NPC_STATE.RESTING, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    happiness: 80, energy: 95, productivity: 1.0, stress: 5,
    salary: 3000, taxContribution: 300, commuteTimer: 300, daysAtJob: 10,
    personality: 'normal', speedMod: 1.0, salaryMult: 1.0, happinessDecay: 1.0,
    mood: 'happy', totalCommutes: 5, x: 10.5, y: 24.5,
});
game.people.push(npc1);

const npc2 = makeNPC('npc_2', 'Bob', 'Jones', NPC_STATE.WORKING, true, {
    workX: 20, workY: 24, homeX: 10, homeY: 24,
    happiness: 60, energy: 40, productivity: 0.9, stress: 30,
    salary: 2800, taxContribution: 280, commuteTimer: 200, daysAtJob: 5,
    personality: 'ambitious', speedMod: 1.3, salaryMult: 1.2, happinessDecay: 0.7,
    mood: 'neutral', totalCommutes: 3, x: 20.5, y: 24.5,
});
game.people.push(npc2);

const npc3 = makeNPC('npc_3', 'Carol', 'Davis', NPC_STATE.UNEMPLOYED, false, {
    happiness: 30, energy: 60, commuteTimer: 0, unemployedDays: 15,
    personality: 'lazy', speedMod: 0.7, salaryMult: 0.8, happinessDecay: 1.5,
    mood: 'unhappy', x: 5.5, y: 25.0,
});
game.people.push(npc3);

// ---- Save/Load functions (inline copy from game.js) ----
const SAVE_VERSION = 1;
const SAVE_KEY = 'simcity_save';

function serializeNPC(npc) {
    return {
        id: npc.id, firstName: npc.firstName, lastName: npc.lastName, fullName: npc.fullName,
        age: npc.age, gender: npc.gender,
        homeX: npc.homeX, homeY: npc.homeY, workX: npc.workX, workY: npc.workY,
        x: npc.x, y: npc.y,
        jobType: npc.jobType, employed: npc.employed, salary: npc.salary,
        happiness: npc.happiness, energy: npc.energy, stress: npc.stress, productivity: npc.productivity,
        personality: npc.personality, speedMod: npc.speedMod, salaryMult: npc.salaryMult,
        happinessDecay: npc.happinessDecay, color: npc.color,
        state: npc.state, commuteTimer: npc.commuteTimer,
        commutePath: npc.commutePath || [], currentWaypoint: npc.currentWaypoint || 0,
        employedSince: npc.employedSince, totalCommutes: npc.totalCommutes || 0,
        daysAtJob: npc.daysAtJob || 0, lastCommuteTime: npc.lastCommuteTime || 0,
        mood: npc.mood, bobPhase: npc.bobPhase,
    };
}

function saveGame() {
    const saveData = {
        version: SAVE_VERSION,
        money: game.money, population: game.population,
        month: game.month, year: game.year, paused: game.paused,
        cityRating: game.cityRating, pollution: game.pollution, trash: game.trash,
        education: game.education, waterSupply: game.waterSupply,
        cameraX: game.cameraX, cameraY: game.cameraY, zoom: game.zoom,
        selectedTool: game.selectedTool,
        grid: game.grid, buildings: game.buildings,
        people: (game.people || []).map(serializeNPC),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    return saveData;
}

function loadGame() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        const saveData = JSON.parse(raw);
        if (!saveData || !saveData.grid || !saveData.buildings) return false;
        
        game.money = saveData.money ?? 30000;
        game.population = saveData.population ?? 0;
        game.month = saveData.month ?? 1;
        game.year = saveData.year ?? 1;
        game.paused = saveData.paused || false;
        game.cityRating = saveData.cityRating ?? 50;
        game.pollution = saveData.pollution ?? 0;
        game.trash = saveData.trash ?? 0;
        game.education = saveData.education ?? 0;
        game.waterSupply = saveData.waterSupply ?? 0;
        game.cameraX = saveData.cameraX ?? 0;
        game.cameraY = saveData.cameraY ?? 0;
        game.zoom = saveData.zoom ?? 1.0;
        game.selectedTool = saveData.selectedTool || 'road';
        game.grid = saveData.grid;
        game.buildings = saveData.buildings;
        
        if (saveData.people && Array.isArray(saveData.people)) {
            game.people = saveData.people.map(n => ({
                id: n.id, firstName: n.firstName, lastName: n.lastName, fullName: n.fullName,
                age: n.age, gender: n.gender,
                homeX: n.homeX, homeY: n.homeY, workX: n.workX, workY: n.workY,
                x: n.x, y: n.y, jobType: n.jobType, employed: n.employed, salary: n.salary,
                happiness: n.happiness, energy: n.energy, stress: n.stress, productivity: n.productivity,
                personality: n.personality, speedMod: n.speedMod, salaryMult: n.salaryMult,
                happinessDecay: n.happinessDecay, color: n.color, state: n.state,
                commuteTimer: n.commuteTimer, commutePath: n.commutePath || [],
                currentWaypoint: n.currentWaypoint || 0,
                employedSince: n.employedSince, totalCommutes: n.totalCommutes || 0,
                daysAtJob: n.daysAtJob || 0, lastCommuteTime: n.lastCommuteTime || 0,
                mood: n.mood, bobPhase: n.bobPhase,
            }));
        } else {
            game.people = [];
        }
        
        return true;
    } catch (e) {
        console.error('Failed to load:', e);
        return false;
    }
}

// ---- Test runner ----
let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

console.log('\n=== SAVE/LOAD TESTS ===\n');

// Test 1: serializeNPC output structure
console.log('Test 1: serializeNPC output structure');
const serialized = serializeNPC(npc1);
assert(serialized.id === 'npc_1', 'Should preserve NPC ID');
assert(serialized.fullName === 'Alice Smith', 'Should preserve fullName');
assert(serialized.state === 'resting', 'Should preserve state string');
assert(serialized.happiness === 80, 'Should preserve happiness');
assert(serialized.commutePath !== undefined, 'Should include commutePath');
assert(typeof serialized.commuteTimer === 'number', 'commuteTimer should be numeric');

// Test 2: saveGame creates valid JSON with all fields
console.log('Test 2: saveGame creates valid save data');
const saveData = saveGame();
assert(saveData.version === 1, 'Should have version number');
assert(saveData.money === 30000, 'Should save money');
assert(saveData.population === 100, 'Should save population');
assert(saveData.month === 6, 'Should save month');
assert(saveData.year === 2, 'Should save year');
assert(saveData.paused === false, 'Should save paused state');
assert(saveData.cityRating === 65, 'Should save cityRating');
assert(saveData.pollution === 15, 'Should save pollution');
assert(saveData.trash === 10, 'Should save trash');
assert(saveData.education === 30, 'Should save education');
assert(saveData.waterSupply === 80, 'Should save waterSupply');
assert(saveData.cameraX === 100, 'Should save cameraX');
assert(saveData.cameraY === 200, 'Should save cameraY');
assert(saveData.zoom === 1.5, 'Should save zoom');
assert(saveData.selectedTool === 'inspect', 'Should save selectedTool');
assert(Array.isArray(saveData.grid), 'Should save grid');
assert(Array.isArray(saveData.buildings), 'Should save buildings');
assert(Array.isArray(saveData.people), 'Should save people array');
assert(saveData.people.length === 3, `Should save 3 NPCs, got ${saveData.people.length}`);

// Test 3: NPCs are properly serialized
console.log('Test 3: NPC serialization details');
const savedPeople = saveData.people;
const alice = savedPeople.find(p => p.id === 'npc_1');
assert(alice !== undefined, 'Should find Alice in save data');
assert(alice.firstName === 'Alice', 'Should save firstName');
assert(alice.lastName === 'Smith', 'Should save lastName');
assert(alice.age === npc1.age, 'Should save age');
assert(alice.homeX === 10 && alice.homeY === 24, 'Should save home position');
assert(alice.workX === 20 && alice.workY === 24, 'Should save work position');
assert(alice.employed === true, 'Should save employed status');
assert(alice.salary === 3000, 'Should save salary');
assert(alice.personality === 'normal', 'Should save personality');
assert(alice.speedMod === 1.0, 'Should save speedMod');
assert(alice.color !== undefined, 'Should save color');
assert(alice.state === 'resting', 'Should save state');
assert(alice.commuteTimer === 300, 'Should save commuteTimer');
assert(Array.isArray(alice.commutePath), 'Should save commutePath as array');
assert(alice.mood === 'happy', 'Should save mood');
assert(alice.bobPhase !== undefined, 'Should save bobPhase');

// Test 4: Building data is preserved
console.log('Test 4: Building data preservation');
const resBuilding = saveData.buildings[24][10];
assert(resBuilding !== null && resBuilding !== undefined, 'Residential building should be saved');
if (resBuilding) {
    assert(resBuilding.level === 3, 'Should save building level');
    assert(resBuilding.growthProgress === 100, 'Should save growthProgress');
    assert(resBuilding.powered === true, 'Should save powered state');
}

const comBuilding = saveData.buildings[24][20];
assert(comBuilding !== null && comBuilding !== undefined, 'Commercial building should be saved');

// Test 5: loadGame restores data
console.log('Test 5: loadGame restores all data');
const freshGame = createMockGame();
const origPeople = game.people;
game = freshGame;

const loaded = loadGame();
assert(loaded === true, 'loadGame should return true');
assert(game.money === 30000, 'Should restore money');
assert(game.population === 100, 'Should restore population');
assert(game.month === 6, 'Should restore month');
assert(game.year === 2, 'Should restore year');
assert(game.paused === false, 'Should restore paused');
assert(game.cityRating === 65, 'Should restore cityRating');
assert(game.cameraX === 100, 'Should restore cameraX');
assert(game.cameraY === 200, 'Should restore cameraY');
assert(game.zoom === 1.5, 'Should restore zoom');
assert(game.selectedTool === 'inspect', 'Should restore selectedTool');
assert(game.grid[24][10] === TILE.ZONE_RESIDENTIAL, 'Should restore grid tile');
assert(game.people.length === 3, `Should restore 3 NPCs, got ${game.people.length}`);

// Test 6: Loaded NPCs match original
console.log('Test 6: Loaded NPCs match originals');
const loadedAlice = game.people.find(p => p.id === 'npc_1');
assert(loadedAlice !== undefined, 'Should find Alice after load');
assert(loadedAlice.fullName === 'Alice Smith', 'Should restore fullName');
assert(loadedAlice.state === 'resting', 'Should restore state');
assert(loadedAlice.happiness === 80, 'Should restore happiness');
assert(loadedAlice.homeX === 10 && loadedAlice.homeY === 24, 'Should restore home');
assert(loadedAlice.workX === 20 && loadedAlice.workY === 24, 'Should restore work');

const loadedBob = game.people.find(p => p.id === 'npc_2');
assert(loadedBob !== undefined, 'Should find Bob after load');
assert(loadedBob.state === 'working', 'Should restore Bob state');
assert(loadedBob.personality === 'ambitious', 'Should restore personality');

const loadedCarol = game.people.find(p => p.id === 'npc_3');
assert(loadedCarol !== undefined, 'Should find Carol after load');
assert(loadedCarol.state === 'unemployed', 'Should restore unemployed state');
assert(loadedCarol.happiness === 30, 'Should restore unhappy NPC stats');

// Test 7: Load returns false when no save exists
console.log('Test 7: Load with no save data');
localStorage.removeItem(SAVE_KEY);
const noSave = loadGame();
assert(noSave === false, 'Should return false when no save exists');

// Test 8: Building NPC assignment arrays
console.log('Test 8: Building NPC assignment arrays in save');
const savedJson = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
// Re-save since we removed it
game = createMockGame();
game.grid[24][10] = TILE.ZONE_RESIDENTIAL;
game.buildings[24][10] = { residents: ['npc_1'], workers: [] };
game.grid[24][20] = TILE.ZONE_COMMERCIAL;
game.buildings[24][20] = { residents: [], workers: ['npc_2'] };
saveGame();
const reloaded = JSON.parse(localStorage.getItem(SAVE_KEY));
assert(reloaded.buildings[24][10].residents.includes('npc_1'), 
    'Residential building should list npc_1 as resident');
assert(reloaded.buildings[24][20].workers.includes('npc_2'), 
    'Commercial building should list npc_2 as worker');

// Test 9: Grid is correctly saved (water borders, zones, roads)
console.log('Test 9: Grid integrity');
const gridSave = JSON.parse(localStorage.getItem(SAVE_KEY));
assert(gridSave.grid[0][0] === TILE.WATER, 'Corner should be water');
assert(gridSave.grid[GRID_H-1][GRID_W-1] === TILE.WATER, 'Corner should be water');
assert(gridSave.grid[24][10] === TILE.ZONE_RESIDENTIAL, 'Residential zone preserved');
assert(gridSave.grid[24][20] === TILE.ZONE_COMMERCIAL, 'Commercial zone preserved');

// Test 10: Save data is valid JSON string (round-trip test)
console.log('Test 10: JSON round-trip integrity');
const jsonStr = localStorage.getItem(SAVE_KEY);
assert(typeof jsonStr === 'string', 'Save should be a JSON string');
const parsed = JSON.parse(jsonStr);
assert(parsed.version === SAVE_VERSION, 'Version survives round-trip');
assert(parsed.people.length === game.people.length, 'NPC count survives round-trip');

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL SAVE/LOAD TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
