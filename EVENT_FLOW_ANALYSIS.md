# Tetris Game Event Flow Analysis

## Current Event System Problems

### 🚨 Infinite Loop Created:
1. `TetrisGame.startGame()` → emits `GAME_START` 
2. `GAME_START` event → calls `TetrisGame.startGame()`
3. **INFINITE LOOP!** 

### Root Cause:
Mixed event-driven and direct function calls without clear separation of responsibilities.

## Event Flow Documentation

### Current Event Listeners:

#### GAME_START Events:
- `TetrisGame.on(GAME_START)` → `this.startGame()` ❌ LOOP!
- `GameLoop.on(GAME_START)` → `this.start()`
- Input system gets enabled

#### GAME_PAUSE Events:
- `TetrisGame.on(GAME_PAUSE)` → `this.pauseGame()` ❌ LOOP!
- `GameLoop.on(GAME_PAUSE)` → `this.pause()`
- `InputController.on(GAME_PAUSE)` → `this.setEnabled(false)`

#### GAME_RESUME Events:
- `TetrisGame.on(GAME_RESUME)` → `this.resumeGame()` ❌ LOOP!
- `GameLoop.on(GAME_RESUME)` → `this.resume()`
- `InputController.on(GAME_RESUME)` → `this.setEnabled(true)`

#### GAME_RESTART Events:
- `TetrisGame.on(GAME_RESTART)` → `this.restartGame()`
- All other systems removed

#### User Input Flow:
```
User Action → UI Event → GAME_* Event → Multiple Listeners → Some emit same events → LOOP
```

## Solution Architecture

### Principle: **Single Responsibility Event Handling**

#### 1. **UI Layer** (Event Emitters)
- Only UI components emit game control events
- Never listen to the events they emit

#### 2. **Game Control Layer** (Event Coordinators) 
- TetrisGame coordinates but doesn't emit the same events it listens to
- Acts as event coordinator, not event emitter for game control

#### 3. **System Layer** (Event Consumers)
- Individual systems (GameLoop, Input, Renderer) only consume events
- Never emit game control events

### Fixed Event Flow:

```mermaid
graph TD
    A[User Clicks New Game] --> B[GameUI emits GAME_RESTART]
    B --> C[TetrisGame.restartGame]
    C --> D[Direct System Resets]
    C --> E[Direct GameState.startGame]
    C --> F[Direct GameLoop.resume]
    C --> G[Direct Input Enable]
    
    H[User Presses Space] --> I[TetrisGame keydown handler]
    I --> J{Current State?}
    J -->|PAUSED| K[Direct resumeGame call]
    J -->|PLAYING| L[Direct pauseGame call]
    
    K --> M[GameState.resumeGame]
    K --> N[GameLoop.resume]
    K --> O[Enable Input]
    
    L --> P[GameState.pauseGame]  
    L --> Q[GameLoop.pause]
    L --> R[Disable Input]
```

## Implementation Strategy

### Step 1: Remove Circular Event Dependencies
- TetrisGame methods should NOT emit events they listen to
- Use direct method calls for coordination

### Step 2: Clear Event Ownership
- UI components: Event emitters only
- TetrisGame: Event coordinator only  
- Systems: Event consumers only

### Step 3: Event Documentation
- Document every event emission point
- Document every event listener
- Ensure no circular dependencies
