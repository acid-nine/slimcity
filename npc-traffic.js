// ============================================
// NPC System - Traffic System: Cars on Roads
// ============================================

// ============================================
// Car Data Model
// ============================================

const CAR_STATE = {
    IDLE: 'idle',
    DRIVING: 'driving',
    PARKED: 'parked',
};

const MAX_CARS = 100;

/**
 * Create a new car for an NPC commute
 */
function createCar(npc, direction) {
    if (game.cars && game.cars.length >= MAX_CARS) {
        // Remove oldest idle/parked car to make room
        const idx = game.cars.findIndex(c => c.state === CAR_STATE.PARKED || c.state === CAR_STATE.IDLE);
        if (idx !== -1) game.cars.splice(idx, 1);
        else return null; // Can't make room
    }
    
    const carType = npc.jobType === 'industrial' ? 'truck' : 
                    (npc.jobType === 'commercial' ? 'sedan' : 'car');
    
    const car = {
        id: `car_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        ownerId: npc.id,
        x: npc.x,
        y: npc.y,
        state: CAR_STATE.DRIVING,
        direction: direction, // 'to_work' or 'home'
        carType: carType,
        path: npc.commutePath ? [...npc.commutePath] : [],
        currentWaypoint: npc.currentWaypoint || 0,
        speed: 0.15 + Math.random() * 0.08, // Slightly faster than NPCs (0.12)
        color: getCarColor(carType),
        bobPhase: Math.random() * Math.PI * 2,
    };
    
    if (!game.cars) game.cars = [];
    game.cars.push(car);
    return car;
}

/**
 * Get car color based on type
 */
function getCarColor(type) {
    const colors = {
        'car': ['#e74c3c', '#3498db', '#f39c12', '#2ecc71', '#9b59b6', '#1abc9c'],
        'sedan': ['#2c3e50', '#7f8c8d', '#ecf0f1', '#d35400', '#c0392b'],
        'truck': ['#8e44ad', '#2980b9', '#27ae60', '#f1c40f', '#e67e22'],
    };
    const palette = colors[type] || colors['car'];
    return palette[Math.floor(Math.random() * palette.length)];
}

// ============================================
// Car Lifecycle Management
// ============================================

/**
 * Update all cars each tick - called from updateNPCBehaviorM7
 */
function updateCars(peopleArr) {
    const people = peopleArr || game.people;
    
    if (!game.cars) return;
    
    // Remove cars for NPCs that are no longer commuting
    for (let i = game.cars.length - 1; i >= 0; i--) {
        const car = game.cars[i];
        const owner = people.find(p => p.id === car.ownerId);
        
        if (!owner || 
            (owner.state !== NPC_STATE.COMMUTING_TO_WORK && 
             owner.state !== NPC_STATE.COMMUTING_HOME)) {
            // Car's owner is no longer commuting - remove car
            game.cars.splice(i, 1);
            continue;
        }
        
        // Update car position based on owner's waypoint progress
        if (car.path && car.currentWaypoint < car.path.length) {
            const target = car.path[car.currentWaypoint];
            const tx = target.x + 0.5;
            const ty = target.y + 0.5;
            
            const dx = tx - car.x;
            const dy = ty - car.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < 0.4) {
                // Reached waypoint, move to next
                car.currentWaypoint++;
            } else {
                // Move toward waypoint
                car.x += (dx / dist) * car.speed;
                car.y += (dy / dist) * car.speed;
            }
        }
        
        // Check if reached final destination
        if (car.path && car.currentWaypoint >= car.path.length) {
            const lastTarget = car.path[car.path.length - 1];
            const dx = (lastTarget.x + 0.5) - car.x;
            const dy = (lastTarget.y + 0.5) - car.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < 0.5) {
                car.state = CAR_STATE.PARKED;
                car.x = lastTarget.x + 0.5;
                car.y = lastTarget.y + 0.5;
                
                // Despawn parked cars after a short delay (simulated by position offset)
                car._parkedTicks = (car._parkedTicks || 0) + 1;
                if (car._parkedTicks > 60) { // ~1 minute at work/home
                    game.cars.splice(i, 1);
                }
            }
        }
        
        // Animate bobbing
        car.bobPhase += 0.15;
    }
}

/**
 * Spawn cars for newly commuting NPCs
 */
function spawnCarsForCommuters(peopleArr) {
    const people = peopleArr || game.people;
    
    for (const npc of people) {
        // Check if NPC just started commuting and doesn't have a car yet
        if ((npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.COMMUTING_HOME) &&
            !npc._carId) {
            
            const direction = npc.state === NPC_STATE.COMMUTING_TO_WORK ? 'to_work' : 'home';
            const car = createCar(npc, direction);
            
            if (car) {
                npc._carId = car.id;
            }
        }
    }
}

// ============================================
// Car Rendering
// ============================================

/**
 * Draw a single car with detail
 */
function drawCar(car, zoom) {
    const cs = CELL_SIZE * zoom;
    const px = car.x * cs + game.cameraX;
    const py = car.y * cs + game.cameraY;
    
    // Offscreen culling
    const margin = 30;
    if (px < -margin || px > canvas.width + margin || py < -margin || py > canvas.height + margin) return;
    
    const size = Math.max(3, Math.round(6 * zoom));
    const isTruck = car.carType === 'truck';
    const bodyWidth = isTruck ? size * 1.4 : size;
    const bodyHeight = isTruck ? size * 0.7 : size * 0.5;
    const wheelSize = Math.max(1, Math.round(1.2 * zoom));
    
    // Calculate facing direction based on movement
    let angle = 0;
    if (car.path && car.currentWaypoint < car.path.length) {
        const target = car.path[car.currentWaypoint];
        const tx = target.x + 0.5;
        const ty = target.y + 0.5;
        angle = Math.atan2(ty - car.y, tx - car.x);
    }
    
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(1, 1, bodyWidth * 0.55, bodyHeight * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Wheels (4 wheels for truck, 2 for car)
    ctx.fillStyle = '#1a1a1a';
    if (isTruck) {
        // Truck has 6 wheels (3 pairs)
        for (let w = -1; w <= 1; w++) {
            const wx = w * bodyWidth * 0.3;
            ctx.fillRect(wx - wheelSize * 0.3, -bodyHeight * 0.55, wheelSize * 0.6, wheelSize);
            ctx.fillRect(wx - wheelSize * 0.3, bodyHeight * 0.45, wheelSize * 0.6, wheelSize);
        }
    } else {
        // Car has 2 wheels (1 pair)
        ctx.fillRect(-bodyWidth * 0.35, -bodyHeight * 0.55, wheelSize * 0.6, wheelSize);
        ctx.fillRect(bodyWidth * 0.15, -bodyHeight * 0.55, wheelSize * 0.6, wheelSize);
        ctx.fillRect(-bodyWidth * 0.35, bodyHeight * 0.45, wheelSize * 0.6, wheelSize);
        ctx.fillRect(bodyWidth * 0.15, bodyHeight * 0.45, wheelSize * 0.6, wheelSize);
    }
    
    // Car body
    const bob = Math.sin(car.bobPhase) * 0.5;
    ctx.fillStyle = car.color;
    
    if (isTruck) {
        // Truck: cab + cargo area
        // Cargo area (back)
        ctx.fillStyle = darkenColor(car.color, 0.3);
        ctx.fillRect(-bodyWidth * 0.4, -bodyHeight * 0.45, bodyWidth * 0.5, bodyHeight * 0.9);
        
        // Cab (front)
        ctx.fillStyle = car.color;
        ctx.fillRect(bodyWidth * 0.05, -bodyHeight * 0.45, bodyWidth * 0.35, bodyHeight * 0.9);
        
        // Windshield
        ctx.fillStyle = 'rgba(150,200,255,0.6)';
        ctx.fillRect(bodyWidth * 0.3, -bodyHeight * 0.35, bodyWidth * 0.08, bodyHeight * 0.7);
    } else {
        // Sedan/Car: single body
        ctx.fillRect(-bodyWidth * 0.45, -bodyHeight * 0.45, bodyWidth * 0.9, bodyHeight * 0.9);
        
        // Windshield
        ctx.fillStyle = 'rgba(150,200,255,0.6)';
        ctx.fillRect(bodyWidth * 0.2, -bodyHeight * 0.35, bodyWidth * 0.12, bodyHeight * 0.7);
        
        // Roof/window line
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = Math.max(0.5, 0.8 * zoom);
        ctx.beginPath();
        ctx.moveTo(-bodyWidth * 0.1, -bodyHeight * 0.4);
        ctx.lineTo(-bodyWidth * 0.1, bodyHeight * 0.4);
        ctx.stroke();
    }
    
    // Headlights
    ctx.fillStyle = 'rgba(255,255,200,0.8)';
    const hlSize = Math.max(0.5, Math.round(1 * zoom));
    ctx.beginPath();
    ctx.arc(bodyWidth * 0.48, -bodyHeight * 0.3, hlSize, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bodyWidth * 0.48, bodyHeight * 0.3, hlSize, 0, Math.PI * 2);
    ctx.fill();
    
    // Tail lights
    ctx.fillStyle = 'rgba(255,50,50,0.8)';
    ctx.beginPath();
    ctx.arc(-bodyWidth * 0.48, -bodyHeight * 0.3, hlSize * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-bodyWidth * 0.48, bodyHeight * 0.3, hlSize * 0.8, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
}

/**
 * Draw all cars - called from the main draw loop
 */
function drawCars(zoom) {
    if (!game.cars || game.cars.length === 0) return;
    
    // Sort by Y for depth ordering
    const sorted = [...game.cars].sort((a, b) => a.y - b.y);
    
    for (const car of sorted) {
        drawCar(car, zoom);
    }
}

/**
 * Get car count statistics for UI
 */
function getCarStats() {
    if (!game.cars) return { total: 0, driving: 0, parked: 0 };
    
    let driving = 0, parked = 0;
    for (const car of game.cars) {
        if (car.state === CAR_STATE.DRIVING) driving++;
        else if (car.state === CAR_STATE.PARKED) parked++;
    }
    
    return {
        total: game.cars.length,
        driving: driving,
        parked: parked,
    };
}

// ============================================
// Main integration function
// ============================================

/**
 * Update all traffic systems - called from updateNPCBehaviorM7
 */
function updateTrafficSystem(peopleArr) {
    const people = peopleArr || game.people;
    
    // Spawn cars for newly commuting NPCs
    spawnCarsForCommuters(people);
    
    // Update car positions
    updateCars(people);
}

// Export for browser and Node.js
if (typeof window !== 'undefined') {
    window.CAR_STATE = CAR_STATE;
    window.MAX_CARS = MAX_CARS;
    window.createCar = createCar;
    window.updateCars = updateCars;
    window.drawCars = drawCars;
    window.drawCar = drawCar;
    window.spawnCarsForCommuters = spawnCarsForCommuters;
    window.getCarStats = getCarStats;
    window.updateTrafficSystem = updateTrafficSystem;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        CAR_STATE, MAX_CARS, createCar, updateCars, drawCars, drawCar,
        spawnCarsForCommuters, getCarStats, updateTrafficSystem,
    };
}
