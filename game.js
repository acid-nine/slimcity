// ============================================
// SimCity Clone - Enhanced Game Engine v2
// ============================================

const TILE = {
    EMPTY: 0,
    ROAD: 1,
    ZONE_RESIDENTIAL: 2,
    ZONE_COMMERCIAL: 3,
    ZONE_INDUSTRIAL: 4,
    POWER_PLANT: 5,
    PARK: 6,
    WATER: 7,
    FIRE_STATION: 8,
    POLICE_STATION: 9,
    HOSPITAL: 10,
    STADIUM: 11,
    SCHOOL: 12,
};

// Grid dimensions
const GRID_W = 80;
const GRID_H = 50;
const CELL_SIZE = 16;

// Game state
let game = {
    money: 30000,
    population: 0,
    month: 1,
    year: 1,
    paused: false,
    tickInterval: null,
    tickRate: 800,
    grid: [],
    buildings: [],
    selectedTool: 'road',
    hoveredTile: null,
    cameraX: 0,
    cameraY: 0,
    zoom: 1.0,
    minZoom: 0.4,
    maxZoom: 3.0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    totalTaxIncome: 0,
    cityRating: 50,
    pollution: 0,
    trash: 0,
    education: 0,
    waterSupply: 0,
    people: [], // Walking pedestrians
    maxPeople: 50,
};

// Canvas setup
const canvas = document.getElementById('city-grid');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    const container = document.getElementById('main-area');
    canvas.width = container.clientWidth - 260;
    canvas.height = container.clientHeight - 30;
}

// Initialize grid with terrain
function initGrid() {
    game.grid = [];
    game.buildings = [];
    
    for (let y = 0; y < GRID_H; y++) {
        game.grid[y] = [];
        game.buildings[y] = [];
        for (let x = 0; x < GRID_W; x++) {
            // Water borders
            if (x === 0 || x === GRID_W - 1 || y === 0 || y === GRID_H - 1) {
                game.grid[y][x] = TILE.WATER;
            } else {
                // Create some terrain variation
                const noise = Math.sin(x * 0.15) * Math.cos(y * 0.12) + 
                              Math.sin(x * 0.08 + y * 0.1) * 0.5;
                
                if (noise > 1.2) {
                    game.grid[y][x] = TILE.WATER; // Lake/river
                } else {
                    game.grid[y][x] = TILE.EMPTY;
                }
            }
            game.buildings[y][x] = null;
        }
    }
    
    // Create a nice river running through
    const riverCenter = Math.floor(GRID_H * 0.4);
    for (let x = 2; x < GRID_W - 2; x++) {
        const riverY = riverCenter + Math.floor(Math.sin(x * 0.2) * 2);
        if (riverY > 2 && riverY < GRID_H - 2) {
            game.grid[riverY][x] = TILE.WATER;
            game.grid[riverY + 1][x] = TILE.WATER;
        }
    }
}

// Draw the city grid
function draw() {
    if (!canvas || !ctx) return;
    
    // Wait for canvas to have valid dimensions
    if (canvas.width <= 0 || canvas.height <= 0) {
        requestAnimationFrame(draw);
        return;
    }
    
    const offsetX = game.cameraX;
    const offsetY = game.cameraY;
    const zoom = game.zoom || 1.0;
    const cs = CELL_SIZE * zoom;
    
    // Prevent division by zero
    if (cs <= 0) { requestAnimationFrame(draw); return; }
    
    // Calculate visible area with padding
    const startX = Math.max(0, Math.floor(-offsetX / cs) - 1);
    const startY = Math.max(0, Math.floor(-offsetY / cs) - 1);
    const endX = Math.min(GRID_W, Math.ceil((canvas.width - offsetX) / cs) + 1);
    const endY = Math.min(GRID_H, Math.ceil((canvas.height - offsetY) / cs) + 1);
    
    // Draw grass background
    ctx.fillStyle = '#2d5a27';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw grid tiles
    for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
            const px = x * cs + offsetX;
            const py = y * cs + offsetY;
            
            drawTile(x, y, px, py, zoom);
        }
    }
    
    // Draw hover highlight
    if (game.hoveredTile && !game.isDragging) {
        const { x, y } = game.hoveredTile;
        if (x >= 0 && x < GRID_W && y >= 0 && y < GRID_H) {
            const px = x * cs + offsetX;
            const py = y * cs + offsetY;
            
            ctx.strokeStyle = game._hoverNoAccess ? '#ff4444' : '#ff4466';
            ctx.lineWidth = 2 / zoom;
            ctx.strokeRect(px, py, cs, cs);
            ctx.lineWidth = 1 / zoom;
        }
    }
    
    // Draw walking people
    drawNPCs(zoom);
    
    // Draw car traffic on roads
    drawCars(zoom);
    
    requestAnimationFrame(draw);
}

// Draw a single tile
function drawTile(x, y, px, py, zoom) {
    const cs = CELL_SIZE * zoom;
    const tile = game.grid[y][x];
    const b = game.buildings[y][x];
    
    // Base terrain
    if (tile === TILE.WATER) {
        const wave = Math.sin(Date.now() / 600 + x * 0.4 + y * 0.3) * 12;
        ctx.fillStyle = `rgb(${20 + wave}, ${140 + wave}, ${220 + wave})`;
    } else {
        // Grass with subtle variation
        const shade = Math.sin(x * 0.5) * Math.cos(y * 0.5) * 8;
        ctx.fillStyle = `rgb(${45 + shade}, ${90 + shade}, ${39 + shade})`;
    }
    ctx.fillRect(px, py, cs, cs);
    
    // Grid lines (subtle)
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.strokeRect(px, py, cs, cs);
    
    if (tile === TILE.WATER) return;
    
    // Draw road
    if (tile === TILE.ROAD) {
        drawRoad(x, y, px, py, zoom);
        return;
    }
    
    // Draw zone
    if (tile >= TILE.ZONE_RESIDENTIAL && tile <= TILE.ZONE_INDUSTRIAL) {
        const zoneColors = {
            [TILE.ZONE_RESIDENTIAL]: '#4ade80',
            [TILE.ZONE_COMMERCIAL]: '#60a5fa',
            [TILE.ZONE_INDUSTRIAL]: '#fbbf24',
        };
        
        const color = zoneColors[tile];
        ctx.fillStyle = color + '33'; // Transparent fill
        ctx.fillRect(px + 1, py + 1, cs - 2, cs - 2);
        
        // Zone icon
        ctx.font = `${Math.max(8, cs - 4)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const icons = { [TILE.ZONE_RESIDENTIAL]: '🏘️', [TILE.ZONE_COMMERCIAL]: '🏢', [TILE.ZONE_INDUSTRIAL]: '🏭' };
        ctx.fillText(icons[tile] || '', px + cs / 2, py + cs / 2);
    }
    
    // Draw special buildings
    if (tile === TILE.POWER_PLANT) {
        ctx.font = `${Math.max(8, cs - 2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', px + cs / 2, py + cs / 2);
    }
    
    if (tile === TILE.PARK) {
        ctx.font = `${Math.max(8, cs - 2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🌳', px + cs / 2, py + cs / 2);
    }
    
    if (tile === TILE.FIRE_STATION) {
        ctx.font = `${Math.max(8, cs - 2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🚒', px + cs / 2, py + cs / 2);
    }
    
    if (tile === TILE.POLICE_STATION) {
        ctx.font = `${Math.max(8, cs - 2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🚔', px + cs / 2, py + cs / 2);
    }
    
    if (tile === TILE.HOSPITAL) {
        ctx.font = `${Math.max(8, cs - 2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🏥', px + cs / 2, py + cs / 2);
    }
    
    if (tile === TILE.STADIUM) {
        ctx.font = `${Math.max(8, cs - 2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🏟️', px + cs / 2, py + cs / 2);
    }
    
    // Draw building on top of zone tiles
    if (b) {
        drawBuilding(px, py, b, tile, zoom);
    }
}

// Draw road with connections
function drawRoad(x, y, px, py, zoom) {
    const cs = CELL_SIZE * zoom;
    ctx.fillStyle = '#5a5a5a';
    ctx.fillRect(px, py, cs, cs);
    
    const dirs = [
        { dx: 0, dy: -1 }, // north
        { dx: 1, dy: 0 },  // east
        { dx: 0, dy: 1 },  // south
        { dx: -1, dy: 0 }, // west
    ];
    
    const connected = dirs.map(d => {
        const nx = x + d.dx;
        const ny = y + d.dy;
        return nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H && game.grid[ny][nx] === TILE.ROAD;
    });
    
    // Road surface
    ctx.fillStyle = '#6b6b6b';
    ctx.fillRect(px + 1, py + 1, cs - 2, cs - 2);
    
    // Draw connecting segments
    if (connected[0]) { // north
        ctx.fillRect(px + cs / 2 - 1, py - cs + 1, 2, cs - 1);
    }
    if (connected[1]) { // east
        ctx.fillRect(px + cs, py + cs / 2 - 1, cs - 1, 2);
    }
    if (connected[2]) { // south
        ctx.fillRect(px + cs / 2 - 1, py + cs, 2, cs - 1);
    }
    if (connected[3]) { // west
        ctx.fillRect(px - cs + 1, py + cs / 2 - 1, cs - 1, 2);
    }
    
    // Center line dashes
    ctx.fillStyle = '#888844';
    ctx.fillRect(px + cs / 2 - 0.5, py, 1, cs);
    ctx.fillRect(px, py + cs / 2 - 0.5, cs, 1);
}

// Draw a developed building
function drawBuilding(px, py, building, zoneType, zoom) {
    const cs = CELL_SIZE * zoom;
    const s = cs - 2; // building footprint size
    
    if (zoneType === TILE.ZONE_RESIDENTIAL) {
        drawResidentialBuilding(px, py, s, building, zoom);
    } else if (zoneType === TILE.ZONE_COMMERCIAL) {
        drawCommercialBuilding(px, py, s, building, zoom);
    } else if (zoneType === TILE.ZONE_INDUSTRIAL) {
        drawIndustrialBuilding(px, py, s, building, zoom);
    } else {
        // Fallback: generic building
        drawGenericBuilding(px, py, s, building, zoom);
    }
}

function drawResidentialBuilding(px, py, size, building, zoom) {
    const w = size * 0.85;
    const h = size * (0.35 + building.level * 0.12);
    const bx = px + (size - w) / 2;
    const by = py + size - h; // anchored to bottom
    
    // House body
    const wallColors = ['#d4a574', '#c9956b', '#deb887', '#e8c9a0'];
    ctx.fillStyle = wallColors[building.level % wallColors.length];
    ctx.fillRect(bx, by + h * 0.25, w, h * 0.75);
    
    // Roof (triangle)
    ctx.fillStyle = '#8b4513';
    ctx.beginPath();
    ctx.moveTo(bx - size * 0.05, by + h * 0.28);
    ctx.lineTo(bx + w / 2, by);
    ctx.lineTo(bx + w + size * 0.05, by + h * 0.28);
    ctx.closePath();
    ctx.fill();
    
    // Door
    ctx.fillStyle = '#5c3317';
    const doorW = Math.max(2, w * 0.15);
    const doorH = Math.max(3, h * 0.35);
    ctx.fillRect(bx + w / 2 - doorW / 2, py + size - doorH, doorW, doorH);
    
    // Windows (lit = powered)
    ctx.fillStyle = building.power ? '#ffff99' : '#3a3a1a';
    const winSize = Math.max(1.5, Math.round(2.5 * zoom));
    const winY = by + h * 0.4;
    if (w > size * 0.4) {
        ctx.fillRect(bx + w * 0.15, winY, winSize, winSize);
        ctx.fillRect(bx + w * 0.7 - winSize, winY, winSize, winSize);
    }
    
    // Chimney for higher levels
    if (building.level >= 2) {
        const chimW = Math.max(1.5, zoom);
        const chimH = size * 0.15;
        ctx.fillStyle = '#a0522d';
        ctx.fillRect(bx + w * 0.7, by - chimH, chimW, chimH);
    }
}

function drawCommercialBuilding(px, py, size, building, zoom) {
    const w = size * 0.8;
    const h = size * (0.45 + building.level * 0.1);
    const bx = px + (size - w) / 2;
    const by = py + size - h; // anchored to bottom
    
    // Office body
    const officeColors = ['#64748b', '#475569', '#94a3b8', '#78909c'];
    ctx.fillStyle = officeColors[Math.min(building.level - 1, 3)];
    ctx.fillRect(bx, by, w, h);
    
    // Flat roof overhang
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx - size * 0.03, by, w + size * 0.06, Math.max(2, 3 * zoom));
    
    // Windows grid (lit = powered)
    ctx.fillStyle = building.power ? '#fef08a' : '#1e293b';
    const winW = Math.max(1.5, Math.round(2.5 * zoom));
    const winH = Math.max(1.5, Math.round(2 * zoom));
    const cols = Math.min(building.level + 1, 4);
    const rows = Math.min(building.level, 4);
    const gap = Math.max(3, Math.round(4 * zoom));
    
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            ctx.fillRect(
                bx + gap + c * gap,
                by + gap + r * gap,
                winW, winH
            );
        }
    }
    
    // Entrance
    ctx.fillStyle = '#1e293b';
    const doorW = Math.max(3, w * 0.2);
    const doorH = Math.max(4, h * 0.25);
    ctx.fillRect(bx + w / 2 - doorW / 2, py + size - doorH, doorW, doorH);
}

function drawIndustrialBuilding(px, py, size, building, zoom) {
    const w = size * 0.85;
    const h = size * (0.35 + building.level * 0.1);
    const bx = px + (size - w) / 2;
    const by = py + size - h; // anchored to bottom
    
    // Factory body
    const factoryColors = ['#a16207', '#92400e', '#b45309', '#78350f'];
    ctx.fillStyle = factoryColors[Math.min(building.level - 1, 3)];
    ctx.fillRect(bx, by + h * 0.15, w, h * 0.85);
    
    // Flat roof with slight overhang
    ctx.fillStyle = '#44403c';
    ctx.fillRect(bx - size * 0.02, by + h * 0.12, w + size * 0.04, Math.max(2, 3 * zoom));
    
    // Smokestack
    const stackW = Math.max(2, Math.round(3 * zoom));
    const stackH = h * 0.55;
    ctx.fillStyle = '#78716c';
    ctx.fillRect(bx + w * 0.75, by - stackH + h * 0.15, stackW, stackH);
    
    // Smoke puffs (animated)
    if (building.power) {
        const t = Date.now() / 500;
        ctx.fillStyle = 'rgba(120, 120, 120, 0.4)';
        for (let i = 0; i < 3; i++) {
            const smokeY = by - stackH + h * 0.15 - (i + 1) * size * 0.08;
            const smokeX = bx + w * 0.75 + stackW / 2 + Math.sin(t + i) * size * 0.04;
            const smokeR = Math.max(1, zoom) * (1 + i * 0.5);
            ctx.beginPath();
            ctx.arc(smokeX, smokeY, smokeR, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Loading bay doors
    ctx.fillStyle = '#44403c';
    const bayW = Math.max(3, w * 0.2);
    const bayH = Math.max(3, h * 0.3);
    ctx.fillRect(bx + w * 0.15, py + size - bayH, bayW, bayH);
    ctx.fillRect(bx + w * 0.6, py + size - bayH, bayW, bayH);
    
    // Windows (small, industrial)
    ctx.fillStyle = building.power ? '#fef9c3' : '#292524';
    const winSize = Math.max(1, Math.round(2 * zoom));
    ctx.fillRect(bx + w * 0.4, by + h * 0.3, winSize, winSize);
}

function drawGenericBuilding(px, py, size, building, zoom) {
    const w = size * 0.8;
    const h = size * (0.4 + building.level * 0.1);
    const bx = px + (size - w) / 2;
    const by = py + size - h;
    
    ctx.fillStyle = '#888';
    ctx.fillRect(bx, by, w, h);
    
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = Math.max(0.5, 1 * zoom);
    ctx.strokeRect(bx, by, w, h);
}

// ============================================
// Walking People System
// ============================================

// Find all road tiles and build adjacency graph
function getRoadGraph() {
    const roads = [];
    const roadSet = new Set();
    
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.ROAD) {
                roads.push({ x, y });
                roadSet.add(`${x},${y}`);
            }
        }
    }
    
    // Build adjacency list
    const adj = {};
    for (const r of roads) {
        const key = `${r.x},${r.y}`;
        adj[key] = [];
        
        const dirs = [[0,-1],[1,0],[0,1],[-1,0]];
        for (const [dx, dy] of dirs) {
            const nx = r.x + dx, ny = r.y + dy;
            if (roadSet.has(`${nx},${ny}`)) {
                adj[key].push({ x: nx, y: ny });
            }
        }
    }
    
    return { roads, roadSet, adj };
}

// Find residential tiles (spawn points)
function getResidentialTiles() {
    const tiles = [];
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.grid[y][x] === TILE.ZONE_RESIDENTIAL && !game.buildings[y][x]) {
                tiles.push({ x, y });
            }
        }
    }
    return tiles;
}

// Find destination tiles (commercial/industrial)
function getDestinationTiles() {
    const tiles = [];
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if ((game.grid[y][x] === TILE.ZONE_COMMERCIAL || game.grid[y][x] === TILE.ZONE_INDUSTRIAL) && !game.buildings[y][x]) {
                tiles.push({ x, y });
            }
        }
    }
    return tiles;
}

// Find nearest road tile to a position
function findNearestRoad(x, y, maxDist = 10) {
    let best = null;
    let bestDist = Infinity;
    
    for (let dy = -maxDist; dy <= maxDist; dy++) {
        for (let dx = -maxDist; dx <= maxDist; dx++) {
            const nx = x + dx, ny = y + dy;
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

// Create a new person
function createPerson() {
    const resTiles = getResidentialTiles();
    if (resTiles.length === 0) return null;
    
    const start = resTiles[Math.floor(Math.random() * resTiles.length)];
    const destTiles = getDestinationTiles();
    let dest;
    if (destTiles.length > 0) {
        dest = destTiles[Math.floor(Math.random() * destTiles.length)];
    } else {
        // No destinations, just wander
        dest = { x: start.x + Math.floor(Math.random() * 10 - 5), y: start.y + Math.floor(Math.random() * 10 - 5) };
    }
    
    const roadGraph = getRoadGraph();
    const startRoad = findNearestRoad(start.x, start.y);
    if (!startRoad) return null;
    
    const colors = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff922b', '#cc5de8', '#20c997'];
    
    return {
        x: startRoad.x + 0.5,
        y: startRoad.y + 0.5,
        targetX: dest.x + 0.5,
        targetY: dest.y + 0.5,
        speed: 0.02 + Math.random() * 0.02,
        color: colors[Math.floor(Math.random() * colors.length)],
        currentRoad: startRoad,
        path: [],
        wanderTimer: 0,
        bobPhase: Math.random() * Math.PI * 2,
    };
}

// Simple pathfinding on road graph
function findPath(start, end) {
    const roadGraph = getRoadGraph();
    const startKey = `${start.x},${start.y}`;
    const endKey = `${end.x},${end.y}`;
    
    if (!roadGraph.adj[startKey] || !roadGraph.adj[endKey]) return [];
    
    // BFS pathfinding
    const visited = new Set();
    const queue = [[start]];
    visited.add(startKey);
    
    while (queue.length > 0) {
        const path = queue.shift();
        const current = path[path.length - 1];
        const currentKey = `${current.x},${current.y}`;
        
        if (Math.abs(current.x - end.x) <= 1 && Math.abs(current.y - end.y) <= 1) {
            return path;
        }
        
        const neighbors = roadGraph.adj[currentKey] || [];
        for (const neighbor of neighbors) {
            const nKey = `${neighbor.x},${neighbor.y}`;
            if (!visited.has(nKey)) {
                visited.add(nKey);
                queue.push([...path, neighbor]);
            }
        }
    }
    
    return [];
}

// Update all people
function updatePeople() {
    // Spawn new people if we have population and room
    const targetPeople = Math.min(game.maxPeople, game.population);
    
    while (game.people.length < targetPeople && game.people.length < game.maxPeople) {
        const person = createPerson();
        if (person) game.people.push(person);
        else break;
    }
    
    // Update each person
    for (let i = game.people.length - 1; i >= 0; i--) {
        const p = game.people[i];
        
        // Calculate distance to target
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < 0.5) {
            // Reached destination, pick new one
            const destTiles = getDestinationTiles();
            if (destTiles.length > 0) {
                const newDest = destTiles[Math.floor(Math.random() * destTiles.length)];
                p.targetX = newDest.x + 0.5;
                p.targetY = newDest.y + 0.5;
            } else {
                // Wander randomly
                p.targetX = p.x + (Math.random() - 0.5) * 10;
                p.targetY = p.y + (Math.random() - 0.5) * 10;
            }
        }
        
        // Move toward target
        if (dist > 0.1) {
            // Check if on a road
            const tileX = Math.round(p.x);
            const tileY = Math.round(p.y);
            
            if (tileX >= 0 && tileX < GRID_W && tileY >= 0 && tileY < GRID_H) {
                if (game.grid[tileY][tileX] === TILE.ROAD) {
                    // Move along road toward target
                    const moveX = (dx / dist) * p.speed;
                    const moveY = (dy / dist) * p.speed;
                    
                    const newX = p.x + moveX;
                    const newY = p.y + moveY;
                    
                    // Check if new position is on a road
                    const newTileX = Math.round(newX);
                    const newTileY = Math.round(newY);
                    
                    if (newTileX >= 0 && newTileX < GRID_W && newTileY >= 0 && newTileY < GRID_H) {
                        if (game.grid[newTileY][newTileX] === TILE.ROAD) {
                            p.x = newX;
                            p.y = newY;
                        } else {
                            // Try to find nearest road
                            const nearestRoad = findNearestRoad(Math.round(p.x), Math.round(p.y));
                            if (nearestRoad) {
                                p.targetX = nearestRoad.x + 0.5;
                                p.targetY = nearestRoad.y + 0.5;
                            }
                        }
                    } else {
                        const nearestRoad = findNearestRoad(Math.round(p.x), Math.round(p.y));
                        if (nearestRoad) {
                            p.targetX = nearestRoad.x + 0.5;
                            p.targetY = nearestRoad.y + 0.5;
                        }
                    }
                } else {
                    // Not on road, find nearest road
                    const nearestRoad = findNearestRoad(Math.round(p.x), Math.round(p.y));
                    if (nearestRoad) {
                        p.targetX = nearestRoad.x + 0.5;
                        p.targetY = nearestRoad.y + 0.5;
                    }
                }
            }
        }
        
        // Remove people that are too far off the map
        if (p.x < -10 || p.x > GRID_W + 10 || p.y < -10 || p.y > GRID_H + 10) {
            game.people.splice(i, 1);
        }
        
        // Animate bob
        p.bobPhase += 0.15;
    }
}

// Draw all people
function drawPeople(zoom) {
    const cs = CELL_SIZE * zoom;
    
    for (const p of game.people) {
        const px = p.x * cs + game.cameraX;
        const py = p.y * cs + game.cameraY;
        
        // Skip if off screen
        if (px < -10 || px > canvas.width + 10 || py < -10 || py > canvas.height + 10) continue;
        
        // Bob animation
        const bob = Math.sin(p.bobPhase) * 1.5;
        const personSize = Math.max(2, Math.round(3 * zoom));
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(px, py + personSize / 2, personSize * 0.8, personSize * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Body
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py + bob, personSize / 2, 0, Math.PI * 2);
        ctx.fill();
        
        // Head
        const headSize = personSize * 0.5;
        ctx.fillStyle = '#ffdbac';
        ctx.beginPath();
        ctx.arc(px, py - personSize * 0.4 + bob, headSize, 0, Math.PI * 2);
        ctx.fill();
        
        // Outline
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = Math.max(0.3, 0.5 * zoom);
        ctx.beginPath();
        ctx.arc(px, py + bob, personSize / 2, 0, Math.PI * 2);
        ctx.stroke();
    }
}

// Tool selection
document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        game.selectedTool = btn.dataset.tool;
        
        const toolNames = {
            'road': 'Road ($10)',
            'zone-residential': 'Residential Zone ($50)',
            'zone-commercial': 'Commercial Zone ($50)',
            'zone-industrial': 'Industrial Zone ($75)',
            'power-plant': 'Power Plant ($5,000)',
            'park': 'Park ($200)',
            'fire-station': 'Fire Station ($3,000)',
            'police-station': 'Police Station ($3,000)',
            'hospital': 'Hospital ($5,000)',
            'stadium': 'Stadium ($10,000)',
            'bulldoze': 'Bulldoze ($10)',
            'inspect': 'Inspect Building',
        };
        updateStatus(`Selected: ${toolNames[game.selectedTool] || game.selectedTool}`);
    });
});

// Pause
document.getElementById('pause-btn').addEventListener('click', () => {
    game.paused = !game.paused;
    document.getElementById('pause-btn').textContent = game.paused ? '▶️ Play' : '⏸️ Pause';
    updateStatus(game.paused ? 'Game Paused' : 'Game Resumed');
});

// Save
document.getElementById('save-btn').addEventListener('click', () => {
    saveGame();
});

// Load
document.getElementById('load-btn').addEventListener('click', () => {
    if (game.paused) {
        // Auto-pause before loading
        game.paused = true;
        document.getElementById('pause-btn').textContent = '▶️ Play';
    }
    
    const loaded = loadGame();
    if (loaded) {
        updateStatus('📂 Game loaded successfully!');
    } else {
        updateStatus('❌ No saved game found.');
    }
});

document.getElementById('modal-close').addEventListener('click', () => {
    document.getElementById('modal-overlay').classList.add('hidden');
});

// Mouse wheel zoom
canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    
    const zoomFactor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    const newZoom = Math.max(game.minZoom, Math.min(game.maxZoom, game.zoom * zoomFactor));
    
    // Zoom towards mouse position
    const ratio = newZoom / game.zoom;
    game.cameraX = mx - (mx - game.cameraX) * ratio;
    game.cameraY = my - (my - game.cameraY) * ratio;
    game.zoom = newZoom;
    
    updateStatus(`Zoom: ${Math.round(game.zoom * 100)}%`);
}, { passive: false });

// Canvas mouse events
canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    
    if (e.button === 1 || (e.button === 0 && e.altKey) || (e.button === 2)) {
        game.isDragging = true;
        game.dragStartX = mx;
        game.dragStartY = my;
        canvas.style.cursor = 'grabbing';
        return;
    }
    
    if (e.button === 0) {
        // Check for NPC click first (only when not using a tool)
        if (game.selectedTool === 'inspect' || !game.selectedTool) {
            const npc = findNPCAtPosition(mx, my);
            if (npc) {
                showNPCInspectModal(npc);
                return;
            }
        }
        handleTileClick(mx, my);
    }
});

// Right-click context menu prevention for panning
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    
    if (game.isDragging) {
        game.cameraX += mx - game.dragStartX;
        game.cameraY += my - game.dragStartY;
        game.dragStartX = mx;
        game.dragStartY = my;
        return;
    }
    
    const tileX = Math.floor((mx - game.cameraX) / (CELL_SIZE * game.zoom));
    const tileY = Math.floor((my - game.cameraY) / (CELL_SIZE * game.zoom));
    
    if (tileX >= 0 && tileX < GRID_W && tileY >= 0 && tileY < GRID_H) {
        game.hoveredTile = { x: tileX, y: tileY };
        
        const tile = game.grid[tileY][tileX];
        const b = game.buildings[tileY][tileX];
        let info = `(${tileX}, ${tileY})`;
        
        const names = {
            [TILE.EMPTY]: 'Empty Land',
            [TILE.ROAD]: 'Road',
            [TILE.ZONE_RESIDENTIAL]: 'Residential Zone',
            [TILE.ZONE_COMMERCIAL]: 'Commercial Zone',
            [TILE.ZONE_INDUSTRIAL]: 'Industrial Zone',
            [TILE.POWER_PLANT]: 'Power Plant',
            [TILE.PARK]: 'Park',
            [TILE.FIRE_STATION]: 'Fire Station',
            [TILE.POLICE_STATION]: 'Police Station',
            [TILE.HOSPITAL]: 'Hospital',
            [TILE.STADIUM]: 'Stadium',
            [TILE.WATER]: 'Water',
        };
        
        info += ` | ${names[tile] || 'Unknown'}`;
        
        // Show road access status for undeveloped zones
        if (tile >= TILE.ZONE_RESIDENTIAL && tile <= TILE.ZONE_INDUSTRIAL && !b) {
            const hasAccess = hasRoadAccess(tileX, tileY);
            const powered = hasPower(tileX, tileY);
            info += ` | Road: ${hasAccess ? '✅' : '❌'} | Power: ${powered ? '✅' : '❌'}`;
            
            // Store state for draw() to render the red highlight
            game._hoverNoAccess = !hasAccess || !powered;
        } else if (b) {
            info += ` | Lv${b.level} | ${b.population} pop`;
            if (!b.power) {
                info += ' (NO POWER!)';
            }
        }
        
        updateStatus(info);
    } else {
        game.hoveredTile = null;
    }
});

canvas.addEventListener('mouseup', () => {
    game.isDragging = false;
    canvas.style.cursor = 'crosshair';
});

canvas.addEventListener('mouseleave', () => {
    game.isDragging = false;
    game.hoveredTile = null;
});

// Handle tile click
function handleTileClick(mx, my) {
    const tileX = Math.floor((mx - game.cameraX) / (CELL_SIZE * game.zoom));
    const tileY = Math.floor((my - game.cameraY) / (CELL_SIZE * game.zoom));
    
    if (tileX < 0 || tileX >= GRID_W || tileY < 0 || tileY >= GRID_H) return;
    if (game.grid[tileY][tileX] === TILE.WATER) {
        updateStatus('Cannot build on water!');
        return;
    }
    
    const tool = game.selectedTool;
    
    switch (tool) {
        case 'road': placeRoad(tileX, tileY); break;
        case 'zone-residential': placeZone(tileX, tileY, TILE.ZONE_RESIDENTIAL, 'Residential', 50); break;
        case 'zone-commercial': placeZone(tileX, tileY, TILE.ZONE_COMMERCIAL, 'Commercial', 50); break;
        case 'zone-industrial': placeZone(tileX, tileY, TILE.ZONE_INDUSTRIAL, 'Industrial', 75); break;
        case 'power-plant': placeBuilding(tileX, tileY, TILE.POWER_PLANT, 5000); break;
        case 'park': placeBuilding(tileX, tileY, TILE.PARK, 200); break;
        case 'fire-station': placeBuilding(tileX, tileY, TILE.FIRE_STATION, 3000); break;
        case 'police-station': placeBuilding(tileX, tileY, TILE.POLICE_STATION, 3000); break;
        case 'hospital': placeBuilding(tileX, tileY, TILE.HOSPITAL, 5000); break;
        case 'stadium': placeBuilding(tileX, tileY, TILE.STADIUM, 10000); break;
        case 'bulldoze': bulldoze(tileX, tileY); break;
        case 'inspect': inspectTile(tileX, tileY); break;
    }
}

function placeRoad(x, y) {
    if (game.grid[y][x] !== TILE.EMPTY) { updateStatus('Place on empty land only!'); return; }
    if (game.money < 10) { updateStatus('Not enough money!'); return; }
    game.money -= 10;
    game.grid[y][x] = TILE.ROAD;
    updateUI();
}

function placeZone(x, y, type, name, cost) {
    if (game.grid[y][x] !== TILE.EMPTY) { updateStatus('Place on empty land only!'); return; }
    if (game.money < cost) { updateStatus('Not enough money!'); return; }
    
    const hasAccess = hasRoadAccess(x, y);
    game.money -= cost;
    game.grid[y][x] = type;
    updateUI();
    
    if (hasAccess) {
        updateStatus(`${name} zone placed - will develop when population needs it!`);
    } else {
        updateStatus(`${name} zone placed - build a road nearby for it to develop!`);
    }
}

function placeBuilding(x, y, type, cost) {
    if (game.grid[y][x] !== TILE.EMPTY) { updateStatus('Place on empty land only!'); return; }
    if (game.money < cost) { updateStatus('Not enough money!'); return; }
    game.money -= cost;
    game.grid[y][x] = type;
    updateUI();
}

function bulldoze(x, y) {
    if (game.grid[y][x] === TILE.EMPTY || game.grid[y][x] === TILE.WATER) {
        updateStatus('Nothing to bulldoze.'); return;
    }
    if (game.money < 10) { updateStatus('Not enough money!'); return; }
    
    // Remove NPC assignments before destroying building
    if (game.buildings[y][x]) {
        onBuildingDestroyed(x, y);
    }
    
    // Refund partial cost (net cost is $10 minus refund)
    const refund = Math.floor(getBuildingCost(game.grid[y][x]) * 0.3);
    game.money -= (10 - refund);
    
    game.buildings[y][x] = null;
    if (game.grid[y][x] !== TILE.WATER) {
        game.grid[y][x] = TILE.EMPTY;
    }
    
    updateUI();
    updateStatus(`Bulldozed! +$${refund} refund`);
}

function getBuildingCost(type) {
    const costs = {
        [TILE.POWER_PLANT]: 5000,
        [TILE.PARK]: 200,
        [TILE.FIRE_STATION]: 3000,
        [TILE.POLICE_STATION]: 3000,
        [TILE.HOSPITAL]: 5000,
        [TILE.STADIUM]: 10000,
    };
    return costs[type] || 0;
}

function inspectTile(x, y) {
    const tile = game.grid[y][x];
    const b = game.buildings[y][x];
    
    const names = {
        [TILE.EMPTY]: 'Empty Land',
        [TILE.ROAD]: 'Road',
        [TILE.ZONE_RESIDENTIAL]: 'Residential Zone',
        [TILE.ZONE_COMMERCIAL]: 'Commercial Zone',
        [TILE.ZONE_INDUSTRIAL]: 'Industrial Zone',
        [TILE.POWER_PLANT]: 'Power Plant',
        [TILE.PARK]: 'Park',
        [TILE.FIRE_STATION]: 'Fire Station',
        [TILE.POLICE_STATION]: 'Police Station',
        [TILE.HOSPITAL]: 'Hospital',
        [TILE.STADIUM]: 'Stadium',
        [TILE.WATER]: 'Water',
    };
    
    let content = `<p>${names[tile] || 'Unknown'} at (${x}, ${y})</p>`;
    
    if (b) {
        content += '<hr style="margin:10px 0;border-color:#0f3460">';
        content += `<div class="modal-stat"><span>Level:</span><span>${b.level}</span></div>`;
        content += `<div class="modal-stat"><span>Population:</span><span>${b.population}</span></div>`;
        content += `<div class="modal-stat"><span>Jobs:</span><span>${b.jobs || 0}</span></div>`;
        content += `<div class="modal-stat"><span>Tax/Month:</span><span>$${b.taxIncome || 0}</span></div>`;
        content += `<div class="modal-stat"><span>Powered:</span><span>${b.power ? '✅' : '❌'}</span></div>`;
        content += `<div class="modal-stat"><span>Growth:</span><span>${Math.round(b.growthProgress || 0)}%</span></div>`;
        
        // Show NPCs inside this building
        const residents = getResidentsAtBuilding(x, y);
        const workers = getWorkersAtBuilding(x, y);
        
        if (tile === TILE.ZONE_RESIDENTIAL && residents.length > 0) {
            content += '<hr style="margin:10px 0;border-color:#0f3460">';
            content += '<p style="color:#4ade80;font-weight:bold;margin:5px 0">🏠 Residents:';
            content += ` <span style="color:#fff">${residents.length}/${b.maxResidents || '∞'}</span></p>`;
            for (const npc of residents) {
                const stateIcons = {
                    WORKING: '🏢', COMMUTING_HOME: '🏠', RESTING: '😴', COMMUTING_TO_WORK: '💼', IDLE: '😐'
                };
                const icon = stateIcons[npc.state] || '❓';
                content += `<div style="padding:3px 8px;margin:2px 0;background:rgba(74,222,128,0.1);border-radius:4px;font-size:12px">`;
                content += `${icon} <strong>${npc.name}</strong> · ${npc.gender === 'M' ? '♂' : '♀'} ${npc.age}y`;
                content += ` · 😊${npc.happiness}% · ⚡${npc.energy}%`;
                content += `</div>`;
            }
        }
        
        if ((tile === TILE.ZONE_COMMERCIAL || tile === TILE.ZONE_INDUSTRIAL) && workers.length > 0) {
            content += '<hr style="margin:10px 0;border-color:#0f3460">';
            const maxW = b.maxWorkers || workers.length;
            content += `<p style="color:#60a5fa;font-weight:bold;margin:5px 0">`;
            content += tile === TILE.ZONE_COMMERCIAL ? '🏢' : '🏭';
            content += ` Workers: <span style="color:#fff">${workers.length}/${maxW}</span></p>`;
            for (const npc of workers) {
                const stateIcons = {
                    COMMUTING_TO_WORK: '💼', WORKING: '⚙️', COMMUTING_HOME: '🏠', IDLE: '😐'
                };
                const icon = stateIcons[npc.state] || '❓';
                content += `<div style="padding:3px 8px;margin:2px 0;background:rgba(96,165,250,0.1);border-radius:4px;font-size:12px">`;
                content += `${icon} <strong>${npc.name}</strong> · ${npc.gender === 'M' ? '♂' : '♀'} ${npc.age}y`;
                content += ` · 😊${npc.happiness}% · ⚡${npc.energy}%`;
                if (npc.productivity) content += ` · 📊${Math.round(npc.productivity * 100)}% prod`;
                content += `</div>`;
            }
        }
    } else if (tile >= TILE.ZONE_RESIDENTIAL && tile <= TILE.ZONE_INDUSTRIAL) {
        content += '<p>Zone placed. Needs road access to develop.</p>';
    } else if (tile === TILE.FIRE_STATION) {
        content += '<p>Protects nearby area from fires. Reduces pollution spread.</p>';
    } else if (tile === TILE.POLICE_STATION) {
        content += '<p>Reduces crime and increases safety rating.</p>';
    } else if (tile === TILE.HOSPITAL) {
        content += '<p>Improves health and happiness of nearby residents.</p>';
    } else if (tile === TILE.STADIUM) {
        content += '<p>Major attraction. Boosts city rating and tourism income.</p>';
    }
    
    showModal(names[tile] || 'Building', content);
}

function showModal(title, content) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-content').innerHTML = content;
    document.getElementById('modal-overlay').classList.remove('hidden');
}

/**
 * Get all NPCs that live in a residential building
 */
function getResidentsAtBuilding(bx, by) {
    return (game.people || []).filter(npc => npc.homeX === bx && npc.homeY === by);
}

/**
 * Get all NPCs that work at a commercial/industrial building
 */
function getWorkersAtBuilding(bx, by) {
    return (game.people || []).filter(npc => npc.workX === bx && npc.workY === by);
}

/**
 * Find an NPC at a given screen position (for click detection)
 */
function findNPCAtPosition(sx, sy) {
    const people = game.people || [];
    // Sort by Y for depth ordering (same as drawNPCs)
    const sorted = [...people].sort((a, b) => a.y - b.y);
    
    for (const npc of sorted) {
        const cs = CELL_SIZE * game.zoom;
        const px = npc.x * cs + game.cameraX;
        const py = npc.y * cs + game.cameraY;
        
        // Hit area: slightly larger than the NPC sprite
        const hitRadius = 10 * game.zoom;
        const dx = sx - px;
        const dy = sy - py;
        if (dx * dx + dy * dy <= hitRadius * hitRadius) {
            return npc;
        }
    }
    return null;
}

/**
 * Show detailed NPC info modal
 */
function showNPCInspectModal(npc) {
    const stateNames = {
        'idle': '😐 Idle',
        'commuting_to_work': '💼 Commuting to Work',
        'working': '⚙️ Working',
        'commuting_home': '🏠 Commuting Home',
        'resting': '😴 Resting',
        'unemployed': '🔍 Unemployed',
        'retired': '🧓 Retired',
    };
    
    const moodNames = {
        happy: '😊 Happy',
        neutral: '😐 Neutral',
        unhappy: '😟 Unhappy',
        angry: '😡 Angry',
    };
    
    let content = '';
    content += `<div style="text-align:center;margin-bottom:10px">`;
    content += `<div style="font-size:32px">${npc.gender === 'M' ? '👨' : '👩'}</div>`;
    content += `<div style="font-size:16px;font-weight:bold;color:#e94560;margin-top:4px">${npc.fullName || npc.name}</div>`;
    content += `</div>`;
    
    content += '<hr style="margin:10px 0;border-color:#0f3460">';
    content += `<div class="modal-stat"><span>Age:</span><span>${npc.age} years</span></div>`;
    content += `<div class="modal-stat"><span>Gender:</span><span>${npc.gender === 'M' ? '♂ Male' : '♀ Female'}</span></div>`;
    content += `<div class="modal-stat"><span>Personality:</span><span>${npc.personality || 'normal'}</span></div>`;
    content += `<div class="modal-stat"><span>State:</span><span>${stateNames[npc.state] || npc.state}</span></div>`;
    
    content += '<hr style="margin:10px 0;border-color:#0f3460">';
    content += '<p style="color:#4ade80;font-weight:bold;margin:5px 0">📊 Stats</p>';
    content += `<div class="modal-stat"><span>😊 Happiness:</span><span>${npc.happiness}%</span></div>`;
    content += `<div class="modal-stat"><span>⚡ Energy:</span><span>${npc.energy}%</span></div>`;
    content += `<div class="modal-stat"><span>📈 Productivity:</span><span>${Math.round((npc.productivity || 1) * 100)}%</span></div>`;
    content += `<div class="modal-stat"><span>😰 Stress:</span><span>${npc.stress || 0}%</span></div>`;
    content += `<div class="modal-stat"><span>😊 Satisfaction:</span><span>${npc.satisfaction || 0}%</span></div>`;
    
    if (npc.employed) {
        content += '<hr style="margin:10px 0;border-color:#0f3460">';
        content += '<p style="color:#60a5fa;font-weight:bold;margin:5px 0">💼 Employment</p>';
        content += `<div class="modal-stat"><span>Salary:</span><span>$${(npc.salary || 0).toLocaleString()}/mo</span></div>`;
        content += `<div class="modal-stat"><span>Tax/Month:</span><span>$${(npc.taxContribution || 0).toLocaleString()}</span></div>`;
        content += `<div class="modal-stat"><span>Job Type:</span><span>${npc.jobType === 'commercial' ? '🏢 Office' : '🏭 Factory'}</span></div>`;
        content += `<div class="modal-stat"><span>Days at Job:</span><span>${npc.daysAtJob || 0}</span></div>`;
        if (npc.workX >= 0) {
            content += `<div class="modal-stat"><span>Work:</span><span>Building at (${npc.workX}, ${npc.workY})</span></div>`;
        }
    } else {
        content += '<hr style="margin:10px 0;border-color:#0f3460">';
        content += '<p style="color:#fbbf24;font-weight:bold;margin:5px 0">🔍 Job Search</p>';
        content += `<div class="modal-stat"><span>Days Unemployed:</span><span>${npc.unemployedDays || 0}</span></div>`;
    }
    
    if (npc.homeX >= 0) {
        content += '<hr style="margin:10px 0;border-color:#0f3460">';
        content += `<p style="color:#a78bfa;font-weight:bold;margin:5px 0">🏠 Home</p>`;
        content += `<div class="modal-stat"><span>Location:</span><span>Building at (${npc.homeX}, ${npc.homeY})</span></div>`;
    }
    
    if (npc.commutePath && npc.commutePath.length > 0) {
        content += `<div class="modal-stat"><span>Commute Distance:</span><span>${npc.commutePath.length} tiles</span></div>`;
    }
    content += `<div class="modal-stat"><span>Total Commutes:</span><span>${npc.totalCommutes || 0}</span></div>`;
    
    showModal(npc.fullName || npc.name, content);
}

function updateStatus(text) {
    document.getElementById('status-text').textContent = text;
}

// Check road access (4 directions)
function hasRoadAccess(x, y) {
    // Check within 2 tiles for road access (more forgiving)
    for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.ROAD) return true;
            }
        }
    }
    return false;
}

// Check nearby park (radius 4)
function hasNearbyPark(x, y, radius = 4) {
    for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === TILE.PARK) return true;
            }
        }
    }
    return false;
}

// Check nearby services
function hasNearbyService(x, y, serviceType, radius = 6) {
    for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
                if (game.grid[ny][nx] === serviceType) return true;
            }
        }
    }
    return false;
}

// Count nearby roads
function countNearbyRoads(x, y) {
    let count = 0;
    const dirs = [[0,-1],[1,0],[0,1],[-1,0]];
    for (const [dx, dy] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
            if (game.grid[ny][nx] === TILE.ROAD) count++;
        }
    }
    return count;
}

// Check power availability
function hasPower(x, y) {
    let generation = 0;
    for (let py = 0; py < GRID_H; py++) {
        for (let px = 0; px < GRID_W; px++) {
            if (game.grid[py][px] === TILE.POWER_PLANT) generation += 100;
        }
    }
    
    // If there's at least one power plant, all zones can develop.
    // Power limits growth speed rather than blocking development entirely.
    if (generation > 0) return true;
    
    // No power plants = no powered buildings (but zones can still develop initially)
    return false;
}

// Game tick - monthly simulation
function gameTick() {
    if (game.paused) return;
    
    // Update NPC behavior (stats, commute, jobs, emigration, aging, particles)
    updateNPCBehaviorM7();
    
    // Update building growth and decay
    updateBuildingGrowth(game);
    
    // Update fire system
    if (typeof updateFires === 'function') {
        updateFires(game);
    }
    
    // Update police system
    if (typeof updatePolice === 'function') {
        updatePolice(game);
    }
    
    // Update healthcare system
    if (typeof updateHealth === 'function') {
        updateHealth(game);
    }
    
    // Update road access connectivity
    if (typeof getRoadStats === 'function') {
        getRoadStats(game); // side-effect: validates network on demand
    }
    
    // Update happiness/morale
    if (typeof getCityHappiness === 'function') {
        getCityHappiness(game);
    }
    
    // Update education system
    if (typeof updateEducation === 'function') {
        updateEducation(game);
    }
    
    // Update water & sewage system
    if (typeof updateWaterSystem === 'function') {
        updateWaterSystem(game);
    }
    
    // Update power grid
    if (typeof updatePowerGrid === 'function') {
        updatePowerGrid(game);
    }
    
    // Update economy & taxation
    if (typeof updateEconomy === 'function') {
        updateEconomy(game);
    }
    
    // Update crime & safety
    if (typeof updateCrimeSystem === 'function') {
        updateCrimeSystem(game);
    }
    
    // Update trash & sanitation
    if (typeof updateTrashSystem === 'function') {
        updateTrashSystem(game);
    }
    
    // Update weather & seasons
    if (typeof updateWeatherSystem === 'function') {
        updateWeatherSystem(game);
    }
    
    game.month++;
    if (game.month > 12) {
        game.month = 1;
        game.year++;
    }
    
    let totalTaxIncome = 0;
    let totalPopulation = 0;
    let totalJobs = 0;
    let housingUnits = 0;
    let residentialZones = 0;
    let commercialZones = 0;
    let industrialZones = 0;
    let developedCount = 0;
    
    // Count special buildings
    let powerPlants = 0, parks = 0, fireStations = 0, policeStations = 0, hospitals = 0, stadiums = 0;
    
    // Process grid
    for (let y = 1; y < GRID_H - 1; y++) {
        for (let x = 1; x < GRID_W - 1; x++) {
            const tile = game.grid[y][x];
            
            if (tile === TILE.ZONE_RESIDENTIAL) residentialZones++;
            if (tile === TILE.ZONE_COMMERCIAL) commercialZones++;
            if (tile === TILE.ZONE_INDUSTRIAL) industrialZones++;
            if (tile === TILE.POWER_PLANT) powerPlants++;
            if (tile === TILE.PARK) parks++;
            if (tile === TILE.FIRE_STATION) fireStations++;
            if (tile === TILE.POLICE_STATION) policeStations++;
            if (tile === TILE.HOSPITAL) hospitals++;
            if (tile === TILE.STADIUM) stadiums++;
            
            // Zone development
            if (tile >= TILE.ZONE_RESIDENTIAL && tile <= TILE.ZONE_INDUSTRIAL) {
                if (!game.buildings[y][x] && hasRoadAccess(x, y)) {
                    const powered = hasPower(x, y);
                    const nearPark = hasNearbyPark(x, y);
                    
                    let chance = 0.20; // Base chance - zones develop fairly quickly
                    if (powered) chance += 0.15;
                    if (nearPark) chance += 0.1;
                    if (countNearbyRoads(x, y) >= 3) chance += 0.1;
                    
                    // Residential zones develop if there's population demand OR
                    // if any residential zone has already developed (self-sustaining)
                    const residentialDeveloped = game.buildings[y][x] ? true : 
                        (tile === TILE.ZONE_RESIDENTIAL && totalPopulation > 0);
                    
                    if (tile === TILE.ZONE_RESIDENTIAL) {
                        // Allow development if any houses exist OR this is the first one
                        const canDevelop = residentialDeveloped || totalPopulation === 0;
                        if (canDevelop && Math.random() < chance) {
                            game.buildings[y][x] = createBuilding(tile, 1, powered);
                            onZoneDeveloped(x, y);
                            totalPopulation += 8; // First house adds population
                        }
                    } else if (tile !== TILE.ZONE_RESIDENTIAL) {
                        if (Math.random() < chance * 0.6) {
                            game.buildings[y][x] = createBuilding(tile, 1, powered);
                            onZoneDeveloped(x, y);
                        }
                    }
                }
            }
            
            // Building stats (growth handled by npc-building-growth.js updateBuildingGrowth)
            if (game.buildings[y][x]) {
                const b = game.buildings[y][x];
                // Use canonical capacity from npc-building-growth.js for consistent UI display
                const cap = typeof getBuildingCapacity === 'function'
                    ? getBuildingCapacity(b.level, tile)
                    : null;
                if (tile === TILE.ZONE_RESIDENTIAL) {
                    b.population = cap?.maxResidents ?? (b.level * 10);
                    b.jobs = 0;
                    b.taxIncome = cap?.taxIncome ?? (b.level * 20);
                    housingUnits += b.population;
                } else if (tile === TILE.ZONE_COMMERCIAL) {
                    b.population = 0;
                    b.jobs = cap?.jobs ?? (b.level * 8);
                    b.taxIncome = cap?.taxIncome ?? (b.level * 30);
                } else if (tile === TILE.ZONE_INDUSTRIAL) {
                    b.population = 0;
                    b.jobs = cap?.jobs ?? (b.level * 10);
                    b.taxIncome = cap?.taxIncome ?? (b.level * 35);
                } else if (tile === TILE.POWER_PLANT) {
                    b.population = 2;
                    b.jobs = 5;
                    b.taxIncome = 0;
                } else if (tile === TILE.PARK) {
                    b.population = 0;
                    b.jobs = 2;
                    b.taxIncome = -5; // Maintenance cost
                } else if (tile === TILE.FIRE_STATION) {
                    b.population = 5;
                    b.jobs = 10;
                    b.taxIncome = -50;
                } else if (tile === TILE.POLICE_STATION) {
                    b.population = 5;
                    b.jobs = 10;
                    b.taxIncome = -50;
                } else if (tile === TILE.HOSPITAL) {
                    b.population = 10;
                    b.jobs = 15;
                    b.taxIncome = -75;
                } else if (tile === TILE.STADIUM) {
                    b.population = 3;
                    b.jobs = 25;
                    b.taxIncome = -100;
                }
                
                totalPopulation += b.population;
                totalJobs += b.jobs;
                totalTaxIncome += b.taxIncome;
                developedCount++;
            }
        }
    }
    
    // Unemployment
    const unemployment = totalPopulation > 0 ? 
        Math.max(0, ((totalPopulation - totalJobs) / totalPopulation) * 100) : 0;
    
    // Population dynamics
    if (game.population > 0) {
        if (housingUnits > game.population && totalJobs > game.population * 1.2) {
            game.population += Math.floor(Math.random() * 8) + 2;
        } else if (totalJobs < game.population * 0.4) {
            game.population -= Math.floor(Math.random() * 5);
            if (game.population < 0) game.population = 0;
        }
    } else if (residentialZones > 0 && totalPopulation > 10) {
        // Small starter population
        game.population += 5;
    }
    
    // Tax collection (10% rate)
    const taxRate = 0.10;
    const collectedTaxes = Math.floor(totalTaxIncome * taxRate);
    game.money += collectedTaxes;
    
    // Stadium tourism bonus
    if (stadiums > 0) {
        game.money += stadiums * 50;
    }
    
    // Pollution calculation
    let pollutionLevel = 0;
    for (let py = 0; py < GRID_H; py++) {
        for (let px = 0; px < GRID_W; px++) {
            if (game.grid[py][px] === TILE.ZONE_INDUSTRIAL && game.buildings[py][px]) {
                pollutionLevel += game.buildings[py][px].level * 3;
            }
        }
    }
    // Parks reduce pollution
    pollutionLevel -= parks * 5;
    // Fire stations help
    pollutionLevel -= fireStations * 10;
    game.pollution = Math.max(0, pollutionLevel);
    
    // Happiness calculation
    let happiness = 50;
    if (game.population > 0) {
        happiness += parks * 4;
        happiness += powerPlants * 3;
        happiness += policeStations * 3;
        happiness += hospitals * 4;
        happiness += stadiums * 5;
        happiness -= unemployment * 0.8;
        happiness -= game.pollution * 0.3;
        
        // Education bonus from parks and stadiums
        game.education = Math.min(100, Math.floor((parks * 10 + stadiums * 15 + hospitals * 5)));
        
        if (game.population > 100) happiness += 5;
    }
    happiness = Math.max(0, Math.min(100, Math.round(happiness)));
    
    // City rating
    game.cityRating = Math.max(0, Math.min(100, 
        Math.round(happiness * 0.4 + (100 - unemployment) * 0.3 + (100 - game.pollution) * 0.15 + game.education * 0.1)
    ));
    
    // Update UI
    game.totalTaxIncome = collectedTaxes;
    
    document.getElementById('money-display').textContent = `$${game.money.toLocaleString()}`;
    document.getElementById('population-display').textContent = game.population.toLocaleString();
    document.getElementById('date-display').textContent = `Month ${game.month}, Year ${game.year}`;
    document.getElementById('happiness-display').textContent = `${happiness}%`;
    
    // Power display
    let totalPowerGen = powerPlants * 100;
    let totalPowerCons = 0;
    for (let py = 0; py < GRID_H; py++) {
        for (let px = 0; px < GRID_W; px++) {
            if (game.buildings[py][px]) {
                totalPowerCons += game.buildings[py][px].level * 5;
            }
        }
    }
    document.getElementById('power-display').textContent = `${totalPowerGen}/${totalPowerCons}`;
    
    // Zoom display
    document.getElementById('zoom-display').textContent = `${Math.round(game.zoom * 100)}%`;
    
    // Side panel
    let houses = 0, offices = 0, factories = 0;
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            if (game.buildings[y][x]) {
                if (game.grid[y][x] === TILE.ZONE_RESIDENTIAL) houses++;
                else if (game.grid[y][x] === TILE.ZONE_COMMERCIAL) offices++;
                else if (game.grid[y][x] === TILE.ZONE_INDUSTRIAL) factories++;
            }
        }
    }
    
    document.getElementById('res-zones').textContent = residentialZones;
    document.getElementById('com-zones').textContent = commercialZones;
    document.getElementById('ind-zones').textContent = industrialZones;
    document.getElementById('houses').textContent = houses;
    document.getElementById('offices').textContent = offices;
    document.getElementById('factories').textContent = factories;
    document.getElementById('jobs').textContent = totalJobs;
    document.getElementById('housing-units').textContent = housingUnits;
    document.getElementById('tax-income').textContent = `$${collectedTaxes}`;
    document.getElementById('unemployment').textContent = `${unemployment.toFixed(1)}%`;
    
    // People count
    document.getElementById('people-count').textContent = game.people.length;
    
    // Car count
    const carStats = getCarStats();
    document.getElementById('car-count').textContent = `${carStats.driving} driving`;
    
    // Update NPC employment panel
    updateNPCPanel();
    
    // Unemployment warnings in status bar
    checkUnemploymentWarning(unemployment);
    
    // Update happiness color
    const hapEl = document.getElementById('happiness-display');
    if (happiness >= 70) hapEl.style.color = '#4ade80';
    else if (happiness >= 40) hapEl.style.color = '#fbbf24';
    else hapEl.style.color = '#ef4444';
}

/**
 * Update the NPC employment stats panel
 */
function updateNPCPanel() {
    const people = game.people || [];
    
    let employed = 0, commuting = 0, resting = 0, unemployed = 0, retired = 0;
    let totalHappiness = 0, totalEnergy = 0, totalTax = 0;
    
    for (const npc of people) {
        if (npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.WORKING) employed++;
        else if (npc.state === NPC_STATE.COMMUTING_HOME) commuting++;
        else if (npc.state === NPC_STATE.RESTING) resting++;
        else if (npc.state === NPC_STATE.UNEMPLOYED || (npc.state === NPC_STATE.IDLE && !npc.employed)) unemployed++;
        else if (npc.state === NPC_STATE.RETIRED) retired++;
        
        totalHappiness += npc.happiness || 0;
        totalEnergy += npc.energy || 0;
        totalTax += npc.taxContribution || 0;
    }
    
    const total = people.length;
    const avgHap = total > 0 ? Math.round(totalHappiness / total) : 0;
    const avgEne = total > 0 ? Math.round(totalEnergy / total) : 0;
    
    document.getElementById('npc-total').textContent = total;
    document.getElementById('npc-employed').textContent = employed;
    document.getElementById('npc-commuting').textContent = commuting;
    document.getElementById('npc-resting').textContent = resting;
    document.getElementById('npc-unemployed').textContent = unemployed;
    document.getElementById('npc-retired').textContent = retired;
    document.getElementById('npc-avg-happiness').textContent = avgHap + '%';
    document.getElementById('npc-avg-energy').textContent = avgEne + '%';
    document.getElementById('npc-total-tax').textContent = '$' + totalTax.toLocaleString();
    
    // Color-code unemployment
    const unhEl = document.getElementById('npc-unemployed');
    if (total > 0 && (unemployed / total) > 0.3) {
        unhEl.style.color = '#ef4444'; // Red if >30% unemployed
    } else if (total > 0 && (unemployed / total) > 0.15) {
        unhEl.style.color = '#fbbf24'; // Yellow if >15%
    } else {
        unhEl.style.color = '#fbbf24'; // Default
    }
}

/**
 * Show unemployment warnings in the status bar
 */
let lastWarningLevel = 0;
function checkUnemploymentWarning(unempRate) {
    const people = game.people || [];
    const unemployed = people.filter(n => !n.employed || n.state === NPC_STATE.UNEMPLOYED).length;
    const rate = people.length > 0 ? (unemployed / people.length) * 100 : 0;
    
    if (rate > 50 && lastWarningLevel <= 50) {
        updateStatus('⚠️ CRITICAL: ' + Math.round(rate) + '% of citizens are unemployed! Build more commercial/industrial zones!');
    } else if (rate > 30 && lastWarningLevel <= 30) {
        updateStatus('⚠️ High unemployment (' + Math.round(rate) + '%). Consider building more jobs.');
    } else if (rate > 15 && lastWarningLevel <= 15) {
        updateStatus('📊 Unemployment at ' + Math.round(rate) + '%. Some citizens are looking for work.');
    } else if (rate <= 10 && lastWarningLevel > 10) {
        updateStatus('✅ Employment is healthy! Citizens are working and happy.');
    }
    
    lastWarningLevel = rate > 10 ? rate : 0; // Reset when employment is healthy so warnings can re-fire
}

function createBuilding(zoneType, level, powered) {
    // Use canonical capacity from npc-building-growth.js for consistency
    let pop = 0, jobs = 0, tax = 0;
    if (typeof getBuildingCapacity === 'function') {
        const cap = getBuildingCapacity(level, zoneType);
        pop = cap?.maxResidents ?? 0;
        jobs = cap?.jobs ?? 0;
        tax = cap?.taxIncome ?? 0;
    } else {
        // Fallback: legacy hardcoded values
        pop = zoneType === TILE.ZONE_RESIDENTIAL ? level * 10 : 0;
        jobs = zoneType === TILE.ZONE_COMMERCIAL ? level * 8 : 
             zoneType === TILE.ZONE_INDUSTRIAL ? level * 10 : 0;
        tax = zoneType === TILE.ZONE_RESIDENTIAL ? level * 20 :
            zoneType === TILE.ZONE_COMMERCIAL ? level * 30 :
            zoneType === TILE.ZONE_INDUSTRIAL ? level * 35 : 0;
    }
    
    // Map numeric tile to string type for subsystem modules
    let type;
    if (zoneType === TILE.ZONE_RESIDENTIAL) type = 'residential';
    else if (zoneType === TILE.ZONE_COMMERCIAL) type = 'commercial';
    else if (zoneType === TILE.ZONE_INDUSTRIAL) type = 'industrial';
    else if (zoneType === TILE.POWER_PLANT) type = 'power_plant';
    else if (zoneType === TILE.PARK) type = 'park';
    else if (zoneType === TILE.FIRE_STATION) type = 'fire_station';
    else if (zoneType === TILE.POLICE_STATION) type = 'police_station';
    else if (zoneType === TILE.HOSPITAL) type = 'hospital';
    else if (zoneType === TILE.STADIUM) type = 'stadium';
    else if (zoneType === TILE.SCHOOL) type = 'school';
    else type = 'other';

    return {
        level, population: pop, jobs, taxIncome: tax,
        power: powered, growthProgress: 0, type,
    };
}

function updateUI() {
    document.getElementById('money-display').textContent = `$${game.money.toLocaleString()}`;
}

// Create a starter road network for new games
function createStarterRoads() {
    const cx = Math.floor(GRID_W / 2);
    const cy = Math.floor(GRID_H / 2);
    
    // Create a T-shaped road network
    const roads = [];
    
    // Horizontal road
    for (let x = cx - 8; x <= cx + 8; x++) {
        if (x >= 0 && x < GRID_W && game.grid[cy][x] === TILE.EMPTY) {
            game.grid[cy][x] = TILE.ROAD;
            roads.push([x, cy]);
        }
    }
    
    // Vertical road (stem of T)
    for (let y = cy - 6; y <= cy + 6; y++) {
        if (y >= 0 && y < GRID_H && game.grid[y][cx] === TILE.EMPTY) {
            game.grid[y][cx] = TILE.ROAD;
            roads.push([cx, y]);
        }
    }
    
    // Add a small loop on the right
    const loopCenterX = cx + 6;
    const loopCenterY = cy - 4;
    for (let dx = -3; dx <= 3; dx++) {
        const x = loopCenterX + dx;
        const y = loopCenterY;
        if (x >= 0 && x < GRID_W && game.grid[y][x] === TILE.EMPTY) {
            game.grid[y][x] = TILE.ROAD;
            roads.push([x, y]);
        }
    }
    for (let dy = -2; dy <= 0; dy++) {
        const x = loopCenterX;
        const y = loopCenterY + dy;
        if (y >= 0 && y < GRID_H && game.grid[y][x] === TILE.EMPTY) {
            game.grid[y][x] = TILE.ROAD;
            roads.push([x, y]);
        }
    }
    
    // Place a few starter zones next to roads
    const starterZones = [
        { x: cx - 3, y: cy + 1, type: TILE.ZONE_RESIDENTIAL, name: 'Residential' },
        { x: cx + 3, y: cy + 1, type: TILE.ZONE_RESIDENTIAL, name: 'Residential' },
        { x: cx - 1, y: cy - 1, type: TILE.ZONE_COMMERCIAL, name: 'Commercial' },
        { x: cx + 5, y: cy + 1, type: TILE.ZONE_INDUSTRIAL, name: 'Industrial' },
    ];
    
    for (const z of starterZones) {
        if (z.x >= 0 && z.x < GRID_W && z.y >= 0 && z.y < GRID_H) {
            if (game.grid[z.y][z.x] === TILE.EMPTY) {
                game.grid[z.y][z.x] = z.type;
            }
        }
    }
    
    return roads.length;
}

// Tutorial handler - called from inline onclick
window.startTutorial = function() {
    const overlay = document.getElementById('tutorial-overlay');
    if (overlay) {
        overlay.classList.add('hidden');
    }
    // Resize canvas now that tutorial is gone
    resizeCanvas();
};

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    const shortcuts = {
        '1': 'road',
        '2': 'zone-residential',
        '3': 'zone-commercial',
        '4': 'zone-industrial',
        '5': 'power-plant',
        '6': 'park',
        '7': 'fire-station',
        '8': 'police-station',
        '9': 'hospital',
        '0': 'stadium',
        'b': 'bulldoze',
        'i': 'inspect',
        ' ': () => {
            game.paused = !game.paused;
            const pauseBtn = document.getElementById('pause-btn');
            if (pauseBtn) pauseBtn.textContent = game.paused ? '▶️ Play' : '⏸️ Pause';
            updateStatus(game.paused ? 'Game Paused' : 'Game Resumed');
        },
    };
    
    const action = shortcuts[e.key];
    
    // Handle Ctrl+S for save (takes priority over tool selection)
    if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        saveGame();
        return;
    }
    
    if (action) {
        e.preventDefault();
        if (typeof action === 'function') {
            action();
        } else {
            document.querySelector(`.tool-btn[data-tool="${action}"]`)?.click();
        }
    }
    
    // Arrow key / WASD panning
    const panSpeed = 40;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') game.cameraX += panSpeed;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') game.cameraX -= panSpeed;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') game.cameraY += panSpeed;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') game.cameraY -= panSpeed;
    
    // Zoom with + and -
    if (e.key === '+' || e.key === '=') {
        const newZoom = Math.min(game.maxZoom, game.zoom * 1.2);
        game.cameraX = canvas.width / 2 - (canvas.width / 2 - game.cameraX) * (newZoom / game.zoom);
        game.cameraY = canvas.height / 2 - (canvas.height / 2 - game.cameraY) * (newZoom / game.zoom);
        game.zoom = newZoom;
        updateStatus(`Zoom: ${Math.round(game.zoom * 100)}%`);
    }
    if (e.key === '-' || e.key === '_') {
        const newZoom = Math.max(game.minZoom, game.zoom / 1.2);
        game.cameraX = canvas.width / 2 - (canvas.width / 2 - game.cameraX) * (newZoom / game.zoom);
        game.cameraY = canvas.height / 2 - (canvas.height / 2 - game.cameraY) * (newZoom / game.zoom);
        game.zoom = newZoom;
        updateStatus(`Zoom: ${Math.round(game.zoom * 100)}%`);
    }
    // Home key to reset view
    if (e.key === 'Home') {
        game.zoom = 1.0;
        const cx = Math.floor(GRID_W / 2);
        const cy = Math.floor(GRID_H / 2);
        game.cameraX = canvas.width / 2 - cx * CELL_SIZE;
        game.cameraY = canvas.height / 2 - cy * CELL_SIZE;
        updateStatus('View reset to center');
    }
});

// Save/Load game
const SAVE_VERSION = 1;
const SAVE_KEY = 'simcity_save';

/**
 * Serialize an NPC for saving (strip transient/computed properties)
 */
function serializeNPC(npc) {
    return {
        id: npc.id,
        firstName: npc.firstName,
        lastName: npc.lastName,
        fullName: npc.fullName,
        age: npc.age,
        gender: npc.gender,
        homeX: npc.homeX,
        homeY: npc.homeY,
        workX: npc.workX,
        workY: npc.workY,
        x: npc.x,
        y: npc.y,
        jobType: npc.jobType,
        employed: npc.employed,
        salary: npc.salary,
        happiness: npc.happiness,
        energy: npc.energy,
        stress: npc.stress,
        productivity: npc.productivity,
        personality: npc.personality,
        speedMod: npc.speedMod,
        salaryMult: npc.salaryMult,
        happinessDecay: npc.happinessDecay,
        color: npc.color,
        state: npc.state,
        commuteTimer: npc.commuteTimer,
        commutePath: npc.commutePath || [],
        currentWaypoint: npc.currentWaypoint || 0,
        employedSince: npc.employedSince,
        totalCommutes: npc.totalCommutes || 0,
        daysAtJob: npc.daysAtJob || 0,
        lastCommuteTime: npc.lastCommuteTime || 0,
        mood: npc.mood,
        bobPhase: npc.bobPhase,
    };
}

/**
 * Validate an NPC's data for integrity (used on load).
 */
function validateNPC(npc) {
    if (!npc || typeof npc !== 'object') return false;
    if (typeof npc.id !== 'string' || !npc.id) return false;
    if (typeof npc.age !== 'number' || npc.age < 0 || npc.age > 120) return false;
    if (typeof npc.happiness !== 'number' || npc.happiness < 0 || npc.happiness > 100) return false;
    if (typeof npc.energy !== 'number' || npc.energy < 0 || npc.energy > 100) return false;
    // Clamp grid coordinates to valid range
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    npc.homeX = clamp(npc.homeX, -1, GRID_W - 1);
    npc.homeY = clamp(npc.homeY, -1, GRID_H - 1);
    npc.workX = clamp(npc.workX, -1, GRID_W - 1);
    npc.workY = clamp(npc.workY, -1, GRID_H - 1);
    npc.x = clamp(npc.x, 0, GRID_W - 1);
    npc.y = clamp(npc.y, 0, GRID_H - 1);
    return true;
}

function saveGame() {
    const saveData = {
        version: SAVE_VERSION,
        
        // Global game state
        money: game.money,
        population: game.population,
        month: game.month,
        year: game.year,
        paused: game.paused,
        cityRating: game.cityRating,
        pollution: game.pollution,
        trash: game.trash,
        education: game.education,
        waterSupply: game.waterSupply,
        
        // Camera & view
        cameraX: game.cameraX,
        cameraY: game.cameraY,
        zoom: game.zoom,
        
        // Selected tool
        selectedTool: game.selectedTool,
        
        // World grid (tile types)
        grid: game.grid,
        
        // Buildings with full state
        buildings: game.buildings,
        
        // NPCs - serialized to strip transient data
        people: (game.people || []).map(serializeNPC),
    };
    
    try {
        const json = JSON.stringify(saveData);
        localStorage.setItem(SAVE_KEY, json);
        
        // Also show NPC count for feedback
        const npcCount = saveData.people ? saveData.people.length : 0;
        updateStatus(`💾 Game saved! (${saveData.people?.length || 0} citizens)`);
        return true;
    } catch (e) {
        updateStatus('❌ Failed to save game: ' + e.message);
        return false;
    }
}

function loadGame() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        
        const saveData = JSON.parse(raw);
        if (!saveData || !saveData.grid || !saveData.buildings) return false;
        
        // Restore global state
        game.money = saveData.money ?? 30000;
        game.population = saveData.population ?? 0;
        game.month = saveData.month ?? 1;
        game.year = saveData.year ?? 1;
        game.paused = saveData.paused || false;
        game.cityRating = saveData.cityRating ?? 50;
        game.pollution = saveData.pollution ?? 0;
        game.trash = saveData.trash ?? 0;
        game.education = saveData.education ?? 0;
        game.waterSupply = saveData.waterSupply ?? 0;
        
        // Restore camera & view
        game.cameraX = saveData.cameraX ?? 0;
        game.cameraY = saveData.cameraY ?? 0;
        game.zoom = saveData.zoom ?? 1.0;
        
        // Restore selected tool
        game.selectedTool = saveData.selectedTool || 'road';
        
        // Restore grid
        game.grid = saveData.grid;
        game.buildings = saveData.buildings;
        
        // Restore NPCs (with validation — skip corrupted entries)
        if (saveData.people && Array.isArray(saveData.people)) {
            game.people = [];
            for (const n of saveData.people) {
                const npc = {
                    id: n.id,
                    firstName: n.firstName,
                    lastName: n.lastName,
                    fullName: n.fullName,
                    age: n.age,
                    gender: n.gender,
                    homeX: n.homeX,
                    homeY: n.homeY,
                    workX: n.workX,
                    workY: n.workY,
                    x: n.x,
                    y: n.y,
                    jobType: n.jobType,
                    employed: n.employed,
                    salary: n.salary,
                    happiness: n.happiness,
                    energy: n.energy,
                    stress: n.stress,
                    productivity: n.productivity,
                    personality: n.personality,
                    speedMod: n.speedMod,
                    salaryMult: n.salaryMult,
                    happinessDecay: n.happinessDecay,
                    color: n.color,
                    state: n.state,
                    commuteTimer: n.commuteTimer,
                    commutePath: n.commutePath || [],
                    currentWaypoint: n.currentWaypoint || 0,
                    employedSince: n.employedSince,
                    totalCommutes: n.totalCommutes || 0,
                    daysAtJob: n.daysAtJob || 0,
                    lastCommuteTime: n.lastCommuteTime || 0,
                    mood: n.mood,
                    bobPhase: n.bobPhase,
                };
                
                if (window.NPC_STATE) {
                    npc._stateNames = Object.values(NPC_STATE);
                }
                
                if (validateNPC(npc)) {
                    game.people.push(npc);
                } else {
                    console.warn(`[Load] Skipping invalid NPC:`, n?.id || 'unknown');
                }
            }
        } else {
            game.people = [];
        }
        
        // Rebuild building NPC assignments from serialized data
        for (let y = 0; y < GRID_H; y++) {
            for (let x = 0; x < GRID_W; x++) {
                const b = game.buildings[y][x];
                if (b) {
                    // Reinitialize capacity for zone buildings
                    const tile = game.grid[y][x];
                    if (tile >= TILE.ZONE_RESIDENTIAL && tile <= TILE.ZONE_INDUSTRIAL) {
                        initBuildingCapacity(x, y);
                        
                        // Restore resident/worker NPC ID arrays
                        b.residents = b.residents || [];
                        b.workers = b.workers || [];
                    }
                    
                    // Migrate: add building.type for subsystem modules (missing from old saves)
                    if (!b.type) {
                        if (tile === TILE.ZONE_RESIDENTIAL) b.type = 'residential';
                        else if (tile === TILE.ZONE_COMMERCIAL) b.type = 'commercial';
                        else if (tile === TILE.ZONE_INDUSTRIAL) b.type = 'industrial';
                        else if (tile === TILE.POWER_PLANT) b.type = 'power_plant';
                        else if (tile === TILE.PARK) b.type = 'park';
                        else if (tile === TILE.FIRE_STATION) b.type = 'fire_station';
                        else if (tile === TILE.POLICE_STATION) b.type = 'police_station';
                        else if (tile === TILE.HOSPITAL) b.type = 'hospital';
                        else if (tile === TILE.STADIUM) b.type = 'stadium';
                        else if (tile === TILE.SCHOOL) b.type = 'school';
                        else b.type = 'other';
                    }
                }
            }
        }
        
        // Sync pause button display
        const pauseBtn = document.getElementById('pause-btn');
        if (pauseBtn) {
            pauseBtn.textContent = game.paused ? '▶️ Play' : '⏸️ Pause';
        }
        
        // Sync selected tool button
        document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tool === game.selectedTool);
        });
        
        return true;
    } catch (e) {
        console.error('Failed to load game:', e);
        updateStatus('❌ Failed to load game: ' + e.message);
        return false;
    }
}

// Initialize
function init() {
    // Try to load saved game FIRST (before initGrid)
    const loaded = loadGame();
    
    if (loaded) {
        // Restored grid/buildings from save - don't reinitialize
        document.getElementById('tutorial-overlay').classList.add('hidden');
        
        // Ensure all buildings have NPC assignment arrays
        for (let y = 0; y < GRID_H; y++) {
            for (let x = 0; x < GRID_W; x++) {
                const b = game.buildings[y][x];
                if (b) {
                    const tile = game.grid[y][x];
                    if (tile >= TILE.ZONE_RESIDENTIAL && tile <= TILE.ZONE_INDUSTRIAL) {
                        initBuildingCapacity(x, y);
                        b.residents = b.residents || [];
                        b.workers = b.workers || [];
                    }
                }
            }
        }
        
        updateStatus(`🏗️ Game loaded! (${(game.people||[]).length} citizens)`);
    } else {
        // New game - initialize fresh grid
        initGrid();
        
        // Create starter road network
        createStarterRoads();
        updateStatus('🏗️ A starter road network has been built! Place zones next to the roads.');
        
        // Initialize NPC system with initial population
        const npcResult = initNPCSystem(15);
        console.log(`[NPC] ${npcResult.message}`);
    }
    
    resizeCanvas();
    window.addEventListener('resize', () => {
        resizeCanvas();
    });
    
    game.tickInterval = setInterval(gameTick, game.tickRate);
    updateUI();
    
    // Center camera on the starter area
    const cx = Math.floor(GRID_W / 2);
    const cy = Math.floor(GRID_H / 2);
    game.cameraX = canvas.width / 2 - cx * CELL_SIZE;
    game.cameraY = canvas.height / 2 - cy * CELL_SIZE;
    
    draw();
}

init();
