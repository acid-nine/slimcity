// ============================================
// NPC System - Milestone 10: Police System
// ============================================

const POLICE_STATE = {
    PATROLLING: 'patrolling',
    RESPONDING: 'responding',
    HANDLING: 'handling',
    RETURNING: 'returning',
};

/**
 * Create a police officer NPC that patrols and responds to crimes.
 */
function createPoliceOfficer(x, y, game) {
    const officer = {
        id: `officer_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        x, y,
        state: POLICE_STATE.PATROLLING,
        targetX: x,
        targetY: y,
        patrolRadius: 5,
        crimePrevention: 0.15, // Chance per tick to prevent crime in radius
        responseTime: 5, // Ticks to reach a crime scene
        ticksResponding: 0,
        activeCrime: null,
    };
    if (!game.policeOfficers) game.policeOfficers = [];
    game.policeOfficers.push(officer);
    return officer;
}

/**
 * Create a police station building (uses TILE.POLICE_STATION).
 */
function createPoliceStation(x, y, game) {
    if (!game.buildings[y][x]) {
        game.grid[y][x] = TILE.POLICE_STATION;
        game.buildings[y][x] = {
            level: 1,
            power: true,
            type: 'police_station',
            officers: [],
            maxOfficers: 3,
            coverageRadius: 8,
            crimeReduction: 0.2, // 20% base crime reduction
        };
    }
}

/**
 * Calculate crime probability for a tile.
 * Higher with: population density, nearby industry, low police presence.
 */
function getCrimeProbability(x, y, game) {
    let prob = 0.00005; // Base chance per tick per tile

    // Residential zones have some crime
    const tileType = game.grid[y] && game.grid[y][x];
    if (tileType === TILE.ZONE_COMMERCIAL) prob += 0.0004; // Most crime in commercial
    else if (tileType === TILE.ZONE_RESIDENTIAL) prob += 0.0001;
    else if (tileType === TILE.ZONE_INDUSTRIAL) prob += 0.00005;

    // Population density increases crime (based on this tile's building population)
    const b = game.buildings[y] && game.buildings[y][x];
    const localPop = (b && b.population) ? b.population : 0;
    prob += Math.min(0.0003, localPop * 0.00001);

    // Industrial pollution attracts crime
    const pollution = getLocalCrimePollution(x, y, game);
    prob += pollution * 0.00003;

    // Police reduction
    const policeEffect = getPoliceEffect(x, y, game);
    prob *= (1 - policeEffect);

    return Math.max(0.00001, prob);
}

/**
 * Get local pollution from industrial zones (for crime calculation).
 */
function getLocalCrimePollution(x, y, game) {
    let total = 0, count = 0;
    for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.ZONE_INDUSTRIAL) {
                    total += 1 / (Math.abs(dx) + Math.abs(dy) + 1);
                }
            }
        }
    }
    return total;
}

/**
 * Calculate police coverage effect at a position.
 */
function getPoliceEffect(x, y, game) {
    let effect = 0;

    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                const b = game.buildings[ny][nx];
                if (game.grid[ny][nx] === TILE.POLICE_STATION && b) {
                    // Coverage based on building level
                    effect += 0.15 * b.level; // Each level adds 15% coverage
                }
            }
        }
    }

    return Math.min(0.8, effect); // Cap at 80% crime reduction
}

/**
 * Process crime events across the city.
 * Returns array of crime events that occurred this tick.
 */
function processCrimes(game) {
    const crimes = [];

    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.EMPTY) continue;

            const prob = getCrimeProbability(x, y, game);
            if (Math.random() < prob) {
                // Crime occurs!
                const crimeEvent = {
                    id: `crime_${Date.now()}_${x}_${y}`,
                    x, y,
                    type: Math.random() < 0.6 ? 'theft' : 'vandalism',
                    severity: Math.floor(Math.random() * 3) + 1, // 1-3
                    tick: game.month * 12 + game.year * 144,
                    handled: false,
                };

                // Check for nearby officer to respond
                const officer = findNearestOfficer(x, y, game);
                if (officer) {
                    officer.state = POLICE_STATE.RESPONDING;
                    officer.targetX = x;
                    officer.targetY = y;
                    officer.ticksResponding = 0;
                    officer.activeCrime = crimeEvent;
                }

                crimes.push(crimeEvent);
            }
        }
    }

    return crimes;
}

/**
 * Find the nearest police officer to a position.
 */
function findNearestOfficer(x, y, game) {
    let nearest = null;
    let minDist = Infinity;

    if (!game.policeOfficers) return null;

    for (const officer of game.policeOfficers) {
        if (officer.state === POLICE_STATE.HANDLING) continue;

        const dist = Math.abs(officer.x - x) + Math.abs(officer.y - y);
        if (dist < minDist) {
            minDist = dist;
            nearest = officer;
        }
    }

    return nearest;
}

/**
 * Update all police officers each tick.
 */
function updatePolice(game) {
    if (!game.policeOfficers) return;

    for (const officer of game.policeOfficers) {
        // Patrol: prevent crime in radius
        if (officer.state === POLICE_STATE.PATROLLING) {
            // Random patrol movement within radius
            if (Math.random() < 0.1) {
                const angle = Math.random() * Math.PI * 2;
                officer.targetX = Math.max(0, Math.min(GRID_W - 1,
                    Math.round(officer.x + Math.cos(angle) * 2)));
                officer.targetY = Math.max(0, Math.min(GRID_H - 1,
                    Math.round(officer.y + Math.sin(angle) * 2)));
            }

            // Move toward target
            if (officer.x !== officer.targetX || officer.y !== officer.targetY) {
                const dx = Math.sign(officer.targetX - officer.x);
                const dy = Math.sign(officer.targetY - officer.y);
                if (Math.random() < 0.3) { // Slow movement
                    officer.x += dx;
                    officer.y += dy;
                }
            }

            // Crime prevention effect
            const preventionChance = officer.crimePrevention / 60; // Per tick
            for (let dy = -officer.patrolRadius; dy <= officer.patrolRadius; dy++) {
                for (let dx = -officer.patrolRadius; dx <= officer.patrolRadius; dx++) {
                    if (Math.abs(dx) + Math.abs(dy) > officer.patrolRadius) continue;
                    const nx = officer.x + dx, ny = officer.y + dy;
                    if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                        if (game.grid[ny][nx] !== TILE.EMPTY) {
                            // Crime prevented in this tile's radius
                            if (Math.random() < preventionChance) {
                                // Crime prevented (logged but not tracked individually)
                            }
                        }
                    }
                }
            }
        }

        // Responding: move toward crime scene
        if (officer.state === POLICE_STATE.RESPONDING) {
            officer.ticksResponding++;

            // Move toward target
            const dx = Math.sign(officer.targetX - officer.x);
            const dy = Math.sign(officer.targetY - officer.y);
            if (Math.random() < 0.5) {
                officer.x += dx;
                officer.y += dy;
            }

            // Arrived at crime scene
            if (officer.x === officer.targetX && officer.y === officer.targetY ||
                officer.ticksResponding >= officer.responseTime) {
                officer.state = POLICE_STATE.HANDLING;
                officer.handlingTicks = 0; // Reset tick counter for handling phase
                onCrimeResponded(officer.targetX, officer.targetY, game);
            }
        }

        // Handling: crime being resolved (tick-based, not setTimeout)
        if (officer.state === POLICE_STATE.HANDLING) {
            officer.handlingTicks = (officer.handlingTicks || 0) + 1;
            if (officer.handlingTicks >= 10) {
                handleCrime(officer.targetX, officer.targetY, game);
                officer.state = POLICE_STATE.RETURNING;
                officer.activeCrime = null;
            }
        }

        // Returning: go back to patrol area
        if (officer.state === POLICE_STATE.RETURNING) {
            officer.state = POLICE_STATE.PATROLLING;
        }
    }
}

/**
 * Handle a crime at a location.
 */
function handleCrime(x, y, game) {
    if (!game.crimeStats) game.crimeStats = { totalHandled: 0, totalUnresolved: 0 };

    game.crimeStats.totalHandled++;

    // Reduce crime rate temporarily (clean effect)
    if (!game.crimeCleanTicks) game.crimeCleanTicks = {};
    game.crimeCleanTicks[`${x},${y}`] = 120; // 10 minutes of reduced crime

    onCrimeHandled(x, y, game);
}

/**
 * Get city crime statistics.
 */
function getCrimeStats(game) {
    const policeEffect = {};
    let totalReduction = 0;
    let stationCount = 0;

    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.POLICE_STATION) {
                stationCount++;
                const effect = getPoliceEffect(x, y, game);
                totalReduction += effect;
            }
        }
    }

    return {
        policeStations: stationCount,
        officers: game.policeOfficers ? game.policeOfficers.length : 0,
        avgCoverage: stationCount > 0 ? (totalReduction / stationCount).toFixed(2) : 0,
        totalHandled: game.crimeStats ? game.crimeStats.totalHandled : 0,
        totalUnresolved: game.crimeStats ? game.crimeStats.totalUnresolved : 0,
    };
}

/**
 * Hire an officer at a police station.
 */
function hireOfficer(stationX, stationY, game) {
    const station = game.buildings[stationY][stationX];
    if (!station || game.grid[stationY][stationX] !== TILE.POLICE_STATION) return null;
    if (station.officers.length >= station.maxOfficers) return null;

    const officer = createPoliceOfficer(stationX, stationY, game);
    station.officers.push(officer);

    onOfficerHired(officer, game);
    return officer;
}

// Callbacks
function onCrimeResponded(x, y, game) {
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Police] Officer responding to crime at (${x},${y})!`);
    }
}

function onCrimeHandled(x, y, game) {
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Police] Crime handled at (${x},${y}).`);
    }
}

function onOfficerHired(officer, game) {
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Police] Officer ${officer.id} hired.`);
    }
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.POLICE_STATE = POLICE_STATE;
    window.createPoliceOfficer = createPoliceOfficer;
    window.createPoliceStation = createPoliceStation;
    window.getCrimeProbability = getCrimeProbability;
    window.getPoliceEffect = getPoliceEffect;
    window.processCrimes = processCrimes;
    window.updatePolice = updatePolice;
    window.hireOfficer = hireOfficer;
    window.getCrimeStats = getCrimeStats;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        POLICE_STATE,
        createPoliceOfficer, createPoliceStation,
        getCrimeProbability, getPoliceEffect,
        processCrimes, updatePolice, hireOfficer, getCrimeStats,
        onCrimeResponded, onCrimeHandled, onOfficerHired,
    };
}
