# SimCity Clone

A browser-based city-building simulation game built with HTML, CSS, and JavaScript.

## Features

- **Grid-based city building** - 80x50 tile map with terrain (rivers, lakes)
- **Road system** - Connect buildings with roads that auto-connect to neighbors
- **Zoning system** - Place Residential, Commercial, and Industrial zones
- **Building development** - Zones automatically develop into buildings when connected to roads
- **Power system** - Build power plants to provide electricity (buildings need power to grow!)
- **Services** - Fire Stations, Police Stations, Hospitals, Parks, Stadiums
- **Economy** - Tax collection, building costs, maintenance
- **Population dynamics** - Cities grow based on housing, jobs, and happiness
- **Happiness system** - Affected by services, pollution, unemployment, and amenities
- **Building levels** - Buildings grow from level 1 to 5 over time

## How to Play

1. **Open `index.html`** in a web browser
2. **Select a tool** from the toolbar at the top
3. **Click on the grid** to place buildings and zones
4. **Alt+Click or Middle-click** and drag to pan the camera

## Tools

| Tool | Cost | Description |
|------|------|-------------|
| 🛤️ Road | $10 | Connect your city - zones need road access to develop |
| 🏠 Residential | $50 | Zone for housing - develops into houses with population demand |
| 🏪 Commercial | $50 | Zone for shops/offices - provides jobs |
| 🏭 Industrial | $75 | Zone for factories - provides more jobs, generates pollution |
| ⚡ Power Plant | $5,000 | Provides 100 power units - buildings need power to grow |
| 🌳 Park | $200 | Increases happiness and nearby building growth |
| 🚒 Fire Station | $3,000 | Protects area, reduces pollution spread |
| 🚔 Police Station | $3,000 | Increases safety rating |
| 🏥 Hospital | $5,000 | Improves health and happiness |
| 🏟️ Stadium | $10,000 | Major attraction - boosts rating and generates tourism income |
| 🚜 Bulldoze | $10 | Remove buildings (30% refund) |
| 🔍 Inspect | Free | Click a tile to see details |

## Tips

1. **Start with roads** - Build a road network before placing zones
2. **Power first** - Build power plants early so your buildings can grow
3. **Balance zones** - Mix residential, commercial, and industrial for a healthy city
4. **Add parks** - They boost happiness and make nearby buildings grow faster
5. **Watch unemployment** - Too many residents without jobs will cause population decline
6. **Industrial pollution** - Parks and fire stations help reduce pollution effects
7. **Save often** - Press P to save your game progress

## Save/Load

- Games auto-save to browser localStorage
- Press **P** to manually save
- Your city loads automatically when you reopen the page

## Controls

### Mouse
- **Left Click** - Place selected tool
- **Alt+Click / Middle-click + Drag** - Pan camera
- **Hover** - See tile information in status bar

### Keyboard Shortcuts
| Key | Action |
|-----|--------|
| 1-0 | Select tools (Road, Residential, Commercial, Industrial, Power Plant, Park, Fire, Police, Hospital, Stadium) |
| B | Bulldoze |
| I | Inspect mode |
| Space | Pause/Resume |
| P | Save game |
| Arrow Keys | Pan camera |

## Technical Details

- **Grid**: 80x50 tiles (16px each)
- **Simulation**: Runs monthly (800ms per month)
- **Canvas rendering**: Hardware-accelerated 2D canvas
- **No dependencies**: Pure HTML/CSS/JS

## Development Roadmap

### Completed Milestones

| # | Name | Status | Tests |
|---|---|---|---|
| M1 | NPC Data Model | ✅ Done | 33 |
| M2 | Job Assignment | ✅ Done | 33 |
| M3 | Pathfinding & Commute | ✅ Done | 25 |
| M4 | Rendering | ✅ Done | 32 |
| M5 | Stats | ✅ Done | 69 |
| M6 | UI | ✅ Done | 43 |
| M7 | Aging, Retirement, Deaths, Births, Particles, Spatial | ✅ Done | 23 |
| Traffic | Cars on Roads | ✅ Done | 28 |
| **Save/Load** | **Full state persistence** | ✅ Done | 81 |
| **M8** | **Building Growth & Decay** | ✅ Done | 32 |
| **M9** | **Fire System** | ✅ Done | 23 |
| **M10** | **Police System** | ✅ Done | 50 |
| **M11** | **Healthcare System** | ✅ Done | 39 |
| **M12** | **Road Access & Connectivity** | ✅ Done | 37 |
| **M13** | **Happiness & Morale** | ✅ Done | 29 |
| **M14** | **Education System** | ✅ Done | 42 |
| **M15** | **Water & Sewage** | ✅ Done | 31 |
| **M16** | **Electricity & Power Grid** | ✅ Done | 39 |
| **M17** | **Economy & Taxation** | ✅ Done | 40 |
| **M18** | **Crime & Safety** | ✅ Done | 53 |
| **M19** | **Trash & Sanitation** | ✅ Done | 37 |
| **M20** | **Weather & Seasons** | ✅ Done | 65 |

**Total: 851 tests passing**

### Completed Milestones Summary

All milestones M1–M20 are complete. The NPC system includes:
- **NPC Lifecycle**: Generation, aging, retirement, death
- **Economy**: Jobs, commuting, salaries, taxes
- **Services**: Fire, police, healthcare, education, water, power
- **Environment**: Growth/decay, fires, crime, trash, weather
- **Infrastructure**: Road access, happiness, traffic
- **Persistence**: Full save/load support

