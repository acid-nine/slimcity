// ============================================
// NPC System - Milestone 15: Water & Sewage
// ============================================

/**
 * Get water source from nearby tiles (radius-5).
 */
function getWaterSource(x, y, game) {
    let totalSupply = 0;
    
    for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.WATER) {
                    const distance = Math.abs(dx) + Math.abs(dy);
                    const decay = 1 / (distance + 1);
                    totalSupply += decay;
                }
            }
        }
    }
    
    return totalSupply;
}

/**
 * Check if a building has water access.
 */
function hasWaterAccess(x, y, game) {
    return getWaterSource(x, y, game) > 0;
}

/**
 * Calculate water supply for a residential area.
 */
function getWaterSupplyForArea(x, y, radius, game) {
    let totalSupply = 0;
    let totalDemand = 0;
    
    // Count water sources in radius
    for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.WATER) {
                    const distance = Math.abs(dx) + Math.abs(dy);
                    const decay = 1 / (distance + 1);
                    totalSupply += decay * 10; // Each water tile provides up to 10 units
                }
            }
        }
    }
    
    // Count residential population in radius
    for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.ZONE_RESIDENTIAL && game.buildings[ny][nx]) {
                    totalDemand += (game.buildings[ny][nx].population || 20) * 0.5;
                }
            }
        }
    }
    
    const ratio = totalSupply / Math.max(1, totalDemand);
    return {
        supply: totalSupply,
        demand: totalDemand,
        ratio: ratio,
        sufficient: ratio >= 0.8,
    };
}

/**
 * Check for sewage pollution from industrial zones near water.
 */
function getWaterPollution(x, y, game) {
    let pollution = 0;
    
    for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.ZONE_INDUSTRIAL) {
                    const distance = Math.abs(dx) + Math.abs(dy);
                    const decay = 1 / (distance + 1);
                    pollution += decay * 2; // Industrial zones pollute water
                }
            }
        }
    }
    
    return pollution;
}

/**
 * Calculate water-related health effect on nearby NPCs.
 */
function getWaterHealthEffect(x, y, game) {
    const pollution = getWaterPollution(x, y, game);
    
    if (pollution > 3) {
        // Heavy pollution reduces health
        return -((pollution - 3) * 0.05);
    }
    
    // Clean water provides slight health benefit
    const cleanWater = getWaterSource(x, y, game);
    if (cleanWater > 2 && pollution < 1) {
        return Math.min(0.1, cleanWater * 0.01);
    }
    
    return 0;
}

/**
 * Update water quality and supply for all areas.
 */
function updateWaterSystem(game) {
    if (!game.people) return;
    
    for (const npc of game.people) {
        if (!npc.alive) continue;
        
        const homeX = npc.homeX || 0;
        const homeY = npc.homeY || 0;
        
        // Check water access
        const waterAccess = hasWaterAccess(homeX, homeY, game);
        
        // Water pollution affects health
        const pollution = getWaterPollution(homeX, homeY, game);
        if (pollution > 2 && npc.health !== undefined) {
            npc.health -= pollution * 0.02;
        }
        
        // Clean water boosts happiness slightly
        const cleanWater = getWaterSource(homeX, homeY, game);
        if (cleanWater > 3 && pollution < 1 && npc.happiness !== undefined) {
            npc.happiness = Math.min(100, npc.happiness + 0.01);
        }
    }
}

/**
 * Calculate city-wide water satisfaction.
 */
function getWaterSatisfaction(game) {
    if (!game.people || game.people.length === 0) return 50;
    
    let satisfied = 0, count = 0;
    
    for (const npc of game.people) {
        if (npc.state === NPC_STATE.RETIRED) continue;
        const homeX = npc.homeX || 0;
        const homeY = npc.homeY || 0;
        
        if (hasWaterAccess(homeX, homeY, game)) {
            const pollution = getWaterPollution(homeX, homeY, game);
            if (pollution < 2) {
                satisfied++;
            }
        }
        count++;
    }
    
    return count > 0 ? Math.round(satisfied / count * 100) : 50;
}

/**
 * Get water tips for the player.
 */
function getWaterTips(game) {
    const tips = [];
    
    // Count water tiles
    let waterCount = 0;
    let residentialCount = 0;
    let industrialCount = 0;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.WATER) waterCount++;
            if (game.grid[y][x] === TILE.ZONE_RESIDENTIAL) residentialCount++;
            if (game.grid[y][x] === TILE.ZONE_INDUSTRIAL) industrialCount++;
        }
    }
    
    // Check water coverage
    let residentsWithoutWater = 0;
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.ZONE_RESIDENTIAL) {
                if (!hasWaterAccess(x, y, game)) {
                    residentsWithoutWater++;
                }
            }
        }
    }
    
    if (residentsWithoutWater > 0 && residentialCount > 0) {
        tips.push(`${residentsWithoutWater} residential tiles lack water access. Build near water sources.`);
    }
    
    // Check industrial pollution near water
    let pollutedWater = false;
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.WATER) {
                if (getWaterPollution(x, y, game) > 2) {
                    pollutedWater = true;
                    break;
                }
            }
        }
    }
    
    if (pollutedWater) {
        tips.push('Industrial pollution is contaminating water sources. Move industry away from water.');
    }
    
    if (waterCount === 0 && residentialCount > 5) {
        tips.push('Build near existing water sources or create artificial lakes for water supply.');
    }
    
    return tips;
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.getWaterSource = getWaterSource;
    window.hasWaterAccess = hasWaterAccess;
    window.getWaterSupplyForArea = getWaterSupplyForArea;
    window.getWaterPollution = getWaterPollution;
    window.getWaterHealthEffect = getWaterHealthEffect;
    window.updateWaterSystem = updateWaterSystem;
    window.getWaterSatisfaction = getWaterSatisfaction;
    window.getWaterTips = getWaterTips;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        getWaterSource, hasWaterAccess, getWaterSupplyForArea,
        getWaterPollution, getWaterHealthEffect, updateWaterSystem,
        getWaterSatisfaction, getWaterTips,
    };
}
