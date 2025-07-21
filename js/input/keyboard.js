/**
 * Tetris Deluxe - Input Controller System
 * Advanced keyboard controls with DAS/ARR and customization
 */

import eventSystem, { GAME_EVENTS } from '../core/eventSystem.js';
import gameState from '../core/gameState.js';
import gameLoop from '../core/gameLoop.js';

/**
 * Default key mappings
 */
export const DEFAULT_CONTROLS = {
    // Movement
    moveLeft: 'ArrowLeft',
    moveRight: 'ArrowRight',
    softDrop: 'ArrowDown',
    hardDrop: 'KeyW',
    
    // Rotation
    rotateClockwise: 'ArrowUp',
    rotateCounterClockwise: 'KeyS',
    // rotate180: 'KeyA', // Disabled - causes unwanted events
    
    // Actions
    hold: 'KeyC',
    pause: 'Space',
    // restart: 'KeyR', // Disabled - too easy to trigger accidentally
    
    // UI  
    // openSettings: 'Escape', // Handled by main game controller
    toggleTheme: 'KeyT',
    toggleSound: 'KeyM'
};

/**
 * DAS/ARR configuration (Delayed Auto Shift / Auto Repeat Rate)
 */
export const DAS_CONFIG = {
    // Delayed Auto Shift - initial delay before repeat
    DAS_DELAY: 120,     // ms (shorter delay, more responsive)
    
    // Auto Repeat Rate - time between repeats  
    ARR_DELAY_60HZ: 85,   // ms (for 60Hz displays)
    ARR_DELAY_120HZ: 45,  // ms (for 120Hz displays - compensated)
    
    // Current ARR delay (will be set based on detected refresh rate)
    get ARR_DELAY() {
        // Auto-detect based on current FPS
        const currentFPS = gameLoop?.currentFPS || 60;
        return currentFPS > 90 ? this.ARR_DELAY_120HZ : this.ARR_DELAY_60HZ;
    },
    
    // Soft Drop Auto Repeat
    SDF_DELAY: 33,      // ms
    
    // Input buffer time
    INPUT_BUFFER: 50    // ms
};

/**
 * Advanced keyboard input controller
 */
export class InputController {
    constructor() {
        this.keyMappings = { ...DEFAULT_CONTROLS };
        this.pressedKeys = new Set();
        this.keyStates = new Map();
        this.inputBuffer = [];
        
        // DAS/ARR tracking
        this.dasTimers = new Map();
        this.arrTimers = new Map();
        
        // High refresh rate detection
        this.lastRefreshRateCheck = 0;
        
        // Rotation debounce tracking
        this.lastRotationTime = new Map();
        this.rotationDebounceTime = 150; // 150ms between rotations
        
        // Global action debounce tracking (for Space, etc.)
        this.lastActionTime = new Map();
        this.globalDebounceTime = 200; // 200ms between critical actions
        
        // Input statistics
        this.statistics = {
            totalInputs: 0,
            inputsPerSecond: 0,
            lastInputTime: 0
        };
        
        this.enabled = true;
        this.holdEnabled = true;
        this.setupEventListeners();
        this.bindKeyboardEvents();
        
        console.log('🎮 Input controller initialized');
    }

    /**
     * Setup event system listeners
     */
    setupEventListeners() {
        // Listen for control binding changes
        eventSystem.on(GAME_EVENTS.INPUT_BIND_CHANGE, (event) => {
            console.log('🎮 InputController: Control bindings changed', event.data);
            this.updateKeyMappings(event.data.settings);
        });
        
        eventSystem.on(GAME_EVENTS.SETTINGS_OPEN, () => {
            this.setEnabled(false);
        });
        
        eventSystem.on(GAME_EVENTS.SETTINGS_CLOSE, () => {
            this.setEnabled(true);
        });
        
        // REMOVED: TetrisGame now handles this directly
    }

    /**
     * Bind keyboard event listeners
     */
    bindKeyboardEvents() {
        document.addEventListener('keydown', (event) => {
            this.handleKeyDown(event);
        });
        
        document.addEventListener('keyup', (event) => {
            this.handleKeyUp(event);
        });
        
        // Prevent default behavior for game keys (except Escape)
        document.addEventListener('keydown', (event) => {
            if (this.isGameKey(event.code) && event.code !== 'Escape' && event.code !== 'Space') {
                event.preventDefault();
            }
        });
        
        // Handle window focus/blur to clear inputs
        window.addEventListener('blur', () => {
            this.clearAllInputs();
        });
    }

    /**
     * Handle key down events
     */
    handleKeyDown(event) {
        if (!this.enabled) return;
        
        const keyCode = event.code;
        const action = this.getActionForKey(keyCode);
        console.log('🔑 Key pressed:', keyCode, 'Action:', action);
        
        // Space key is now handled dynamically like other keys
        
        // Prevent repeat events for non-movement keys
        if (this.pressedKeys.has(keyCode) && !this.isMovementKey(keyCode)) {
            return;
        }
        
        this.pressedKeys.add(keyCode);
        this.updateStatistics();
        
        // Skip input buffer for movement keys to prevent double movement
        if (!this.isMovementKey(keyCode)) {
            this.bufferInput(keyCode, 'down');
            // Handle immediate actions (non-repeatable)
            this.handleImmediateAction(keyCode);
        }
        
        // Setup DAS/ARR for movement keys
        if (this.isMovementKey(keyCode)) {
            this.setupDAS(keyCode);
        }
    }

    /**
     * Handle key up events
     */
    handleKeyUp(event) {
        const keyCode = event.code;
        
        // Space key is now handled dynamically like other keys
        
        this.pressedKeys.delete(keyCode);
        this.bufferInput(keyCode, 'up');
        
        // Clear DAS/ARR timers
        this.clearDAS(keyCode);
    }

    /**
     * Buffer input for processing
     */
    bufferInput(keyCode, type) {
        const input = {
            key: keyCode,
            type: type,
            timestamp: Date.now(),
            action: this.getActionForKey(keyCode)
        };
        
        this.inputBuffer.push(input);
        
        // Keep buffer size manageable
        if (this.inputBuffer.length > 50) {
            this.inputBuffer.shift();
        }
    }

    /**
     * Process buffered inputs
     */
    processInputBuffer() {
        const now = Date.now();
        const validInputs = this.inputBuffer.filter(input => 
            now - input.timestamp <= DAS_CONFIG.INPUT_BUFFER
        );
        
        this.inputBuffer = validInputs;
        
        // Process valid inputs, but avoid duplicate non-movement actions
        const processedActions = new Set();
        
        validInputs.forEach(input => {
            if (input.type === 'down' && input.action) {
                // For non-movement keys, only process once per key press
                if (!this.isMovementKey(input.key)) {
                    const actionKey = `${input.key}_${input.action}`;
                    if (processedActions.has(actionKey)) {
                        return; // Skip duplicate action
                    }
                    processedActions.add(actionKey);
                }
                
                this.executeAction(input.action);
            }
        });
    }

    /**
     * Handle immediate (non-repeatable) actions
     */
    handleImmediateAction(keyCode) {
        const action = this.getActionForKey(keyCode);
        
        if (!action || this.isMovementKey(keyCode)) return;
        
        this.executeAction(action);
    }

    /**
     * Setup DAS (Delayed Auto Shift) for movement key
     */
    setupDAS(keyCode) {
        // Clear existing timer
        this.clearDAS(keyCode);
        
        // Execute immediate action
        const action = this.getActionForKey(keyCode);
        if (action) {
            console.log('🎯 DAS immediate action:', action);
            this.executeAction(action);
        }
        
        // Setup DAS timer
        const dasTimer = setTimeout(() => {
            this.setupARR(keyCode);
        }, DAS_CONFIG.DAS_DELAY);
        
        this.dasTimers.set(keyCode, dasTimer);
    }

    /**
     * Setup ARR (Auto Repeat Rate) for movement key
     */
    setupARR(keyCode) {
        if (!this.pressedKeys.has(keyCode)) return;
        
        const action = this.getActionForKey(keyCode);
        if (!action) return;
        
        // Execute action immediately
        this.executeAction(action);
        
        // Setup repeat timer
        if (DAS_CONFIG.ARR_DELAY > 0) {
            const arrTimer = setTimeout(() => {
                this.setupARR(keyCode); // Recursive repeat
            }, DAS_CONFIG.ARR_DELAY);
            
            this.arrTimers.set(keyCode, arrTimer);
        } else {
            // ARR = 0, repeat as fast as possible
            const arrTimer = setInterval(() => {
                if (!this.pressedKeys.has(keyCode)) {
                    clearInterval(arrTimer);
                    return;
                }
                this.executeAction(action);
            }, 1);
            
            this.arrTimers.set(keyCode, arrTimer);
        }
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
            clearInterval(arrTimer);
            this.arrTimers.delete(keyCode);
        }
    }

    /**
     * Execute game action
     */
    executeAction(action) {
        console.log('🎯 Executing action:', action);
        if (!this.enabled) return;
        
        // Check if game is in playing state for movement actions
        const currentState = gameState.getProperty('currentState');
        const movementActions = ['moveLeft', 'moveRight', 'softDrop', 'hardDrop', 'rotateClockwise', 'rotateCounterClockwise', 'rotate180', 'hold'];
        
        if (movementActions.includes(action) && currentState !== GAME_STATES.PLAYING) {
            console.log('🚫 Movement blocked - game not playing:', action, 'state:', currentState);
            return;
        }
        
        // Note: Space key no longer triggers hard drop, only start/pause
        
        // Debounce rotation actions to prevent double/fast rotations
        const rotationActions = ['rotateClockwise', 'rotateCounterClockwise', 'rotate180'];
        if (rotationActions.includes(action)) {
            const now = Date.now();
            const lastTime = this.lastRotationTime.get(action) || 0;
            
            if (now - lastTime < this.rotationDebounceTime) {
                console.log('🚫 Rotation blocked - too fast:', action);
                return;
            }
            
            this.lastRotationTime.set(action, now);
        }
        
        // Debounce critical actions (pause, restart, etc.) that could cause loops
        const criticalActions = ['pause', 'restart'];
        if (criticalActions.includes(action)) {
            const now = Date.now();
            const lastTime = this.lastActionTime.get(action) || 0;
            
            if (now - lastTime < this.globalDebounceTime) {
                console.log('🚫 Critical action blocked - too fast:', action);
                return;
            }
            
            this.lastActionTime.set(action, now);
        }
        
        // Special debounce for Hard Drop (prevent multiple pieces dropping)
        if (action === 'hardDrop') {
            const now = Date.now();
            const lastTime = this.lastActionTime.get('hardDrop') || 0;
            const hardDropDebounce = 150; // 150ms - prevent multiple pieces
            
            if (now - lastTime < hardDropDebounce) {
                console.log('🚫 Hard Drop blocked - too fast');
                return;
            }
            
            this.lastActionTime.set('hardDrop', now);
        }

        switch (action) {
            case 'moveLeft':
                eventSystem.emit(GAME_EVENTS.INPUT_MOVE_LEFT);
                break;
            case 'moveRight':
                eventSystem.emit(GAME_EVENTS.INPUT_MOVE_RIGHT);
                break;
            case 'softDrop':
                eventSystem.emit(GAME_EVENTS.INPUT_SOFT_DROP);
                break;
            case 'hardDrop':
                console.log('🎯 EMITTING INPUT_HARD_DROP event');
                eventSystem.emit(GAME_EVENTS.INPUT_HARD_DROP);
                break;
            case 'rotateClockwise':
                eventSystem.emit(GAME_EVENTS.INPUT_ROTATE_CW);
                break;
            case 'rotateCounterClockwise':
                eventSystem.emit(GAME_EVENTS.INPUT_ROTATE_CCW);
                break;
            case 'rotate180':
                eventSystem.emit(GAME_EVENTS.INPUT_ROTATE_180);
                break;
            case 'hold':
                if (!this.holdEnabled) {
                    console.log('🚫 Hold action blocked - hold disabled');
                    return;
                }
                console.log('🎯 EMITTING INPUT_HOLD EVENT');
                eventSystem.emit(GAME_EVENTS.INPUT_HOLD);
                break;
            // case 'pause': // REMOVED - TetrisGame handles KeyP directly
                // eventSystem.emit(GAME_EVENTS.INPUT_PAUSE);
                // break;
            // case 'restart': // REMOVED - TetrisGame handles restart directly  
                // eventSystem.emit(GAME_EVENTS.INPUT_RESTART);
                // break;
            // case 'openSettings': // REMOVED - TetrisGame handles Escape directly
                // eventSystem.emit(GAME_EVENTS.SETTINGS_OPEN);
                // break;
            case 'toggleTheme':
                eventSystem.emit(GAME_EVENTS.INPUT_TOGGLE_THEME);
                break;
            case 'toggleSound':
                eventSystem.emit(GAME_EVENTS.INPUT_TOGGLE_SOUND);
                break;
        }
    }

    /**
     * Get action mapped to key code
     */
    getActionForKey(keyCode) {
        for (const [action, mappedKey] of Object.entries(this.keyMappings)) {
            if (mappedKey === keyCode) {
                return action;
            }
        }
        return null;
    }

    /**
     * Check if key is a movement key (repeatable)
     */
    isMovementKey(keyCode) {
        const movementActions = ['moveLeft', 'moveRight', 'softDrop'];
        const action = this.getActionForKey(keyCode);
        return movementActions.includes(action);
    }

    /**
     * Check if key is a game key (should prevent default)
     */
    isGameKey(keyCode) {
        return Object.values(this.keyMappings).includes(keyCode);
    }

    /**
     * Remap a key
     */
    remapKey(action, newKeyCode) {
        if (!this.keyMappings.hasOwnProperty(action)) {
            console.warn(`Invalid action: ${action}`);
            return false;
        }
        
        // Check if key is already mapped to another action
        const existingAction = this.getActionForKey(newKeyCode);
        if (existingAction && existingAction !== action) {
            console.warn(`Key ${newKeyCode} is already mapped to ${existingAction}`);
            return false;
        }
        
        this.keyMappings[action] = newKeyCode;
        
        // Save to settings
        gameState.updateSettings({
            keyMappings: { ...this.keyMappings }
        });
        
        eventSystem.emit(GAME_EVENTS.CONTROLS_REMAPPED, {
            action: action,
            newKey: newKeyCode,
            mappings: { ...this.keyMappings }
        });
        
        console.log(`🎮 Remapped ${action} to ${newKeyCode}`);
        return true;
    }

    /**
     * Update key mappings from settings
     */
    updateKeyMappings(newControls) {
        console.log('🎮 Updating key mappings:', newControls);
        this.keyMappings = { ...newControls };
        
        // Clear any pressed keys to avoid stuck keys with new mappings
        this.pressedKeys.clear();
        this.keyStates.clear();
        this.dasTimers.clear();
        this.arrTimers.clear();
        this.lastRotationTime.clear();
        this.lastActionTime.clear();
        
        console.log('🎮 Key mappings updated successfully');
    }

    /**
     * Reset controls to default
     */
    resetControls() {
        this.keyMappings = { ...DEFAULT_CONTROLS };
        
        gameState.updateSettings({
            keyMappings: { ...this.keyMappings }
        });
        
        eventSystem.emit(GAME_EVENTS.CONTROLS_RESET);
        console.log('🎮 Controls reset to default');
    }

    /**
     * Load controls from settings
     */
    loadControls() {
        const savedMappings = gameState.getProperty('settings.keyMappings');
        if (savedMappings) {
            this.keyMappings = { ...savedMappings };
            }
    }

    /**
     * Update DAS/ARR settings
     */
    updateDASSettings(dasDelay, arrDelay, sdfDelay) {
        DAS_CONFIG.DAS_DELAY = dasDelay;
        DAS_CONFIG.ARR_DELAY = arrDelay;
        DAS_CONFIG.SDF_DELAY = sdfDelay;
        
        gameState.updateSettings({
            dasDelay: dasDelay,
            arrDelay: arrDelay,
            sdfDelay: sdfDelay
        });
        
        console.log(`🎮 Updated DAS/ARR: ${dasDelay}ms/${arrDelay}ms`);
    }

    /**
     * Enable/disable input processing
     */
    setEnabled(enabled) {
        console.log('🎮 Input Controller setEnabled:', enabled, 'was:', this.enabled);
        this.enabled = enabled;
        
        if (!enabled) {
            this.clearAllInputs();
        }
    }

    /**
     * Enable/disable hold functionality
     */
    setHoldEnabled(enabled) {
        console.log('🤲 Input Controller setHoldEnabled:', enabled, 'was:', this.holdEnabled);
        this.holdEnabled = enabled;
    }

    /**
     * Clear all input states
     */
    clearAllInputs() {
        this.pressedKeys.clear();
        this.inputBuffer = [];
        
        // Clear all timers
        this.dasTimers.forEach(timer => clearTimeout(timer));
        this.arrTimers.forEach(timer => {
            clearTimeout(timer);
            clearInterval(timer);
        });
        
        this.dasTimers.clear();
        this.arrTimers.clear();
        
        // Clear rotation debounce times
        this.lastRotationTime.clear();
        
        // Clear global action debounce times
        this.lastActionTime.clear();
    }

    /**
     * Update input statistics
     */
    updateStatistics() {
        const now = Date.now();
        this.statistics.totalInputs++;
        
        if (this.statistics.lastInputTime > 0) {
            const timeDiff = (now - this.statistics.lastInputTime) / 1000;
            if (timeDiff > 0) {
                // Calculate rolling average
                const newIPS = 1 / timeDiff;
                this.statistics.inputsPerSecond = 
                    (this.statistics.inputsPerSecond * 0.9) + (newIPS * 0.1);
            }
        }
        
        this.statistics.lastInputTime = now;
    }

    /**
     * Get human-readable key name
     */
    getKeyDisplayName(keyCode) {
        const keyNames = {
            'ArrowLeft': '←',
            'ArrowRight': '→',
            'ArrowUp': '↑',
            'ArrowDown': '↓',
            'Space': 'Space',
            'Enter': 'Enter',
            'Escape': 'Esc',
            'Backspace': 'Backspace',
            'Tab': 'Tab',
            'ShiftLeft': 'L-Shift',
            'ShiftRight': 'R-Shift',
            'ControlLeft': 'L-Ctrl',
            'ControlRight': 'R-Ctrl',
            'AltLeft': 'L-Alt',
            'AltRight': 'R-Alt'
        };
        
        // Handle letter keys
        if (keyCode.startsWith('Key')) {
            return keyCode.replace('Key', '');
        }
        
        // Handle digit keys
        if (keyCode.startsWith('Digit')) {
            return keyCode.replace('Digit', '');
        }
        
        return keyNames[keyCode] || keyCode;
    }

    /**
     * Get control mappings for display
     */
    getControlMappings() {
        const mappings = {};
        
        for (const [action, keyCode] of Object.entries(this.keyMappings)) {
            mappings[action] = {
                keyCode: keyCode,
                displayName: this.getKeyDisplayName(keyCode)
            };
        }
        
        return mappings;
    }

    /**
     * Get input statistics
     */
    getStatistics() {
        return {
            ...this.statistics,
            pressedKeys: Array.from(this.pressedKeys),
            activeTimers: {
                das: this.dasTimers.size,
                arr: this.arrTimers.size
            }
        };
    }

    /**
     * Update method called by game loop
     */
    update(deltaTime) {
        // Debug refresh rate compensation every 5 seconds
        const now = Date.now();
        if (now - this.lastRefreshRateCheck > 5000) {
            this.lastRefreshRateCheck = now;
            const currentFPS = gameLoop?.currentFPS || 60;
            const arrDelay = DAS_CONFIG.ARR_DELAY;
            console.log('🎮 Input timing - FPS:', currentFPS, 'ARR delay:', arrDelay + 'ms');
        }
        
        this.processInputBuffer();
    }

    /**
     * Debug input controller
     */
    debug() {
        console.log('🎮 Input Controller Debug:');
        console.log('Enabled:', this.enabled);
        console.log('Pressed keys:', Array.from(this.pressedKeys));
        console.log('Key mappings:', this.keyMappings);
        console.log('DAS/ARR:', DAS_CONFIG);
        console.log('Statistics:', this.statistics);
        console.log('Active timers:', {
            das: this.dasTimers.size,
            arr: this.arrTimers.size
        });
    }
}

// Create global instance
export const inputController = new InputController();

// Global debug access
if (typeof window !== 'undefined') {
    window.TetrisInput = inputController;
}

export default inputController;