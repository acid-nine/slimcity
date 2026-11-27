// ============================================
// NPC System - Milestone 2: Home & Job Assignment
// ============================================

/**
 * Assign capacity tracking to a building when it first develops
 */
function initBuildingCapacity(bx, by) {
    const tile = game.grid[by][bx];
    const b = game.buildings[by][bx];
    
    if (!b) return;
    
    // Initialize capacity based on building type and level
    if (tile >= TILE.ZONE_RESIDENTIAL && tile <= TILE.ZONE_INDUSTRIAL) {
        b.residents = [];      // Array of NPC IDs living here
        b.workers = [];        // Array of NPC IDs working here (commercial/industrial)
        
        if (tile === TILE.ZONE_RESIDENTIAL) {
            b.maxResidents = b.level * 10;
            b.maxWorkers = 0;
        } else if (tile === TILE.ZONE_COMMERCIAL) {
            b.maxResidents = 0;
            b.maxWorkers = b.level * 8;
        } else if (tile === TILE.ZONE_INDUSTRIAL) {
            b.maxResidents = 0;
            b.maxWorkers = b.level * 10;
        }
    }
}

/**
 * Called when a building's level changes
 */
function updateBuildingCapacity(bx, by) {
    const b = game.buildings[by][bx];
    if (!b || !b.residents && !b.workers) return; // Not a zone building
    
    const tile = game.grid[by][bx];
    
    if (tile === TILE.ZONE_RESIDENTIAL) {
        b.maxResidents = b.level * 10;
    } else if (tile === TILE.ZONE_COMMERCIAL) {
        b.maxWorkers = b.level * 8;
    } else if (tile === TILE.ZONE_INDUSTRIAL) {
        b.maxWorkers = b.level * 10;
    }
}

/**
 * Find a residential building with available space
 * Prefers buildings closer to a given position
 */
function findAvailableHome(prefX, prefY) {
    let best = null;
    let bestDist = Infinity;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            const tile = game.grid[y][x];
            if (tile === TILE.ZONE_RESIDENTIAL && game.buildings[y][x]) {
                const b = game.buildings[y][x];
                if (b.residents.length < b.maxResidents) {
                    const dist = prefX !== undefined ? 
                        Math.abs(x - prefX) + Math.abs(y - prefY) : 0;
                    if (!best || dist < bestDist) {
                        bestDist = dist;
                        best = { x, y, building: b };
                    }
                }
            }
        }
    }
    return best;
}

/**
 * Find a commercial or industrial building with available job slots
 * Prefers buildings closer to a given position
 */
function findAvailableJob(prefX, prefY) {
    let best = null;
    let bestDist = Infinity;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            const tile = game.grid[y][x];
            if ((tile === TILE.ZONE_COMMERCIAL || tile === TILE.ZONE_INDUSTRIAL) && game.buildings[y][x]) {
                const b = game.buildings[y][x];
                if (b.workers.length < b.maxWorkers) {
                    const dist = prefX !== undefined ? 
                        Math.abs(x - prefX) + Math.abs(y - prefY) : 0;
                    if (!best || dist < bestDist) {
                        bestDist = dist;
                        best = { x, y, building: b, tileType: tile };
                    }
                }
            }
        }
    }
    return best;
}

/**
 * Assign an NPC to live in a residential building
 */
function assignResident(npcId, bx, by) {
    const tile = game.grid[by][bx];
    if (tile !== TILE.ZONE_RESIDENTIAL || !game.buildings[by][bx]) return false;
    
    const b = game.buildings[by][bx];
    if (b.residents.length >= b.maxResidents) return false;
    
    b.residents.push(npcId);
    
    // Set NPC's home and position
    const npc = findNPCById(npcId);
    if (npc) {
        npc.homeX = bx;
        npc.homeY = by;
        npc.x = bx + 0.5;
        npc.y = by + 0.5;
    }
    
    return true;
}

/**
 * Assign an NPC to work at a commercial/industrial building
 */
function assignWorker(npcId, bx, by) {
    const tile = game.grid[by][bx];
    if ((tile !== TILE.ZONE_COMMERCIAL && tile !== TILE.ZONE_INDUSTRIAL) || !game.buildings[by][bx]) return false;
    
    const b = game.buildings[by][bx];
    if (b.workers.length >= b.maxWorkers) return false;
    
    b.workers.push(npcId);
    
    // Set NPC's work location
    const npc = findNPCById(npcId);
    if (npc) {
        npc.workX = bx;
        npc.workY = by;
        npc.jobType = tile === TILE.ZONE_COMMERCIAL ? 'commercial' : 'industrial';
        npc.employed = true;
        
        // Calculate salary based on job type and level
        const baseSalary = tile === TILE.ZONE_COMMERCIAL ? 2000 : 1800;
        const levelBonus = game.buildings[by][bx].level * 400;
        npc.salary = Math.round((baseSalary + levelBonus) * npc.salaryMult);
    }
    
    return true;
}

/**
 * Remove an NPC from a building (unassign)
 */
function unassignFromBuilding(npcId, bx, by) {
    const b = game.buildings[by][bx];
    if (!b) return;
    
    // Remove from residents
    const resIdx = b.residents.indexOf(npcId);
    if (resIdx !== -1) {
        b.residents.splice(resIdx, 1);
        const npc = findNPCById(npcId);
        if (npc) {
            npc.homeX = -1;
            npc.homeY = -1;
            npc.state = NPC_STATE.UNEMPLOYED;
        }
    }
    
    // Remove from workers
    const wrkIdx = b.workers.indexOf(npcId);
    if (wrkIdx !== -1) {
        b.workers.splice(wrkIdx, 1);
        const npc = findNPCById(npcId);
        if (npc) {
            npc.workX = -1;
            npc.workY = -1;
            npc.employed = false;
        }
    }
}

/**
 * Find an NPC by ID across all buildings
 */
function findNPCById(npcId) {
    for (const npc of game.people) {
        if (npc.id === npcId) return npc;
    }
    return null;
}

/**
 * Handle a zone developing into a building:
 * 1. Initialize capacity tracking
 * 2. Assign residents (for residential) or workers (for commercial/industrial)
 */
function onZoneDeveloped(bx, by) {
    initBuildingCapacity(bx, by);
    
    const tile = game.grid[by][bx];
    const b = game.buildings[by][bx];
    
    if (tile === TILE.ZONE_RESIDENTIAL) {
        // Assign residents based on building level
        const newResidents = Math.min(b.level * 3, b.maxResidents);
        
        // First, try to place existing unemployed/homeless NPCs into this home
        let placed = 0;
        const toRemove = [];
        for (const npc of game.people) {
            if (placed >= newResidents) break;
            if (!npc.employed && npc.homeX < 0 && npc.homeY < 0) {
                // This NPC has no home - assign them here
                assignResident(npc.id, bx, by);
                placed++;
            }
        }
        
        // Then create new NPCs for any remaining slots
        for (let i = placed; i < newResidents; i++) {
            if (b.residents.length >= b.maxResidents) break;
            
            const npc = createNPC({
                homeX: bx,
                homeY: by,
                employed: false,
            });
            assignResident(npc.id, bx, by);
            game.people.push(npc);
        }
        
        // Try to find jobs for unemployed residents
        for (const npcId of b.residents) {
            const npc = findNPCById(npcId);
            if (!npc || npc.employed) continue;
            
            const job = findAvailableJob(bx, by);
            if (job) {
                assignWorker(npcId, job.x, job.y);
                npc.state = NPC_STATE.IDLE;
                npc.commuteTimer = 0; // Start commuting immediately
            }
        }
        
    } else if (tile === TILE.ZONE_COMMERCIAL || tile === TILE.ZONE_INDUSTRIAL) {
        // Assign workers based on building level
        const newWorkers = Math.min(b.level * 3, b.maxWorkers);
        for (let i = 0; i < newWorkers; i++) {
            if (b.workers.length >= b.maxWorkers) break;
            
            // Find an unemployed nearby NPC, or create a new one
            let npc = null;
            const searchRadius = 15;
            for (let dy = -searchRadius; dy <= searchRadius && !npc; dy++) {
                for (let dx = -searchRadius; dx <= searchRadius && !npc; dx++) {
                    for (const candidate of game.people) {
                        if (!candidate.employed && 
                            candidate.homeX >= 0 && 
                            Math.abs(candidate.homeX - (bx + dx)) + Math.abs(candidate.homeY - (by + dy)) <= Math.abs(dx) + Math.abs(dy)) {
                            npc = candidate;
                            break;
                        }
                    }
                }
            }
            
            if (!npc) {
                npc = createNPC({
                    employed: false,
                });
                game.people.push(npc);
            }
            
            assignWorker(npc.id, bx, by);
            npc.state = NPC_STATE.IDLE;
            npc.commuteTimer = 0; // Start commuting immediately
        }
    }
}

/**
 * Handle a building being upgraded (level increase)
 */
function onBuildingUpgraded(bx, by) {
    updateBuildingCapacity(bx, by);
    const b = game.buildings[by][bx];
    const tile = game.grid[by][bx];
    
    if (tile === TILE.ZONE_RESIDENTIAL) {
        // New housing space - try to attract unemployed NPCs
        const extraSpace = b.maxResidents - b.residents.length;
        for (let i = 0; i < Math.min(extraSpace, 3); i++) {
            const unemployed = game.people.filter(n => !n.employed);
            if (unemployed.length === 0) break;
            
            const npc = unemployed[Math.floor(Math.random() * unemployed.length)];
            // Chance to move in based on happiness
            if (npc.happiness > 30 || Math.random() < 0.3) {
                assignResident(npc.id, bx, by);
                npc.state = NPC_STATE.IDLE;
            }
        }
    } else if (tile === TILE.ZONE_COMMERCIAL || tile === TILE.ZONE_INDUSTRIAL) {
        // New job slots - try to employ unemployed nearby NPCs
        const extraJobs = b.maxWorkers - b.workers.length;
        for (let i = 0; i < Math.min(extraJobs, 3); i++) {
            const unemployed = game.people.filter(n => !n.employed);
            if (unemployed.length === 0) break;
            
            const npc = unemployed[Math.floor(Math.random() * unemployed.length)];
            assignWorker(npc.id, bx, by);
            npc.state = NPC_STATE.IDLE;
        }
    }
}

/**
 * Handle a building being bulldozed - remove all assigned NPCs
 */
function onBuildingDestroyed(bx, by) {
    const b = game.buildings[by][bx];
    if (!b) return;
    
    // Remove all residents and workers from this building
    const allIds = [...b.residents, ...b.workers];
    
    for (const npcId of allIds) {
        unassignFromBuilding(npcId, bx, by);
    }
    
    // Clean up the building data
    b.residents = [];
    b.workers = [];
    b.maxResidents = 0;
    b.maxWorkers = 0;
}

/**
 * Spawn an initial population of citizens at game start
 * Creates NPCs and assigns them to any existing residential buildings
 */
function spawnInitialPopulation(count) {
    count = count || 20;
    
    // Find all residential buildings
    const homes = [];
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            const b = game.buildings[y][x];
            if (b && game.grid[y][x] === TILE.ZONE_RESIDENTIAL && b.maxResidents > 0) {
                homes.push({ x, y, b });
            }
        }
    }
    
    // If there are existing buildings, spawn NPCs at those locations
    if (homes.length > 0) {
        for (let i = 0; i < count; i++) {
            const home = homes[Math.floor(Math.random() * homes.length)];
            const npc = createNPC({
                homeX: home.x,
                homeY: home.y,
                employed: false,
            });
            assignResident(npc.id, home.x, home.y);
            game.people.push(npc);
        }
    } else {
        // No buildings yet - create "new arrivals" who need housing
        for (let i = 0; i < count; i++) {
            const npc = createNPC({
                employed: false,
            });
            // Leave homeless (homeX=-1, homeY=-1) so handleUnemployedNPCs 
            // will assign them to buildings when zones develop
            game.people.push(npc);
        }
    }
    
    return game.people.length;
}

/**
 * Initialize the NPC system for a new city
 * Call this once when the game starts
 */
function initNPCSystem(initialCount) {
    initialCount = initialCount || 15;
    
    // Spawn initial citizens
    spawnInitialPopulation(initialCount);
    
    return {
        total: game.people.length,
        message: `${game.people.length} citizens arrived in your city!`,
    };
}

// Save reference before npc-building-growth.js overwrites onBuildingUpgraded
if (typeof window !== 'undefined') {
    window._assignUpgrade = onBuildingUpgraded;
}
