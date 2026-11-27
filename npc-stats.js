// ============================================
// NPC System - Milestone 5: Stats & Behavior
// ============================================

/**
 * Calculate derived stats for an NPC based on current state
 */
function calculateNPCStats(npc) {
    // Productivity: 0.3 - 1.5 range, based on happiness + energy
    let baseProductivity = 0.5;
    
    // Happiness contributes up to 50% of productivity
    baseProductivity += (npc.happiness / 100) * 0.5;
    
    // Energy contributes up to 50% of productivity
    baseProductivity += (npc.energy / 100) * 0.5;
    
    // Personality modifier on productivity
    if (npc.personality === 'lazy') {
        baseProductivity *= 0.85;
    } else if (npc.personality === 'ambitious') {
        baseProductivity *= 1.15;
    }
    
    npc.productivity = Math.max(0.3, Math.min(1.5, baseProductivity));
    
    // Tax contribution: salary * productivity * tax rate (15%)
    npc.taxContribution = npc.salary ? Math.round(npc.salary * npc.productivity * 0.15) : 0;
    
    // Commute stress: 0-100, based on commute distance
    if (npc.homeX >= 0 && npc.workX >= 0 && npc.employed) {
        const commuteDist = manhattan(npc.homeX, npc.homeY, npc.workX, npc.workY);
        npc.commuteStress = Math.min(100, commuteDist * 5);
    } else {
        npc.commuteStress = 0;
    }
    
    // Satisfaction: weighted average of happiness, energy, and job security
    let jobSecurity = npc.employed ? 80 : 0; // Employed = high security
    if (!npc.employed && npc.unemployedDays > 10) {
        jobSecurity = Math.max(0, 80 - (npc.unemployedDays - 10) * 5);
    }
    npc.satisfaction = Math.round((npc.happiness * 0.5 + npc.energy * 0.3 + jobSecurity * 0.2));
    
    return npc;
}

/**
 * Update all NPC stats each tick
 */
function updateNPCStats(peopleArr) {
    const people = peopleArr || game.people;
    for (const npc of people) {
        // Track unemployed days
        if (!npc.employed || npc.state === NPC_STATE.UNEMPLOYED) {
            npc.unemployedDays = (npc.unemployedDays || 0) + 1;
        } else {
            npc.unemployedDays = 0;
        }
        
        // Energy depletion based on state
        if (npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.COMMUTING_HOME) {
            // Commuting costs energy faster than idle
            npc.energy = Math.max(0, npc.energy - 0.5);
        } else if (npc.state === NPC_STATE.WORKING) {
            // Working costs energy steadily
            npc.energy = Math.max(0, npc.energy - 1);
        } else if (npc.state === NPC_STATE.RESTING || npc.state === NPC_STATE.IDLE) {
            // Resting recovers energy
            npc.energy = Math.min(100, npc.energy + 3);
        }
        
        // Energy affects happiness
        if (npc.energy < 20 && npc.employed) {
            npc.happiness = Math.max(0, npc.happiness - 1);
        }
        
        // Happiness changes based on conditions
        if (npc.state === NPC_STATE.UNEMPLOYED) {
            // Unemployed NPCs lose happiness faster
            const decayRate = npc.personality === 'lazy' ? 2 : 
                              npc.personality === 'ambitious' ? 0.5 : 1;
            npc.happiness = Math.max(0, npc.happiness - decayRate);
            
            // Long-term unemployment increases stress dramatically
            if (npc.unemployedDays > 30) {
                npc.stress = Math.min(100, npc.stress + 2);
                npc.happiness = Math.max(0, npc.happiness - 1);
            }
        } else if (npc.employed && npc.state === NPC_STATE.WORKING) {
            // Working NPCs gain happiness from income
            if (npc.happiness < 60) {
                npc.happiness = Math.min(100, npc.happiness + 0.2);
            }
        }
        
        // Long commute stress affects happiness
        if (npc.employed && npc.commutePath && npc.commutePath.length > 15) {
            npc.stress = Math.min(100, npc.stress + 0.3);
            npc.happiness = Math.max(0, npc.happiness - 0.2);
        }
        
        // Personality affects stress recovery
        if (npc.state === NPC_STATE.RESTING && npc.stress > 0) {
            const stressRelief = npc.personality === 'lazy' ? 3 : 
                                 npc.personality === 'ambitious' ? 1 : 2;
            npc.stress = Math.max(0, npc.stress - stressRelief);
        }
        
        // Update mood based on happiness
        if (npc.happiness >= 70) npc.mood = 'happy';
        else if (npc.happiness >= 40) npc.mood = 'neutral';
        else if (npc.happiness >= 20) npc.mood = 'unhappy';
        else npc.mood = 'angry';
        
        // Calculate derived stats
        calculateNPCStats(npc);
    }
}

/**
 * Handle unemployed NPCs seeking work or emigrating
 */
function handleUnemployedNPCs(peopleArr) {
    const people = peopleArr || game.people;
    for (const npc of people) {
        if (!npc.employed || npc.state === NPC_STATE.UNEMPLOYED) {
            // Homeless NPCs find housing first
            if (npc.homeX < 0 && npc.homeY < 0) {
                const home = findAvailableHome(Math.floor(GRID_W / 2), Math.floor(GRID_H / 2));
                if (home) {
                    assignResident(npc.id, home.x, home.y);
                    continue; // Re-process next tick for job assignment
                }
                // No housing available yet - they'll wait
                continue;
            }
            
            // Try to find a job - search city-wide for unemployed NPCs
            let job = null;
            if (npc.homeX >= 0 && npc.homeY >= 0) {
                // First try near home
                job = findAvailableJob(npc.homeX, npc.homeY);
            }
            if (!job) {
                // Fall back to city-wide search
                job = findAvailableJob();
            }
            if (job) {
                assignWorker(npc.id, job.x, job.y);
                npc.state = NPC_STATE.IDLE;
                npc.employed = true;
                npc.commuteTimer = 0; // Start commuting immediately
                npc.employedSince = Date.now();
                continue;
            }
            
            // Emigration: leave if unemployed too long
            const emigrateThreshold = npc.personality === 'lazy' ? 60 :
                                       npc.personality === 'ambitious' ? 90 : 45;
            
            if (npc.unemployedDays > emigrateThreshold && Math.random() < 0.01) {
                // Remove from any building assignments
                for (let y = 0; y < GRID_H; y++) {
                    for (let x = 0; x < GRID_W; x++) {
                        const b = game.buildings[y][x];
                        if (b) {
                            unassignFromBuilding(npc.id, x, y);
                        }
                    }
                }
                
                // Remove from game
                const idx = game.people.indexOf(npc);
                if (idx !== -1) {
                    game.people.splice(idx, 1);
                }
            }
        }
    }
}

/**
 * Handle working NPCs who quit due to unhappiness
 */
function handleUnhappyWorkers(peopleArr) {
    const people = peopleArr || game.people;
    for (const npc of people) {
        if (!npc.employed) continue;
        
        // Very unhappy workers may quit
        if (npc.happiness < 15 && Math.random() < 0.001) {
            // Leave current job
            for (let y = 0; y < GRID_H; y++) {
                for (let x = 0; x < GRID_W; x++) {
                    const b = game.buildings[y][x];
                    if (b && b.workers && b.workers.includes(npc.id)) {
                        unassignFromBuilding(npc.id, x, y);
                        break;
                    }
                }
            }
            
            npc.employed = false;
            npc.state = NPC_STATE.UNEMPLOYED;
            npc.workX = -1;
            npc.workY = -1;
            npc.commutePath = [];
            npc.currentWaypoint = 0;
        }
    }
}

/**
 * Handle energy-based state transitions
 * Low energy workers slow down and eventually go home
 */
function handleEnergyStates(peopleArr) {
    const people = peopleArr || game.people;
    for (const npc of people) {
        if (npc.state === NPC_STATE.WORKING && npc.energy < 15) {
            // Go home to rest
            npc.state = NPC_STATE.COMMUTING_HOME;
        }
        
        // If commuting and energy is critically low, stop
        if ((npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.COMMUTING_HOME) 
            && npc.energy < 5) {
            npc.state = NPC_STATE.IDLE;
            npc.commutePath = [];
            npc.currentWaypoint = 0;
        }
    }
}

/**
 * Main update function for all NPC behavior - called each tick
 */
function updateNPCBehavior(peopleArr) {
    const people = peopleArr || game.people;
    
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
}

/**
 * Get summary stats for all NPCs in the city
 */
function getCityNPCStats(peopleArr) {
    const people = peopleArr || game.people;
    
    let total = people.length;
    let employed = 0;
    let unemployed = 0;
    let commuting = 0;
    let working = 0;
    let resting = 0;
    let totalHappiness = 0;
    let totalEnergy = 0;
    let totalProductivity = 0;
    let totalTax = 0;
    
    for (const npc of people) {
        totalHappiness += npc.happiness;
        totalEnergy += npc.energy;
        totalProductivity += npc.productivity || 0.5;
        totalTax += npc.taxContribution || 0;
        
        if (npc.employed) employed++;
        else unemployed++;
        
        if (npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.COMMUTING_HOME) commuting++;
        if (npc.state === NPC_STATE.WORKING) working++;
        if (npc.state === NPC_STATE.RESTING) resting++;
    }
    
    return {
        total,
        employed,
        unemployed,
        commuting,
        working,
        resting,
        avgHappiness: total > 0 ? Math.round(totalHappiness / total) : 0,
        avgEnergy: total > 0 ? Math.round(totalEnergy / total) : 0,
        avgProductivity: total > 0 ? (totalProductivity / total * 100).toFixed(1) : '0',
        totalTax,
        employmentRate: total > 0 ? ((employed / total) * 100).toFixed(0) : '0',
    };
}

/**
 * Get detailed info for a single NPC (for UI display)
 */
function getNPCInfo(npc) {
    if (!npc) return null;
    
    const commuteTiles = npc.commutePath ? npc.commutePath.length : 
        manhattan(npc.homeX, npc.homeY, npc.workX, npc.workY);
    const commuteMinutes = Math.round(commuteTiles / 3); // ~3 tiles per minute
    
    return {
        id: npc.id,
        name: npc.fullName || npc.name,
        age: npc.age,
        gender: npc.gender,
        personality: npc.personality,
        home: `${npc.homeX}, ${npc.homeY}`,
        work: npc.employed ? `${npc.workX}, ${npc.workY}` : 'N/A',
        jobType: npc.jobType || 'N/A',
        salary: npc.salary ? `$${npc.salary.toLocaleString()}/mo` : 'N/A',
        happiness: `${npc.happiness}%`,
        energy: `${npc.energy.toFixed(1)}%`,
        productivity: `${((npc.productivity || 0.5) * 100).toFixed(0)}%`,
        stress: `${npc.stress.toFixed(1)}%`,
        satisfaction: `${npc.satisfaction || 0}%`,
        commuteTiles,
        commuteTime: `${commuteMinutes} min`,
        daysAtJob: npc.daysAtJob || 0,
        totalCommutes: npc.totalCommutes,
        state: npc.state,
        mood: npc.mood,
        taxContribution: npc.taxContribution ? `$${npc.taxContribution.toLocaleString()}/mo` : 'N/A',
        employedSince: npc.employedSince ? new Date(npc.employedSince).toLocaleDateString() : 'N/A',
    };
}
