// ============================================
// NPC System - Milestone 8: Building Growth & Decay
// ============================================

const BUILDING_STATE = {
    NORMAL: 'normal',
    DECAYING: 'decaying',
    ABANDONED: 'abandoned',
};

// Growth/decay tick intervals (in game ticks)
const GROWTH_CHECK_INTERVAL = 10;      // Check growth every 10 ticks
const DECAY_CHECK_INTERVAL = 30;       // Check decay every 30 ticks
const UNPOWERED_DECAY_THRESHOLD = 50;  // Ticks unpowered before decay starts
const MAX_LEVEL = 5;

/**
 * Calculate growth bonus for a building based on surrounding conditions.
 * Returns a value between -1.0 (fast decay) and 2.0 (super fast growth).
 */
function calculateGrowthFactor(x, y, game) {
    const b = game.buildings[y] && game.buildings[y][x];
    if (!b) return 0;

    let factor = 1.0; // Base rate

    // Must be powered to grow
    if (!b.power) {
        return -0.5; // Decay when unpowered
    }

    // Must have road access
    if (!hasRoadAccess(x, y)) {
        return 0.2; // Very slow growth without roads
    }

    // Park bonus: +0.5 per nearby park (diminishing)
    const parks = countNearbyTiles(x, y, TILE.PARK, game);
    factor += Math.min(parks * 0.15, 0.5);

    // Fire station bonus: +0.2 if within radius
    if (countNearbyTiles(x, y, TILE.FIRE_STATION, game) > 0) {
        factor += 0.2;
    }

    // Hospital bonus: +0.2 if within radius
    if (countNearbyTiles(x, y, TILE.HOSPITAL, game) > 0) {
        factor += 0.2;
    }

    // Police station bonus: +0.1 if within radius
    if (countNearbyTiles(x, y, TILE.POLICE_STATION, game) > 0) {
        factor += 0.1;
    }

    // Pollution penalty: -0.3 per nearby industrial zone
    const industry = countNearbyTiles(x, y, TILE.ZONE_INDUSTRIAL, game);
    factor -= Math.min(industry * 0.1, 0.5);

    // Road quality bonus: more adjacent roads = better
    const roads = countNearbyRoads(x, y);
    if (roads >= 3) factor += 0.1;
    if (roads >= 4) factor += 0.1;

    // Happiness bonus (from game stats)
    const avgHappiness = getAvgBuildingHappiness(x, y, game);
    if (avgHappiness >= 80) factor += 0.3;
    else if (avgHappiness >= 60) factor += 0.1;
    else if (avgHappiness < 30) factor -= 0.2;

    return Math.max(-0.5, Math.min(2.5, factor));
}

/**
 * Count adjacent tiles of a specific type (8-directional, radius 1).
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
 * Get average happiness of nearby NPCs (used for building growth).
 */
function getAvgBuildingHappiness(x, y, game) {
    const people = game.people || [];
    let totalHap = 0, count = 0;
    for (const npc of people) {
        const dist = Math.abs(npc.x - x) + Math.abs(npc.y - y);
        if (dist <= 10) { // Within 10 tiles
            totalHap += npc.happiness || 50;
            count++;
        }
    }
    return count > 0 ? totalHap / count : 50;
}

/**
 * Calculate level-up cooldown based on current level.
 * Higher levels take longer to reach the next level.
 */
function getLevelUpCooldown(level) {
    // Level 1→2: 400, 2→3: 700, 3→4: 1200, 4→5: 2000
    const cooldowns = [0, 400, 700, 1200, 2000];
    return cooldowns[Math.min(level, cooldowns.length - 1)] || 2000;
}

/**
 * Calculate capacity values based on building level.
 */
function getBuildingCapacity(level, tileType) {
    if (tileType === TILE.ZONE_RESIDENTIAL) {
        return { maxResidents: level * 20, jobs: 0, taxIncome: level * 30 };
    } else if (tileType === TILE.ZONE_COMMERCIAL) {
        return { maxResidents: 0, jobs: level * 16, taxIncome: level * 40 };
    } else if (tileType === TILE.ZONE_INDUSTRIAL) {
        return { maxResidents: 0, jobs: level * 20, taxIncome: level * 50 };
    }
    // Service buildings scale differently
    return { maxResidents: level * 5, jobs: level * 8, taxIncome: level * 10 };
}

/**
 * Update growth and decay for all buildings in the game.
 * Called from game.js tick loop.
 */
function updateBuildingGrowth(game) {
    if (!game || !game.buildings || !game.grid) return;

    const people = game.people || [];

    // Track unpowered ticks for each building
    if (!game._unpoweredTicks) game._unpoweredTicks = {};

    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            const b = game.buildings[y][x];
            if (!b || !game.grid[y][x]) continue;

            const tileType = game.grid[y][x];
            const key = `${x},${y}`;

            // Track unpowered state
            if (!b.power) {
                game._unpoweredTicks[key] = (game._unpoweredTicks[key] || 0) + 1;
            } else {
                game._unpoweredTicks[key] = 0;
            }

            const growthFactor = calculateGrowthFactor(x, y, game);

            // === GROWTH LOGIC ===
            if (growthFactor > 0 && b.level < MAX_LEVEL) {
                // Base growth rate per tick
                let baseRate = 0.05 * growthFactor;

                // Level-up cooldown: higher levels grow slower
                const cooldown = getLevelUpCooldown(b.level);
                const progressPerTick = (100 / cooldown) * growthFactor;

                b.growthProgress = (b.growthProgress || 0) + progressPerTick;

                // Level up!
                if (b.growthProgress >= 100 && b.level < MAX_LEVEL) {
                    b.level++;
                    b.growthProgress = 0;

                    // Recalculate capacity for new level
                    const cap = getBuildingCapacity(b.level, tileType);
                    b.maxResidents = cap.maxResidents;
                    b.maxWorkers = cap.jobs;
                    b.taxIncome = cap.taxIncome;

                    // Update population/jobs to reflect new level
                    if (tileType === TILE.ZONE_RESIDENTIAL) {
                        b.population = cap.maxResidents;
                    } else {
                        b.jobs = cap.jobs;
                    }

                    onBuildingUpgraded(x, y, b.level);
                }
            }

            // === DECAY LOGIC ===
            const unpoweredTicks = game._unpoweredTicks[key] || 0;

            if (b.level > 1 && unpoweredTicks >= UNPOWERED_DECAY_THRESHOLD) {
                // Unpowered too long — decay
                b.growthProgress = Math.max(0, (b.growthProgress || 0) - 2);

                if (b.growthProgress <= 0 && Math.random() < 0.01) {
                    b.level--;
                    b.growthProgress = 0;

                    // Recalculate capacity for new level
                    const cap = getBuildingCapacity(b.level, tileType);
                    b.maxResidents = cap.maxResidents;
                    b.maxWorkers = cap.jobs;
                    b.taxIncome = cap.taxIncome;

                    if (tileType === TILE.ZONE_RESIDENTIAL) {
                        b.population = cap.maxResidents;
                    } else {
                        b.jobs = cap.jobs;
                    }

                    onBuildingDowngraded(x, y, b.level);
                }
            }

            // Abandon buildings at level 0
            if (b.level <= 0) {
                b.state = BUILDING_STATE.ABANDONED;
            } else if (growthFactor < -0.2 && Math.random() < 0.005) {
                // Severe conditions — enter decaying state
                b.state = BUILDING_STATE.DECAYING;
            } else {
                b.state = BUILDING_STATE.NORMAL;
            }
        }
    }
}

/**
 * Callback when a building levels up.
 * Can be overridden by game.js for sound effects, notifications, etc.
 */
function onBuildingUpgraded(x, y, newLevel) {
    // Delegate to npc-assignment.js's handler for NPC reassignment (loaded earlier, saved as _assignUpgrade)
    if (typeof window !== 'undefined' && typeof window._assignUpgrade === 'function') {
        window._assignUpgrade(x, y);
    }
    // Default: log to console
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Building] Building at (${x},${y}) upgraded to Level ${newLevel}!`);
    }
}

/**
 * Callback when a building levels down.
 */
function onBuildingDowngraded(x, y, newLevel) {
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Building] Building at (${x},${y}) degraded to Level ${newLevel}.`);
    }
}

/**
 * Get building health summary for UI.
 */
function getBuildingStats(game) {
    if (!game || !game.buildings) return { total: 0, normal: 0, decaying: 0, abandoned: 0, avgLevel: 0 };

    let total = 0, normal = 0, decaying = 0, abandoned = 0, totalLevel = 0;

    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            const b = game.buildings[y][x];
            if (!b) continue;
            total++;
            totalLevel += b.level || 1;

            if (b.state === BUILDING_STATE.DECAYING) decaying++;
            else if (b.state === BUILDING_STATE.ABANDONED) abandoned++;
            else normal++;
        }
    }

    return {
        total,
        normal,
        decaying,
        abandoned,
        avgLevel: total > 0 ? Math.round((totalLevel / total) * 10) / 10 : 0,
    };
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.BUILDING_STATE = BUILDING_STATE;
    window.updateBuildingGrowth = updateBuildingGrowth;
    window.onBuildingUpgraded = onBuildingUpgraded;
    window.onBuildingDowngraded = onBuildingDowngraded;
    window.getBuildingStats = getBuildingStats;
    window.calculateGrowthFactor = calculateGrowthFactor;
    window.getBuildingCapacity = getBuildingCapacity;
    window.getLevelUpCooldown = getLevelUpCooldown;
    window.countNearbyTiles = countNearbyTiles;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        BUILDING_STATE,
        updateBuildingGrowth,
        onBuildingUpgraded,
        onBuildingDowngraded,
        getBuildingStats,
        calculateGrowthFactor,
        getBuildingCapacity,
        getLevelUpCooldown,
        countNearbyTiles,
    };
}
