// ============================================
// NPC System - Milestone 9: Fire System
// ============================================

const FIRE_STATE = {
    NOT_ON_FIRE: 'not_on_fire',
    SMOLDERING: 'smoldering',
    BURNING: 'burning',
    BURNT: 'burnt',
};

const MAX_ACTIVE_FIRES = 50;

/**
 * Create a new fire at a building position.
 */
function startFire(x, y, game) {
    if (!game || !game.buildings) return null;
    
    // Count active fires
    const activeFires = (game.activeFires || []).filter(f => f.state !== FIRE_STATE.BURNT);
    if (activeFires.length >= MAX_ACTIVE_FIRES) return null;
    
    const building = game.buildings[y] && game.buildings[y][x];
    if (!building) return null;
    
    const fire = {
        id: `fire_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        x, y,
        state: FIRE_STATE.SMOLDERING,
        tick: 0,
        intensity: 0.3, // 0-1 fire intensity
        buildingId: `${x},${y}`,
    };
    
    if (!game.activeFires) game.activeFires = [];
    game.activeFires.push(fire);
    
    return fire;
}

/**
 * Calculate fire spawn probability for a tile.
 * Higher with: pollution, industrial density, low police presence.
 */
function getFireSpawnProbability(x, y, game) {
    let prob = 0.0001; // Base chance per tick per tile
    
    const tileType = game.grid[y] && game.grid[y][x];
    
    // Industrial zones are more flammable
    if (tileType === TILE.ZONE_INDUSTRIAL) prob += 0.0005;
    else if (tileType === TILE.ZONE_COMMERCIAL) prob += 0.0002;
    else if (tileType === TILE.ZONE_RESIDENTIAL) prob += 0.0001;
    
    // Pollution increases risk
    const pollution = getLocalPollution(x, y, game);
    prob += pollution * 0.00005;
    
    // Power plant proximity
    if (countNearbyTiles(x, y, TILE.POWER_PLANT, game) > 0) {
        prob += 0.0003;
    }
    
    // Low police presence increases risk
    const police = countNearbyTiles(x, y, TILE.POLICE_STATION, game);
    if (police === 0) prob += 0.0002;
    
    // Fire station reduces risk significantly
    const fireStations = countNearbyTiles(x, y, TILE.FIRE_STATION, game);
    prob -= fireStations * 0.0004;
    
    return Math.max(0.00001, prob);
}

/**
 * Get local pollution around a tile (average of nearby industrial zones).
 */
function getLocalPollution(x, y, game) {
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
 * Update all active fires each tick.
 */
function updateFires(game) {
    if (!game || !game.activeFires) return;
    
    const fires = game.activeFires;
    
    for (let i = fires.length - 1; i >= 0; i--) {
        const fire = fires[i];
        if (!fire) continue;
        
        // Clean up old burnt fires first
        if (fire.state === FIRE_STATE.BURNT && fire.tick > 120) {
            fires.splice(i, 1);
            continue;
        }
        
        if (fire.state === FIRE_STATE.BURNT) continue;
        
        fire.tick++;
        
        // Smoldering → Burning after 30 ticks (30 * 800ms = 24 seconds)
        if (fire.state === FIRE_STATE.SMOLDERING && fire.tick >= 30) {
            fire.state = FIRE_STATE.BURNING;
            fire.intensity = Math.min(1.0, fire.intensity + 0.3);
            onFireStarted(fire.x, fire.y, game);
        }
        
        // Apply fire effects
        if (fire.state === FIRE_STATE.BURNING) {
            // Check for nearby fire station suppression
            const stationEffect = getFireStationEffect(fire.x, fire.y, game);
            
            // Damage building: 5% chance per tick at full intensity, reduced by fire stations
            const b = game.buildings[fire.y] && game.buildings[fire.y][fire.x];
            if (b) {
                const damageChance = (0.02 * fire.intensity) * (1 - stationEffect);
                if (Math.random() < damageChance) {
                    b.level = Math.max(0, b.level - 1);
                    b.growthProgress = 0;
                    onBuildingDamaged(fire.x, fire.y, game);
                    
                    // Level 0 = burnt out
                    if (b.level <= 0) {
                        fire.state = FIRE_STATE.BURNT;
                        onBuildingBurnt(fire.x, fire.y, game);
                    }
                }
            }
            
            // Spread to adjacent buildings
            spreadFire(fire.x, fire.y, game);
            
            // Fire intensity fluctuates
            fire.intensity = Math.max(0.3, Math.min(1.0, fire.intensity + (Math.random() - 0.5) * 0.2));
        }
        
        // Smoldering fires slowly burn out (0.1% per tick — very rare)
        if (fire.state === FIRE_STATE.SMOLDERING && Math.random() < 0.001) {
            fire.state = FIRE_STATE.BURNT;
            onFireExtinguished(fire.x, fire.y, game);
        }
    }
    
    // Weather interaction: rain/storm reduces fire intensity
    if (game.weather && (game.weather.type === 'rainy' || game.weather.type === 'stormy')) {
        for (const fire of fires) {
            if (!fire || fire.state === FIRE_STATE.BURNT) continue;
            // Rain reduces intensity by 10% per tick; storm by 20%
            const reduction = game.weather.type === 'stormy' ? 0.2 : 0.1;
            fire.intensity = Math.max(0, fire.intensity - reduction);
            if (fire.intensity <= 0) {
                fire.state = FIRE_STATE.BURNT;
                onFireExtinguished(fire.x, fire.y, game);
            }
        }
    }
}

/**
 * Spread fire to adjacent buildings.
 * Higher chance when burning, lower when smoldering.
 */
function spreadFire(x, y, game) {
    const spreadChance = 0.01; // 1% per tick per direction
    
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx, ny = y + dy;
            
            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
            
            const neighbor = game.buildings[ny][nx];
            if (!neighbor) continue;
            
            // Check if already on fire
            const existingFire = game.activeFires && game.activeFires.find(f => f.x === nx && f.y === ny && f.state !== FIRE_STATE.BURNT);
            if (existingFire) continue;
            
            // Spread check
            if (Math.random() < spreadChance) {
                startFire(nx, ny, game);
            }
        }
    }
}

/**
 * Fire station suppression effect.
 * Reduces fire intensity and spread chance within radius.
 */
function getFireStationEffect(x, y, game) {
    let effect = 0;
    
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.FIRE_STATION) {
                    effect += 0.15; // Each adjacent fire station reduces intensity by 15%
                }
            }
        }
    }
    
    return Math.min(0.8, effect); // Cap at 80% suppression
}

/**
 * Attempt to extinguish a fire (e.g., from UI or event).
 */
function extinguishFire(x, y, game) {
    if (!game || !game.activeFires) return false;
    
    const fire = game.activeFires.find(f => f.x === x && f.y === y && f.state !== FIRE_STATE.BURNT);
    if (!fire) return false;
    
    // Check for nearby fire station bonus
    const stationEffect = getFireStationEffect(x, y, game);
    
    // Higher chance to extinguish with fire stations nearby
    const extinguishChance = 0.3 + stationEffect;
    
    if (Math.random() < extinguishChance) {
        fire.state = FIRE_STATE.BURNT;
        onFireExtinguished(x, y, game);
        return true;
    }
    
    return false;
}

/**
 * Get fire statistics for UI.
 */
function getFireStats(game) {
    if (!game || !game.activeFires) return { total: 0, smoldering: 0, burning: 0, burnt: 0 };
    
    let smoldering = 0, burning = 0, burnt = 0;
    for (const fire of game.activeFires) {
        if (fire.state === FIRE_STATE.SMOLDERING) smoldering++;
        else if (fire.state === FIRE_STATE.BURNING) burning++;
        else if (fire.state === FIRE_STATE.BURNT) burnt++;
    }
    
    return {
        total: game.activeFires.length,
        smoldering,
        burning,
        burnt,
    };
}

// Callbacks — can be overridden by game.js
function onFireStarted(x, y, game) {
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Fire] Fire started at (${x},${y})!`);
    }
}

function onFireExtinguished(x, y, game) {
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Fire] Fire extinguished at (${x},${y}).`);
    }
}

function onBuildingDamaged(x, y, game) {
    if (typeof window !== 'undefined' && window.console) {
        const b = game.buildings[y] && game.buildings[y][x];
        console.log(`[Fire] Building at (${x},${y}) damaged. Level: ${b ? b.level : 'unknown'}`);
    }
}

function onBuildingBurnt(x, y, game) {
    if (typeof window !== 'undefined' && window.console) {
        console.log(`[Fire] Building at (${x},${y}) completely burnt out!`);
    }
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.FIRE_STATE = FIRE_STATE;
    window.MAX_ACTIVE_FIRES = MAX_ACTIVE_FIRES;
    window.startFire = startFire;
    window.updateFires = updateFires;
    window.extinguishFire = extinguishFire;
    window.getFireStats = getFireStats;
    window.getFireSpawnProbability = getFireSpawnProbability;
    window.getFireStationEffect = getFireStationEffect;
    window.getLocalPollution = getLocalPollution;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        FIRE_STATE, MAX_ACTIVE_FIRES,
        startFire, updateFires, extinguishFire, getFireStats,
        getFireSpawnProbability, getFireStationEffect,
        onFireStarted, onFireExtinguished, onBuildingDamaged, onBuildingBurnt,
    };
}
