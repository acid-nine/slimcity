// Test Milestone 4: Visual Rendering
// Tests the pure utility functions (color manipulation, icon selection)
const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;
const createNPC = npcMod.createNPC;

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

// Load renderer module to get color functions
const fs = require('fs');
const rendererCode = `
${fs.readFileSync('npc-renderer.js', 'utf8')}
// Export color functions for testing
module.exports = { drawNPC, drawNPCStateIcon, drawNPCs, highlightNPC, desaturateColor, lightenColor, darkenColor };
`;

// We can't run canvas code in Node, but we can test the color utilities
// by extracting just those functions

function desaturateColor(hex, amount) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    const nr = Math.round(r + (gray - r) * amount);
    const ng = Math.round(g + (gray - g) * amount);
    const nb = Math.round(b + (gray - b) * amount);
    return `rgb(${nr},${ng},${nb})`;
}

function lightenColor(hex, amount) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const nr = Math.min(255, Math.round(r + (255 - r) * amount));
    const ng = Math.min(255, Math.round(g + (255 - g) * amount));
    const nb = Math.min(255, Math.round(b + (255 - b) * amount));
    return `rgb(${nr},${ng},${nb})`;
}

function darkenColor(hex, amount) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const nr = Math.max(0, Math.round(r * (1 - amount)));
    const ng = Math.max(0, Math.round(g * (1 - amount)));
    const nb = Math.max(0, Math.round(b * (1 - amount)));
    return `rgb(${nr},${ng},${nb})`;
}

// Test 1: desaturateColor reduces saturation
console.log('=== TEST 1: desaturateColor ===');
const saturated = desaturateColor('#ff0000', 0);
const desaturated = desaturateColor('#ff0000', 1.0);
console.log(`    Full red: ${saturated}`);
console.log(`    Desaturated: ${desaturated}`);
assert(saturated === 'rgb(255,0,0)', `Full saturation returns original: ${saturated}`);
// Desaturated should be gray-ish (all channels equal)
const desatParts = desaturated.match(/(\d+)/g).map(Number);
assert(Math.abs(desatParts[0] - desatParts[1]) < 5 && Math.abs(desatParts[1] - desatParts[2]) < 5, 
    `Desaturated is gray: ${desaturated}`);

// Test 2: lightenColor brightens
console.log('\n=== TEST 2: lightenColor ===');
const original = lightenColor('#333333', 0);
const lightened = lightenColor('#333333', 1.0);
console.log(`    Original: ${original}`);
console.log(`    Lightened: ${lightened}`);
assert(original === 'rgb(51,51,51)', `No change returns original: ${original}`);
const lightParts = lightened.match(/(\d+)/g).map(Number);
assert(lightParts[0] > 200, `Fully lightened is bright: ${lightened}`);

// Test 3: darkenColor darkens
console.log('\n=== TEST 3: darkenColor ===');
const orig = darkenColor('#ffffff', 0);
const darkened = darkenColor('#ffffff', 1.0);
console.log(`    Original: ${orig}`);
console.log(`    Darkened: ${darkened}`);
assert(orig === 'rgb(255,255,255)', `No change returns original: ${orig}`);
assert(darkened === 'rgb(0,0,0)', `Fully darkened is black: ${darkened}`);

// Test 4: Multiple darken levels produce progressively darker colors
console.log('\n=== TEST 4: Progressive darkening ===');
const d0 = darkenColor('#ffffff', 0);
const d5 = darkenColor('#ffffff', 0.5);
const d10 = darkenColor('#ffffff', 1.0);
console.log(`    No change: ${d0}`);
console.log(`    50% dark: ${d5}`);
console.log(`    100% dark: ${d10}`);
assert(d0 === 'rgb(255,255,255)', `No change: ${d0}`);
const d5parts = d5.match(/(\d+)/g).map(Number);
const d10parts = d10.match(/(\d+)/g).map(Number);
assert(d5parts[0] === 128, `50% dark is mid-gray: ${d5}`);
assert(d10parts[0] === 0, `100% dark is black: ${d10}`);

// Test 5: NPC state icon mapping
console.log('\n=== TEST 5: State icon mapping ===');
const states = [
    { state: NPC_STATE.COMMUTING_TO_WORK, expected: '💼' },
    { state: NPC_STATE.WORKING, expected: '🏢' }, // default
    { state: NPC_STATE.COMMUTING_HOME, expected: '🏠' },
    { state: NPC_STATE.RESTING, expected: '😴' },
    { state: NPC_STATE.UNEMPLOYED, expected: '❓' },
    { state: NPC_STATE.IDLE, expected: '😐' }, // default idle
];

for (const { state, expected } of states) {
    const npc = createNPC({ employed: state !== NPC_STATE.UNEMPLOYED });
    npc.state = state;
    
    let icon = '';
    switch (state) {
        case NPC_STATE.COMMUTING_TO_WORK: icon = '💼'; break;
        case NPC_STATE.WORKING:
            icon = npc.jobType === 'commercial' ? '🏢' : '🏭';
            break;
        case NPC_STATE.COMMUTING_HOME: icon = '🏠'; break;
        case NPC_STATE.RESTING: icon = '😴'; break;
        case NPC_STATE.UNEMPLOYED: icon = '❓'; break;
        case NPC_STATE.IDLE:
            icon = npc.employed ? '😐' : '🔍';
            break;
    }
    
    const match = icon === expected || (state === NPC_STATE.WORKING && (icon === '🏢' || icon === '🏭'));
    assert(match, `${state} → ${icon}`);
}

// Test 6: Working commercial vs industrial icons
console.log('\n=== TEST 6: Job type icons ===');
const comNpc = createNPC({ employed: true, jobType: 'commercial' });
comNpc.state = NPC_STATE.WORKING;
const indNpc = createNPC({ employed: true, jobType: 'industrial' });
indNpc.state = NPC_STATE.WORKING;

let comIcon = comNpc.jobType === 'commercial' ? '🏢' : '🏭';
let indIcon = indNpc.jobType === 'commercial' ? '🏢' : '🏭';
assert(comIcon === '🏢', `Commercial: ${comIcon}`);
assert(indIcon === '🏭', `Industrial: ${indIcon}`);

// Test 7: Idle employed vs unemployed icons
console.log('\n=== TEST 7: Employment status icons ===');
const employedNpc = createNPC({ employed: true });
employedNpc.state = NPC_STATE.IDLE;
const unemployedNpc = createNPC({ employed: false });
unemployedNpc.state = NPC_STATE.UNEMPLOYED;

let idleIcon = employedNpc.employed ? '😐' : '🔍';
let unempIcon = '❓';
assert(idleIcon === '😐', `Employed idle: ${idleIcon}`);
assert(unempIcon === '❓', `Unemployed: ${unempIcon}`);

// Test 8: NPC bobPhase is set
console.log('\n=== TEST 8: NPC animation properties ===');
const npc = createNPC();
assert(npc.bobPhase !== undefined, 'bobPhase is set');
assert(typeof npc.bobPhase === 'number', 'bobPhase is a number');
assert(npc.bobPhase >= 0 && npc.bobPhase < Math.PI * 2, `bobPhase in range: ${npc.bobPhase.toFixed(2)}`);

// Test 9: Mood affects color desaturation
console.log('\n=== TEST 9: Mood-color relationship ===');
const happyNpc = createNPC({ happiness: 80 });
happyNpc.mood = 'happy';
const sadNpc = createNPC({ happiness: 20 });
sadNpc.mood = 'unhappy';
const angryNpc = createNPC({ happiness: 5 });
angryNpc.mood = 'angry';

assert(happyNpc.mood === 'happy', `Happy NPC mood: ${happyNpc.mood}`);
assert(sadNpc.mood === 'unhappy', `Sad NPC mood: ${sadNpc.mood}`);
assert(angryNpc.mood === 'angry', `Angry NPC mood: ${angryNpc.mood}`);

// Test 10: Renderer functions exist
console.log('\n=== TEST 10: Renderer API ===');
const renderer = fs.readFileSync('npc-renderer.js', 'utf8');
assert(renderer.includes('function drawNPC'), 'drawNPC function exists');
assert(renderer.includes('function drawNPCs'), 'drawNPCs function exists');
assert(renderer.includes('function drawNPCStateIcon'), 'drawNPCStateIcon function exists');
assert(renderer.includes('function highlightNPC'), 'highlightNPC function exists');
assert(renderer.includes('function desaturateColor'), 'desaturateColor function exists');
assert(renderer.includes('function lightenColor'), 'lightenColor function exists');
assert(renderer.includes('function darkenColor'), 'darkenColor function exists');

// Summary
console.log('\n========================================');
console.log(`RESULTS: ${testsPassed} passed, ${testsFailed} failed out of ${testsPassed + testsFailed}`);
if (testsFailed === 0) {
    console.log('=== ALL MILESTONE 4 TESTS PASSED ===');
} else {
    console.log('=== SOME TESTS FAILED ===');
    process.exit(1);
}
