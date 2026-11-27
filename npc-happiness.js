// ============================================
// NPC System - Milestone 13: Happiness & Morale
// ============================================

/**
 * Calculate base happiness for an NPC.
 * Factors: job satisfaction, commute time, nearby services, pollution, crime.
 */
function calculateNPCMorale(npc, game) {
    let morale = 50; // Base morale

    // Job satisfaction
    if (npc.jobType) {
        if (npc.workX !== undefined && npc.workY !== undefined) {
            // Check if workplace has good services nearby
            const workTile = game.grid[npc.workY] && game.grid[npc.workY][npc.workX];
            if (workTile === TILE.ZONE_COMMERCIAL) morale += 5;
        }
    } else {
        // Unemployed — lower morale
        if (npc.state !== NPC_STATE.RETIRED && npc.state !== NPC_STATE.IDLE) {
            morale -= 20;
        }
    }

    // Commute time penalty
    if (npc.commuteTime !== undefined && npc.commuteTime > 10) {
        morale -= Math.min(30, (npc.commuteTime - 10) * 2);
    }

    // Nearby services bonus
    const nearbyServices = countNearbyServices(npc.homeX, npc.homeY, game);
    morale += nearbyServices * 3;

    // Pollution penalty
    const pollution = getLocalPollutionForMorale(npc.homeX, npc.homeY, game);
    morale -= pollution * 2;

    // Crime penalty (check for nearby police station)
    const police = countNearbyTiles(npc.homeX, npc.homeY, TILE.POLICE_STATION, game);
    if (police === 0) morale -= 5;

    // Park bonus
    const parks = countNearbyTiles(npc.homeX, npc.homeY, TILE.PARK, game);
    morale += parks * 4;

    // Happiness from health
    if (typeof npc.health !== 'undefined') {
        morale += (npc.health - 50) * 0.2;
    }

    return Math.max(0, Math.min(100, Math.round(morale)));
}

/**
 * Count nearby services for a building/NPC position.
 */
function countNearbyServices(x, y, game) {
    let count = 0;
    const serviceTiles = [TILE.PARK, TILE.HOSPITAL, TILE.SCHOOL, TILE.STADIUM];

    for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (serviceTiles.includes(game.grid[ny][nx])) count++;
            }
        }
    }
    return count;
}

/**
 * Get local pollution for morale calculation.
 */
function getLocalPollutionForMorale(x, y, game) {
    return getLocalPollution(x, y, game);
}

/**
 * Get city-wide average happiness.
 */
function getCityHappiness(game) {
    if (!game.people || game.people.length === 0) return 50;

    let totalMorale = 0, count = 0;
    for (const npc of game.people) {
        if (npc.state === NPC_STATE.RETIRED) continue;
        const morale = calculateNPCMorale(npc, game);
        totalMorale += morale;
        count++;
    }

    return count > 0 ? Math.round(totalMorale / count) : 50;
}

/**
 * Get happiness distribution for UI.
 */
function getHappinessDistribution(game) {
    const happy = { veryHappy: 0, happy: 0, neutral: 0, unhappy: 0, veryUnhappy: 0 };

    if (!game.people) return happy;

    for (const npc of game.people) {
        if (npc.state === NPC_STATE.RETIRED) continue;
        const morale = calculateNPCMorale(npc, game);

        if (morale >= 80) happy.veryHappy++;
        else if (morale >= 60) happy.happy++;
        else if (morale >= 40) happy.neutral++;
        else if (morale >= 20) happy.unhappy++;
        else happy.veryUnhappy++;
    }

    return happy;
}

/**
 * Calculate building happiness bonus based on nearby services.
 */
function getBuildingHappinessBonus(x, y, game) {
    let bonus = 0;

    // Parks nearby
    bonus += countNearbyTiles(x, y, TILE.PARK, game) * 5;

    // Hospital nearby
    bonus += countNearbyTiles(x, y, TILE.HOSPITAL, game) * 3;

    // Stadium nearby
    bonus += countNearbyTiles(x, y, TILE.STADIUM, game) * 4;

    // Police station nearby
    bonus += countNearbyTiles(x, y, TILE.POLICE_STATION, game) * 2;

    // Fire station nearby
    bonus += countNearbyTiles(x, y, TILE.FIRE_STATION, game) * 1;

    // Industrial pollution penalty
    const pollution = getLocalPollutionForMorale(x, y, game);
    bonus -= Math.min(20, pollution * 3);

    return Math.max(-20, Math.min(30, bonus));
}

/**
 * Check if citizens are rioting (very low happiness).
 */
function checkRiotRisk(game) {
    const avgHappiness = getCityHappiness(game);

    if (avgHappiness < 20) {
        return {
            risk: 'critical',
            message: 'Citizens are rioting! Happiness critically low!',
            probability: 0.8,
        };
    } else if (avgHappiness < 35) {
        return {
            risk: 'high',
            message: 'Protests likely. Improve city services.',
            probability: 0.4,
        };
    } else if (avgHappiness < 50) {
        return {
            risk: 'medium',
            message: 'Some citizens are unhappy.',
            probability: 0.1,
        };
    }

    return {
        risk: 'low',
        message: 'City is peaceful.',
        probability: 0.01,
    };
}

/**
 * Get morale tips for the player.
 */
function getMoraleTips(game) {
    const tips = [];
    const avgHappiness = getCityHappiness(game);

    if (avgHappiness < 50) {
        tips.push('City happiness is low. Consider adding parks and services.');
    }

    // Check for unemployment
    let unemployed = 0, totalWorkers = 0;
    if (game.people) {
        for (const npc of game.people) {
            if (npc.state === NPC_STATE.RETIRED) continue;
            if (npc.state === NPC_STATE.UNEMPLOYED) unemployed++;
            totalWorkers++;
        }
    }

    if (unemployed > totalWorkers * 0.2) {
        tips.push(`High unemployment (${unemployed} NPCs). Build more commercial/industrial zones for jobs.`);
    }

    // Check pollution
    let industrialCount = 0, residentialCount = 0;
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.ZONE_INDUSTRIAL) industrialCount++;
            if (game.grid[y][x] === TILE.ZONE_RESIDENTIAL) residentialCount++;
        }
    }

    if (industrialCount > 0 && residentialCount > 0) {
        tips.push('Separate industrial zones from residential areas to reduce pollution.');
    }

    // Check service coverage
    const hospitalCount = countBuildingsOfType(TILE.HOSPITAL, game);
    if (hospitalCount === 0 && residentialCount > 5) {
        tips.push('Build a hospital to improve citizen health and happiness.');
    }

    return tips;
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

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.calculateNPCMorale = calculateNPCMorale;
    window.getCityHappiness = getCityHappiness;
    window.getHappinessDistribution = getHappinessDistribution;
    window.getBuildingHappinessBonus = getBuildingHappinessBonus;
    window.checkRiotRisk = checkRiotRisk;
    window.getMoraleTips = getMoraleTips;
    window.countNearbyServices = countNearbyServices;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        calculateNPCMorale, getCityHappiness, getHappinessDistribution,
        getBuildingHappinessBonus, checkRiotRisk, getMoraleTips, countNearbyServices,
    };
}
