// ============================================
// NPC System - Milestone 19: Trash & Sanitation
// ============================================

/**
 * Trash production rates by building type per tick.
 */
const TRASH_RATES = {
    'residential': 0.5,
    'commercial': 2,
    'industrial': 3,
    'power_plant': 1,
    'park': 0.1,
    'fire_station': 0,
    'police_station': 0,
    'hospital': 0.5,
    'stadium': 3,
    'school': 0.3,
};

/**
 * Trash collection capacity per building type.
 */
const COLLECTION_CAPACITY = {
    'dump_site': 50,
    'recycling_center': 30,
};

/**
 * Calculate daily trash production for the city.
 */
function getCityTrashProduction(game) {
    let totalTrash = 0;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            const building = game.buildings[y][x];
            if (building && TRASH_RATES[building.type] !== undefined) {
                totalTrash += TRASH_RATES[building.type] * (building.level || 1);
            }
        }
    }
    
    return totalTrash;
}

/**
 * Calculate trash collection capacity.
 */
function getTrashCollectionCapacity(game) {
    let capacity = 0;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            const building = game.buildings[y][x];
            if (building && COLLECTION_CAPACITY[building.type] !== undefined) {
                capacity += COLLECTION_CAPACITY[building.type] * (building.level || 1);
            }
        }
    }
    
    return capacity;
}

/**
 * Calculate sanitation satisfaction for a building.
 */
function getBuildingSanitationSatisfaction(x, y, game) {
    const building = game.buildings[y][x];
    if (!building) return 100;
    
    const currentTrash = game.trash || 0;
    const capacity = getTrashCollectionCapacity(game);
    
    // If collection capacity exceeds trash production, satisfaction is high
    const ratio = capacity > 0 ? (game.trashProduction || 0) / capacity : Infinity;
    
    if (ratio < 0.5) return 100;
    if (ratio < 1) return 80;
    if (ratio < 1.5) return 60;
    if (ratio < 2) return 40;
    return 20;
}

/**
 * Calculate city-wide sanitation score.
 */
function getSanitationScore(game) {
    const trashProduction = getCityTrashProduction(game);
    const capacity = getTrashCollectionCapacity(game);
    const currentTrash = game.trash || 0;
    
    let score = 100;
    
    // Collection capacity vs production ratio
    if (trashProduction > 0) {
        const ratio = capacity / trashProduction;
        if (ratio < 0.5) score -= 30;
        else if (ratio < 1) score -= 15;
        else if (ratio >= 1.5) score += 10;
    } else if (capacity === 0 && currentTrash > 0) {
        // No collection facilities at all with existing trash
        score -= 20;
    }
    
    // Current trash accumulation penalty
    if (currentTrash > 100) score -= 35;
    else if (currentTrash > 50) score -= 20;
    else if (currentTrash > 20) score -= 10;
    
    return Math.max(0, Math.min(100, score));
}

/**
 * Update trash & sanitation for a game tick.
 */
function updateTrashSystem(game) {
    if (!game.trashProduction) game.trashProduction = 0;
    
    // Calculate new trash production
    const production = getCityTrashProduction(game);
    game.trashProduction = production;
    
    // Collect trash based on capacity
    const capacity = getTrashCollectionCapacity(game);
    const collected = Math.min(game.trash || 0, capacity);
    game.trash = Math.max(0, (game.trash || 0) - collected + production);
    
    // Health impact when trash is very high
    if ((game.trash || 0) > 100 && game.people) {
        for (const npc of game.people) {
            if (!npc.alive) continue;
            if (npc.health !== undefined) {
                npc.health = Math.max(0, npc.health - 0.1);
            }
        }
    }
}

/**
 * Get trash tips for the player.
 */
function getTrashTips(game) {
    const tips = [];
    const production = getCityTrashProduction(game);
    const capacity = getTrashCollectionCapacity(game);
    const currentTrash = game.trash || 0;
    
    if (capacity === 0 && production > 0) {
        tips.push('No trash collection facilities! Build dump sites or recycling centers.');
    }
    
    if (capacity > 0 && capacity < production) {
        tips.push(`Trash production (${production.toFixed(1)}) exceeds collection capacity (${capacity}). Add more facilities.`);
    }
    
    if (currentTrash > 50) {
        tips.push(`High trash accumulation (${Math.round(currentTrash)}). Citizens are getting sick!`);
    }
    
    if (currentTrash > 100) {
        tips.push('CRITICAL: Trash levels are dangerously high. Disease risk is increasing!');
    }
    
    const score = getSanitationScore(game);
    if (score >= 80) {
        tips.push('Your city is very clean! Sanitation services are excellent.');
    }
    
    return tips;
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.TRASH_RATES = TRASH_RATES;
    window.COLLECTION_CAPACITY = COLLECTION_CAPACITY;
    window.getCityTrashProduction = getCityTrashProduction;
    window.getTrashCollectionCapacity = getTrashCollectionCapacity;
    window.getBuildingSanitationSatisfaction = getBuildingSanitationSatisfaction;
    window.getSanitationScore = getSanitationScore;
    window.updateTrashSystem = updateTrashSystem;
    window.getTrashTips = getTrashTips;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        TRASH_RATES, COLLECTION_CAPACITY, getCityTrashProduction,
        getTrashCollectionCapacity, getBuildingSanitationSatisfaction,
        getSanitationScore, updateTrashSystem, getTrashTips,
    };
}
