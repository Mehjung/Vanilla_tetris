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
  async updateKeyMapping(action, keyCode) {
    try {
      // Find current key for this action and remove it
      for (const [key, cmd] of Object.entries(this.keyMappings)) {
        if (cmd === action) {
          delete this.keyMappings[key];
          break;
        }
      }

      // Set new mapping
      this.keyMappings[keyCode] = action;

      // Save to storage using correct API
      const settings = (await this.storageSystem?.loadSettings()) || {};
      settings.controls = this.convertToStorageFormat(this.keyMappings);
      await this.storageSystem?.saveSettings(settings);
      
      console.log(`[InputSystem] Key mapping updated: ${action} -> ${keyCode}`);
    } catch (error) {
      console.error('[InputSystem] Error updating key mapping:', error);
    }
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
      
      // Update key mapping using existing method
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
    const existingCommand = this.keyMappings[keyCode];
    if (existingCommand && excludeAction !== existingCommand) {
      return {
        valid: false,
        conflict: existingCommand,
        keyCode: keyCode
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
      
      // Save to storage using existing method structure
      const settings = (await this.storageSystem?.loadSettings()) || {};
      settings.controls = this.convertToStorageFormat(this.keyMappings);
      await this.storageSystem?.saveSettings(settings);
      
      console.log('[InputSystem] Controls reset to defaults');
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
