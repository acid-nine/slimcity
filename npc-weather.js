// ============================================
// NPC System - Milestone 20: Weather & Seasons
// ============================================

/**
 * Season definitions with their effects.
 */
const SEASONS = {
    SPRING: 'spring',
    SUMMER: 'summer',
    AUTUMN: 'autumn',
    WINTER: 'winter',
};

const SEASON_DATA = {
    [SEASONS.SPRING]: {
        temperatureMod: 0,
        rainChance: 0.4,
        cropGrowthMod: 1.2,
        pollutionDispersion: 1.3,
        description: 'Mild temperatures with frequent rain showers',
    },
    [SEASONS.SUMMER]: {
        temperatureMod: 15,
        rainChance: 0.15,
        cropGrowthMod: 1.5,
        pollutionDispersion: 0.8,
        description: 'Hot and dry, occasional thunderstorms',
    },
    [SEASONS.AUTUMN]: {
        temperatureMod: -5,
        rainChance: 0.35,
        cropGrowthMod: 0.8,
        pollutionDispersion: 1.1,
        description: 'Cooling temperatures with increasing rainfall',
    },
    [SEASONS.WINTER]: {
        temperatureMod: -15,
        rainChance: 0.3,
        cropGrowthMod: 0.3,
        pollutionDispersion: 0.5,
        description: 'Cold with snow and ice',
    },
};

/**
 * Weather types for the current day.
 */
const WEATHER_TYPES = {
    SUNNY: 'sunny',
    CLOUDY: 'cloudy',
    RAINY: 'rainy',
    STORMY: 'stormy',
    SNOWY: 'snowy',
    FOGGY: 'foggy',
};

/**
 * Get the current season based on game month.
 */
function getCurrentSeason(game) {
    const month = game.month || 1;
    if (month >= 3 && month <= 5) return SEASONS.SPRING;
    if (month >= 6 && month <= 8) return SEASONS.SUMMER;
    if (month >= 9 && month <= 11) return SEASONS.AUTUMN;
    return SEASONS.WINTER;
}

/**
 * Get season data for a given season.
 */
function getSeasonData(season) {
    return SEASON_DATA[season] || SEASON_DATA[SEASONS.SPRING];
}

/**
 * Generate today's weather based on season and randomness.
 */
function generateWeather(game) {
    const season = getCurrentSeason(game);
    const data = getSeasonData(season);
    
    let weatherType;
    const roll = Math.random();
    
    if (season === SEASONS.WINTER) {
        if (roll < 0.3) weatherType = WEATHER_TYPES.SNOWY;
        else if (roll < 0.5) weatherType = WEATHER_TYPES.CLOUDY;
        else if (roll < 0.7) weatherType = WEATHER_TYPES.FOGGY;
        else if (roll < 0.85) weatherType = WEATHER_TYPES.RAINY;
        else weatherType = WEATHER_TYPES.SUNNY;
    } else if (season === SEASONS.SUMMER) {
        if (roll < 0.4) weatherType = WEATHER_TYPES.SUNNY;
        else if (roll < 0.6) weatherType = WEATHER_TYPES.CLOUDY;
        else if (roll < 0.75) weatherType = WEATHER_TYPES.STORMY;
        else if (roll < 0.9) weatherType = WEATHER_TYPES.RAINY;
        else weatherType = WEATHER_TYPES.FOGGY;
    } else {
        // Spring/Autumn
        if (roll < 0.3) weatherType = WEATHER_TYPES.SUNNY;
        else if (roll < 0.5) weatherType = WEATHER_TYPES.CLOUDY;
        else if (roll < 0.75) weatherType = WEATHER_TYPES.RAINY;
        else if (roll < 0.85) weatherType = WEATHER_TYPES.FOGGY;
        else weatherType = WEATHER_TYPES.STORMY;
    }
    
    return {
        type: weatherType,
        season: season,
        temperatureMod: data.temperatureMod,
        rainChance: data.rainChance,
    };
}

/**
 * Calculate weather impact on NPC happiness.
 */
function getWeatherHappinessImpact(weather) {
    let impact = 0;
    
    switch (weather.type) {
        case WEATHER_TYPES.SUNNY:
            impact = 5;
            break;
        case WEATHER_TYPES.CLOUDY:
            impact = 0;
            break;
        case WEATHER_TYPES.RAINY:
            impact = -3;
            break;
        case WEATHER_TYPES.STORMY:
            impact = -8;
            break;
        case WEATHER_TYPES.SNOWY:
            impact = -5;
            break;
        case WEATHER_TYPES.FOGGY:
            impact = -2;
            break;
    }
    
    // Winter penalties
    if (weather.season === SEASONS.WINTER) {
        impact -= 3;
    }
    
    // Summer heat penalty
    if (weather.season === SEASONS.SUMMER && weather.type === WEATHER_TYPES.SUNNY) {
        impact -= 2;
    }
    
    return impact;
}

/**
 * Calculate weather impact on traffic speed.
 */
function getWeatherTrafficImpact(weather) {
    switch (weather.type) {
        case WEATHER_TYPES.SUNNY:
            return 1.0;
        case WEATHER_TYPES.CLOUDY:
            return 0.95;
        case WEATHER_TYPES.RAINY:
            return 0.8;
        case WEATHER_TYPES.STORMY:
            return 0.6;
        case WEATHER_TYPES.SNOWY:
            return 0.5;
        case WEATHER_TYPES.FOGGY:
            return 0.7;
        default:
            return 1.0;
    }
}

/**
 * Calculate weather impact on pollution dispersion.
 */
function getWeatherPollutionImpact(weather) {
    const season = getCurrentSeason(gameRef());
    const data = getSeasonData(season);
    
    let dispersion = data.pollutionDispersion;
    
    // Rain helps disperse pollution
    if (weather.type === WEATHER_TYPES.RAINY || weather.type === WEATHER_TYPES.STORMY) {
        dispersion *= 1.5;
    }
    
    // Snow traps pollution
    if (weather.type === WEATHER_TYPES.SNOWY) {
        dispersion *= 0.5;
    }
    
    return dispersion;
}

/**
 * Helper to get current game reference for pollution impact.
 */
function gameRef() {
    return global.game || {};
}

/**
 * Update weather for a game tick.
 */
function updateWeatherSystem(game) {
    if (!game.weather) {
        game.weather = generateWeather(game);
    }
    
    // Change weather at start of new month
    if (!game._lastWeatherMonth || game._lastWeatherMonth !== game.month) {
        game.weather = generateWeather(game);
        game._lastWeatherMonth = game.month;
        
        // Record weather history
        if (!game.weatherHistory) game.weatherHistory = [];
        game.weatherHistory.push({
            month: game.month,
            year: game.year,
            type: game.weather.type,
            season: game.weather.season,
        });
        
        // Keep last 24 months of history
        if (game.weatherHistory.length > 24) {
            game.weatherHistory = game.weatherHistory.slice(-24);
        }
    }
}

/**
 * Get city weather summary.
 */
function getWeatherSummary(game) {
    const weather = game.weather || generateWeather(game);
    const season = getCurrentSeason(game);
    const seasonData = getSeasonData(season);
    
    return {
        current: weather,
        season: season,
        seasonDescription: seasonData.description,
        happinessImpact: getWeatherHappinessImpact(weather),
        trafficImpact: getWeatherTrafficImpact(weather),
    };
}

/**
 * Get weather tips for the player.
 */
function getWeatherTips(game) {
    const tips = [];
    const weather = game.weather || generateWeather(game);
    
    if (weather.type === WEATHER_TYPES.STORMY) {
        tips.push('Severe storm warning! Power outages may occur.');
    }
    
    if (weather.type === WEATHER_TYPES.SNOWY && getCurrentSeason(game) === SEASONS.WINTER) {
        tips.push('Heavy snowfall expected. Roads may be slippery.');
    }
    
    if (weather.type === WEATHER_TYPES.RAINY && getCurrentSeason(game) === SEASONS.SPRING) {
        tips.push('Spring rains may cause flooding in low areas.');
    }
    
    // Check weather history for patterns
    if (game.weatherHistory && game.weatherHistory.length >= 3) {
        const recent = game.weatherHistory.slice(-3);
        const stormCount = recent.filter(w => w.type === WEATHER_TYPES.STORMY).length;
        if (stormCount >= 2) {
            tips.push('Frequent storms detected. Consider building storm shelters.');
        }
    }
    
    return tips;
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.SEASONS = SEASONS;
    window.WEATHER_TYPES = WEATHER_TYPES;
    window.SEASON_DATA = SEASON_DATA;
    window.getCurrentSeason = getCurrentSeason;
    window.getSeasonData = getSeasonData;
    window.generateWeather = generateWeather;
    window.getWeatherHappinessImpact = getWeatherHappinessImpact;
    window.getWeatherTrafficImpact = getWeatherTrafficImpact;
    window.updateWeatherSystem = updateWeatherSystem;
    window.getWeatherSummary = getWeatherSummary;
    window.getWeatherTips = getWeatherTips;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        SEASONS, WEATHER_TYPES, SEASON_DATA, getCurrentSeason, getSeasonData,
        generateWeather, getWeatherHappinessImpact, getWeatherTrafficImpact,
        updateWeatherSystem, getWeatherSummary, getWeatherTips,
    };
}
