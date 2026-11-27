// ============================================
// NPC System - Milestone 1: Data Model & Names
// ============================================

// NPC States
const NPC_STATE = {
    IDLE: 'idle',
    COMMUTING_TO_WORK: 'commuting_to_work',
    WORKING: 'working',
    COMMUTING_HOME: 'commuting_home',
    RESTING: 'resting',
    UNEMPLOYED: 'unemployed',
    RETIRED: 'retired',
};

// Name pools by cultural origin
const NAME_POOLS = {
    american: {
        first: ['James','Mary','John','Patricia','Robert','Jennifer','Michael','Linda',
                'William','Elizabeth','David','Barbara','Richard','Susan','Joseph','Jessica',
                'Thomas','Sarah','Charles','Karen','Christopher','Lisa','Daniel','Nancy',
                'Matthew','Betty','Anthony','Margaret','Mark','Sandra','Donald','Ashley',
                'Steven','Dorothy','Paul','Kimberly','Andrew','Emily','Joshua','Donna',
                'Kenneth','Michelle','Kevin','Carol','Brian','Amanda','George','Melissa',
                'Timothy','Deborah'],
        last: ['Smith','Johnson','Williams','Brown','Jones','Garcia','Miller','Davis',
               'Rodriguez','Martinez','Hernandez','Lopez','Gonzalez','Wilson','Anderson',
               'Thomas','Taylor','Moore','Jackson','Martin','Lee','Perez','Thompson',
               'White','Harris','Sanchez','Clark','Ramirez','Lewis','Robinson','Walker'],
    },
    hispanic: {
        first: ['Carlos','Maria','Jose','Ana','Miguel','Elena','Diego','Sofia',
                'Pablo','Isabella','Jorge','Carmen','Rafael','Valentina','Alejandro',
                'Gabriela','Fernando','Lucia','Ricardo','Camila','Manuel','Patricia',
                'Francisco','Andrea','Antonio','Daniela','Luis','Mariana','Pedro','Julia'],
        last: ['Garcia','Rodriguez','Martinez','Lopez','Gonzalez','Hernandez','Perez',
               'Sanchez','Ramirez','Torres','Flores','Rivera','Gomez','Diaz','Cruz',
               'Morales','Reyes','Gutierrez','Ortiz','Ramos','Vargas','Castillo',
               'Mendoza','Medina','Guerrero'],
    },
    asian: {
        first: ['Yuki','Kenji','Mei','Wei','Hiroshi','Sakura','Jin','Hana',
                'Takeshi','Aiko','Chen','Lin','Min-Jun','So-Yeon','Ryu','Yuna',
                'Akira','Miku','Jun','Hana','Daiki','Rin','Zhi','Xin'],
        last: ['Tanaka','Suzuki','Watanabe','Nakamura','Kobayashi','Yamamoto',
               'Abe','Yamada','Sato','Takahashi','Li','Wang','Zhang','Liu','Chen',
               'Kim','Park','Choi','Jung','Yang','Nguyen','Tran','Le','Pham'],
    },
    european: {
        first: ['Hans','Anna','Pierre','Marie','Giovanni','Lucia','Erik','Ingrid',
                'Lukas','Katrin','Olivier','Celeste','Marco','Giulia','Felix','Lena',
                'Anders','Freya','Nicolas','Chlo','Paolo','Francesca','Maxim','Anastasia',
                'Jan','Ewa','Thomas','Sophie','Alessandro','Elena'],
        last: ['Mueller','Schmidt','Schneider','Fischer','Weber','Meyer','Wagner',
               'Becker','Schulz','Hoffmann','Dubois','Laurent','Lefebvre','Michel',
               'Moreau','Simon','Petit','Robert','Richard','Durand','Rossi','Russo',
               'Ferrari','Bianchi','Romano','Colombo','Eriksson','Johansson','Nilsson','Andersson'],
    },
    african: {
        first: ['Kwame','Amara','Tariq','Nia','Chidi','Zuri','Jabari','Fatima',
                'Malik','Aisha','Diallo','Nala','Kofi','Zara','Imani','Omar',
                'Amina','Sani','Adanna','Chinwe','Tunde','Funke','Musa','Binta'],
        last: ['Obi','Nnamdi','Diallo','Traore','Mbeki','Ndlovu','Kamau','Okafor',
               'Achebe','Mwangi','Jafari','Sow','Mensah','Asante','Toure','Balde',
               'Bojang','Correia','Diarra','Keita','Ndiaye'],
    },
};

// Personality types
const PERSONALITIES = ['lazy', 'normal', 'ambitious'];
const PERSONILITY_MODIFIERS = {
    lazy:     { speed: 0.7, salaryMult: 0.8, happinessDecay: 1.5 },
    normal:   { speed: 1.0, salaryMult: 1.0, happinessDecay: 1.0 },
    ambitious:{ speed: 1.3, salaryMult: 1.2, happinessDecay: 0.7 },
};

// Personality descriptions for UI
const PERSONALITY_DESC = {
    lazy:     'Chill - takes it easy',
    normal:   'Balanced - steady worker',
    ambitious:'Driven - aims high',
};

// Color palette for NPCs
const NPC_COLORS = [
    '#ff6b6b','#ffd93d','#6bcb77','#4d96ff','#ff922b','#cc5de8','#20c997',
    '#f06595','#a29bfe','#fd79a8','#00cec9','#e17055','#00b894','#fdcb6e',
    '#6c5ce7','#e84393','#0984e3','#00b894','#d63031','#636e72','#b2bec3',
    '#dfe6e9','#fab1a0','#74b9ff','#55efc4','#ffeaa7','#a29bfe','#fd7914',
];

/**
 * Generate a random integer between min and max (inclusive)
 */
function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Pick a random element from an array
 */
function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generate a unique NPC ID
 */
let npcIdCounter = 0;
function generateNPCId() {
    return `npc_${++npcIdCounter}_${Date.now().toString(36)}`;
}

/**
 * Generate a random first name from all pools
 */
function generateFirstName() {
    const poolKeys = Object.keys(NAME_POOLS);
    const poolName = pickRandom(poolKeys);
    return pickRandom(NAME_POOLS[poolName].first);
}

/**
 * Generate a random last name from all pools
 */
function generateLastName() {
    const poolKeys = Object.keys(NAME_POOLS);
    const poolName = pickRandom(poolKeys);
    return pickRandom(NAME_POOLS[poolName].last);
}

/**
 * Generate a full name (first + last)
 */
function generateFullName() {
    return `${generateFirstName()} ${generateLastName()}`;
}

/**
 * Create a new NPC with all properties
 * @param {Object} opts - Optional overrides
 * @returns {NPC} The new NPC object
 */
function createNPC(opts = {}) {
    const personality = pickRandom(PERSONALITIES);
    const mod = PERSONILITY_MODIFIERS[personality];
    
    return {
        // Identification
        id: opts.id || generateNPCId(),
        firstName: opts.firstName || generateFirstName(),
        lastName: opts.lastName || generateLastName(),
        fullName: opts.fullName || `${opts.firstName || generateFirstName()} ${opts.lastName || generateLastName()}`,
        
        // Demographics
        age: opts.age || randInt(18, 65),
        gender: opts.gender || (Math.random() > 0.5 ? 'M' : 'F'),
        
        // Location
        homeX: opts.homeX !== undefined ? opts.homeX : -1,
        homeY: opts.homeY !== undefined ? opts.homeY : -1,
        workX: opts.workX !== undefined ? opts.workX : -1,
        workY: opts.workY !== undefined ? opts.workY : -1,
        
        // Position (float coords for smooth movement)
        x: opts.x !== undefined ? opts.x : (opts.homeX !== undefined ? opts.homeX + 0.5 : 0),
        y: opts.y !== undefined ? opts.y : (opts.homeY !== undefined ? opts.homeY + 0.5 : 0),
        
        // Employment
        jobType: opts.jobType || '', // 'commercial' or 'industrial'
        employed: opts.employed || false,
        salary: opts.salary || 0,
        
        // Stats (0-100 scale)
        happiness: opts.happiness || randInt(50, 80),
        energy: opts.energy || 100,
        stress: opts.stress || 0,
        productivity: opts.productivity || 1.0,
        
        // Personality & behavior
        personality: opts.personality || personality,
        speedMod: (opts.personality ? PERSONILITY_MODIFIERS[opts.personality] : mod).speed,
        salaryMult: (opts.personality ? PERSONILITY_MODIFIERS[opts.personality] : mod).salaryMult,
        happinessDecay: (opts.personality ? PERSONILITY_MODIFIERS[opts.personality] : mod).happinessDecay,
        
        // Visual
        color: opts.color || pickRandom(NPC_COLORS),
        
        // State machine
        state: opts.employed ? NPC_STATE.IDLE : NPC_STATE.UNEMPLOYED,
        commuteTimer: opts.employed ? 0 : randInt(0, 60), // Time until next commute (in game seconds)
        
        // Pathfinding
        commutePath: [], // Array of {x, y} waypoints
        currentWaypoint: 0,
        
        // Life events
        employedSince: Date.now(),
        totalCommutes: 0,
        daysAtJob: 0,
        lastCommuteTime: 0,
        
        // Mood display
        mood: 'neutral', // 'happy', 'neutral', 'unhappy', 'angry'
        
        // Life status
        alive: true,
        
        // Education (default: high school graduate for new adults)
        educationLevel: opts.educationLevel ?? 3,
        
        // Animation
        bobPhase: Math.random() * Math.PI * 2,
    };
}

/**
 * Get the full NPC data as a readable object for UI
 */
function getNPCInfo(npc) {
    const commuteTiles = npc.commutePath ? npc.commutePath.length : 0;
    const commuteTime = Math.max(1, Math.floor(commuteTiles / (npc.speedMod * 3)));
    
    return {
        id: npc.id,
        name: npc.fullName,
        age: npc.age,
        gender: npc.gender,
        personality: PERSONALITY_DESC[npc.personality],
        home: `${npc.homeX}, ${npc.homeY}`,
        work: npc.employed ? `${npc.workX}, ${npc.workY}` : 'Unemployed',
        jobType: npc.jobType || 'N/A',
        salary: `$${npc.salary.toLocaleString()}/mo`,
        happiness: `${npc.happiness}%`,
        energy: `${npc.energy}%`,
        productivity: `${Math.round(npc.productivity * 100)}%`,
        commuteTiles: commuteTiles,
        commuteTime: `${commuteTime} min`,
        daysAtJob: npc.daysAtJob,
        totalCommutes: npc.totalCommutes,
        state: npc.state,
    };
}

// Export for use in game.js (browser) and Node.js
if (typeof window !== 'undefined') {
    window.NPC_STATE = NPC_STATE;
    window.createNPC = createNPC;
    window.getNPCInfo = getNPCInfo;
    window.generateFullName = generateFullName;
    window.NAME_POOLS = NAME_POOLS;
    window.PERSONALITY_DESC = PERSONALITY_DESC;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NPC_STATE, createNPC, getNPCInfo, generateFullName, NAME_POOLS, PERSONALITY_DESC };
}
