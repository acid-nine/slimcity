// ============================================
// NPC System - Milestone 12: Road Access & Connectivity
// ============================================

/**
 * Check if a tile is a road or road-accessible.
 */
function isRoad(x, y, game) {
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return false;
    return game.grid[y][x] === TILE.ROAD;
}

/**
 * Check if a building has road access using BFS.
 * Returns true if the building can reach any road within 1 tile.
 */
function hasRoadAccess(x, y, game) {
    // Check all 8 adjacent tiles for a road
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (isRoad(nx, ny, game)) return true;
            }
        }
    }
    return false;
}

/**
 * Check if two positions are connected by roads using BFS.
 * Returns true if there's a continuous path of roads between them.
 */
function isRoadConnected(x1, y1, x2, y2, game) {
    if (x1 === x2 && y1 === y2) return true;

    // Both positions must be within bounds and have road access
    if (x1 < 0 || x1 >= GRID_W || y1 < 0 || y1 >= GRID_H) return false;
    if (x2 < 0 || x2 >= GRID_W || y2 < 0 || y2 >= GRID_H) return false;
    if (!hasRoadAccess(x1, y1, game) || !hasRoadAccess(x2, y2, game)) return false;

    // BFS from (x1, y1) to find (x2, y2) through roads
    const visited = new Set();
    const queue = [{ x: x1, y: y1 }];
    visited.add(`${x1},${y1}`);

    while (queue.length > 0) {
        const current = queue.shift();

        // Check all 4 cardinal directions
        const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        for (const [dx, dy] of dirs) {
            const nx = current.x + dx;
            const ny = current.y + dy;

            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;

            if (nx === x2 && ny === y2) return true;

            const key = `${nx},${ny}`;
            if (visited.has(key)) continue;

            if (game.grid[ny][nx] === TILE.ROAD) {
                visited.add(key);
                queue.push({ x: nx, y: ny });
            }
        }
    }

    return false;
}

/**
 * Check if a building is connected to the city road network.
 * A building needs road access AND the road network must connect to other buildings.
 */
function isConnectedToNetwork(x, y, game) {
    // First check road access
    if (!hasRoadAccess(x, y, game)) return false;

    // Then check if there are other buildings reachable via roads
    let connectedBuildings = 0;

    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;

            // Check if this is a road
            if (!isRoad(nx, ny, game)) continue;

            // BFS from this road tile to find other buildings
            const visited = new Set();
            const queue = [{ x: nx, y: ny }];
            visited.add(`${nx},${ny}`);

            while (queue.length > 0) {
                const current = queue.shift();

                const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
                for (const [dxx, dyy] of dirs) {
                    const nnx = current.x + dxx;
                    const nny = current.y + dyy;

                    if (nnx < 0 || nnx >= GRID_W || nny < 0 || nny >= GRID_H) continue;

                    const key = `${nnx},${nny}`;
                    if (visited.has(key)) continue;

                    if (game.grid[nny][nnx] === TILE.ROAD) {
                        visited.add(key);
                        queue.push({ x: nnx, y: nny });
                    } else if (game.buildings[nny][nnx] && !(nnx === x && nny === y)) {
                        // Found another building via road network (exclude starting building)
                        connectedBuildings++;
                    }
                }
            }
        }
    }

    return connectedBuildings > 0;
}

/**
 * Calculate the shortest road path between two buildings.
 * Returns { distance, path } or null if no path exists.
 */
function findRoadPath(x1, y1, x2, y2, game) {
    if (!hasRoadAccess(x1, y1, game) || !hasRoadAccess(x2, y2, game)) return null;

    // Find nearest road to start
    const startRoad = findNearestRoad(x1, y1, game);
    if (!startRoad) return null;

    // Find nearest road to end
    const endRoad = findNearestRoad(x2, y2, game);
    if (!endRoad) return null;

    // BFS for shortest path through roads
    const visited = new Set();
    const parent = new Map();
    const queue = [{ x: startRoad.x, y: startRoad.y }];
    visited.add(`${startRoad.x},${startRoad.y}`);
    parent.set(`${startRoad.x},${startRoad.y}`, null);

    while (queue.length > 0) {
        const current = queue.shift();

        if (current.x === endRoad.x && current.y === endRoad.y) {
            // Reconstruct path
            const path = [];
            let key = `${endRoad.x},${endRoad.y}`;
            while (key !== null) {
                const [px, py] = key.split(',').map(Number);
                path.unshift({ x: px, y: py });
                key = parent.get(key) ? `${parent.get(key).x},${parent.get(key).y}` : null;
            }
            return { distance: path.length, path };
        }

        const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        for (const [dx, dy] of dirs) {
            const nx = current.x + dx;
            const ny = current.y + dy;

            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;

            const key = `${nx},${ny}`;
            if (visited.has(key)) continue;

            if (game.grid[ny][nx] === TILE.ROAD) {
                visited.add(key);
                parent.set(key, current);
                queue.push({ x: nx, y: ny });
            }
        }
    }

    return null; // No path found
}

/**
 * Find the nearest road tile to a position.
 */
function findNearestRoad(x, y, game) {
    // Check adjacent tiles first
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.ROAD) {
                    return { x: nx, y: ny };
                }
            }
        }
    }
    return null;
}

/**
 * Count connected buildings in the road network.
 * Returns the size of the connected component containing (x, y).
 * Excludes the building at (x, y) itself.
 */
function getConnectedBuildingCount(x, y, game) {
    if (!hasRoadAccess(x, y, game)) return 0;

    const startRoad = findNearestRoad(x, y, game);
    if (!startRoad) return 0;

    const visited = new Set();
    const queue = [{ x: startRoad.x, y: startRoad.y }];
    visited.add(`${startRoad.x},${startRoad.y}`);
    let buildingCount = 0;

    while (queue.length > 0) {
        const current = queue.shift();

        const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        for (const [dx, dy] of dirs) {
            const nx = current.x + dx;
            const ny = current.y + dy;

            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;

            const key = `${nx},${ny}`;
            if (visited.has(key)) continue;

            if (game.grid[ny][nx] === TILE.ROAD) {
                visited.add(key);
                queue.push({ x: nx, y: ny });
            } else if (game.buildings[ny][nx] && !(nx === x && ny === y)) {
                buildingCount++;
            }
        }
    }

    return buildingCount;
}

/**
 * Get road network statistics for the city.
 */
function getRoadStats(game) {
    let totalRoads = 0;
    let buildingsWithRoadAccess = 0;
    let totalBuildings = 0;
    let largestNetwork = 0;

    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.ROAD) totalRoads++;
            if (!game.buildings[y][x]) continue;

            totalBuildings++;
            if (hasRoadAccess(x, y, game)) buildingsWithRoadAccess++;
        }
    }

    // Find largest connected network
    const visited = new Set();
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.ROAD) {
                const key = `${x},${y}`;
                if (visited.has(key)) continue;

                // BFS to find network size
                let networkSize = 0;
                const queue = [{ x, y }];
                visited.add(key);

                while (queue.length > 0) {
                    const current = queue.shift();
                    networkSize++;

                    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
                    for (const [dx, dy] of dirs) {
                        const nx = current.x + dx;
                        const ny = current.y + dy;

                        if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;

                        const nkey = `${nx},${ny}`;
                        if (visited.has(nkey)) continue;

                        if (game.grid[ny][nx] === TILE.ROAD) {
                            visited.add(nkey);
                            queue.push({ x: nx, y: ny });
                        }
                    }
                }

                largestNetwork = Math.max(largestNetwork, networkSize);
            }
        }
    }

    return {
        totalRoads,
        totalBuildings,
        buildingsWithRoadAccess,
        roadCoverage: totalBuildings > 0 ? (buildingsWithRoadAccess / totalBuildings * 100).toFixed(1) : 0,
        largestNetwork,
    };
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.hasRoadAccess = hasRoadAccess;
    window.isRoadConnected = isRoadConnected;
    window.isConnectedToNetwork = isConnectedToNetwork;
    window.findRoadPath = findRoadPath;
    window.findNearestRoad = findNearestRoad;
    window.getConnectedBuildingCount = getConnectedBuildingCount;
    window.getRoadStats = getRoadStats;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        hasRoadAccess, isRoadConnected, isConnectedToNetwork,
        findRoadPath, findNearestRoad, getConnectedBuildingCount, getRoadStats,
    };
}
