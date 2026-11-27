// ============================================
// NPC System - Milestone 14: Education System
// ============================================

/**
 * Education levels an NPC can have.
 */
const EDUCATION_LEVEL = {
    UNLITERATE: 0,
    ELEMENTARY: 1,
    MIDDLE: 2,
    HIGH: 3,
    COLLEGE: 4,
    GRADUATE: 5,
};

const EDUCATION_NAMES = [
    'Unliteriate', 'Elementary', 'Middle School', 
    'High School', 'College', 'Graduate Degree'
];

const EDUCATION_COLORS = [
    '#636e72', '#b2bec3', '#74b9ff', '#0984e3', '#6c5ce7', '#a29bfe'
];

/**
 * Calculate the probability an NPC can advance their education.
 */
function getEducationAdvancementChance(npc, game) {
    if (npc.educationLevel === undefined || npc.educationLevel >= EDUCATION_LEVEL.GRADUATE) {
        return 0;
    }
    
    // Base chance increases with each level
    const baseChance = 0.001 * (npc.educationLevel + 1);
    
    // School proximity bonus
    const schoolEffect = getSchoolEffect(npc.homeX, npc.homeY, game);
    const schoolBonus = schoolEffect * 0.005;
    
    // Parental education bonus
    if (npc.parentsEducation !== undefined) {
        const parentBonus = (npc.parentsEducation / EDUCATION_LEVEL.GRADUATE) * 0.002;
        return Math.min(0.01, baseChance + schoolBonus + parentBonus);
    }
    
    return Math.min(0.008, baseChance + schoolBonus);
}

/**
 * Get education effect from nearby schools using radius-5 with decay.
 */
function getSchoolEffect(x, y, game) {
    let totalEffect = 0;
    
    for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.SCHOOL) {
                    const distance = Math.abs(dx) + Math.abs(dy);
                    const decay = 1 / (distance + 1);
                    totalEffect += decay;
                }
            }
        }
    }
    
    // Cap at reasonable level
    return Math.min(5, totalEffect);
}

/**
 * Process education advancement for all NPCs.
 */
function updateEducation(game) {
    if (!game.people) return;
    
    for (const npc of game.people) {
        if (!npc.alive) continue;
        if (npc.state === NPC_STATE.RETIRED) continue;
        
        // Only NPCs under 30 can advance education; children (6-17) advance faster at lower levels
        if (npc.age > 30) continue;
        if (npc.educationLevel >= EDUCATION_LEVEL.GRADUATE) continue;
        
        const chance = getEducationAdvancementChance(npc, game);
        
        if (Math.random() < chance) {
            npc.educationLevel++;
            
            // Education boosts salary potential
            if (npc.jobType) {
                npc.salaryMultiplier = (npc.salaryMultiplier || 1) + 0.1;
            }
            
            // Education improves productivity
            npc.productivity = Math.min(150, (npc.productivity || 100) + 5);
            
            // Education may increase happiness
            if (npc.happiness !== undefined) {
                npc.happiness = Math.min(100, npc.happiness + 2);
            }
        }
    }
}

/**
 * Check if a residential zone has access to education.
 */
function hasEducationAccess(x, y, game) {
    return getSchoolEffect(x, y, game) > 0;
}

/**
 * Calculate the education level of the city's population.
 */
 function getCityEducationLevel(game) {
    if (!game.people || game.people.length === 0) return 0;
    
    let totalLevel = 0, count = 0;
    
    for (const npc of game.people) {
        if (npc.state === NPC_STATE.RETIRED) continue;
        const level = npc.educationLevel !== undefined ? npc.educationLevel : 0;
        totalLevel += level;
        count++;
    }
    
    return count > 0 ? totalLevel / count : 0;
}

/**
 * Get education distribution across the population.
 */
function getEducationDistribution(game) {
    const dist = {};
    
    for (let i = 0; i <= EDUCATION_LEVEL.GRADUATE; i++) {
        dist[EDUCATION_NAMES[i]] = 0;
    }
    
    if (!game.people) return dist;
    
    for (const npc of game.people) {
        if (npc.state === NPC_STATE.RETIRED) continue;
        const level = npc.educationLevel !== undefined ? npc.educationLevel : 0;
        dist[EDUCATION_NAMES[level]]++;
    }
    
    return dist;
}

/**
 * Calculate the percentage of population with college degree or higher.
 */
function getCollegeGraduationRate(game) {
    if (!game.people || game.people.length === 0) return 0;
    
    let collegeOrHigher = 0, count = 0;
    
    for (const npc of game.people) {
        if (npc.state === NPC_STATE.RETIRED) continue;
        const level = npc.educationLevel !== undefined ? npc.educationLevel : 0;
        if (level >= EDUCATION_LEVEL.COLLEGE) collegeOrHigher++;
        count++;
    }
    
    return count > 0 ? collegeOrHigher / count * 100 : 0;
}

/**
 * Get literacy rate (everyone with at least elementary education).
 */
function getLiteracyRate(game) {
    if (!game.people || game.people.length === 0) return 0;
    
    let literate = 0, count = 0;
    
    for (const npc of game.people) {
        if (npc.state === NPC_STATE.RETIRED) continue;
        const level = npc.educationLevel !== undefined ? npc.educationLevel : 0;
        if (level >= EDUCATION_LEVEL.ELEMENTARY) literate++;
        count++;
    }
    
    return count > 0 ? literate / count * 100 : 0;
}

/**
 * Calculate productivity bonus from education.
 */
function getEducationProductivityBonus(npc, game) {
    if (!npc || npc.educationLevel === undefined) return 0;
    
    const level = npc.educationLevel;
    
    // Each education level gives a small productivity boost
    const baseBoost = level * 5;
    
    // School proximity bonus
    const schoolEffect = getSchoolEffect(npc.homeX, npc.homeY, game);
    const proximityBonus = Math.min(10, schoolEffect * 2);
    
    return Math.min(30, baseBoost + proximityBonus);
}

/**
 * Check if a building (school) can operate with students.
 */
function getSchoolCapacityUtilization(x, y, game) {
    if (!game.buildings[y][x] || game.grid[y][x] !== TILE.SCHOOL) {
        return 0;
    }
    
    const school = game.buildings[y][x];
    const capacity = (school.level || 1) * 50; // Each level supports 50 students
    
    // Count nearby residential population
    let nearbyPopulation = 0;
    for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.ZONE_RESIDENTIAL && game.buildings[ny][nx]) {
                    nearbyPopulation += game.buildings[ny][nx].population || 20;
                }
            }
        }
    }
    
    const utilization = Math.min(1, capacity / Math.max(1, nearbyPopulation));
    return utilization;
}

/**
 * Get education tips for the player.
 */
function getEducationTips(game) {
    const tips = [];
    const avgLevel = getCityEducationLevel(game);
    const literacy = getLiteracyRate(game);
    const collegeRate = getCollegeGraduationRate(game);
    
    // Count schools
    const schoolCount = countBuildingsOfType(TILE.SCHOOL, game);
    
    if (schoolCount === 0 && game.population > 50) {
        tips.push('Build schools to improve education levels and NPC productivity.');
    }
    
    if (literacy < 80) {
        tips.push(`Literacy rate is ${literacy.toFixed(1)}%. Build more schools to improve.`);
    }
    
    if (collegeRate < 10 && game.population > 200) {
        tips.push('Consider building higher-level schools to produce college-educated citizens.');
    }
    
    if (avgLevel < EDUCATION_LEVEL.MIDDLE && game.population > 100) {
        tips.push('Average education is below middle school. Invest in education infrastructure.');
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
    window.EDUCATION_LEVEL = EDUCATION_LEVEL;
    window.EDUCATION_NAMES = EDUCATION_NAMES;
    window.EDUCATION_COLORS = EDUCATION_COLORS;
    window.getEducationAdvancementChance = getEducationAdvancementChance;
    window.getSchoolEffect = getSchoolEffect;
    window.updateEducation = updateEducation;
    window.hasEducationAccess = hasEducationAccess;
    window.getCityEducationLevel = getCityEducationLevel;
    window.getEducationDistribution = getEducationDistribution;
    window.getCollegeGraduationRate = getCollegeGraduationRate;
    window.getLiteracyRate = getLiteracyRate;
    window.getEducationProductivityBonus = getEducationProductivityBonus;
    window.getSchoolCapacityUtilization = getSchoolCapacityUtilization;
    window.getEducationTips = getEducationTips;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        EDUCATION_LEVEL, EDUCATION_NAMES, EDUCATION_COLORS,
        getEducationAdvancementChance, getSchoolEffect, updateEducation,
        hasEducationAccess, getCityEducationLevel, getEducationDistribution,
        getCollegeGraduationRate, getLiteracyRate, getEducationProductivityBonus,
        getSchoolCapacityUtilization, getEducationTips,
    };
}
