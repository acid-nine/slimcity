// ============================================
// NPC System - Milestone 7: Performance & Polish
// ============================================

// ============================================
// Part 1: NPC Aging, Retirement & Births
// ============================================

/**
 * Age all NPCs by one tick (called from gameTick)
 * Handles: aging, retirement, death, births
 */
function processNPCAging(peopleArr) {
    const people = peopleArr || game.people;
    
    for (let i = 0; i < people.length; i++) {
        const npc = people[i];
        
        // Age NPCs (1 tick = ~1 day of in-game time)
        // At 800ms/tick, ~10 ticks per game-minute, ~720 ticks per game-day
        // We age 1 year every 7200 ticks (10 game-days) for visible progress
        if (!npc.ageTicks) npc.ageTicks = 0;
        npc.ageTicks++;
        
        const ageInterval = 7200; // Ticks per year of aging
        if (npc.ageTicks >= ageInterval) {
            npc.ageTicks -= ageInterval;
            npc.age++;
            
            // Update employedSince to reflect retirement
            if (npc.age > 65 && npc.employed) {
                // Will be handled by handleRetirement
            }
        }
    }
    
    // Handle retirements (separate pass to avoid modifying during iteration)
    handleRetirements(people);
    
    // Handle deaths (elderly NPCs have a small chance of dying each tick)
    handleNPCDeaths(people);
    
    // Handle births (new citizens when housing is available)
    processBirths(people);
}

/**
 * Retire NPCs who are 65+ years old
 */
function handleRetirements(people) {
    for (const npc of people) {
        if (npc.age >= 65 && npc.employed && 
            npc.state !== NPC_STATE.RETIRED && 
            npc.state !== NPC_STATE.UNEMPLOYED) {
            
            // Check if already processing retirement this tick
            if (npc._retiring) continue;
            npc._retiring = true;
            
            // Leave current job with some probability (ambitious NPCs work longer)
            let retireChance = 0.01; // Base 1% per tick
            if (npc.personality === 'lazy') retireChance = 0.02;
            else if (npc.personality === 'ambitious') {
                retireChance = 0.005;
                // Ambitious NPCs may work up to 70
                if (npc.age < 60) continue;
            }
            
            if (Math.random() < retireChance) {
                // Leave current job — only remove from workers, keep in residential building
                for (let y = 2; y < GRID_H - 2; y++) {
                    for (let x = 2; x < GRID_W - 2; x++) {
                        const b = game.buildings[y][x];
                        if (b && b.workers && b.workers.includes(npc.id)) {
                            const wrkIdx = b.workers.indexOf(npc.id);
                            if (wrkIdx !== -1) b.workers.splice(wrkIdx, 1);
                            npc.workX = -1;
                            npc.workY = -1;
                            break;
                        }
                    }
                }
                
                npc.employed = false;
                npc.state = NPC_STATE.RETIRED;
                npc.workX = -1;
                npc.workY = -1;
                npc.commutePath = [];
                npc.currentWaypoint = 0;
                npc.salary = Math.round(npc.salary * 0.6); // Pension is 60% of salary
                npc.happiness = Math.min(100, npc.happiness + 10); // Generally happier retired
                
                console.log(`[NPC] ${npc.fullName} retired at age ${npc.age}`);
            } else {
                npc._retiring = false;
            }
        }
    }
    
    // Reset retiring flags
    for (const npc of people) {
        delete npc._retiring;
    }
}

/**
 * Handle NPC deaths - elderly have small death chance each tick
 */
function handleNPCDeaths(people) {
    const toRemove = [];
    
    for (const npc of people) {
        if (npc.state === NPC_STATE.RETIRED || npc.state === NPC_STATE.UNEMPLOYED) {
            // Death probability increases exponentially after 70
            let deathChance = 0;
            if (npc.age >= 70) {
                deathChance = Math.pow(1.15, npc.age - 70) * 0.0001;
            }
            if (npc.age >= 80) {
                deathChance = Math.pow(1.2, npc.age - 80) * 0.001;
            }
            if (npc.age >= 90) {
                deathChance = 0.01; // 1% per tick at 90+
            }
            
            if (deathChance > 0 && Math.random() < deathChance) {
                toRemove.push(npc);
            }
        }
    }
    
    // Remove deceased NPCs
    for (const npc of toRemove) {
        console.log(`[NPC] ${npc.fullName} passed away at age ${npc.age}`);
        
        // Remove from any building assignments
        for (let y = 0; y < GRID_H; y++) {
            for (let x = 0; x < GRID_W; x++) {
                const b = game.buildings[y][x];
                if (b) {
                    unassignFromBuilding(npc.id, x, y);
                }
            }
        }
        
        const idx = people.indexOf(npc);
        if (idx !== -1) {
            people.splice(idx, 1);
        }
    }
}

/**
 * Spawn new citizens when housing is available
 * Called periodically from processBirths
 */
function processBirths(people) {
    // Only check every 100 ticks to avoid spam
    if (!game.birthCheckTicks) game.birthCheckTicks = 0;
    game.birthCheckTicks++;
    if (game.birthCheckTicks % 100 !== 0) return;
    
    // Count available housing
    let totalCapacity = 0;
    let totalResidents = 0;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            const b = game.buildings[y][x];
            if (b && game.grid[y][x] === TILE.ZONE_RESIDENTIAL && b.maxResidents > 0) {
                totalCapacity += b.maxResidents;
                totalResidents += (b.residents ? b.residents.length : 0);
            }
        }
    }
    
    const availableHousing = totalCapacity - totalResidents;
    
    // Only spawn if there's room and city is doing well
    if (availableHousing > 5 && game.cityRating > 40 && game.people.length < 500) {
        // Higher happiness = more births
        const avgHappiness = people.reduce((s, n) => s + n.happiness, 0) / Math.max(1, people.length);
        const birthChance = (avgHappiness - 40) / 1000; // 0.01 at 50 happiness, 0.06 at 100
        
        if (Math.random() < birthChance) {
            // Find a residential building with space
            for (let y = 0; y < GRID_H; y++) {
                for (let x = 0; x < GRID_W; x++) {
                    const b = game.buildings[y][x];
                    if (b && game.grid[y][x] === TILE.ZONE_RESIDENTIAL && 
                        b.residents && b.residents.length < b.maxResidents) {
                        
                        const baby = createNPC({
                            homeX: x,
                            homeY: y,
                            employed: false,
                            age: randInt(0, 5), // Babies and young children
                        });
                        
                        assignResident(baby.id, x, y);
                        game.people.push(baby);
                        return; // One birth per check
                    }
                }
            }
        }
    }
}

// ============================================
// Part 2: Particle Effects System
// ============================================

/**
 * Particle system for visual effects (walking dust, etc.)
 */
const particles = [];
const MAX_PARTICLES = 200;

/**
 * Create a walking dust particle
 */
function createWalkingParticle(x, y, color) {
    if (particles.length >= MAX_PARTICLES) {
        // Remove oldest particle
        particles.shift();
    }
    
    particles.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 2,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -Math.random() * 0.2,
        life: 1.0,
        decay: 0.02 + Math.random() * 0.02,
        size: 1 + Math.random() * 2,
        color: color || 'rgba(150, 130, 100,',
    });
}

/**
 * Update all particles (call each tick)
 */
function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        
        if (p.life <= 0) {
            particles.splice(i, 1);
        }
    }
}

/**
 * Draw all particles
 */
function drawParticles() {
    for (const p of particles) {
        const px = p.x * CELL_SIZE * game.zoom + game.cameraX;
        const py = p.y * CELL_SIZE * game.zoom + game.cameraY;
        
        ctx.globalAlpha = p.life * 0.5;
        ctx.fillStyle = p.color + p.life + ')';
        ctx.beginPath();
        ctx.arc(px, py, p.size * game.zoom, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1.0;
}

/**
 * Spawn walking particles for an NPC (called from drawNPC)
 */
function spawnWalkingParticles(npc, zoom) {
    if (npc.state !== NPC_STATE.COMMUTING_TO_WORK && 
        npc.state !== NPC_STATE.COMMUTING_HOME) {
        return;
    }
    
    // Spawn particle every few frames for walking NPCs
    if (!npc._particleTimer) npc._particleTimer = 0;
    npc._particleTimer++;
    
    if (npc._particleTimer % 3 === 0 && Math.random() < 0.3) {
        const cs = CELL_SIZE * zoom;
        const px = npc.x * cs + game.cameraX;
        const py = npc.y * cs + game.cameraY;
        createWalkingParticle(npc.x, npc.y, npc.color);
    }
}

// ============================================
// Part 3: Spatial Partitioning for Performance
// ============================================

/**
 * Spatial grid for efficient NPC queries
 * Divides the world into cells for O(1) neighbor lookups
 */
const SPATIAL_CELL_SIZE = 5; // Tiles per cell

// Compute grid dimensions lazily (GRID_W/GRID_H may not exist at module load time)
function _spatialCols() { return Math.ceil(GRID_W / SPATIAL_CELL_SIZE); }
function _spatialRows() { return Math.ceil(GRID_H / SPATIAL_CELL_SIZE); }

let spatialGrid = [];

/**
 * Initialize the spatial partitioning grid
 */
function initSpatialGrid() {
    spatialGrid = Array.from({length: _spatialRows()}, () => 
        Array.from({length: _spatialCols()}, () => [])
    );
}

/**
 * Clear and rebuild the spatial grid (call when NPCs move significantly)
 */
function rebuildSpatialGrid(peopleArr) {
    const people = peopleArr || game.people;
    
    // Clear grid
    for (let y = 0; y < _spatialRows(); y++) {
        for (let x = 0; x < _spatialCols(); x++) {
            spatialGrid[y][x].length = 0;
        }
    }
    
    // Insert NPCs into grid cells
    for (const npc of people) {
        if (npc.homeX >= 0 && npc.homeY >= 0) {
            const cx = Math.floor(npc.homeX / SPATIAL_CELL_SIZE);
            const cy = Math.floor(npc.homeY / SPATIAL_CELL_SIZE);
            if (cx >= 0 && cx < _spatialCols() && cy >= 0 && cy < _spatialRows()) {
                spatialGrid[cy][cx].push(npc);
            }
        }
    }
}

/**
 * Find NPCs within a radius of a position using spatial grid
 * Much faster than O(n) brute force for large populations
 */
function findNPCsNearby(targetX, targetY, radius, peopleArr) {
    const people = peopleArr || game.people;
    
    // For small populations, just do brute force (overhead not worth it)
    if (people.length < 50) {
        return people.filter(npc => {
            const dx = npc.homeX - targetX;
            const dy = npc.homeY - targetY;
            return Math.sqrt(dx * dx + dy * dy) <= radius;
        });
    }
    
    // Use spatial grid for larger populations
    const cellRadius = Math.ceil(radius / SPATIAL_CELL_SIZE);
    const startCX = Math.max(0, Math.floor(targetX / SPATIAL_CELL_SIZE) - cellRadius);
    const endCX = Math.min(_spatialCols() - 1, Math.floor(targetX / SPATIAL_CELL_SIZE) + cellRadius);
    const startCY = Math.max(0, Math.floor(targetY / SPATIAL_CELL_SIZE) - cellRadius);
    const endCY = Math.min(_spatialRows() - 1, Math.floor(targetY / SPATIAL_CELL_SIZE) + cellRadius);
    
    const results = [];
    const radiusSq = radius * radius;
    
    for (let cy = startCY; cy <= endCY; cy++) {
        for (let cx = startCX; cx <= endCX; cx++) {
            const cell = spatialGrid[cy][cx];
            for (const npc of cell) {
                const dx = npc.homeX - targetX;
                const dy = npc.homeY - targetY;
                if (dx * dx + dy * dy <= radiusSq) {
                    results.push(npc);
                }
            }
        }
    }
    
    return results;
}

/**
 * Find nearest residential building with space near a position
 * Uses spatial partitioning for efficiency
 */
function findAvailableHomeOptimized(prefX, prefY, radius) {
    radius = radius || 20;
    
    // Use brute force for small cities, spatial for large
    if (game.people.length < 100) {
        return findAvailableHome(prefX, prefY);
    }
    
    let best = null;
    let bestDist = Infinity;
    
    const radiusSq = radius * radius;
    const startCX = Math.max(0, Math.floor(prefX / SPATIAL_CELL_SIZE) - Math.ceil(radius / SPATIAL_CELL_SIZE));
    const endCX = Math.min(_spatialCols() - 1, Math.floor(prefX / SPATIAL_CELL_SIZE) + Math.ceil(radius / SPATIAL_CELL_SIZE));
    const startCY = Math.max(0, Math.floor(prefY / SPATIAL_CELL_SIZE) - Math.ceil(radius / SPATIAL_CELL_SIZE));
    const endCY = Math.min(_spatialRows() - 1, Math.floor(prefY / SPATIAL_CELL_SIZE) + Math.ceil(radius / SPATIAL_CELL_SIZE));
    
    for (let cy = startCY; cy <= endCY; cy++) {
        for (let cx = startCX; cx <= endCX; cx++) {
            const cell = spatialGrid[cy][cx];
            for (const npc of cell) {
                // Check if this NPC lives in a residential building with space
                if (npc.homeX >= 0 && npc.homeY >= 0) {
                    const b = game.buildings[npc.homeY][npc.homeX];
                    if (b && game.grid[npc.homeY][npc.homeX] === TILE.ZONE_RESIDENTIAL &&
                        b.residents.length < b.maxResidents) {
                        
                        const dx = npc.homeX - prefX;
                        const dy = npc.homeY - prefY;
                        const distSq = dx * dx + dy * dy;
                        
                        if (distSq < bestDist) {
                            bestDist = distSq;
                            best = { x: npc.homeX, y: npc.homeY, building: b };
                        }
                    }
                }
            }
        }
    }
    
    return best;
}

/**
 * Main update function that integrates all Milestone 7 features
 */
function updateNPCBehaviorM7(peopleArr) {
    const people = peopleArr || game.people;
    
    // Rebuild spatial grid every 10 ticks for moving NPCs
    if (!game.spatialUpdateTick) game.spatialUpdateTick = 0;
    game.spatialUpdateTick++;
    if (game.spatialUpdateTick % 10 === 0) {
        rebuildSpatialGrid(people);
    }
    
    // Update stats (energy, happiness, stress, productivity)
    updateNPCStats(people);
    
    // Process commuting NPCs first so they can reach destinations and transition states
    for (const npc of people) {
        if (npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.COMMUTING_HOME) {
            updateNPCCommute(npc);
        }
    }
    
    // Then schedule new commutes based on updated states
    scheduleCommutes();
    
    // Handle unemployed NPCs (job search / emigration)
    handleUnemployedNPCs(people);
    
    // Handle unhappy workers quitting
    handleUnhappyWorkers(people);
    
    // Handle energy-based state transitions
    handleEnergyStates(people);
    
    // Process aging, retirement, births
    processNPCAging(people);
    
    // Update particles
    updateParticles();
    
    // Update traffic (cars on roads) — only if traffic module is loaded
    if (typeof updateTrafficSystem === 'function') {
        updateTrafficSystem(people);
    }
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.particles = particles;
    window.MAX_PARTICLES = MAX_PARTICLES;
    window.createWalkingParticle = createWalkingParticle;
    window.updateParticles = updateParticles;
    window.drawParticles = drawParticles;
    window.spawnWalkingParticles = spawnWalkingParticles;
    window.initSpatialGrid = initSpatialGrid;
    window.rebuildSpatialGrid = rebuildSpatialGrid;
    window.findNPCsNearby = findNPCsNearby;
    window.findAvailableHomeOptimized = findAvailableHomeOptimized;
    window.updateNPCBehaviorM7 = updateNPCBehaviorM7;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        particles, MAX_PARTICLES, createWalkingParticle, updateParticles, drawParticles,
        spawnWalkingParticles, initSpatialGrid, rebuildSpatialGrid, findNPCsNearby,
        findAvailableHomeOptimized, updateNPCBehaviorM7,
        processNPCAging, handleRetirements, handleNPCDeaths, processBirths,
    };
}
