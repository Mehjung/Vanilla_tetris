# Tetris Refactoring Migration Guide

## Übersicht

Dieses Skeleton implementiert eine **schrittweise Migration** vom aktuellen Tetris-Code zur neuen, zyklenfreien Architektur. Die Migration erfolgt in **6 Phasen** und nutzt **Feature Flags** für sichere Übergänge.

## Architektur-Verbesserungen

### ❌ Eliminierte Probleme

- **4 kritische Zyklen** in Abhängigkeiten
- **8 Duplizierungen** (reset(), initialize() Methoden)
- **3 große SRP-Verletzungen** (Mixed Concerns)
- **Globale System-Referenzen** (window.\* Pattern)

### ✅ Neue Struktur

```
skeleton/
├── core/              # Foundation Systems (Phase 1-2)
├── systems/           # Specialized Systems (Phase 3)
├── rendering/         # Pure Rendering (Phase 4)
├── ui/               # UI Coordination (Phase 5)
├── interfaces/        # System Contracts
├── adapters/         # Legacy Bridge
└── config/           # Feature Flags & Config
```

---

## Migration Phasen

### Phase 1: Foundation (ConfigManager, SystemFactory)

**Ziel**: Dependency Injection + Zentrale Konfiguration

```javascript
// Feature Flags aktivieren:
featureFlags.enable("PHASE_1_ACTIVE");
featureFlags.enable("USE_NEW_CONFIG_MANAGER");
featureFlags.enable("USE_NEW_SYSTEM_FACTORY");

// Eliminiert:
// - window.* global references
// - scattered config sources
// - manual system initialization
```

**Implementierung**:

1. `ConfigManager.js` implementieren (zentrale Config)
2. `SystemFactory.js` implementieren (DI Container)
3. Legacy Adapter konfigurieren
4. Tests: Config loading, System creation

---

### Phase 2: Core Systems (GameManager, StorageSystem, AudioSystem)

**Ziel**: State Management ohne Zyklen

```javascript
// Feature Flags aktivieren:
featureFlags.enable("PHASE_2_ACTIVE");
featureFlags.enable("USE_NEW_GAME_MANAGER");
featureFlags.enable("USE_NEW_STORAGE_SYSTEM");
featureFlags.enable("USE_NEW_AUDIO_SYSTEM");

// Eliminiert:
// - TetrisGame.state_management mixed concerns
// - GameState.coordination cycles
// - storage.js direct calls
```

**Implementierung**:

1. `GameManager.js` implementieren (ersetzt GameState)
2. `StorageSystem.js` implementieren
3. `AudioSystem.js` implementieren
4. State transitions + validation einbauen
5. Tests: State management, persistence

---

### Phase 3: Specialized Systems (Animation, Metrics, BoardCore)

**Ziel**: Extrahiert Mixed Concerns

```javascript
// Feature Flags aktivieren:
featureFlags.enable("PHASE_3_ACTIVE");
featureFlags.enable("USE_NEW_ANIMATION_SYSTEM");
featureFlags.enable("USE_NEW_METRICS_SYSTEM");
featureFlags.enable("USE_NEW_GAME_BOARD_CORE");

// Eliminiert:
// - GameBoard.animation_logic cycles
// - GameBoard.metrics mixed concerns
// - Line clear cycles: startLineClearAnimation → completeClearAnimation
```

**Implementierung**:

1. `AnimationSystem.js` implementieren (aus GameBoard extrahiert)
2. `MetricsSystem.js` implementieren
3. `GameBoardCore.js` implementieren (pure state)
4. Animation cycles eliminieren
5. Tests: Animation flow, board state

---

### Phase 4: Rendering Systems (Canvas, Theme, Coordinates)

**Ziel**: Pure Rendering Architecture

```javascript
// Feature Flags aktivieren:
featureFlags.enable("PHASE_4_ACTIVE");
featureFlags.enable("USE_NEW_CANVAS_RENDERER");
featureFlags.enable("USE_NEW_THEME_APPLIER");
featureFlags.enable("USE_NEW_COORDINATES_CALCULATOR");

// Eliminiert:
// - Renderer.mixed_concerns
// - Theme + Position logic im Renderer
// - Direct canvas manipulation scattered
```

**Implementierung**:

1. `CanvasRenderer.js` implementieren (pure rendering)
2. `ThemeApplier.js` implementieren
3. `CoordinatesCalculator.js` implementieren
4. Render queue system einbauen
5. Tests: Rendering pipeline, theme switching

---

### Phase 5: UI Systems (UIFacade, Notifications, LineClear)

**Ziel**: UI Coordination + Line Clear Fix

```javascript
// Feature Flags aktivieren:
featureFlags.enable("PHASE_5_ACTIVE");
featureFlags.enable("USE_NEW_UI_FACADE");
featureFlags.enable("USE_NEW_NOTIFICATION_MANAGER");
featureFlags.enable("USE_NEW_LINE_CLEAR_COORDINATOR");

// Eliminiert:
// - TetrisGame.ui_management mixed concerns
// - GameUI.direct_access pattern
// - Line clear coordination cycles
```

**Implementierung**:

1. `UIFacade.js` implementieren
2. `NotificationManager.js` implementieren
3. `LineClearCoordinator.js` implementieren (zyklen-frei)
4. UI event coordination
5. Tests: UI updates, line clearing

---

### Phase 6: Orchestration (GameOrchestrator)

**Ziel**: Finale Koordination ohne Zyklen

```javascript
// Feature Flags aktivieren:
featureFlags.enable("PHASE_6_ACTIVE");
featureFlags.enable("USE_NEW_GAME_ORCHESTRATOR");

// Eliminiert:
// - TetrisGame → GameLoop → TetrisGame.update → GameBoard → TetrisGame.checkGameOver
// - Alle verbleibenden coordination cycles
// - Command Pattern für game actions
```

**Implementierung**:

1. `GameOrchestrator.js` implementieren (final coordinator)
2. Command Pattern für game actions
3. Event-driven coordination
4. Legacy bridge vervollständigen
5. Tests: Full game flow, no cycles

---

## Verwendung des Legacy Adapters

### Setup

```javascript
import TetrisGameLegacyAdapter from "./skeleton/adapters/TetrisGameLegacyAdapter.js";
import featureFlags from "./skeleton/config/FeatureFlags.js";

// Adapter initialisieren
const adapter = new TetrisGameLegacyAdapter();
await adapter.initialize(legacyTetrisGame, newOrchestrator, systemFactory);

// Normale API verwenden - Routing erfolgt automatisch
adapter.start();
adapter.pause();
const score = adapter.getScore();
```

### Development Tools

```javascript
// Migration Status prüfen
const status = adapter.getMigrationStatus();
console.log("Current Phase:", status.currentPhase);
console.log("Active Systems:", status.activeFlags);

// Debug logging aktivieren
featureFlags.enable("DEBUG_MIGRATION");
featureFlags.enable("VALIDATE_SYSTEM_BOUNDARIES");
```

---

## Implementierung Best Practices

### 1. **Interface-First Development**

```javascript
// Zuerst Interface implementieren
class AnimationSystem extends IGameSystem {
  // Dann mit throw new Error() stubben
  startLineClearAnimation() {
    throw new Error("Implementation pending");
  }
}
```

### 2. **Dependency Injection Verwenden**

```javascript
// ❌ Nicht so (globale Abhängigkeit)
const renderer = window.renderer;

// ✅ Sondern so (injected dependency)
constructor() {
    super('MySystem', ['CanvasRenderer']);
}
async initialize(config, factory) {
    this.renderer = factory.getSystem('CanvasRenderer');
}
```

### 3. **Feature Flags für Sicherheit**

```javascript
if (featureFlags.useNewSystem("ANIMATION_SYSTEM")) {
  return this.newAnimationSystem.startAnimation();
} else {
  return this.legacyGameBoard.startLineClearAnimation();
}
```

### 4. **Zyklen-Vermeidung**

```javascript
// ❌ Zyklisch (A → B → A)
class SystemA {
  method() {
    this.systemB.doSomething(); // führt zu SystemB.method() → SystemA.method()
  }
}

// ✅ Event-driven (A → Event → B, B → Event → A)
class SystemA {
  method() {
    eventSystem.emit("SYSTEM_A_ACTION", data);
  }
}
```

---

## Testing Strategy

### Unit Tests pro Phase

```javascript
// Phase 1 Tests
describe("ConfigManager", () => {
  test("loads default configuration");
  test("environment overrides work");
  test("validation prevents invalid configs");
});

describe("SystemFactory", () => {
  test("dependency resolution works");
  test("detects circular dependencies");
  test("initialization order correct");
});
```

### Integration Tests

```javascript
// Cross-phase integration
describe("Phase 1-2 Integration", () => {
  test("GameManager uses ConfigManager");
  test("StorageSystem persists GameManager state");
  test("no cycles in dependency graph");
});
```

### Migration Tests

```javascript
// Legacy compatibility
describe("Legacy Adapter", () => {
  test("routes to new systems when flags enabled");
  test("maintains API compatibility");
});
```

---

## Deployment Strategie

### 1. **Development Environment**

- Alle Feature Flags verfügbar
- Debug logging aktiviert
- localStorage persistence für Flags
- Force migration tools verfügbar

### 2. **Staging Environment**

- Phasen-weise Rollout
- Monitoring für Performance
- User acceptance testing

### 3. **Production Environment**

- Conservative feature flag rollout
- Phase für Phase mit Monitoring
- Performance/Error tracking

---

---

## Migration Workflow - Alle Phasen

### ✅ Phase-by-Phase Implementation Checklist

#### [✅] Phase 1: Foundation (ConfigManager, SystemFactory)

- [✅] ConfigManager.js implementieren
- [✅] SystemFactory.js implementieren
- [✅] TetrisGameLegacyAdapter.js basis setup
- [✅] Feature Flags für Phase 1 aktivieren
- [✅] Unit Tests für ConfigManager
- [✅] Unit Tests für SystemFactory
- [✅] Integration Test Phase 1
- [✅] **LEGACY INTEGRATION**: Phase 1 mit bestehendem tetris.html verbinden
- [✅] **MANUAL TESTING**: Feature Flags im echten Spiel aktivieren und testen
- [✅] **VALIDATION**: Sicherstellen, dass Spiel weiterhin funktioniert

#### [ ] Phase 2: Core Systems (GameManager, StorageSystem, AudioSystem)

- [✅] GameManager.js implementieren (ersetzt GameState)
- [✅] StorageSystem.js implementieren
- [✅] AudioSystem.js implementieren
- [✅] State Machine ohne Zyklen
- [✅] Legacy Adapter für Phase 2 erweitern
- [✅] Feature Flags für Phase 2 aktivieren
- [✅] Unit Tests für alle Core Systems
- [✅] Integration Test Phase 1-2

#### [ ] Phase 3: Specialized Systems (Animation, Metrics, BoardCore)

- [✅] AnimationSystem.js implementieren
- [✅] MetricsSystem.js implementieren
- [✅] GameBoardCore.js implementieren
- [✅] Line Clear Zyklen eliminieren
- [✅] Legacy Adapter für Phase 3 erweitern
- [✅] Feature Flags für Phase 3 aktivieren
- [✅] Unit Tests für Specialized Systems
- [✅] Integration Test Phase 1-3

#### [✅] Phase 4: Rendering Systems (Canvas, Theme, Coordinates)

- [✅] CanvasRenderer.js implementieren
- [✅] ThemeApplier.js implementieren
- [✅] CoordinatesCalculator.js implementieren
- [✅] Render Queue System
- [✅] Legacy Adapter für Phase 4 erweitern
- [✅] Feature Flags für Phase 4 aktivieren
- [✅] Unit Tests für Rendering Systems
- [✅] Integration Test Phase 1-4

#### [ ] Phase 5: UI Systems (UIFacade, Notifications, LineClear)

- [ ] UIFacade.js implementieren
- [ ] NotificationManager.js implementieren
- [ ] LineClearCoordinator.js implementieren
- [ ] Event-basierte UI Updates
- [ ] Legacy Adapter für Phase 5 erweitern
- [ ] Feature Flags für Phase 5 aktivieren
- [ ] Unit Tests für UI Systems
- [ ] Integration Test Phase 1-5

#### [ ] Phase 6: Orchestration (GameOrchestrator)

- [ ] GameOrchestrator.js implementieren
- [ ] Command Pattern implementieren
- [ ] Event System finalisieren
- [ ] Alle Zyklen verifiziert eliminiert
- [ ] Legacy Adapter komplett
- [ ] Feature Flags für Phase 6 aktivieren
- [ ] Full System Integration Tests
- [ ] Performance Tests
- [ ] Migration abgeschlossen
