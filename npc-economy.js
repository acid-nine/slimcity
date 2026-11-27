// ============================================
// NPC System - Milestone 17: Economy & Taxation
// ============================================

/**
 * Tax rate presets.
 */
const TAX_RATES = {
    LOW: 0.05,
    MEDIUM: 0.10,
    HIGH: 0.15,
    VERY_HIGH: 0.20,
};

/**
 * Calculate tax income from a building based on its type and level.
 */
function getBuildingTax(building, taxRate) {
    const baseIncome = {
        'residential': 10,
        'commercial': 25,
        'industrial': 30,
        'power_plant': 0,
        'park': 0,
        'fire_station': 0,
        'police_station': 0,
        'hospital': 0,
        'stadium': 5,
        'school': 0,
    };
    
    const base = building.type in baseIncome ? baseIncome[building.type] : 5;
    return Math.round(base * (building.level || 1) * taxRate);
}

/**
 * Calculate total city tax income.
 */
function getCityTaxIncome(game, taxRate) {
    let totalIncome = 0;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.buildings[y][x]) {
                totalIncome += getBuildingTax(game.buildings[y][x], taxRate);
            }
        }
    }
    
    return totalIncome;
}

/**
 * Calculate NPC income tax based on salary and tax rate.
 */
function getNPCTax(npc, taxRate) {
    if (!npc.salary) return 0;
    return Math.round(npc.salary * taxRate);
}

/**
 * Calculate total NPC income tax for the city.
 */
function getNPCIncomeTax(game, taxRate) {
    let totalTax = 0;
    
    if (!game.people) return totalTax;
    
    for (const npc of game.people) {
        if (!npc.alive || npc.state === NPC_STATE.RETIRED) continue;
        if (npc.state === NPC_STATE.UNEMPLOYED) continue;
        if (npc.salary) {
            totalTax += getNPCTax(npc, taxRate);
        }
    }
    
    return totalTax;
}

/**
 * Calculate the happiness impact of current tax rate on NPCs.
 */
function getTaxHappinessImpact(taxRate) {
    if (taxRate <= TAX_RATES.LOW) return 5;
    if (taxRate <= TAX_RATES.MEDIUM) return 0;
    if (taxRate <= TAX_RATES.HIGH) return -5;
    return -15; // Very high tax significantly reduces happiness
}

/**
 * Calculate optimal tax rate based on city needs.
 */
function getOptimalTaxRate(game) {
    const balance = typeof getCityPowerBalance === 'function' ? getCityPowerBalance(game) : { sufficient: true };
    const waterSat = typeof getWaterSatisfaction === 'function' ? getWaterSatisfaction(game) : 100;
    
    // If city has deficits, suggest moderate tax
    if (!balance.sufficient || waterSat < 80) {
        return TAX_RATES.MEDIUM;
    }
    
    // If city is doing well, can consider higher tax for expansion
    if (game.cityRating >= 70) {
        return TAX_RATES.HIGH;
    }
    
    return TAX_RATES.MEDIUM;
}

/**
 * Calculate city economic health score.
 */
function getEconomicHealth(game) {
    let score = 50; // Base score
    
    // Tax income contribution
    const taxIncome = getCityTaxIncome(game, TAX_RATES.MEDIUM);
    score += Math.min(20, taxIncome / 10);
    
    // Building diversity bonus
    const buildingTypes = new Set();
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.buildings[y][x]) {
                buildingTypes.add(game.buildings[y][x].type);
            }
        }
    }
    score += Math.min(15, buildingTypes.size * 3);
    
    // Employment rate bonus
    let totalWorkers = 0, employed = 0;
    if (game.people) {
        for (const npc of game.people) {
            if (npc.state === NPC_STATE.RETIRED || npc.state === NPC_STATE.UNEMPLOYED) continue;
            totalWorkers++;
            if (npc.state !== NPC_STATE.UNEMPLOYED) employed++;
        }
    }
    if (totalWorkers > 0) {
        score += Math.round((employed / totalWorkers) * 15);
    }
    
    // Population growth bonus
    if (game.population > 0) {
        score += Math.min(10, Math.log2(game.population / 50));
    }
    
    return Math.max(0, Math.min(100, score));
}

/**
 * Calculate cost to maintain a building.
 */
function getBuildingMaintenanceCost(building) {
    const baseCost = {
        'residential': 2,
        'commercial': 5,
        'industrial': 8,
        'power_plant': 10,
        'park': 0,
        'fire_station': 8,
        'police_station': 8,
        'hospital': 10,
        'stadium': 12,
        'school': 7,
    };
    
    const base = building.type in baseCost ? baseCost[building.type] : 3;
    return Math.round(base * (building.level || 1) * 0.5);
}

/**
 * Calculate total city maintenance costs.
 */
function getCityMaintenanceCosts(game) {
    let totalCost = 0;
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.buildings[y][x]) {
                totalCost += getBuildingMaintenanceCost(game.buildings[y][x]);
            }
        }
    }
    
    return totalCost;
}

/**
 * Calculate city budget balance.
 */
function getCityBudget(game) {
    const taxIncome = getCityTaxIncome(game, game.taxRate || TAX_RATES.MEDIUM);
    const npcTax = getNPCIncomeTax(game, game.taxRate || TAX_RATES.MEDIUM);
    const totalIncome = taxIncome + npcTax;
    const maintenanceCost = getCityMaintenanceCosts(game);
    
    return {
        income: totalIncome,
        expenses: maintenanceCost,
        balance: totalIncome - maintenanceCost,
        surplus: totalIncome >= maintenanceCost,
    };
}

/**
 * Update economy for a game tick.
 */
function updateEconomy(game) {
    if (!game.money && game.money !== 0) return;
    if (game.paused) return;
    
    const taxRate = game.taxRate || TAX_RATES.MEDIUM;
    const budget = getCityBudget(game);
    
    // Apply monthly maintenance costs (tax income already collected in gameTick)
    if (budget.balance < 0) {
        game.money += budget.balance; // Deduct deficit from city funds
    }
    
    // Bankruptcy consequences: deeply negative money triggers building decay and happiness loss
    if (game.money < -5000) {
        // Reduce city rating when deeply in debt
        game.cityRating = Math.max(0, game.cityRating - 1);
        
        // Random building decay proportional to debt severity
        const decayChance = Math.min(0.05, Math.abs(game.money) / 500000);
        for (let y = 0; y < GRID_H && y < 50; y++) {
            for (let x = 0; x < GRID_W && x < 80; x++) {
                const b = game.buildings[y] && game.buildings[y][x];
                if (b && b.level > 1 && Math.random() < decayChance) {
                    b.level--;
                    b.growthProgress = 0;
                }
            }
        }
    }
    
    // Track economic events (cap at 50 to prevent unbounded growth)
    if (!game.economicEvents) game.economicEvents = [];
    
    if (budget.balance < 0 && Math.random() < 0.1) {
        game.economicEvents.push({
            type: 'budget_deficit',
            month: game.month,
            year: game.year,
            balance: budget.balance,
        });
        if (game.economicEvents.length > 50) {
            game.economicEvents = game.economicEvents.slice(-50);
        }
    }
}

/**
 * Get economy tips for the player.
 */
function getEconomyTips(game) {
    const tips = [];
    const budget = getCityBudget(game);
    const taxRate = game.taxRate || TAX_RATES.MEDIUM;
    
    if (!budget.surplus) {
        tips.push(`Budget deficit: ${budget.balance}/tick. Consider lowering taxes or reducing maintenance.`);
    }
    
    if (taxRate >= TAX_RATES.VERY_HIGH) {
        tips.push('Very high taxes are hurting citizen happiness. Consider lowering them.');
    }
    
    if (taxRate <= TAX_RATES.LOW && game.population > 100) {
        tips.push('Low taxes mean less revenue for city services. Consider raising them.');
    }
    
    const health = getEconomicHealth(game);
    if (health < 40) {
        tips.push('Economic health is poor. Diversify your city with more building types.');
    }
    
    return tips;
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.TAX_RATES = TAX_RATES;
    window.getBuildingTax = getBuildingTax;
    window.getCityTaxIncome = getCityTaxIncome;
    window.getNPCTax = getNPCTax;
    window.getNPCIncomeTax = getNPCIncomeTax;
    window.getTaxHappinessImpact = getTaxHappinessImpact;
    window.getOptimalTaxRate = getOptimalTaxRate;
    window.getEconomicHealth = getEconomicHealth;
    window.getBuildingMaintenanceCost = getBuildingMaintenanceCost;
    window.getCityMaintenanceCosts = getCityMaintenanceCosts;
    window.getCityBudget = getCityBudget;
    window.updateEconomy = updateEconomy;
    window.getEconomyTips = getEconomyTips;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        TAX_RATES, getBuildingTax, getCityTaxIncome, getNPCTax,
        getNPCIncomeTax, getTaxHappinessImpact, getOptimalTaxRate,
        getEconomicHealth, getBuildingMaintenanceCost, getCityMaintenanceCosts,
        getCityBudget, updateEconomy, getEconomyTips,
    };
}
