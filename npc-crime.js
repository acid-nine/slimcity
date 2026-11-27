// ============================================
// NPC System - Milestone 18: Crime & Safety
// ============================================

/**
 * Crime types and their base severity.
 */
const CRIME_TYPES = {
    THEFT: 'theft',
    VANDALISM: 'vandalism',
    BURGLARY: 'burglary',
    ASSAULT: 'assault',
    GANG_ACTIVITY: 'gang_activity',
};

/**
 * Crime severity multipliers (affects police response time).
 */
const CRIME_SEVERITY = {
    [CRIME_TYPES.THEFT]: 1,
    [CRIME_TYPES.VANDALISM]: 1.2,
    [CRIME_TYPES.BURGLARY]: 1.5,
    [CRIME_TYPES.ASSAULT]: 2,
    [CRIME_TYPES.GANG_ACTIVITY]: 2.5,
};

/**
 * Calculate crime risk at a location based on surrounding factors.
 */
function calculateCrimeRisk(x, y, game) {
    let risk = 0.02; // Base crime rate
    
    // Industrial areas have higher crime
    if (game.buildings[y][x] && game.buildings[y][x].type === 'industrial') {
        risk += 0.03;
    }
    
    // Commercial areas have moderate crime
    if (game.buildings[y][x] && game.buildings[y][x].type === 'commercial') {
        risk += 0.02;
    }
    
    // Poor lighting (no nearby parks) increases risk
    const nearbyParks = countNearbyTiles(x, y, TILE.PARK, game);
    if (nearbyParks === 0) {
        risk += 0.01;
    }
    
    // Population density increases crime opportunities
    const nearbyPeople = countNearbyNPCs(x, y, game);
    if (nearbyPeople > 5) {
        risk += 0.02;
    } else if (nearbyPeople > 2) {
        risk += 0.01;
    }
    
    // Police presence reduces crime
    const policeStations = countNearbyBuildingTypes(x, y, 'police_station', game);
    if (policeStations > 0) {
        risk *= Math.pow(0.5, policeStations);
    }
    
    return Math.min(0.5, risk);
}

/**
 * Helper: count nearby parks (adjacency).
 */
function countNearbyTiles(x, y, tileType, game) {
    let count = 0;
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === tileType) count++;
            }
        }
    }
    return count;
}

/**
 * Helper: count nearby NPCs.
 */
function countNearbyNPCs(x, y, game) {
    let count = 0;
    if (!game.people) return count;
    for (const npc of game.people) {
        if (!npc.alive || !npc.home) continue;
        const [hx, hy] = npc.home.split(',').map(Number);
        if (Math.abs(hx - x) <= 2 && Math.abs(hy - y) <= 2) count++;
    }
    return count;
}

/**
 * Helper: count nearby buildings of a specific type.
 */
function countNearbyBuildingTypes(x, y, buildingType, game) {
    let count = 0;
    const range = buildingType === 'police_station' ? 5 : 3;
    for (let dy = -range; dy <= range; dy++) {
        for (let dx = -range; dx <= range; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.buildings[ny][nx] && game.buildings[ny][nx].type === buildingType) {
                    count++;
                }
            }
        }
    }
    return count;
}

/**
 * Generate a crime event at a given location.
 */
function generateCrime(x, y, game) {
    const risk = calculateCrimeRisk(x, y, game);
    if (Math.random() > risk) return null;
    
    // Select crime type based on area
    const building = game.buildings[y][x];
    let crimeType;
    if (!building || building.type === 'residential') {
        const types = [CRIME_TYPES.THEFT, CRIME_TYPES.VANDALISM, CRIME_TYPES.BURGLARY];
        crimeType = types[Math.floor(Math.random() * types.length)];
    } else if (building.type === 'industrial') {
        crimeType = Math.random() < 0.5 ? CRIME_TYPES.VANDALISM : CRIME_TYPES.THEFT;
    } else {
        crimeType = [CRIME_TYPES.THEFT, CRIME_TYPES.BURGLARY][Math.floor(Math.random() * 2)];
    }
    
    const severity = CRIME_SEVERITY[crimeType] || 1;
    
    return {
        type: crimeType,
        severity: severity,
        x: x,
        y: y,
        tick: game.tick || 0,
        resolved: false,
        responseTime: null,
    };
}

/**
 * Assign police to crimes based on proximity and availability.
 */
function assignPoliceToCrimes(game) {
    if (!game.activeCrimes || game.activeCrimes.length === 0) return [];
    
    const policeStations = [];
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.buildings[y][x] && game.buildings[y][x].type === 'police_station') {
                policeStations.push({ x, y, building: game.buildings[y][x] });
            }
        }
    }
    
    if (policeStations.length === 0) return [];
    
    const assigned = [];
    const unassigned = [];
    
    // Sort crimes by severity (highest first)
    const sortedCrimes = [...game.activeCrimes]
        .filter(c => !c.resolved)
        .sort((a, b) => b.severity - a.severity);
    
    for (const crime of sortedCrimes) {
        // Find nearest police station
        let nearestStation = null;
        let nearestDist = Infinity;
        
        for (const station of policeStations) {
            const dist = Math.abs(station.x - crime.x) + Math.abs(station.y - crime.y);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestStation = station;
            }
        }
        
        if (nearestStation && nearestDist <= 10) {
            const responseTime = Math.round(nearestDist * CRIME_SEVERITY[crime.type] * 5);
            crime.resolved = true;
            crime.responseTime = responseTime;
            crime.assignedStation = `${nearestStation.x},${nearestStation.y}`;
            assigned.push(crime);
        } else {
            unassigned.push(crime);
        }
    }
    
    return assigned;
}

/**
 * Calculate crime resolution rate.
 */
function getCrimeResolutionRate(game) {
    if (!game.activeCrimes || game.activeCrimes.length === 0) return 1;
    
    const activeCrimes = game.activeCrimes.filter(c => !c.resolved);
    if (activeCrimes.length === 0) return 1;
    
    const resolved = game.activeCrimes.filter(c => c.resolved).length;
    const total = game.activeCrimes.length;
    
    return total > 0 ? resolved / total : 1;
}

/**
 * Calculate city safety score (0-100, higher is safer).
 */
function getCitySafetyScore(game) {
    let score = 50; // Base score
    
    // Police station coverage bonus
    const policeCount = countBuildingType('police_station', game);
    const fireCount = countBuildingType('fire_station', game);
    score += Math.min(20, policeCount * 5);
    score += Math.min(10, fireCount * 3);
    
    // Crime resolution rate bonus
    const resolutionRate = getCrimeResolutionRate(game);
    score += Math.round(resolutionRate * 15);
    
    // Population penalty (more people = more crime opportunities)
    if (game.population > 200) {
        score -= Math.min(15, (game.population - 200) / 50);
    }
    
    return Math.max(0, Math.min(100, score));
}

/**
 * Helper: count buildings of a specific type.
 */
function countBuildingType(buildingType, game) {
    let count = 0;
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            const b = game.buildings[y][x];
            if (b) {
                if (buildingType === 'any' || b.type === buildingType) {
                    count++;
                }
            }
        }
    }
    return count;
}

/**
 * Update crime & safety for a game tick.
 */
function updateCrimeSystem(game) {
    if (!game.activeCrimes) game.activeCrimes = [];
    
    // Generate new crimes at random locations with buildings
    if (Math.random() < 0.05) {
        const buildingCount = countBuildingType('any', game);
        if (buildingCount > 0) {
            // Rebuild cached location list only when building count changes
            if (!game._crimeLocations || game._crimeLocationCount !== buildingCount) {
                game._crimeLocations = [];
                for (let y = 0; y < GRID_H; y++) {
                    for (let x = 0; x < GRID_W; x++) {
                        if (game.buildings[y][x]) game._crimeLocations.push({x, y});
                    }
                }
                game._crimeLocationCount = buildingCount;
            }
            const loc = game._crimeLocations[Math.floor(Math.random() * game._crimeLocations.length)];
            const crime = generateCrime(loc.x, loc.y, game);
            if (crime) {
                game.activeCrimes.push(crime);
            }
        }
    }
    
    // Assign police to unassigned crimes
    const assigned = assignPoliceToCrimes(game);
    
    // Clean up old resolved crimes (keep last 50)
    if (game.activeCrimes.length > 50) {
        game.activeCrimes = game.activeCrimes.slice(-50);
    }
}

/**
 * Get crime statistics.
 */
function getCrimeStats(game) {
    const active = game.activeCrimes ? game.activeCrimes.filter(c => !c.resolved) : [];
    const resolved = game.activeCrimes ? game.activeCrimes.filter(c => c.resolved) : [];
    
    const byType = {};
    for (const crime of active) {
        byType[crime.type] = (byType[crime.type] || 0) + 1;
    }
    
    return {
        active: active.length,
        resolved: resolved.length,
        total: game.activeCrimes ? game.activeCrimes.length : 0,
        resolutionRate: getCrimeResolutionRate(game),
        byType: byType,
    };
}

/**
 * Get safety tips for the player.
 */
function getSafetyTips(game) {
    const tips = [];
    const stats = getCrimeStats(game);
    
    if (stats.active > 5) {
        tips.push(`High crime rate: ${stats.active} active incidents. Consider building more police stations.`);
    }
    
    if (stats.resolutionRate < 0.5 && stats.total > 0) {
        tips.push('Low crime resolution rate. Police response times are too slow.');
    }
    
    const policeCount = countBuildingType('police_station', game);
    const population = game.population || 0;
    if (population > 100 && policeCount === 0) {
        tips.push('Large population without police stations. Crime will increase significantly.');
    }
    
    if (getCitySafetyScore(game) >= 80) {
        tips.push('Your city is very safe! Citizens are happy and secure.');
    }
    
    return tips;
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.CRIME_TYPES = CRIME_TYPES;
    window.CRIME_SEVERITY = CRIME_SEVERITY;
    window.calculateCrimeRisk = calculateCrimeRisk;
    window.generateCrime = generateCrime;
    window.assignPoliceToCrimes = assignPoliceToCrimes;
    window.getCrimeResolutionRate = getCrimeResolutionRate;
    window.getCitySafetyScore = getCitySafetyScore;
    window.updateCrimeSystem = updateCrimeSystem;
    window.getCrimeStats = getCrimeStats;
    window.getSafetyTips = getSafetyTips;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        CRIME_TYPES, CRIME_SEVERITY, calculateCrimeRisk, generateCrime,
        assignPoliceToCrimes, getCrimeResolutionRate, getCitySafetyScore,
        updateCrimeSystem, getCrimeStats, getSafetyTips,
    };
}
