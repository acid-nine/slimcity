// ============================================
// NPC System - Milestone 3: Pathfinding & Commute
// ============================================

/**
 * A* pathfinding on the road graph.
 * Returns an array of {x, y} waypoints from start to end.
 * If no path exists, returns empty array.
 */
function findPathOnRoads(startX, startY, endX, endY) {
    // Quick check: both positions must be on or near roads
    const startTile = getTile(startX, startY);
    const endTile = getTile(endX, endY);
    
    // If start isn't on a road, find nearest road tile
    let roadStartX = startX, roadStartY = startY;
    if (startTile !== TILE.ROAD) {
        const nearest = findNearestRoadTile(startX, startY);
        if (!nearest) return [];
        roadStartX = nearest.x;
        roadStartY = nearest.y;
    }
    
    // If end isn't on a road, find nearest road tile
    let roadEndX = endX, roadEndY = endY;
    if (endTile !== TILE.ROAD) {
        const nearest = findNearestRoadTile(endX, endY);
        if (!nearest) return [];
        roadEndX = nearest.x;
        roadEndY = nearest.y;
    }
    
    // If start and end are the same tile, return single waypoint
    if (roadStartX === roadEndX && roadStartY === roadEndY) {
        return [{ x: roadStartX, y: roadStartY }];
    }
    
    // A* algorithm
    const startKey = `${roadStartX},${roadStartY}`;
    const endKey = `${roadEndX},${roadEndY}`;
    
    // gScore: cost from start to this node
    const gScore = {};
    gScore[startKey] = 0;
    
    // fScore: gScore + heuristic (Manhattan distance)
    const fScore = {};
    fScore[startKey] = manhattan(roadStartX, roadStartY, roadEndX, roadEndY);
    
    // openSet: priority queue (simple array, sorted by fScore)
    const openSet = [startKey];
    
    // cameFrom: for path reconstruction
    const cameFrom = {};
    
    // closedSet: already evaluated
    const closedSet = new Set();
    
    while (openSet.length > 0) {
        // Find node with lowest fScore
        let currentIdx = 0;
        for (let i = 1; i < openSet.length; i++) {
            if (fScore[openSet[i]] < fScore[openSet[currentIdx]]) {
                currentIdx = i;
            }
        }
        
        const current = openSet[currentIdx];
        openSet.splice(currentIdx, 1);
        
        const [cx, cy] = current.split(',').map(Number);
        closedSet.add(current);
        
        // Check if we reached the end (within 1 tile)
        if (Math.abs(cx - roadEndX) <= 1 && Math.abs(cy - roadEndY) <= 1) {
            return reconstructPath(cameFrom, current, cx, cy, roadEndX, roadEndY);
        }
        
        // Get neighbors (adjacent road tiles)
        const neighbors = getRoadNeighbors(cx, cy);
        
        for (const neighbor of neighbors) {
            const nKey = `${neighbor.x},${neighbor.y}`;
            
            if (closedSet.has(nKey)) continue;
            
            // Cost to move to neighbor (Manhattan distance between adjacent tiles = 1)
            const tentativeG = gScore[current] + 1;
            
            if (tentativeG < (gScore[nKey] ?? Infinity)) {
                cameFrom[nKey] = current;
                gScore[nKey] = tentativeG;
                fScore[nKey] = tentativeG + manhattan(neighbor.x, neighbor.y, roadEndX, roadEndY);
                
                if (!openSet.includes(nKey)) {
                    openSet.push(nKey);
                }
            }
        }
    }
    
    // No path found
    return [];
}

/**
 * Get the tile type at a position
 */
function getTile(x, y) {
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return TILE.WATER;
    return game.grid[y][x];
}

/**
 * Find the nearest road tile to a position
 */
function findNearestRoadTile(startX, startY, maxDist = 20) {
    let best = null;
    let bestDist = Infinity;
    
    for (let dy = -maxDist; dy <= maxDist; dy++) {
        for (let dx = -maxDist; dx <= maxDist; dx++) {
            const nx = startX + dx, ny = startY + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.ROAD) {
                    const dist = Math.abs(dx) + Math.abs(dy);
                    if (dist < bestDist) {
                        bestDist = dist;
                        best = { x: nx, y: ny };
                    }
                }
            }
        }
    }
    return best;
}

/**
 * Get adjacent road tiles for a given tile
 */
function getRoadNeighbors(x, y) {
    const neighbors = [];
    const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    
    for (const [dx, dy] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
            if (game.grid[ny][nx] === TILE.ROAD) {
                neighbors.push({ x: nx, y: ny });
            }
        }
    }
    
    return neighbors;
}

/**
 * Reconstruct the path from cameFrom map
 */
function reconstructPath(cameFrom, current, cx, cy, endX, endY) {
    const path = [{ x: cx, y: cy }];
    
    let key = current;
    while (cameFrom[key]) {
        const [px, py] = key.split(',').map(Number);
        path.unshift({ x: px, y: py });
        key = cameFrom[key];
    }
    
    // Add end point if different from last waypoint
    const last = path[path.length - 1];
    if (last.x !== endX || last.y !== endY) {
        path.push({ x: endX, y: endY });
    }
    
    return path;
}

/**
 * Calculate Manhattan distance between two points
 */
function manhattan(x1, y1, x2, y2) {
    return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

/**
 * Update an NPC's commute path and state
 */
function updateNPCCommute(npc) {
    // Check if path needs recalculating
    const needsNewPath = !npc.commutePath || npc.commutePath.length === 0;
    
    if (needsNewPath) {
        let startX, startY, endX, endY;
        
        if (npc.state === NPC_STATE.COMMUTING_TO_WORK && npc.employed) {
            // Going from home to work
            startX = npc.homeX + 0.5;
            startY = npc.homeY + 0.5;
            endX = npc.workX + 0.5;
            endY = npc.workY + 0.5;
        } else if (npc.state === NPC_STATE.COMMUTING_HOME) {
            // Going from work to home
            startX = npc.workX + 0.5;
            startY = npc.workY + 0.5;
            endX = npc.homeX + 0.5;
            endY = npc.homeY + 0.5;
        } else {
            return;
        }
        
        // Find road tiles near start and end
        const startRoad = findNearestRoadTile(Math.round(startX), Math.round(startY));
        const endRoad = findNearestRoadTile(Math.round(endX), Math.round(endY));
        
        if (!startRoad || !endRoad) {
            npc.state = NPC_STATE.IDLE;
            return;
        }
        
        // Find path on roads
        const path = findPathOnRoads(startRoad.x, startRoad.y, endRoad.x, endRoad.y);
        
        if (path.length === 0) {
            // No path found - try walking directly
            npc.state = NPC_STATE.IDLE;
            return;
        }
        
        npc.commutePath = path;
        npc.currentWaypoint = 0;
        npc.totalCommutes++;
    }
    
    // Move toward current waypoint
    if (npc.commutePath && npc.currentWaypoint < npc.commutePath.length) {
        const target = npc.commutePath[npc.currentWaypoint];
        const dx = (target.x + 0.5) - npc.x;
        const dy = (target.y + 0.5) - npc.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < 0.3) {
            // Reached waypoint, move to next
            npc.currentWaypoint++;
        } else {
            // Move toward waypoint
            // Move toward waypoint (0.12 tiles/tick ≈ 6s per tile at 800ms tick rate)
            const speed = npc.speedMod * 0.12;
            npc.x += (dx / dist) * speed;
            npc.y += (dy / dist) * speed;
        }
    }
    
    // Check if reached final destination
    if (npc.commutePath && npc.currentWaypoint >= npc.commutePath.length) {
        const finalTarget = npc.commutePath[npc.commutePath.length - 1];
        const dx = (finalTarget.x + 0.5) - npc.x;
        const dy = (finalTarget.y + 0.5) - npc.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < 0.5) {
            // Reached destination - snap to building center
            if (npc.state === NPC_STATE.COMMUTING_TO_WORK) {
                npc.state = NPC_STATE.WORKING;
                npc.energy = Math.max(10, npc.energy - 20); // Commuting costs energy
                npc.commuteTimer = 300 + Math.floor(Math.random() * 60); // ~5 min at work
                // Snap to center of work building
                npc.x = npc.workX + 0.5;
                npc.y = npc.workY + 0.5;
            } else if (npc.state === NPC_STATE.COMMUTING_HOME) {
                npc.state = NPC_STATE.RESTING;
                npc.energy = Math.min(100, npc.energy + 30); // Resting at home restores energy
                npc.commuteTimer = 300 + Math.floor(Math.random() * 60); // ~5 min rest at home
                // Snap to center of home building
                npc.x = npc.homeX + 0.5;
                npc.y = npc.homeY + 0.5;
            }
            
            // Clear path
            npc.commutePath = [];
            npc.currentWaypoint = 0;
        }
    }
}

/**
 * Schedule commutes based on time of day
 */
function scheduleCommutes() {
    for (const npc of game.people) {
        npc.commuteTimer--;
        
        if (npc.commuteTimer <= 0) {
            if (npc.state === NPC_STATE.IDLE || npc.state === NPC_STATE.RESTING) {
                // Time to go to work
                if (npc.employed && npc.workX >= 0 && npc.workY >= 0) {
                    npc.state = NPC_STATE.COMMUTING_TO_WORK;
                    npc.commuteTimer = 300 + Math.floor(Math.random() * 60); // ~5 min at work
                }
            } else if (npc.state === NPC_STATE.WORKING) {
                // Time to go home
                npc.state = NPC_STATE.COMMUTING_HOME;
                npc.commuteTimer = 300 + Math.floor(Math.random() * 60); // ~5 min commute home
            }
        }
    }
}

/**
 * Update all NPCs - called each game tick
 */
function updateNPCs() {
    // Schedule commutes
    scheduleCommutes();
    
    // Update each NPC
    for (const npc of game.people) {
        if (npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.COMMUTING_HOME) {
            updateNPCCommute(npc);
        }
        
        // Unemployed NPCs look for jobs
        if (npc.state === NPC_STATE.UNEMPLOYED) {
            const job = findAvailableJob(npc.homeX, npc.homeY);
            if (job) {
                assignWorker(npc.id, job.x, job.y);
                npc.state = NPC_STATE.IDLE;
            } else {
                // Unemployed stress increases over time
                npc.stress = Math.min(100, npc.stress + 1);
                npc.happiness = Math.max(0, npc.happiness - 2);
            }
        }
        
        // Working NPCs gain productivity but lose energy
        if (npc.state === NPC_STATE.WORKING) {
            npc.energy = Math.max(0, npc.energy - 1);
            npc.daysAtJob++;
            
            // Long commutes reduce happiness
            const commuteDist = npc.commutePath ? npc.commutePath.length : 
                manhattan(npc.homeX, npc.homeY, npc.workX, npc.workY);
            if (commuteDist > 10) {
                npc.stress = Math.min(100, npc.stress + 0.5);
                npc.happiness = Math.max(0, npc.happiness - 0.5);
            }
        }
        
        // Resting NPCs recover energy
        if (npc.state === NPC_STATE.RESTING) {
            npc.energy = Math.min(100, npc.energy + 2);
        }
        
        // Idle NPCs at home
        if (npc.state === NPC_STATE.IDLE && npc.employed) {
            // Chance to start commuting if timer expired
            if (Math.random() < 0.01) {
                npc.state = NPC_STATE.COMMUTING_TO_WORK;
            }
        }
        
        // Update mood based on stats
        if (npc.happiness >= 70) npc.mood = 'happy';
        else if (npc.happiness >= 40) npc.mood = 'neutral';
        else if (npc.happiness >= 20) npc.mood = 'unhappy';
        else npc.mood = 'angry';
        
        // NPCs leave if extremely unhappy and unemployed
        if (!npc.employed && npc.happiness < 10 && Math.random() < 0.001) {
            // Remove from any building assignments
            for (let y = 0; y < GRID_H; y++) {
                for (let x = 0; x < GRID_W; x++) {
                    const b = game.buildings[y][x];
                    if (b) {
                        unassignFromBuilding(npc.id, x, y);
                    }
                }
            }
            // Remove from game
            const idx = game.people.indexOf(npc);
            if (idx !== -1) game.people.splice(idx, 1);
        }
    }
}
