# 🎮 Phase 4: Settings Functionality - Architecture Integration Plan

## 🏗️ Clean Architecture Integration Strategy

### **Core Principle: NO PARALLEL WORLDS**
- **SettingsManager** = Pure UI Controller (collects user input, emits events)
- **Existing Systems** = Business Logic Owners (handle actual settings changes)
- **Event-Driven Communication** = `SETTING_CHANGED` events for loose coupling

---

## 📋 Task 4.1: Controls Tab Implementation

### **System Integration: InputSystem**
```javascript
// SettingsManager (UI Controller)
onKeyBindingChange(action, newKey) {
    this.eventSystem.emit('SETTING_CHANGED', {
        category: 'controls',
        setting: action,
        value: newKey
    });
}

// InputSystem (Business Logic Owner)
handleSettingChanged(data) {
    if (data.category === 'controls') {
        this.updateKeyMapping(data.setting, data.value);
        this.saveKeyMappings(); // Persist immediately  
    }
}
```

### **Features to Implement:**
- **Key Capture UI**: Click button → listen for keypress
- **Conflict Detection**: Check if key already assigned
- **Visual Feedback**: Show current binding, highlight conflicts
- **Reset to Defaults**: Restore InputSystem.getDefaultKeyMappings()

### **API Extensions Needed:**
```javascript
// InputSystem.js additions
updateKeyMapping(action, keyCode) { /* Update specific mapping */ }
validateKeyBinding(keyCode) { /* Check for conflicts */ }
resetToDefaults() { /* Restore default mappings */ }
```

---

## 📋 Task 4.2: Gameplay Tab Implementation

### **System Integration: PieceSystem + GameBoardCore**

#### **Next Pieces Count (0-3)**
```javascript
// SettingsManager
onNextPiecesChange(count) {
    this.eventSystem.emit('SETTING_CHANGED', {
        category: 'gameplay',
        setting: 'nextPieces',
        value: parseInt(count)
    });
}

// PieceSystem
setPreviewCount(count) {
    this.previewCount = Math.max(0, Math.min(3, count));
    this.updateNextPiecesDisplay();
}
```

#### **Hold Item Enable/Disable**
```javascript
// PieceSystem
setHoldEnabled(enabled) {
    this.holdEnabled = enabled;
    if (!enabled) this.clearHold();
}
```

#### **Ghost Piece Toggle**
```javascript
// CanvasRenderer  
setGhostPieceEnabled(enabled) {
    this.showGhostPiece = enabled; 
    this.requestRedraw();
}
```

#### **Lock Delay Configuration**
```javascript
// GameBoardCore (needs investigation)
setLockDelay(milliseconds) {
    this.lockDelay = Math.max(100, Math.min(1000, milliseconds));
}
```

### **API Extensions Needed:**
```javascript
// PieceSystem.js
setPreviewCount(count) { /* Change next pieces display */ }
setHoldEnabled(enabled) { /* Enable/disable hold system */ }

// CanvasRenderer.js  
setGhostPieceEnabled(enabled) { /* Toggle ghost piece rendering */ }

// GameBoardCore.js (investigate lock delay location)
setLockDelay(ms) { /* Configure piece lock timing */ }
```

---

## 📋 Task 4.3: Graphics Tab Implementation

### **System Integration: ThemeApplier + AnimationSystem + MetricsSystem**

#### **Theme Switching**
```javascript
// SettingsManager
onThemeChange(themeName) {
    this.eventSystem.emit('SETTING_CHANGED', {
        category: 'graphics', 
        setting: 'theme',
        value: themeName
    });
}

// ThemeApplier
switchTheme(themeName) {
    if (this.themes[themeName]) {
        this.applyTheme(themeName);
        this.notifyThemeChange(themeName);
    }
}
```

#### **Animation & Particle Effects**
```javascript
// AnimationSystem
setAnimationsEnabled(enabled) {
    this.animationsEnabled = enabled;
    if (!enabled) this.clearAllAnimations();
}

setParticleEffectsEnabled(enabled) {
    this.particleEffectsEnabled = enabled;
    if (!enabled) this.clearAllParticles();
}
```

#### **FPS Display Toggle**
```javascript
// MetricsSystem or CanvasRenderer
setFPSDisplayEnabled(enabled) {
    this.showFPS = enabled;
    this.updateFPSDisplay();
}
```

### **API Extensions Needed:**
```javascript
// ThemeApplier.js
switchTheme(themeName) { /* Apply theme immediately */ }
getAvailableThemes() { /* Return theme list for UI */ }

// AnimationSystem.js
setAnimationsEnabled(enabled) { /* Toggle animations */ }
setParticleEffectsEnabled(enabled) { /* Toggle particles */ }  

// MetricsSystem.js
setFPSDisplayEnabled(enabled) { /* Toggle FPS overlay */ }
```

---

## 📋 Task 4.4: Settings Persistence Layer

### **System Integration: StorageSystem**
- **Gaming Standard**: Save immediately on change (no "Save" button)
- **Event Pattern**: Listen to all `SETTING_CHANGED` events
- **Batch Updates**: Debounce rapid changes (300ms)

```javascript
// SettingsManager
setupPersistence() {
    this.eventSystem.on('SETTING_CHANGED', 
        this.debounce(this.saveSettingToStorage.bind(this), 300)
    );
}

async saveSettingToStorage(data) {
    const currentSettings = await this.storageSystem.loadSettings();
    
    // Update specific setting
    if (!currentSettings[data.category]) {
        currentSettings[data.category] = {};
    }
    currentSettings[data.category][data.setting] = data.value;
    
    // Save immediately
    await this.storageSystem.saveSettings(currentSettings);
    this.log(`Setting saved: ${data.category}.${data.setting} = ${data.value}`);
}
```

---

## 🎯 Implementation Order

### **Phase 4.1: Foundation (15 min)**
1. Add `SETTING_CHANGED` event handling to all systems
2. Create settings event listeners in SettingsManager
3. Test event flow with console logging

### **Phase 4.2: Controls Tab (30 min)**  
1. Extend InputSystem with setting APIs
2. Implement key capture UI
3. Add conflict detection and visual feedback

### **Phase 4.3: Gameplay Tab (25 min)**
1. Extend PieceSystem for next pieces and hold
2. Find and extend lock delay system  
3. Add CanvasRenderer ghost piece toggle

### **Phase 4.4: Graphics Tab (20 min)**
1. Extend ThemeApplier for live switching
2. Add AnimationSystem toggles
3. Implement FPS display toggle

### **Phase 4.5: Persistence (15 min)**
1. Implement immediate save on change
2. Add debounced batch updates
3. Test persistence across browser sessions

---

## ✅ Success Criteria

- [ ] All settings work immediately (no page refresh needed)
- [ ] Settings persist across browser sessions  
- [ ] No new systems created (extend existing only)
- [ ] Clean event-driven architecture maintained
- [ ] Gaming standard: immediate visual feedback
- [ ] Zero duplicate business logic

**Total Estimated Time: 1.75 hours**
**Architecture Quality: High (no parallel worlds created)**