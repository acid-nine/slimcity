// ============================================
// NPC System - Milestone 6: UI Integration Tests
// ============================================

const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;
const createNPC = npcMod.createNPC;
const TILE = {
    EMPTY: 0, ROAD: 1,
    ZONE_RESIDENTIAL: 2, ZONE_COMMERCIAL: 3, ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5, PARK: 6, FIRE_STATION: 7, POLICE_STATION: 8,
    HOSPITAL: 9, STADIUM: 10, WATER: 11,
};

// Mock game object
const CELL_SIZE = 16;
const game = {
    grid: Array.from({length: 50}, () => Array(80).fill(TILE.EMPTY)),
    buildings: Array.from({length: 50}, () => Array(80).fill(null)),
    people: [],
    money: 10000,
    population: 0,
    pollution: 10,
    education: 20,
    selectedTool: null,
    cameraX: 0,
    cameraY: 0,
    zoom: 1,
};

// Load other NPC modules (eval so they use the global game)
const fs = require('fs');
const assignCode = fs.readFileSync('npc-assignment.js', 'utf8');
eval(assignCode);
const commuteCode = fs.readFileSync('npc-commute.js', 'utf8');
eval(commuteCode);
const rendererCode = fs.readFileSync('npc-renderer.js', 'utf8');
eval(rendererCode);
const statsCode = fs.readFileSync('npc-stats.js', 'utf8');
eval(statsCode);

// ---- Test helpers (mimic game.js UI functions) ----

function getResidentsAtBuilding(bx, by) {
    return (game.people || []).filter(npc => npc.homeX === bx && npc.homeY === by);
}

function getWorkersAtBuilding(bx, by) {
    return (game.people || []).filter(npc => npc.workX === bx && npc.workY === by);
}

function findNPCAtPosition(sx, sy) {
    const people = game.people || [];
    const sorted = [...people].sort((a, b) => a.y - b.y);
    for (const npc of sorted) {
        const cs = CELL_SIZE * game.zoom;
        const px = npc.x * cs + game.cameraX;
        const py = npc.y * cs + game.cameraY;
        const hitRadius = 10 * game.zoom;
        const dx = sx - px;
        const dy = sy - py;
        if (dx * dx + dy * dy <= hitRadius * hitRadius) {
            return npc;
        }
    }
    return null;
}

function updateNPCPanel() {
    const people = game.people || [];
    let employed = 0, commuting = 0, resting = 0, unemployed = 0;
    let totalHappiness = 0, totalEnergy = 0, totalTax = 0;
    for (const npc of people) {
        if (npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.WORKING) employed++;
        else if (npc.state === NPC_STATE.COMMUTING_HOME) commuting++;
        else if (npc.state === NPC_STATE.RESTING) resting++;
        else if (npc.state === NPC_STATE.IDLE && !npc.employed) unemployed++;
        totalHappiness += npc.happiness || 0;
        totalEnergy += npc.energy || 0;
        totalTax += npc.taxContribution || 0;
    }
    const total = people.length;
    return {
        total, employed, commuting, resting, unemployed,
        avgHappiness: total > 0 ? Math.round(totalHappiness / total) : 0,
        avgEnergy: total > 0 ? Math.round(totalEnergy / total) : 0,
        totalTax,
    };
}

function checkUnemploymentWarning() {
    const people = game.people || [];
    const unemployed = people.filter(n => !n.employed || n.state === NPC_STATE.UNEMPLOYED).length;
    return people.length > 0 ? (unemployed / people.length) * 100 : 0;
}

// Mock DOM
let lastModalTitle = '';
let lastModalContent = '';

function showModal(title, content) {
    lastModalTitle = title;
    lastModalContent = content;
}

function showNPCInspectModal(npc) {
    const stateNames = {
        'idle': '😐 Idle',
        'commuting_to_work': '💼 Commuting to Work',
        'working': '⚙️ Working',
        'commuting_home': '🏠 Commuting Home',
        'resting': '😴 Resting',
        'unemployed': '🔍 Unemployed',
    };

    let content = '';
    content += `<div style="text-align:center;margin-bottom:10px">`;
    content += `<div style="font-size:32px">${npc.gender === 'M' ? '👨' : '👩'}</div>`;
    content += `<div style="font-size:16px;font-weight:bold;color:#e94560;margin-top:4px">${npc.fullName || npc.name}</div>`;
    content += `</div>`;

    content += '<hr style="margin:10px 0;border-color:#0f3460">';
    content += `<div class="modal-stat"><span>Age:</span><span>${npc.age} years</span></div>`;
    content += `<div class="modal-stat"><span>Gender:</span><span>${npc.gender === 'M' ? '♂ Male' : '♀ Female'}</span></div>`;
    content += `<div class="modal-stat"><span>Personality:</span><span>${npc.personality || 'normal'}</span></div>`;
    content += `<div class="modal-stat"><span>State:</span><span>${stateNames[npc.state] || npc.state}</span></div>`;

    content += '<hr style="margin:10px 0;border-color:#0f3460">';
    content += '<p style="color:#4ade80;font-weight:bold;margin:5px 0">📊 Stats</p>';
    content += `<div class="modal-stat"><span>😊 Happiness:</span><span>${npc.happiness}%</span></div>`;
    content += `<div class="modal-stat"><span>⚡ Energy:</span><span>${npc.energy}%</span></div>`;
    content += `<div class="modal-stat"><span>📈 Productivity:</span><span>${Math.round((npc.productivity || 1) * 100)}%</span></div>`;
    content += `<div class="modal-stat"><span>😰 Stress:</span><span>${npc.stress || 0}%</span></div>`;

    if (npc.employed) {
        content += '<hr style="margin:10px 0;border-color:#0f3460">';
        content += '<p style="color:#60a5fa;font-weight:bold;margin:5px 0">💼 Employment</p>';
        content += `<div class="modal-stat"><span>Salary:</span><span>$${(npc.salary || 0).toLocaleString()}/mo</span></div>`;
        content += `<div class="modal-stat"><span>Tax/Month:</span><span>$${(npc.taxContribution || 0).toLocaleString()}</span></div>`;
        content += `<div class="modal-stat"><span>Job Type:</span><span>${npc.jobType === 'commercial' ? '🏢 Office' : '🏭 Factory'}</span></div>`;
        content += `<div class="modal-stat"><span>Days at Job:</span><span>${npc.daysAtJob || 0}</span></div>`;
        if (npc.workX >= 0) {
            content += `<div class="modal-stat"><span>Work:</span><span>Building at (${npc.workX}, ${npc.workY})</span></div>`;
        }
    } else {
        content += '<hr style="margin:10px 0;border-color:#0f3460">';
        content += '<p style="color:#fbbf24;font-weight:bold;margin:5px 0">🔍 Job Search</p>';
        content += `<div class="modal-stat"><span>Days Unemployed:</span><span>${npc.unemployedDays || 0}</span></div>`;
    }

    if (npc.homeX >= 0) {
        content += '<hr style="margin:10px 0;border-color:#0f3460">';
        content += `<p style="color:#a78bfa;font-weight:bold;margin:5px 0">🏠 Home</p>`;
        content += `<div class="modal-stat"><span>Location:</span><span>Building at (${npc.homeX}, ${npc.homeY})</span></div>`;
    }

    if (npc.commutePath && npc.commutePath.length > 0) {
        content += `<div class="modal-stat"><span>Commute Distance:</span><span>${npc.commutePath.length} tiles</span></div>`;
    }
    content += `<div class="modal-stat"><span>Total Commutes:</span><span>${npc.totalCommutes || 0}</span></div>`;

    showModal(npc.fullName || npc.name, content);
}

// ---- Setup test city ----

function setupTestCity() {
    for (let x = 0; x < 80; x++) game.grid[25][x] = TILE.ROAD;

    game.grid[24][10] = TILE.ZONE_RESIDENTIAL;
    game.buildings[24][10] = {
        x: 10, y: 24, level: 3, population: 5, maxResidents: 30,
        residents: [], workers: [], jobs: 0, taxIncome: 60,
        powered: true, growthProgress: 100,
    };

    game.grid[24][20] = TILE.ZONE_COMMERCIAL;
    game.buildings[24][20] = {
        x: 20, y: 24, level: 2, population: 0, maxResidents: 0,
        residents: [], workers: [], jobs: 16, maxWorkers: 6,
        taxIncome: 60, powered: true, growthProgress: 100,
    };

    game.grid[24][30] = TILE.ZONE_INDUSTRIAL;
    game.buildings[24][30] = {
        x: 30, y: 24, level: 2, population: 0, maxResidents: 0,
        residents: [], workers: [], jobs: 20, maxWorkers: 6,
        taxIncome: 70, powered: true, growthProgress: 100,
    };
}

function createTestNPCs() {
    const npc1 = createNPC({x: 20.5, y: 24.5});
    npc1.state = NPC_STATE.WORKING;
    npc1.employed = true;
    npc1.workX = 20; npc1.workY = 24;
    npc1.homeX = 10; npc1.homeY = 24;
    npc1.happiness = 80; npc1.energy = 70;
    npc1.productivity = 1.0; npc1.stress = 10;
    npc1.salary = 500; npc1.taxContribution = 50;
    npc1.commuteTimer = 300; npc1.daysAtJob = 10;
    game.people.push(npc1);

    const npc2 = createNPC({x: 30.5, y: 24.5});
    npc2.state = NPC_STATE.WORKING;
    npc2.employed = true;
    npc2.workX = 30; npc2.workY = 24;
    npc2.homeX = 10; npc2.homeY = 24;
    npc2.happiness = 60; npc2.energy = 50;
    npc2.productivity = 0.9; npc2.stress = 20;
    npc2.salary = 450; npc2.taxContribution = 45;
    npc2.commuteTimer = 200; npc2.daysAtJob = 5;
    game.people.push(npc2);

    const npc3 = createNPC({x: 15.5, y: 25.0});
    npc3.state = NPC_STATE.COMMUTING_HOME;
    npc3.employed = true;
    npc3.workX = 20; npc3.workY = 24;
    npc3.homeX = 10; npc3.homeY = 24;
    npc3.happiness = 75; npc3.energy = 30;
    npc3.productivity = 1.0; npc3.taxContribution = 50;
    npc3.commuteTimer = 100;
    game.people.push(npc3);

    const npc4 = createNPC({x: 10.5, y: 24.5});
    npc4.state = NPC_STATE.RESTING;
    npc4.employed = true;
    npc4.workX = 20; npc4.workY = 24;
    npc4.homeX = 10; npc4.homeY = 24;
    npc4.happiness = 90; npc4.energy = 95;
    npc4.productivity = 1.0; npc4.taxContribution = 50;
    npc4.commuteTimer = 300;
    game.people.push(npc4);

    const npc5 = createNPC({x: 5.5, y: 25.0});
    npc5.state = NPC_STATE.IDLE;
    npc5.employed = false;
    npc5.happiness = 30; npc5.energy = 60;
    npc5.commuteTimer = 0;
    npc5.unemployedDays = 15;
    game.people.push(npc5);

    const npc6 = createNPC({x: 6.5, y: 25.0});
    npc6.state = NPC_STATE.IDLE;
    npc6.employed = false;
    npc6.happiness = 25; npc6.energy = 80;
    npc6.commuteTimer = 0;
    npc6.unemployedDays = 30;
    game.people.push(npc6);
}

// ---- Test runner ----

let passed = 0, failed = 0;
function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; console.log(`  FAIL: ${msg}`); }
}

// ---- Tests ----

console.log('\n=== MILESTONE 6: UI INTEGRATION TESTS ===\n');

setupTestCity();
createTestNPCs();

// Test 1: getResidentsAtBuilding
console.log('Test 1: getResidentsAtBuilding');
const residents = getResidentsAtBuilding(10, 24);
assert(residents.length === 4, `Expected 4 residents (npc1-4 live at 10,24), got ${residents.length}`);
assert(residents.every(r => r.homeX === 10 && r.homeY === 24), 'All residents should live at (10, 24)');

// Test 2: getWorkersAtBuilding
console.log('Test 2: getWorkersAtBuilding');
const comWorkers = getWorkersAtBuilding(20, 24);
assert(comWorkers.length === 3, `Expected 3 workers at commercial (npc1, npc3, npc4), got ${comWorkers.length}`);
const indWorkers = getWorkersAtBuilding(30, 24);
assert(indWorkers.length === 1, `Expected 1 worker at industrial (npc2), got ${indWorkers.length}`);

// Test 3: updateNPCPanel state counting
console.log('Test 3: updateNPCPanel state counting');
const panel = updateNPCPanel();
assert(panel.employed === 2, `Expected 2 employed, got ${panel.employed}`);
assert(panel.commuting === 1, `Expected 1 commuting, got ${panel.commuting}`);
assert(panel.resting === 1, `Expected 1 resting, got ${panel.resting}`);
assert(panel.unemployed === 2, `Expected 2 unemployed, got ${panel.unemployed}`);

// Test 4: updateNPCPanel averages (6 NPCs total)
console.log('Test 4: updateNPCPanel average calculations');
// Happiness: (80+60+75+90+30+25)/6 = 60
assert(panel.avgHappiness === 60, `Expected avg happiness 60, got ${panel.avgHappiness}`);
// Tax: 50+45+50+50+0+0 = 195
assert(panel.totalTax === 195, `Expected total tax $195, got ${panel.totalTax}`);

// Test 5: findNPCAtPosition - click on NPC
console.log('Test 5: findNPCAtPosition (click on NPC)');
const clickedNPC = findNPCAtPosition(
    game.people[0].x * CELL_SIZE * game.zoom + game.cameraX,
    game.people[0].y * CELL_SIZE * game.zoom + game.cameraY
);
assert(clickedNPC !== null, 'Should find NPC at its position');
assert(clickedNPC.id === game.people[0].id, 'Should find the correct NPC');

// Test 6: findNPCAtPosition - no NPC at position
console.log('Test 6: findNPCAtPosition (no NPC)');
const notFound = findNPCAtPosition(400, 300);
assert(notFound === null, 'Should return null when no NPC at position');

// Test 7: showNPCInspectModal - employed NPC details
console.log('Test 7: showNPCInspectModal (employed)');
showNPCInspectModal(game.people[0]);
assert(lastModalTitle === game.people[0].fullName, `Modal title should be NPC fullName: ${lastModalTitle}`);
assert(lastModalContent.includes('Happiness'), 'Should include happiness stat');
assert(lastModalContent.includes('Energy'), 'Should include energy stat');
assert(lastModalContent.includes('Productivity'), 'Should include productivity');
assert(lastModalContent.includes('Salary'), 'Should include salary info');
assert(lastModalContent.includes('Work'), 'Should include work location');
assert(lastModalContent.includes('Home'), 'Should include home location');

// Test 8: showNPCInspectModal - unemployed NPC
console.log('Test 8: showNPCInspectModal (unemployed)');
showNPCInspectModal(game.people[4]); // Unemployed NPC
assert(lastModalContent.includes('Unemployed') || lastModalContent.includes('Job Search'), 'Should show unemployment info');
assert(lastModalContent.includes('Days Unemployed'), 'Should show days unemployed');

// Test 9: State icon mapping in modal (commuting home)
console.log('Test 9: State icons in NPC modal');
showNPCInspectModal(game.people[2]); // Commuting home NPC
assert(lastModalContent.includes('Commuting Home'), 'Should show correct state for commuting NPC');

// Test 10: checkUnemploymentWarning - high unemployment
console.log('Test 10: checkUnemploymentWarning (high)');
const unempRate = checkUnemploymentWarning();
assert(unempRate >= 30, `Expected high unemployment rate, got ${unempRate.toFixed(1)}%`);

// Test 11: checkUnemploymentWarning - low unemployment
console.log('Test 11: checkUnemploymentWarning (low)');
game.people.length = 0;
const npcLow = createNPC();
npcLow.state = NPC_STATE.WORKING;
npcLow.employed = true;
game.people.push(npcLow);
const lowRate = checkUnemploymentWarning();
assert(lowRate === 0, `Expected 0% unemployment, got ${lowRate}%`);

// Test 11: NPC panel HTML structure
console.log('Test 11: NPC panel HTML elements exist');
const html = fs.readFileSync('index.html', 'utf-8');
assert(html.includes('id="npc-total"'), 'Should have npc-total element');
assert(html.includes('id="npc-employed"'), 'Should have npc-employed element');
assert(html.includes('id="npc-commuting"'), 'Should have npc-commuting element');
assert(html.includes('id="npc-resting"'), 'Should have npc-resting element');
assert(html.includes('id="npc-unemployed"'), 'Should have npc-unemployed element');
assert(html.includes('id="npc-avg-happiness"'), 'Should have npc-avg-happiness element');
assert(html.includes('id="npc-avg-energy"'), 'Should have npc-avg-energy element');
assert(html.includes('id="npc-total-tax"'), 'Should have npc-total-tax element');

// Test 12: game.js has all UI functions
console.log('Test 12: game.js integration points');
const gameSource = fs.readFileSync('game.js', 'utf-8');
assert(gameSource.includes('function updateNPCPanel'), 'game.js should define updateNPCPanel');
assert(gameSource.includes('function checkUnemploymentWarning'), 'game.js should define checkUnemploymentWarning');
assert(gameSource.includes('function findNPCAtPosition'), 'game.js should define findNPCAtPosition');
assert(gameSource.includes('function showNPCInspectModal'), 'game.js should define showNPCInspectModal');
assert(gameSource.includes('function getResidentsAtBuilding'), 'game.js should define getResidentsAtBuilding');
assert(gameSource.includes('function getWorkersAtBuilding'), 'game.js should define getWorkersAtBuilding');
assert(gameSource.includes('findNPCAtPosition(mx, my)'), 'MouseDown handler should call findNPCAtPosition');
assert(gameSource.includes('showNPCInspectModal(npc)'), 'MouseDown handler should show NPC modal');

// Test 12: updateUI calls NPC panel update
console.log('Test 12: updateUI integration');
assert(gameSource.includes('updateNPCPanel()'), 'updateUI should call updateNPCPanel');
assert(gameSource.includes('checkUnemploymentWarning(unemployment)'), 'updateUI should call checkUnemploymentWarning');

// Summary
console.log(`\n========================================`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed === 0) console.log(`=== ALL MILESTONE 6 TESTS PASSED ===`);
else console.log(`=== SOME TESTS FAILED ===`);
console.log(`========================================\n`);
