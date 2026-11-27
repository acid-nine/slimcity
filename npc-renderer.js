// ============================================
// NPC System - Milestone 4: Visual Rendering
// ============================================

/**
 * Draw a single detailed NPC with animation
 */
function drawNPC(npc, zoom) {
    const cs = CELL_SIZE * zoom;
    const px = npc.x * cs + game.cameraX;
    const py = npc.y * cs + game.cameraY;
    
    // Offscreen culling - skip if far outside viewport
    const margin = 20;
    if (px < -margin || px > canvas.width + margin || py < -margin || py > canvas.height + margin) return;
    
    // Check if NPC is inside a building (WORKING or RESTING state)
    const isInside = npc.state === NPC_STATE.WORKING || npc.state === NPC_STATE.RESTING;
    
    // Scale sizes based on zoom (smaller when inside)
    const scale = isInside ? 0.6 : 1.0;
    const personSize = Math.max(2, Math.round(4 * zoom * scale));
    const headSize = Math.max(1, Math.round(2.5 * zoom * scale));
    const legWidth = Math.max(0.5, Math.round(1 * zoom * scale));
    
    // Opacity: semi-transparent when inside
    ctx.save();
    if (isInside) {
        ctx.globalAlpha = 0.5;
    }
    
    // Bob animation for walking NPCs
    let bob = 0;
    let legAngle = 0;
    if (npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.COMMUTING_HOME) {
        bob = Math.sin(Date.now() / 150 + npc.bobPhase) * (1.5 * zoom);
        legAngle = Math.sin(Date.now() / 100 + npc.bobPhase) * (0.4 * zoom);
    } else if (npc.state === NPC_STATE.WORKING) {
        bob = Math.sin(Date.now() / 800 + npc.bobPhase) * 0.3 * zoom; // Subtle idle bounce
    } else if (npc.state === NPC_STATE.RESTING) {
        // Gentle breathing when resting
        bob = Math.sin(Date.now() / 600 + npc.bobPhase) * 0.5 * zoom;
    }
    
    const cy = py + bob;
    
    // Shadow (smaller/softer when inside)
    ctx.fillStyle = isInside ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(px, py + personSize * 0.5, personSize * 0.7, personSize * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Determine facing direction for body tint
    let facingLeft = false;
    if (npc.state === NPC_STATE.COMMUTING_TO_WORK || npc.state === NPC_STATE.COMMUTING_HOME) {
        if (npc.commutePath && npc.commutePath.length > 0) {
            const target = npc.commutePath[Math.min(npc.currentWaypoint, npc.commutePath.length - 1)];
            facingLeft = (target.x + 0.5) < npc.x;
        }
    }
    
    // Body color with mood tint
    let bodyColor = npc.color;
    if (npc.mood === 'unhappy' || npc.mood === 'angry') {
        bodyColor = desaturateColor(npc.color, 0.4);
    } else if (npc.mood === 'happy') {
        bodyColor = lightenColor(npc.color, 0.15);
    }
    
    // Body (torso)
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(px, cy - personSize * 0.1, personSize * 0.45, personSize * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Body outline
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = Math.max(0.3, 0.5 * zoom);
    ctx.beginPath();
    ctx.ellipse(px, cy - personSize * 0.1, personSize * 0.45, personSize * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    
    // Legs (only visible when walking)
    if (!isInside) {
        ctx.strokeStyle = darkenColor(bodyColor, 0.3);
        ctx.lineWidth = legWidth;
        ctx.lineCap = 'round';
        
        // Left leg
        ctx.beginPath();
        ctx.moveTo(px - personSize * 0.15, cy + personSize * 0.35);
        ctx.lineTo(px - personSize * 0.15 + Math.sin(legAngle) * personSize * 0.2, cy + personSize * 0.7);
        ctx.stroke();
        
        // Right leg
        ctx.beginPath();
        ctx.moveTo(px + personSize * 0.15, cy + personSize * 0.35);
        ctx.lineTo(px + personSize * 0.15 - Math.sin(legAngle) * personSize * 0.2, cy + personSize * 0.7);
        ctx.stroke();
    }
    
    // Head
    const headY = cy - personSize * 0.6;
    ctx.fillStyle = '#ffdbac';
    ctx.beginPath();
    ctx.arc(px, headY, headSize, 0, Math.PI * 2);
    ctx.fill();
    
    // Head outline
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = Math.max(0.3, 0.4 * zoom);
    ctx.beginPath();
    ctx.arc(px, headY, headSize, 0, Math.PI * 2);
    ctx.stroke();
    
    // Hair (simple arc on top)
    ctx.fillStyle = darkenColor(npc.color, 0.5);
    ctx.beginPath();
    ctx.arc(px, headY - headSize * 0.2, headSize * 0.8, Math.PI, Math.PI * 2);
    ctx.fill();
    
    // Eyes (directional based on facing)
    const eyeOffsetX = facingLeft ? -headSize * 0.15 : headSize * 0.15;
    ctx.fillStyle = '#333';
    ctx.beginPath();
    ctx.arc(px - headSize * 0.3 + eyeOffsetX, headY - headSize * 0.1, Math.max(0.5, headSize * 0.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + headSize * 0.3 + eyeOffsetX, headY - headSize * 0.1, Math.max(0.5, headSize * 0.2), 0, Math.PI * 2);
    ctx.fill();
    
    // Mouth based on mood
    ctx.strokeStyle = '#8B4513';
    ctx.lineWidth = Math.max(0.3, 0.5 * zoom);
    ctx.beginPath();
    if (npc.mood === 'happy') {
        // Smile
        ctx.arc(px, headY + headSize * 0.2, headSize * 0.3, 0, Math.PI);
    } else if (npc.mood === 'angry') {
        // Frown
        ctx.arc(px, headY + headSize * 0.5, headSize * 0.3, Math.PI, Math.PI * 2);
    } else {
        // Neutral line
        ctx.moveTo(px - headSize * 0.2, headY + headSize * 0.3);
        ctx.lineTo(px + headSize * 0.2, headY + headSize * 0.3);
    }
    ctx.stroke();
    
    // State indicator icon above head (hidden when inside)
    if (!isInside) {
        drawNPCStateIcon(npc, px, headY - headSize - (2 * zoom), zoom, personSize);
    }
    
    // Spawn walking particles for visible effect
    if (!isInside) {
        // spawnWalkingParticles(npc, zoom);  // Dust particles disabled
    }
    
    ctx.restore();
}

/**
 * Draw state-specific icon above NPC head
 */
function drawNPCStateIcon(npc, ix, iy, zoom, personSize) {
    const iconSize = Math.max(6, Math.round(personSize * 1.2));
    
    // Background circle for icon
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.arc(ix, iy - iconSize * 0.3, iconSize * 0.6, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.font = `${iconSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    let icon = '';
    switch (npc.state) {
        case NPC_STATE.COMMUTING_TO_WORK:
            icon = '💼'; // Briefcase
            break;
        case NPC_STATE.WORKING:
            if (npc.jobType === 'commercial') {
                icon = '🏢'; // Office
            } else {
                icon = '🏭'; // Factory
            }
            break;
        case NPC_STATE.COMMUTING_HOME:
            icon = '🏠'; // House
            break;
        case NPC_STATE.RESTING:
            icon = '😴'; // Sleeping
            break;
        case NPC_STATE.UNEMPLOYED:
            icon = '❓'; // Question mark
            break;
        case NPC_STATE.IDLE:
            if (!npc.employed) {
                icon = '🔍'; // Looking for work
            } else {
                icon = '😐'; // Neutral
            }
            break;
        case NPC_STATE.RETIRED:
            icon = '🧓'; // Elderly/retired
            break;
    }
    
    ctx.fillText(icon, ix, iy - iconSize * 0.3);
}

/**
 * Draw all NPCs - called from the main draw loop
 */
function drawNPCs(zoom) {
    // Sort by Y position for proper depth ordering
    const sorted = [...game.people].sort((a, b) => a.y - b.y);
    
    for (const npc of sorted) {
        drawNPC(npc, zoom);
    }
}

/**
 * Color utility functions
 */
function desaturateColor(hex, amount) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    const nr = Math.round(r + (gray - r) * amount);
    const ng = Math.round(g + (gray - g) * amount);
    const nb = Math.round(b + (gray - b) * amount);
    
    return `rgb(${nr},${ng},${nb})`;
}

function lightenColor(hex, amount) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    
    const nr = Math.min(255, Math.round(r + (255 - r) * amount));
    const ng = Math.min(255, Math.round(g + (255 - g) * amount));
    const nb = Math.min(255, Math.round(b + (255 - b) * amount));
    
    return `rgb(${nr},${ng},${nb})`;
}

function darkenColor(hex, amount) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    
    const nr = Math.max(0, Math.round(r * (1 - amount)));
    const ng = Math.max(0, Math.round(g * (1 - amount)));
    const nb = Math.max(0, Math.round(b * (1 - amount)));
    
    return `rgb(${nr},${ng},${nb})`;
}

/**
 * Highlight a specific NPC (for inspect tool)
 */
function highlightNPC(npc, zoom) {
    if (!npc) return;
    
    const cs = CELL_SIZE * zoom;
    const px = npc.x * cs + game.cameraX;
    const py = npc.y * cs + game.cameraY;
    
    // Pulsing highlight circle
    const pulse = Math.sin(Date.now() / 200) * 0.3 + 0.7;
    ctx.strokeStyle = `rgba(255, 255, 100, ${pulse})`;
    ctx.lineWidth = Math.max(1, 2 * zoom);
    ctx.beginPath();
    ctx.arc(px, py - 2 * zoom, CELL_SIZE * zoom * 0.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
}
