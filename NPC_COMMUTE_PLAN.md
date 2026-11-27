# SimCity NPC Commuter System - Implementation Plan

## Overview
Replace the simple walking people system with a full NPC commuter simulation where each citizen has a name, home, job, stats, and daily commute patterns. NPCs walk from residential zones to commercial/industrial zones (work) and back, with behavior driven by their individual stats.

---

## Milestone 1: NPC Data Model & Name Generation

### What it does
- Create the NPC class/data structure with all properties
- Build a name generator with first names, last names, and cultural variety
- Create an NPC factory function that generates unique citizens

### Technical details
```javascript
class NPC {
    id: string          // Unique ID (UUID or incrementing)
    firstName: string   // e.g. "Alice", "Carlos", "Yuki"
    lastName: string    // e.g. "Smith", "Garcia", "Tanaka"
    age: number         // 18-75, affects work speed
    happiness: number   // 0-100, personal mood
    energy: number      // 0-100, depletes when commuting/working
    salary: number      // Monthly income based on job type
    homeX: number       // Grid coords of their home
    homeY: number
    workX: number       // Grid coords of their workplace
    workY: number
    jobType: string     // 'commercial' or 'industrial'
    employed: boolean   // Whether they have a job
    commuteTimer: number // Seconds until next commute
    speed: number       // Walking speed modifier (0.8-1.2)
    personality: string // 'lazy', 'normal', 'ambitious'
    color: string       // Visual appearance color
    x: number           // Current position (float coords)
    y: number
    state: string       // 'idle', 'commuting_to_work', 'working', 'commuting_home', 'resting'
}
```

### Name pools
- **American**: James, Mary, John, Patricia, Robert, Jennifer, Michael, Linda
- **Hispanic**: Carlos, Maria, Jose, Ana, Miguel, Elena, Diego, Sofia
- **Asian**: Yuki, Kenji, Mei, Wei, Hiroshi, Sakura, Jin, Hana
- **European**: Hans, Anna, Pierre, Marie, Giovanni, Lucia, Erik, Ingrid
- **African**: Kwame, Amara, Tariq, Nia, Chidi, Zuri, Jabari, Fatima

### Acceptance criteria
- [x] NPC class with all properties defined
- [x] `generateNPC()` function creates unique NPCs with realistic names
- [x] Names are randomly selected from diverse pools
- [x] Each NPC gets a random personality, speed, color
- [x] 50+ NPCs can be generated without duplicates

---

## Milestone 2: Home & Job Assignment System

### What it does
- When a residential building develops, assign an NPC to live there
- When a commercial/industrial building develops, assign NPCs to work there
- Track which buildings have residents and which have workers
- Handle population growth/desync

### Technical details
```javascript
// Track assignments on building data
building.residents = []      // Array of NPC IDs living here
building.workers = []        // Array of NPC IDs working here
building.maxResidents = level * 10
building.maxWorkers = level * (jobType === 'commercial' ? 8 : 10)

function assignResident(buildingX, buildingY, npc) { ... }
function assignWorker(buildingX, buildingY, npc) { ... }
function findAvailableHome() { ... }   // Find residential building with space
function findAvailableJob() { ... }    // Find commercial/industrial building with open slots
function unassignResident(buildingX, buildingY, npcId) { ... }
```

### Rules
- Each residential building can house `level * 10` people
- Each commercial building provides `level * 8` jobs
- Each industrial building provides `level * 10` jobs
- Unemployed NPCs show as "looking for work" (yellow indicator)
- When a building is bulldozed, all assigned NPCs lose home/job

### Acceptance criteria
- [x] Residential buildings track resident NPC IDs
- [x] Commercial/industrial buildings track worker NPC IDs
- [x] `assignResident()` places an NPC at a residential tile
- [x] `assignWorker()` places an NPC at a job tile
- [x] `findAvailableHome()` returns nearest residential building with capacity
- [x] `findAvailableJob()` returns nearest job with open slots
- [x] Bulldozing a building removes all assigned NPCs
- [x] Population count matches total assigned NPCs

---

## Milestone 3: Pathfinding & Commute System

### What it does
- Build a proper pathfinding system (A*) on the road network
- Each NPC calculates a path from home to workplace and back
- Paths are cached and reused (not recalculated every frame)
- Handle broken paths (roads bulldozed, water blocking)

### Technical details
```javascript
function findPath(startX, startY, endX, endY) {
    // A* pathfinding on road graph
    // Returns array of {x, y} waypoints
    // Caches result in npc.commutePath
    // Rebuilds if roads change
}

function updateCommuter(npc, dt) {
    // Move NPC along their commute path
    // Interpolate between waypoints
    // Handle reaching destination
}
```

### Commute states
1. **`idle`** - At home, resting
2. **`commuting_to_work`** - Walking from home to workplace
3. **`working`** - At workplace (immovable, shows work icon)
4. **`commuting_home`** - Walking back home
5. **`resting`** - At home, waiting for next commute cycle

### Commute timing
- Morning commute: 8:00 AM (every ~60 seconds game time)
- Evening commute: 6:00 PM (every ~300 seconds game time)
- Commute speed affected by NPC `speed` stat and personality
- Lazy NPCs take longer, ambitious NPCs are faster

### Acceptance criteria
- [x] A* pathfinding finds shortest road path between any two tiles
- [x] Path is cached in NPC data and reused until roads change
- [x] NPCs follow waypoints smoothly with interpolation
- [x] Broken paths (bulldozed roads) trigger path rebuild
- [x] Commute happens at scheduled times (morning/evening)
- [x] NPCs stop moving when at destination
- [x] Performance: 100 NPCs commuting simultaneously at 60fps

---

## Milestone 4: Visual NPC Rendering & Animations

### What it does
- Replace simple dot people with detailed animated NPCs
- Each NPC renders with their unique color, facing direction, and state
- Show commute indicators (briefcase icon when going to work)
- Show home indicator (house icon when at home)
- Show work indicator (building icon when at workplace)

### Visual design
```
NPC rendering (at 1x zoom):
  - Body: colored circle with outline
  - Head: skin-tone circle on top
  - Shadow: semi-transparent ellipse below
  - State indicator: small icon above head
  
Icons by state:
  - commuting_to_work:   💼 (briefcase)
  - working:             🏢 (office) or 🏭 (factory)
  - commuting_home:      🏠 (house)
  - resting/idle:        😴 (sleeping face)
  - unemployed:          ❓ (question mark)
```

### Animation details
- **Walking**: Bob up/down at 3Hz, legs alternate (draw as two small lines)
- **Facing direction**: Body tint slightly darker on side facing movement direction
- **At work**: Static pose, small bouncing "work" icon
- **Unemployed**: Slower walk speed, different color tint (grayish)
- **Happy**: Brighter colors, faster bob animation
- **Sad**: Duller colors, slower movement

### Acceptance criteria
- [x] Each NPC renders as a detailed figure (body + head + shadow)
- [x] Walking animation with bob and leg movement
- [x] State-specific icons displayed above NPC
- [x] NPCs face direction of movement
- [x] Color varies by NPC personality/mood
- [x] All NPCs visible on screen are rendered (offscreen culled)
- [x] 50 NPCs render at 60fps with zoom levels 0.4x - 3x

---

## Milestone 5: NPC Stats & Behavior System

### What it does
- Each NPC has stats that affect their behavior and the city
- Happiness affects work productivity and tax contribution
- Energy depletes during commute/work and regenerates at home
- Personality affects speed, salary expectations, and happiness
- Unhappy or unemployed NPCs may leave the city

### Stats system
```javascript
npc.stats = {
    // Derived stats (calculated each tick)
    productivity: number,  // 0.5-1.5, based on happiness + energy
    taxContribution: number, // salary * productivity * taxRate
    commuteStress: number,   // 0-100, increases when commute is long
    
    // Mood modifiers
    mood: string,            // 'happy', 'neutral', 'unhappy', 'angry'
    satisfaction: number,    // 0-100, overall life satisfaction
    
    // Life events
    lastCommuteTime: number, // When they last commuted
    totalCommutes: number,   // Lifetime commute count
    daysAtJob: number,       // How long at current job
}
```

### Behavior rules
- **Happiness >= 70**: High productivity, pays more taxes, stays employed
- **Happiness 40-70**: Normal behavior, standard productivity
- **Happiness < 40**: Low productivity, may quit job, may leave city
- **Energy < 20**: Slow movement, reduced productivity, seeks rest
- **Unemployed for > 30 days**: May leave the city (emigrate)
- **Long commute (> 15 tiles)**: Increases stress, decreases happiness

### Personality effects
| Personality | Speed | Salary Expectation | Happiness Loss (unemployed) |
|-------------|-------|-------------------|----------------------------|
| Lazy        | 0.7x  | Low               | High                       |
| Normal      | 1.0x  | Medium            | Medium                     |
| Ambitious   | 1.3x  | High              | Low                        |

### Acceptance criteria
- [x] Each NPC has productivity, stress, and satisfaction stats
- [x] Happiness changes based on employment, commute, and conditions
- [x] Energy depletes during commute/work, regenerates at home
- [x] Unemployed NPCs search for jobs each tick
- [x] Long commutes reduce happiness over time
- [x] NPCs leave city if unemployed too long (emigration)
- [x] Personality affects all NPC behaviors correctly

---

## Milestone 6: UI Integration & Player Feedback

### What it does
- Show NPC info when clicking on them (inspect tool)
- Add NPC stats to the side panel
- Show commute health in the status bar
- Add tooltips for unemployed NPCs
- Show city employment breakdown with NPC-level detail

### Inspect NPC modal
```
👤 Alice Smith, Age 34
━━━━━━━━━━━━━━━━━━━━━
🏠 Lives at: (23, 15) - House Lv3
💼 Works at: (45, 22) - Office Lv2
💰 Salary: $2,400/month
😊 Happiness: 78% | ⚡ Energy: 65%
🎯 Personality: Ambitious
📊 Productivity: 92%
🚶 Commute: 12 tiles (4 min)
💼 Days at job: 45
```

### Side panel additions
```
👥 Citizens: 127
  👔 Employed: 98 (77%)
  🔍 Unemployed: 29 (23%)
  🚶 Commuting: 15
  😊 Avg Happiness: 68%
  ⚡ Avg Energy: 72%
```

### Status bar updates
- Hovering over an NPC shows their name and state
- Unemployed count flashes when it increases
- City-wide happiness/employment warnings

### Acceptance criteria
- [ ] Clicking on an NPC with inspect tool shows full info modal
- [ ] Modal shows home, work, stats, personality, commute details
- [ ] Side panel shows employment breakdown
- [ ] Status bar shows commuting count and unemployment warnings
- [ ] Hovering over an NPC highlights them and shows name
- [ ] All NPC data is readable and understandable to the player

---

## Milestone 7: Performance & Polish

### What it does
- Optimize rendering for large populations
- Add particle effects (dust clouds when walking)
- Add sound cues for major life events
- Add NPC lifecycle (aging, retirement)
- Save/load NPC data with city saves

### Optimizations
- **Spatial partitioning**: Only update/render NPCs near camera
- **Batch rendering**: Group NPCs by color for fewer draw calls
- **Path caching**: Reuse paths until road network changes
- **LOD**: Simplify NPC rendering at low zoom levels
- **Target**: 200 NPCs at 60fps on mid-range hardware

### Polish features
- **Aging**: NPCs age over time (1 year = 1 game year)
- **Retirement**: NPCs retire at age 65, stop commuting
- **Death**: Very old NPCs may pass away (rare)
- **Births**: Happy employed couples may have children
- **Particle effects**: Small dust puffs behind walking NPCs
- **Sound**: Subtle footsteps when commuting (optional)

### Acceptance criteria
- [ ] 200 NPCs render at 60fps with zoom
- [ ] NPCs age over game time
- [ ] Retirement system works (age 65+)
- [ ] Save/load includes all NPC data
- [ ] Particle effects work without performance hit
- [ ] No memory leaks from NPC cleanup

---

## File Structure Changes

### New files
```
npc-system.js        - NPC class, name generator, stats          (Milestone 1)
npc-assignment.js    - Home/job assignment, capacity tracking    (Milestone 2)
npc-commute.js       - A* pathfinding, commute logic             (Milestone 3)
npc-renderer.js      - Detailed NPC rendering, animations         (Milestone 4)
npc-stats.js         - Stats system, behavior, emigration         (Milestone 5)
game.js              - Main game engine (patched for NPC integration)
```

### Or single-file approach (simpler)
All NPC code added to `game.js` as a new section after the existing rendering code.

---

## Priority Order

| Priority | Milestone | Est. Effort | Status |
|----------|-----------|-------------|--------|
| P0       | 1. NPC Data Model | 1 hour | ✅ Done |
| P0       | 2. Home/Job Assignment | 1.5 hours | ✅ Done |
| P1       | 3. Pathfinding & Commute | 2 hours | ✅ Done |
| P1       | 4. Visual Rendering | 1.5 hours | ✅ Done |
| P2       | 5. Stats & Behavior | 2 hours | ✅ Done |
| P2       | 6. UI Integration | 1.5 hours | 🔲 Next |
| P3       | 7. Performance & Polish | 2 hours | 🔲 Planned |

**Total estimated effort: ~12 hours**

---

## Progress Summary

| Milestone | Tests | Status | Files |
|-----------|-------|--------|-------|
| **1. NPC Data Model & Names** | 8 | ✅ Done | `npc-system.js` |
| **2. Home & Job Assignment** | 33 | ✅ Done | `npc-assignment.js` |
| **3. Pathfinding & Commute** | 25 | ✅ Done | `npc-commute.js` |
| **4. Visual Rendering** | 32 | ✅ Done | `npc-renderer.js` |
| **5. Stats & Behavior** | 69 | ✅ Done | `npc-stats.js` |
| **6. UI Integration** | - | 🔲 Next | `npc-ui.js` (planned) |
| **7. Performance & Polish** | - | 🔲 Planned | (planned) |

**Total tests passing: 167/167**

---

## Dependencies Between Milestones

```
M1 (Data Model) ──┐
                   ├──► M3 (Pathfinding) ──► M4 (Rendering) ──► M6 (UI)
M2 (Assignments) ─┤                        │
                   ▼                        ▼
              M5 (Stats/Behavior) ◄─────────┘
                                              │
                                              ▼
                                           M7 (Polish)
```

- M1 and M2 are independent, can be done in parallel
- M3 depends on M1 (needs NPC positions) and M2 (needs home/work assignments)
- M4 depends on M3 (needs movement data to animate)
- M5 is independent of rendering but feeds into M6
- M6 depends on M3, M4, and M5
- M7 depends on everything

---

## Success Metrics

1. **Population simulation**: NPCs spawn when housing is available, find jobs when workplaces exist
2. **Commute visualization**: Players can see NPCs walking from homes to work and back
3. **Meaningful stats**: NPC happiness, energy, and productivity affect city performance
4. **Player insight**: Inspecting NPCs reveals their story and contributes to city management
5. **Performance**: Smooth gameplay with 100+ NPCs at all zoom levels
