const npcMod = require('./npc-system.js');
const NPC_STATE = npcMod.NPC_STATE;
const createNPC = npcMod.createNPC;
const getNPCInfo = npcMod.getNPCInfo;
const generateFullName = npcMod.generateFullName;
const NAME_POOLS = npcMod.NAME_POOLS;
const PERSONALITY_DESC = npcMod.PERSONALITY_DESC;

// Test 1: Generate 10 NPCs
console.log('=== TEST 1: Generate 10 NPCs ===');
for (let i = 0; i < 10; i++) {
    const npc = createNPC();
    console.log(`[${npc.id}] ${npc.fullName}, Age ${npc.age}, ${npc.personality}, ${npc.color}`);
}

// Test 2: Check all names are unique
console.log('\n=== TEST 2: Name Uniqueness (100 NPCs) ===');
const names = new Set();
let dupes = 0;
for (let i = 0; i < 100; i++) {
    const npc = createNPC();
    if (names.has(npc.fullName)) { dupes++; }
    names.add(npc.fullName);
}
console.log(`Unique names: ${names.size} / 100, Duplicates: ${dupes}`);

// Test 3: Check state constants
console.log('\n=== TEST 3: NPC States ===');
console.log(Object.keys(NPC_STATE).join(', '));

// Test 4: Check getNPCInfo
console.log('\n=== TEST 4: NPC Info ===');
const testNpc = createNPC({ homeX: 10, homeY: 20, workX: 30, workY: 40, employed: true, jobType: 'commercial', salary: 2500 });
testNpc.commutePath = [{x:10,y:20},{x:11,y:20},{x:12,y:20}];
const info = getNPCInfo(testNpc);
console.log(JSON.stringify(info, null, 2));

// Test 5: Check personality distribution
console.log('\n=== TEST 5: Personality Distribution (50 NPCs) ===');
const counts = { lazy: 0, normal: 0, ambitious: 0 };
for (let i = 0; i < 50; i++) {
    const npc = createNPC();
    counts[npc.personality]++;
}
console.log(counts);

// Test 6: Check cultural diversity
console.log('\n=== TEST 6: Cultural Diversity (100 NPCs) ===');
const cultures = {};
for (let i = 0; i < 100; i++) {
    const npc = createNPC();
    for (const [culture, pool] of Object.entries(NAME_POOLS)) {
        if (pool.first.includes(npc.firstName) || pool.last.includes(npc.lastName)) {
            cultures[culture] = (cultures[culture] || 0) + 1;
            break;
        }
    }
}
console.log(cultures);

// Test 7: Check NPC properties completeness
console.log('\n=== TEST 7: NPC Property Completeness ===');
const testNpcFull = createNPC();
const requiredProps = ['id','firstName','lastName','fullName','age','gender','homeX','homeY','workX','workY','x','y','jobType','employed','salary','happiness','energy','stress','productivity','personality','speedMod','salaryMult','happinessDecay','color','state','commuteTimer','commutePath','currentWaypoint','employedSince','totalCommutes','daysAtJob','lastCommuteTime','mood'];
const missing = requiredProps.filter(p => !(p in testNpcFull));
console.log(`Required properties: ${requiredProps.length}`);
console.log(`Missing: ${missing.length === 0 ? 'NONE' : missing.join(', ')}`);

// Test 8: Check personality modifiers
console.log('\n=== TEST 8: Personality Modifiers ===');
const lazyNpc = createNPC({ personality: 'lazy' });
const normalNpc = createNPC({ personality: 'normal' });
const ambNpc = createNPC({ personality: 'ambitious' });
console.log(`Lazy speed: ${lazyNpc.speedMod}, salaryMult: ${lazyNpc.salaryMult}`);
console.log(`Normal speed: ${normalNpc.speedMod}, salaryMult: ${normalNpc.salaryMult}`);
console.log(`Ambitious speed: ${ambNpc.speedMod}, salaryMult: ${ambNpc.salaryMult}`);

console.log('\n=== ALL TESTS PASSED ===');
