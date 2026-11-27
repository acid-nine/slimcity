// ============================================
// NPC System - Milestone 11: Healthcare System
// ============================================

const HEALTH_STATE = {
    HEALTHY: 'healthy',
    SICK: 'sick',
    RECOVERING: 'recovering',
    QUARANTINED: 'quarantined',
};

/**
 * Calculate health/hospitality effect at a position.
 * Nearby hospitals improve NPC health and happiness.
 */
function getHospitalEffect(x, y, game) {
    let effect = 0;

    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                const b = game.buildings[ny][nx];
                if (game.grid[ny][nx] === TILE.HOSPITAL && b) {
                    // Each hospital level provides health coverage
                    effect += 0.12 * b.level;
                }
            }
        }
    }

    return Math.min(0.7, effect); // Cap at 70% health improvement
}

/**
 * Calculate disease spread probability for a tile.
 * Higher with: population density, pollution, low hospital coverage.
 */
function getDiseaseProbability(x, y, game) {
    let prob = 0.00002; // Base disease chance

    const tileType = game.grid[y] && game.grid[y][x];
    if (tileType === TILE.ZONE_RESIDENTIAL) prob += 0.00005;
    else if (tileType === TILE.ZONE_COMMERCIAL) prob += 0.00003;

    // Population density increases spread
    const b = game.buildings[y] && game.buildings[y][x];
    const localPop = (b && b.population) ? b.population : 0;
    prob += Math.min(0.0002, localPop * 0.000005);

    // Pollution increases disease risk
    const pollution = getLocalPollution(x, y, game);
    prob += pollution * 0.00001;

    // Hospital coverage reduces disease
    const hospitalEffect = getHospitalEffect(x, y, game);
    prob *= (1 - hospitalEffect);

    return Math.max(0.000005, prob);
}

/**
 * Process disease spread across the city.
 * Returns array of new infections this tick.
 */
function processDiseaseSpread(game) {
    const infections = [];

    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.EMPTY) continue;

            const prob = getDiseaseProbability(x, y, game);
            if (Math.random() < prob) {
                // Check if any NPC in this building gets sick
                const b = game.buildings[y][x];
                if (!b || !b.population || b.population <= 0) continue;

                // Find NPCs living at this location who are not yet sick
                const affectedNPCs = (game.people || [])
                    .filter(npc => npc.state !== NPC_STATE.RETIRED &&
                        npc.homeX === x && npc.homeY === y &&
                        npc.healthState !== HEALTH_STATE.SICK);

                for (const npc of affectedNPCs) {
                    npc.health = 50; // Start at 50% health
                    npc.healthState = HEALTH_STATE.SICK;
                    infections.push({ npcId: npc.id, x, y });
                }
            }
        }
    }

    return infections;
}

/**
 * Update NPC health each tick.
 * Hospitals heal NPCs over time.
 */
function updateHealth(game) {
    if (!game.people) return;

    for (const npc of game.people) {
        if (typeof npc.health === 'undefined') continue;
        if (npc.state === NPC_STATE.RETIRED) continue;

        // Check for nearby hospital
        const hospitalEffect = getHospitalEffect(npc.homeX, npc.homeY, game);

        // Natural recovery or deterioration
        if (hospitalEffect > 0) {
            // Hospital nearby: recover faster
            npc.health = Math.min(100, npc.health + hospitalEffect * 0.5);
            if (npc.health >= 90) {
                npc.healthState = HEALTH_STATE.HEALTHY;
            }
        } else {
            // No hospital: slow recovery
            npc.health = Math.min(100, npc.health + 0.05);
        }

        // Pollution damages health
        const pollution = getLocalPollution(npc.homeX, npc.homeY, game);
        if (pollution > 0.5) {
            npc.health -= (pollution - 0.5) * 0.1;
        }

        // Death from very low health
        if (npc.health <= 0 && Math.random() < 0.001) {
            npc.alive = false;
            onNPCDiedFromIllness(npc, game);
        }
    }
}

/**
 * Get city health statistics.
 */
function getHealthStats(game) {
    let sickCount = 0, healthyCount = 0, recoveringCount = 0;
    let avgHealth = 0, healthTotal = 0, healthN = 0;

    if (game.people) {
        for (const npc of game.people) {
            if (typeof npc.health === 'undefined') continue;
            healthTotal += npc.health || 0;
            healthN++;

            if (npc.healthState === HEALTH_STATE.SICK) sickCount++;
            else if (npc.healthState === HEALTH_STATE.RECOVERING) recoveringCount++;
            else if (npc.health >= 80) healthyCount++;
        }
    }

    const hospitalCount = countBuildingsOfType(TILE.HOSPITAL, game);

    return {
        hospitals: hospitalCount,
        sick: sickCount,
        healthy: healthyCount,
        recovering: recoveringCount,
        avgHealth: healthN > 0 ? (healthTotal / healthN).toFixed(1) : 100,
    };
}

/**
 * Count buildings of a specific type.
 */
function countBuildingsOfType(tileType, game) {
    let count = 0;
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === tileType) count++;
        }
    }
    return count;
}

/**
 * Quarantine a building to prevent disease spread.
 */
function quarantineBuilding(x, y, game) {
    const b = game.buildings[y] && game.buildings[y][x];
    if (!b) return false;

    // Find NPCs in this building
    if (game.people) {
        for (const npc of game.people) {
            if (npc.homeX === x && npc.homeY === y && npc.healthState === HEALTH_STATE.SICK) {
                npc.healthState = HEALTH_STATE.QUARANTINED;
            }
        }
    }

    onBuildingQuarantined(x, y, game);
    return true;
}

// Callbacks
function onNPCDiedFromIllness(npc, game) {
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Health] NPC ${npc.name} died from illness.`);
    }
}

function onBuildingQuarantined(x, y, game) {
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Health] Building at (${x},${y}) quarantined.`);
    }
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.HEALTH_STATE = HEALTH_STATE;
    window.getHospitalEffect = getHospitalEffect;
    window.getDiseaseProbability = getDiseaseProbability;
    window.processDiseaseSpread = processDiseaseSpread;
    window.updateHealth = updateHealth;
    window.getHealthStats = getHealthStats;
    window.quarantineBuilding = quarantineBuilding;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        HEALTH_STATE,
        getHospitalEffect, getDiseaseProbability,
        processDiseaseSpread, updateHealth, getHealthStats, quarantineBuilding,
        onNPCDiedFromIllness, onBuildingQuarantined,
    };
}
