/**
 * skeleton/systems/InputSystem.js
 * 🎹 INTERFACE LAYER: Input System für Clean Architecture
 * 
 * Zuständigkeiten:
 * - Sammelt rohe Keyboard/Mouse/Touch Inputs
 * - Mappt Input Keys zu Domain Events
 * - Emittiert Domain Events über EventSystem
 * - KEINE Game Logic - nur Input → Event Translation
 */

import IGameSystem from '../interfaces/IGameSystem.js';

export default class InputSystem extends IGameSystem {
    constructor() {
        super('InputSystem', ['EventSystem', 'StorageSystem']);
        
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
        this.arrDelay = 33;  // ms
        
        // Event Handler Binding
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleKeyUp = this.handleKeyUp.bind(this);
    }

    async onInitialize() {
        console.log('🎹 InputSystem: Initializing input handling...');
        
        // Get dependencies
        this.eventSystem = this.getDependency('EventSystem');
        this.storageSystem = this.getDependency('StorageSystem');
        
        // Load key mappings from storage
        await this.loadKeyMappings();
        
        // Setup event listeners
        this.setupEventListeners();
    }

    async onStart() {
        console.log('🎹 InputSystem: Starting input processing...');
        
        // Bind keyboard events
        document.addEventListener('keydown', this.handleKeyDown);
        document.addEventListener('keyup', this.handleKeyUp);
        
        // Clear inputs on window blur
        window.addEventListener('blur', () => this.clearAllInputs());
    }

    async onStop() {
        console.log('🎹 InputSystem: Stopping input processing...');
        
        // Remove event listeners
        document.removeEventListener('keydown', this.handleKeyDown);
        document.removeEventListener('keyup', this.handleKeyUp);
        
        // Clear DAS/ARR timers
        this.clearAllTimers();
    }

    /**
     * Load key mappings from storage
     */
    async loadKeyMappings() {
        try {
            // 🐟 FIX: Correct StorageSystem method name
            const settings = await this.storageSystem?.loadSettings() || {};
            this.keyMappings = settings.controls || this.getDefaultKeyMappings();
            console.log('🎹 InputSystem: Key mappings loaded:', this.keyMappings);
        } catch (error) {
            console.error('🎹 InputSystem: Failed to load key mappings, using defaults:', error);
            this.keyMappings = this.getDefaultKeyMappings();
        }
    }

    /**
     * Default key mappings (Clean Architecture Standard)
     */
    getDefaultKeyMappings() {
        return {
            // Movement
            'ArrowLeft': 'MOVE_LEFT',
            'ArrowRight': 'MOVE_RIGHT', 
            'ArrowDown': 'SOFT_DROP',
            'KeyW': 'HARD_DROP',
            
            // Rotation  
            'ArrowUp': 'ROTATE_CW',
            'KeyS': 'ROTATE_CCW',
            
            // Actions
            'KeyC': 'HOLD_PIECE',
            'Space': 'SPACE_PRESSED', // Context-sensitive
            
            // System
            'Escape': 'TOGGLE_SETTINGS'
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
        
        // Prevent browser defaults for game keys
        if (keyCode !== 'Escape') {
            event.preventDefault();
        }
        
        // Prevent repeat events for non-movement keys
        if (this.pressedKeys.has(keyCode) && !this.isMovementKey(keyCode)) {
            return;
        }
        
        this.pressedKeys.add(keyCode);
        
        // 🎮 GAMING STANDARD: UI Layer Priority (< 16ms response)
        if (this.consumeUIInput(keyCode, command)) {
            console.log('🎮 InputSystem: UI consumed input:', keyCode);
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
        if (keyCode === 'Space' && command === 'SPACE_PRESSED') {
            console.log('🎮 InputSystem: Space detected - emitting PARALLEL events');
            
            // Emit immediate UI event (< 16ms response)
            this.eventSystem?.emit('UI_INPUT_CONSUMED', {
                action: 'DISMISS_WELCOME',
                keyCode: keyCode,
                command: command,
                immediate: true,
                timestamp: performance.now()
            });
            
            console.log('🎮 InputSystem: UI event emitted, continuing to game logic');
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
        console.log('🎮 InputSystem: Processing game input:', keyCode, '→', command);
        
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
        const movementKeys = ['ArrowLeft', 'ArrowRight', 'ArrowDown'];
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
            console.warn('🎹 InputSystem: EventSystem not available');
            return;
        }
        
        console.log('🎹 InputSystem: Emitting input command:', command);
        this.eventSystem.emit('INPUT_COMMAND', { command });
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
        // Find current key for this action and remove it
        for (const [key, cmd] of Object.entries(this.keyMappings)) {
            if (cmd === action) {
                delete this.keyMappings[key];
                break;
            }
        }
        
        // Set new mapping
        this.keyMappings[keyCode] = action;
        
        // Save to storage
        try {
            const settings = await this.storageSystem?.getSettings() || {};
            settings.controls = this.keyMappings;
            await this.storageSystem?.saveSettings(settings);
            console.log('🎹 InputSystem: Key mapping updated:', action, '→', keyCode);
        } catch (error) {
            console.error('🎹 InputSystem: Failed to save key mapping:', error);
        }
    }

    /**
     * Setup system event listeners
     */
    setupEventListeners() {
        if (!this.eventSystem) return;
        
        // Listen for settings changes
        this.eventSystem.on('SETTINGS_UPDATED', () => {
            this.loadKeyMappings();
        });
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
            activeARRTimers: this.arrTimers.size
        };
    }

    debug() {
        console.log('🎹 InputSystem Debug:');
        console.log('Enabled:', this.isEnabled);
        console.log('Pressed Keys:', Array.from(this.pressedKeys));
        console.log('Key Mappings:', this.keyMappings);
        console.log('DAS Timers:', this.dasTimers.size);
        console.log('ARR Timers:', this.arrTimers.size);
    }
}