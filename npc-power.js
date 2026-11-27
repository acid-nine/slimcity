// ============================================
// NPC System - Milestone 16: Electricity & Power Grid
// ============================================

/**
 * Check if a tile is powered using BFS from power plants.
 */
function isPowered(x, y, game, forceRecalc) {
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return false;
    
    const building = game.buildings[y][x];
    if (!building) return false;
    
    // If power state has been validated by updatePowerGrid and we're not forcing recalc, use it
    if (building._powerValidated && !forceRecalc) {
        return building.power;
    }
    
    // BFS from this building to find a power source
    const visited = new Set();
    const queue = [{ x, y }];
    visited.add(`${x},${y}`);
    
    while (queue.length > 0) {
        const current = queue.shift();
        const tile = game.grid[current.y][current.x];
        
        // Check if this tile is a power source
        if (tile === TILE.POWER_PLANT) {
            return true;
        }
        
        // Check adjacent tiles for power flow
        const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        for (const [dx, dy] of dirs) {
            const nx = current.x + dx;
            const ny = current.y + dy;
            
            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
            
            const key = `${nx},${ny}`;
            if (visited.has(key)) continue;
            
            // Power can flow through roads, buildings, and power tiles
            const neighborTile = game.grid[ny][nx];
            if (neighborTile === TILE.ROAD || 
                neighborTile === TILE.POWER_PLANT ||
                game.buildings[ny][nx]) {
                visited.add(key);
                queue.push({ x: nx, y: ny });
            }
        }
    }
    
    return false;
}

/**
 * Get power source from nearby tiles.
 */
function getPowerSource(x, y, game) {
    let totalSupply = 0;
    
    for (let dy = -8; dy <= 8; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.POWER_PLANT) {
                    const distance = Math.max(Math.abs(dx), Math.abs(dy)); // Chebyshev distance
                    if (distance <= 8) {
                        const decay = 1 / (distance + 1);
                        totalSupply += decay;
                    }
                }
            }
        }
    }
    
    return totalSupply;
}

/**
 * Calculate power grid coverage for the city.
 */
function getPowerGridCoverage(game) {
    let totalBuildings = 0;
    let poweredBuildings = 0;
    let totalRoads = 0;
    let poweredRoads = 0;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.buildings[y][x]) {
                totalBuildings++;
                if (isPowered(x, y, game)) {
                    poweredBuildings++;
                }
            }
            if (game.grid[y][x] === TILE.ROAD) {
                totalRoads++;
                // Check if road connects to power
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        const nx = x + dx, ny = y + dy;
                        if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                            if (game.buildings[ny][nx] && isPowered(nx, ny, game)) {
                                poweredRoads++;
                                break;
                            }
                        }
                    }
                }
            }
        }
    }
    
    return {
        totalBuildings,
        poweredBuildings,
        buildingCoverage: totalBuildings > 0 ? (poweredBuildings / totalBuildings * 100).toFixed(1) : '0.0',
        totalRoads,
        poweredRoads,
        roadCoverage: totalRoads > 0 ? (poweredRoads / totalRoads * 100).toFixed(1) : '0.0',
    };
}

/**
 * Calculate power consumption for a building.
 */
function getBuildingPowerConsumption(building) {
    const baseConsumption = {
        'residential': 1,
        'commercial': 3,
        'industrial': 5,
        'power_plant': -10, // Produces power
        'park': 0,
        'fire_station': 2,
        'police_station': 2,
        'hospital': 4,
        'stadium': 6,
        'school': 2,
    };
    
    const base = baseConsumption[building.type];
    if (base === undefined) return 1; // Default consumption
    
    return base * (building.level || 1);
}

/**
 * Calculate total city power balance.
 */
function getCityPowerBalance(game) {
    let totalProduction = 0;
    let totalConsumption = 0;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.buildings[y][x]) {
                const consumption = getBuildingPowerConsumption(game.buildings[y][x]);
                if (consumption < 0) {
                    totalProduction += Math.abs(consumption);
                } else {
                    totalConsumption += consumption;
                }
            }
        }
    }
    
    const balance = totalProduction - totalConsumption;
    return {
        production: totalProduction,
        consumption: totalConsumption,
        balance: balance,
        sufficient: balance >= 0,
    };
}

/**
 * Update power state for all buildings.
 */
function updatePowerGrid(game) {
    if (!game.buildings) return;
    
    // Reset power states
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.buildings[y][x]) {
                game.buildings[y][x].power = false;
            }
        }
    }
    
    // Mark power plants as powered
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.POWER_PLANT) {
                if (game.buildings[y][x]) {
                    game.buildings[y][x].power = true;
                    game.buildings[y][x]._powerValidated = true;
                }
            }
        }
    }
    
    // Propagate power through connected network
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.buildings[y][x] && !game.buildings[y][x].power) {
                game.buildings[y][x].power = isPowered(x, y, game);
                game.buildings[y][x]._powerValidated = true;
            }
        }
    }
}

/**
 * Get power-related effects on NPCs.
 */
function getPowerEffectsOnNPC(npc, game) {
    const homeX = npc.homeX || 0;
    const homeY = npc.homeY || 0;
    
    const hasPower = hasPowerAccess(homeX, homeY, game);
    const effects = {
        happiness: 0,
        health: 0,
        energy: 0,
    };
    
    if (!hasPower) {
        // No power reduces happiness and health
        effects.happiness -= 5;
        effects.health -= 0.01;
        effects.energy -= 10;
    } else {
        // Powered buildings give slight happiness boost
        effects.happiness += 2;
    }
    
    return effects;
}

/**
 * Check if a position has power access.
 */
function hasPowerAccess(x, y, game) {
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return false;
    
    // Check if the tile itself is powered
    if (game.buildings[y][x] && game.buildings[y][x].power) return true;
    
    // Check adjacent tiles
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.buildings[ny][nx] && game.buildings[ny][nx].power) return true;
            }
        }
    }
    
    return false;
}

/**
 * Get power tips for the player.
 */
function getPowerTips(game) {
    const tips = [];
    const balance = getCityPowerBalance(game);
    const coverage = getPowerGridCoverage(game);
    
    if (!balance.sufficient) {
        tips.push(`Power deficit: ${balance.balance} units. Build more power plants.`);
    }
    
    const buildingCoverage = parseFloat(coverage.buildingCoverage);
    if (buildingCoverage < 80 && coverage.totalBuildings > 0) {
        tips.push(`${coverage.totalBuildings - coverage.poweredBuildings} buildings lack power. Expand the grid.`);
    }
    
    const powerPlantCount = countBuildingsOfType(TILE.POWER_PLANT, game);
    if (powerPlantCount === 0 && coverage.totalBuildings > 0) {
        tips.push('Build a power plant to electrify your city.');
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
    window.isPowered = isPowered;
    window.getPowerSource = getPowerSource;
    window.getPowerGridCoverage = getPowerGridCoverage;
    window.getBuildingPowerConsumption = getBuildingPowerConsumption;
    window.getCityPowerBalance = getCityPowerBalance;
    window.updatePowerGrid = updatePowerGrid;
    window.getPowerEffectsOnNPC = getPowerEffectsOnNPC;
    window.hasPowerAccess = hasPowerAccess;
    window.getPowerTips = getPowerTips;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        isPowered, getPowerSource, getPowerGridCoverage,
        getBuildingPowerConsumption, getCityPowerBalance, updatePowerGrid,
        getPowerEffectsOnNPC, hasPowerAccess, getPowerTips,
    };
}
