/**
 * js/systems/InputSystem.js
 * 🎹 INTERFACE LAYER: Input System für Clean Architecture
 *
 * Zuständigkeiten:
 * - Sammelt rohe Keyboard/Mouse/Touch Inputs
 * - Mappt Input Keys zu Domain Events
 * - Emittiert Domain Events über EventSystem
 * - KEINE Game Logic - nur Input → Event Translation
 */

import IGameSystem from "../interfaces/IGameSystem.js";

export default class InputSystem extends IGameSystem {
  constructor() {
    super("InputSystem", ["EventSystem", "StorageSystem"]);

    // Input-Mapping aus Storage laden
    this.keyMappings = {};
    this.eventSystem = null;
    this.storageSystem = null;

    // Input State Tracking
    this.pressedKeys = new Set();
    this.isEnabled = true;

    // DAS/ARR für Movement Keys
    this.dasTimers = new Map();
    this.arrTimers = new Map();
    this.dasDelay = 120; // ms
    this.arrDelay = 33; // ms

    // Event Handler Binding
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
  }

  async onInitialize() {
    // Get dependencies
    this.eventSystem = this.getDependency("EventSystem");
    this.storageSystem = this.getDependency("StorageSystem");

    // Load key mappings from storage
    await this.loadKeyMappings();

    // Setup event listeners
    this.setupEventListeners();
  }

  async onStart() {
    // Bind keyboard events
    document.addEventListener("keydown", this.handleKeyDown);
    document.addEventListener("keyup", this.handleKeyUp);

    // Clear inputs on window blur
    window.addEventListener("blur", () => this.clearAllInputs());
  }

  async onStop() {
    // Remove event listeners
    document.removeEventListener("keydown", this.handleKeyDown);
    document.removeEventListener("keyup", this.handleKeyUp);

    // Clear DAS/ARR timers
    this.clearAllTimers();
  }

  /**
   * Load key mappings from storage
   */
  async loadKeyMappings() {
    try {
      // 🐟 FIX: Correct StorageSystem method name
      const settings = (await this.storageSystem?.loadSettings()) || {};
      
      // 🎯 FIX: Start with correct defaults
      const defaults = this.getDefaultKeyMappings();
      
      // 🎯 CRITICAL FIX: Convert stored controls format (action->key) to keyMappings format (key->command)
      const storedControls = settings.controls || {};
      const convertedControls = {};
      
      // Convert stored controls from SettingsManager format to InputSystem format
      Object.entries(storedControls).forEach(([action, keyCode]) => {
        const command = this.getCommandForAction(action);
        if (command && keyCode) {
          convertedControls[keyCode] = command;
        }
      });
      
      // Merge: defaults as base, converted stored controls as overrides
      this.keyMappings = { ...defaults, ...convertedControls };
      
      console.log('[InputSystem] Key mappings loaded:', this.keyMappings);
    } catch (error) {
      console.error('[InputSystem] Error loading key mappings:', error);
      this.keyMappings = this.getDefaultKeyMappings();
    }
  }

  /**
   * Default key mappings (Clean Architecture Standard)
   */
  getDefaultKeyMappings() {
    return {
      // Movement
      ArrowLeft: "MOVE_LEFT",
      ArrowRight: "MOVE_RIGHT",
      ArrowDown: "SOFT_DROP",
      KeyW: "HARD_DROP",

      // Rotation
      ArrowUp: "ROTATE_CW",
      KeyS: "ROTATE_CCW",

      // Actions
      KeyC: "HOLD_PIECE",
      KeyP: "PAUSE_GAME", // DESIGN CHANGE: Default pause key is P
      
      // System Keys (non-configurable)
      Space: "SPACE_PRESSED", // System key for game start/welcome dismiss
      Escape: "TOGGLE_SETTINGS", // System key for settings
    };
  }

  /**
   * Handle keyboard down events
   */
  handleKeyDown(event) {
    if (!this.isEnabled) return;

    const keyCode = event.code;
    const command = this.keyMappings[keyCode];

    if (!command) return; // Ignore unmapped keys

    // Prevent browser defaults for all game keys including ESC
    // ESC now handled exclusively through our game pipeline
    event.preventDefault();

    // Prevent repeat events for non-movement keys
    if (this.pressedKeys.has(keyCode) && !this.isMovementKey(keyCode)) {
      return;
    }

    this.pressedKeys.add(keyCode);

    // 🎮 GAMING STANDARD: UI Layer Priority (< 16ms response)
    if (this.consumeUIInput(keyCode, command)) {
      return; // Input consumed - stop propagation
    }

    // 🎮 GAMING STANDARD: Game Layer (normal flow)
    this.processGameInput(keyCode, command);
  }

  /**
   * 🎮 Gaming Standard: UI Input Consumption Pattern
   * Returns true if UI consumed the input (stops propagation)
   */
  consumeUIInput(keyCode, command) {
    // 🎮 PARALLEL EVENTS: UI + Game Logic both run
    if (keyCode === "Space" && command === "SPACE_PRESSED") {
      // Emit immediate UI event (< 16ms response)
      this.eventSystem?.emit("UI_INPUT_CONSUMED", {
        action: "DISMISS_WELCOME",
        keyCode: keyCode,
        command: command,
        immediate: true,
        timestamp: performance.now(),
      });
      return false; // ← FIX: CONTINUE to game logic (not consumed)
    }

    // Future UI-only inputs (modal close, etc.) can return true
    return false; // Input not consumed - continue to game layer
  }

  /**
   * 🎮 Gaming Standard: Game Layer Input Processing
   * Normal game input flow after UI layer
   */
  processGameInput(keyCode, command) {
    // Handle movement keys with DAS/ARR
    if (this.isMovementKey(keyCode)) {
      this.setupDAS(keyCode, command);
    } else {
      // Immediate action for non-movement keys
      this.emitInputCommand(command);
    }
  }

  /**
   * Handle keyboard up events
   */
  handleKeyUp(event) {
    const keyCode = event.code;

    this.pressedKeys.delete(keyCode);
    this.clearDAS(keyCode);
  }

  /**
   * Check if key is a movement key (needs DAS/ARR)
   */
  isMovementKey(keyCode) {
    const movementKeys = ["ArrowLeft", "ArrowRight", "ArrowDown"];
    return movementKeys.includes(keyCode);
  }

  /**
   * Setup DAS (Delayed Auto Shift) for movement keys
   */
  setupDAS(keyCode, command) {
    this.clearDAS(keyCode);

    // Immediate action
    this.emitInputCommand(command);

    // Setup DAS timer
    const dasTimer = setTimeout(() => {
      this.setupARR(keyCode, command);
    }, this.dasDelay);

    this.dasTimers.set(keyCode, dasTimer);
  }

  /**
   * Setup ARR (Auto Repeat Rate) for movement keys
   */
  setupARR(keyCode, command) {
    if (!this.pressedKeys.has(keyCode)) return;

    // Emit command
    this.emitInputCommand(command);

    // Setup repeat timer
    const arrTimer = setTimeout(() => {
      this.setupARR(keyCode, command); // Recursive
    }, this.arrDelay);

    this.arrTimers.set(keyCode, arrTimer);
  }

  /**
   * Clear DAS/ARR timers for key
   */
  clearDAS(keyCode) {
    const dasTimer = this.dasTimers.get(keyCode);
    if (dasTimer) {
      clearTimeout(dasTimer);
      this.dasTimers.delete(keyCode);
    }

    const arrTimer = this.arrTimers.get(keyCode);
    if (arrTimer) {
      clearTimeout(arrTimer);
      this.arrTimers.delete(keyCode);
    }
  }

  /**
   * Clear all inputs and timers
   */
  clearAllInputs() {
    this.pressedKeys.clear();
    this.clearAllTimers();
  }

  /**
   * Clear all DAS/ARR timers
   */
  clearAllTimers() {
    for (const timer of this.dasTimers.values()) {
      clearTimeout(timer);
    }
    for (const timer of this.arrTimers.values()) {
      clearTimeout(timer);
    }
    this.dasTimers.clear();
    this.arrTimers.clear();
  }

  /**
   * Emit input command as domain event
   */
  emitInputCommand(command) {
    if (!this.eventSystem) {
      return;
    }
    this.eventSystem.emit("INPUT_COMMAND", { command });
  }

  /**
   * Enable/disable input processing
   */
  setEnabled(enabled) {
    this.isEnabled = enabled;
    if (!enabled) {
      this.clearAllInputs();
    }
  }

  /**
   * Update key mapping
   */
  async updateKeyMapping(command, keyCode) {
    try {
      // Find current key for this command and remove it
      for (const [key, cmd] of Object.entries(this.keyMappings)) {
        if (cmd === command) {
          delete this.keyMappings[key];
          break;
        }
      }

      // Set new mapping
      this.keyMappings[keyCode] = command;

      // CRITICAL FIX: Convert command back to action for UI updates
      const action = this.getActionForCommand(command);
      if (action) {
        // CENTRAL STATE: Immediately notify all UI (no race conditions)
        this.notifyUIOfKeyChange(action, keyCode);
      } else {
        console.error(`[InputSystem] Cannot find action for command: ${command}`);
      }

      // Save to storage using correct API (async, but UI already updated)
      const settings = (await this.storageSystem?.loadSettings()) || {};
      settings.controls = this.convertToStorageFormat(this.keyMappings);
      await this.storageSystem?.saveSettings(settings);
      
      console.log(`[InputSystem] Key mapping updated: ${command} -> ${keyCode}`);
    } catch (error) {
      console.error('[InputSystem] Error updating key mapping:', error);
    }
  }

  /**
   * CENTRAL CONTROL STATE: Notify all UI layers of key changes
   * GAMING ARCHITECTURE: InputSystem as Single Source of Truth
   */
  notifyUIOfKeyChange(action, keyCode) {
    try {
      // 1. Update Settings Panel button immediately (no race conditions)
      this.updateSettingsPanelButton(action, keyCode);
      
      // 2. Update Board Control Display immediately
      this.updateBoardControlDisplay(action, keyCode);
      
      // 3. Emit confirmation event for other systems if needed
      if (this.eventSystem) {
        this.eventSystem.emit('CONTROL_BINDING_CONFIRMED', {
          action,
          keyCode,
          timestamp: Date.now(),
          source: 'InputSystem'
        });
      }
      
      console.log(`[InputSystem] UI notified of key change: ${action} -> ${keyCode}`);
      
    } catch (error) {
      console.error('[InputSystem] Error notifying UI of key change:', error);
    }
  }

  /**
   * CENTRAL UI UPDATE: Settings Panel Button
   * DIRECT CONTROL: No event chains, no race conditions
   */
  updateSettingsPanelButton(action, keyCode) {
    try {
      // Find the button for this action
      const button = document.querySelector(`[data-action="${action}"]`);
      if (!button) {
        console.warn(`[InputSystem] Settings panel button not found for action: ${action}`);
        return;
      }
      
      // Format key for display
      const keyDisplay = this.formatKeyForDisplay(keyCode);
      
      // Update button immediately
      button.textContent = keyDisplay;
      button.setAttribute('data-original-key', keyDisplay);
      
      // Visual feedback
      button.classList.add('updated');
      setTimeout(() => {
        button.classList.remove('updated');
      }, 1000);
      
      console.log(`[InputSystem] Settings panel button updated: ${action} -> ${keyDisplay}`);
      
    } catch (error) {
      console.error('[InputSystem] Error updating settings panel button:', error);
    }
  }

  /**
   * CENTRAL UI UPDATE: Board Control Display  
   * DIRECT CONTROL: Immediate visual sync
   */
  updateBoardControlDisplay(action, keyCode) {
    try {
      // Map actions to control display elements
      const controlMapping = {
        'moveLeft': 'control-move',
        'moveRight': 'control-move', 
        'softDrop': 'control-soft-drop',
        'hardDrop': 'control-hard-drop',
        'rotateClockwise': 'control-rotate',
        'rotateCounterClockwise': 'control-rotate-ccw',
        'hold': 'control-hold',
        'pause': null // Pause key not displayed in controls panel
      };
      
      const controlElementId = controlMapping[action];
      if (!controlElementId) {
        return; // Action not displayed in board controls
      }
      
      const controlElement = document.getElementById(controlElementId);
      if (!controlElement) {
        console.warn(`[InputSystem] Control display element not found: ${controlElementId}`);
        return;
      }
      
      // Special handling for move controls (Left + Right combined)
      if (action === 'moveLeft' || action === 'moveRight') {
        this.updateCombinedMoveDisplay();
      } else {
        // Single key display
        const keyDisplay = this.formatKeyForDisplay(keyCode);
        controlElement.textContent = keyDisplay;
        
        // Visual feedback
        controlElement.classList.add('updated');
        setTimeout(() => {
          controlElement.classList.remove('updated');
        }, 1000);
      }
      
      console.log(`[InputSystem] Board control display updated: ${action} -> ${keyCode}`);
      
    } catch (error) {
      console.error('[InputSystem] Error updating board control display:', error);
    }
  }

  /**
   * CENTRAL UI UPDATE: Combined Move Display (Left + Right)
   * GAMING UX: Shows both keys in compact format
   */
  updateCombinedMoveDisplay() {
    try {
      const leftKey = this.getKeyBindingForAction('moveLeft');
      const rightKey = this.getKeyBindingForAction('moveRight');
      
      const controlElement = document.getElementById('control-move');
      if (!controlElement) return;
      
      const leftDisplay = this.formatKeyForDisplay(leftKey);
      const rightDisplay = this.formatKeyForDisplay(rightKey);
      
      // GAMING UX: Compact display for move keys
      controlElement.textContent = `${leftDisplay} ${rightDisplay}`;
      
      // Visual feedback
      controlElement.classList.add('updated');
      setTimeout(() => {
        controlElement.classList.remove('updated');
      }, 1000);
      
    } catch (error) {
      console.error('[InputSystem] Error updating combined move display:', error);
    }
  }

  /**
   * UTILITY: Format key code for user-friendly display
   * REUSED: Same logic as SettingsManager but centralized
   */
  formatKeyForDisplay(keyCode) {
    const keyMap = {
      'Space': 'Space',
      'ArrowLeft': '←',
      'ArrowRight': '→', 
      'ArrowUp': '↑',
      'ArrowDown': '↓',
      'KeyA': 'A', 'KeyB': 'B', 'KeyC': 'C', 'KeyD': 'D', 'KeyE': 'E',
      'KeyF': 'F', 'KeyG': 'G', 'KeyH': 'H', 'KeyI': 'I', 'KeyJ': 'J',
      'KeyK': 'K', 'KeyL': 'L', 'KeyM': 'M', 'KeyN': 'N', 'KeyO': 'O',
      'KeyP': 'P', 'KeyQ': 'Q', 'KeyR': 'R', 'KeyS': 'S', 'KeyT': 'T',
      'KeyU': 'U', 'KeyV': 'V', 'KeyW': 'W', 'KeyX': 'X', 'KeyY': 'Y', 'KeyZ': 'Z',
      'Escape': 'ESC',
      'Enter': 'Enter',
      'ShiftLeft': 'L-Shift',
      'ShiftRight': 'R-Shift'
    };
    
    return keyMap[keyCode] || keyCode.replace('Key', '').replace('Digit', '');
  }

  /**
   * Setup system event listeners (Clean Architecture)
   */
  setupEventListeners() {
    if (!this.eventSystem) return;

    // Listen for settings changes via new event-driven architecture
    this.eventSystem.on("SETTING_CHANGED", (data) => {
      if (data.category === 'controls') {
        this.handleControlSettingChanged(data);
      }
    });
  }

  /**
   * Handle control setting changes (Clean Architecture - Business Logic Owner)
   */
  async handleControlSettingChanged(data) {
    try {
      const { setting, value } = data;
      console.log(`[InputSystem] Control setting changed: ${setting} = ${value}`);
      
      // Validate input data (P2: VALIDATE_ALL)
      if (!setting || typeof setting !== 'string') {
        console.error('[InputSystem] Invalid setting name:', setting);
        return;
      }
      
      if (!value || typeof value !== 'string') {
        console.error('[InputSystem] Invalid key value:', value);
        return;
      }
      
      // Get command for action with validation
      const command = this.getCommandForAction(setting);
      if (!command) {
        console.error(`[InputSystem] Unknown action: ${setting}`);
        return;
      }
      
      // CRITICAL FIX: updateKeyMapping expects (COMMAND, keyCode) not (action, keyCode)
      await this.updateKeyMapping(command, value);
      console.log(`[InputSystem] Successfully updated ${setting} to ${value}`);
      
    } catch (error) {
      console.error('[InputSystem] Error handling control setting change:', error);
    }
  }

  /**
   * Get command name for action (maps UI actions to internal commands)
   */
  getCommandForAction(action) {
    const actionToCommand = {
      'moveLeft': 'MOVE_LEFT',
      'moveRight': 'MOVE_RIGHT', 
      'softDrop': 'SOFT_DROP',
      'hardDrop': 'HARD_DROP',
      'rotateClockwise': 'ROTATE_CW',
      'rotateCounterClockwise': 'ROTATE_CCW',
      'hold': 'HOLD_PIECE',
      'pause': 'PAUSE_GAME' // CORRECT: Use existing PAUSE_GAME command
    };
    
    return actionToCommand[action];
  }

  /**
   * Get current key binding for action (API for Settings UI)
   */
  getKeyBindingForAction(action) {
    const command = this.getCommandForAction(action);
    return Object.keys(this.keyMappings).find(key => this.keyMappings[key] === command);
  }

  /**
   * Validate key binding for conflicts (API for Settings UI)
   */
  validateKeyBinding(keyCode, excludeAction = null) {
    // GAMING STANDARD: System key protection - never allow rebinding these
    const systemKeys = ['Escape', 'Space', 'F1', 'F5', 'F11', 'F12', 'Tab', 'Alt', 'AltLeft', 'AltRight', 'Meta', 'MetaLeft', 'MetaRight'];
    if (systemKeys.includes(keyCode)) {
      return {
        valid: false,
        conflict: 'SYSTEM_KEY',
        keyCode: keyCode,
        reason: 'System keys cannot be rebound'
      };
    }
    
    // GAMING STANDARD: Only allow gaming-appropriate keys
    const allowedKeys = [
      // Arrow keys
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      // Letter keys A-Z
      'KeyA', 'KeyB', 'KeyC', 'KeyD', 'KeyE', 'KeyF', 'KeyG', 'KeyH', 'KeyI', 'KeyJ',
      'KeyK', 'KeyL', 'KeyM', 'KeyN', 'KeyO', 'KeyP', 'KeyQ', 'KeyR', 'KeyS', 'KeyT',
      'KeyU', 'KeyV', 'KeyW', 'KeyX', 'KeyY', 'KeyZ',
      // Number keys 0-9
      'Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9',
      // Shift keys (common in gaming)
      'ShiftLeft', 'ShiftRight',
      // Enter for confirmations
      'Enter',
      // Common gaming keys
      'ControlLeft', 'ControlRight'
    ];
    
    if (!allowedKeys.includes(keyCode)) {
      return {
        valid: false,
        conflict: 'INVALID_KEY',
        keyCode: keyCode,
        reason: 'Key not suitable for gaming controls'
      };
    }
    
    // CRITICAL FIX: Convert action to command for proper comparison
    const excludeCommand = excludeAction ? this.getCommandForAction(excludeAction) : null;
    
    // Check for conflicts with existing bindings (exclude current command being changed)
    const existingCommand = this.keyMappings[keyCode];
    if (existingCommand && excludeCommand !== existingCommand) {
      return {
        valid: false,
        conflict: existingCommand,
        keyCode: keyCode,
        reason: `Key already assigned to ${existingCommand}`
      };
    }

    return { valid: true, conflict: null, keyCode: keyCode };
  }

  /**
   * Reset controls to defaults (API for Settings UI)
   */
  async resetToDefaults() {
    try {
      this.keyMappings = this.getDefaultKeyMappings();
      
      // CENTRAL STATE: Immediately update ALL UI for ALL actions (no race conditions)
      const actions = ['moveLeft', 'moveRight', 'softDrop', 'hardDrop', 'rotateClockwise', 'rotateCounterClockwise', 'hold', 'pause'];
      actions.forEach(action => {
        const keyCode = this.getKeyBindingForAction(action);
        if (keyCode) {
          this.notifyUIOfKeyChange(action, keyCode);
        }
      });
      
      // Save to storage using existing method structure (async, but UI already updated)
      const settings = (await this.storageSystem?.loadSettings()) || {};
      settings.controls = this.convertToStorageFormat(this.keyMappings);
      await this.storageSystem?.saveSettings(settings);
      
      // Emit event for SettingsManager to show success feedback
      if (this.eventSystem) {
        this.eventSystem.emit('CONTROLS_RESET_COMPLETE', {
          timestamp: Date.now(),
          source: 'InputSystem'
        });
      }
      
      console.log('[InputSystem] Controls reset to defaults with complete UI sync');
      return true;
    } catch (error) {
      console.error('[InputSystem] Error resetting to defaults:', error);
      return false;
    }
  }

  /**
   * Convert keyMappings to storage format
   */
  convertToStorageFormat(keyMappings) {
    const storageFormat = {};
    Object.entries(keyMappings).forEach(([keyCode, command]) => {
      const action = this.getActionForCommand(command);
      if (action) {
        storageFormat[action] = keyCode;
      }
    });
    return storageFormat;
  }

  /**
   * Get action for command (reverse lookup)
   */
  getActionForCommand(command) {
    const commandToAction = {
      'MOVE_LEFT': 'moveLeft',
      'MOVE_RIGHT': 'moveRight',
      'SOFT_DROP': 'softDrop', 
      'HARD_DROP': 'hardDrop',
      'ROTATE_CW': 'rotateClockwise',
      'ROTATE_CCW': 'rotateCounterClockwise',
      'HOLD_PIECE': 'hold',
      'PAUSE_GAME': 'pause' // CORRECT: Use existing PAUSE_GAME command
    };
    
    return commandToAction[command];
  }

  /**
   * Get current mappings for UI
   */
  getCurrentMappings() {
    return { ...this.keyMappings };
  }

  // === IGameSystem Implementation ===

  getStatus() {
    return {
      ...super.getStatus(),
      isEnabled: this.isEnabled,
      pressedKeys: Array.from(this.pressedKeys),
      activeDASTimers: this.dasTimers.size,
      activeARRTimers: this.arrTimers.size,
    };
  }

  debug() {
  }
}
