/**
 * TETRIS DELUXE - Input Configuration Manager
 * Single Source of Truth für alle Input-Mappings (Game Best Practice)
 */

import storage from '../utils/storage.js';
import eventSystem, { GAME_EVENTS } from '../core/eventSystem.js';

/**
 * InputConfigManager - Zentrale Input-Konfiguration
 * Wie in professionellen Games: Eine Quelle der Wahrheit für alle Input-Mappings
 */
class InputConfigManager {
    constructor() {
        this.defaultMappings = {
            moveLeft: 'ArrowLeft',
            moveRight: 'ArrowRight',
            softDrop: 'ArrowDown',
            hardDrop: 'KeyW',
            rotateClockwise: 'ArrowUp',
            rotateCounterClockwise: 'KeyS',
            hold: 'KeyC',
            pause: 'Space'
        };
        
        // Current active mappings - SINGLE SOURCE OF TRUTH
        this.currentMappings = { ...this.defaultMappings };
        this.isLoaded = false;
    }

    /**
     * Initialize input config (load from storage)
     */
    async initialize() {
        await this.loadFromStorage();
        this.isLoaded = true;
        console.log('🎮 InputConfig: Initialized with mappings:', this.currentMappings);
    }

    /**
     * Load configuration from storage
     */
    async loadFromStorage() {
        try {
            const settings = storage.loadSettings();
            if (settings.controls) {
                this.currentMappings = { ...settings.controls };
                console.log('🎮 InputConfig: Loaded from storage:', this.currentMappings);
            } else {
                // Use defaults and save them
                await this.saveToStorage();
                console.log('🎮 InputConfig: Using defaults, saved to storage');
            }
        } catch (error) {
            console.error('🎮 InputConfig: Failed to load from storage:', error);
            this.currentMappings = { ...this.defaultMappings };
        }
    }

    /**
     * Save current configuration to storage
     */
    async saveToStorage() {
        try {
            const settings = storage.loadSettings();
            settings.controls = { ...this.currentMappings };
            storage.saveSettings(settings);
            console.log('🎮 InputConfig: Saved to storage:', this.currentMappings);
        } catch (error) {
            console.error('🎮 InputConfig: Failed to save to storage:', error);
        }
    }

    /**
     * Get current mappings (READ-ONLY access)
     */
    getMappings() {
        if (!this.isLoaded) {
            console.warn('🎮 InputConfig: Accessed before initialization!');
        }
        return { ...this.currentMappings };
    }

    /**
     * Get key for specific action
     */
    getKeyForAction(action) {
        return this.currentMappings[action] || this.defaultMappings[action];
    }

    /**
     * Update key mapping (the ONLY way to change mappings)
     */
    async updateMapping(action, keyCode) {
        console.log(`🎮 InputConfig: Updating ${action}: ${this.currentMappings[action]} → ${keyCode}`);
        
        // Remove any existing mapping for this keyCode (prevent duplicates)
        for (const [existingAction, existingKey] of Object.entries(this.currentMappings)) {
            if (existingKey === keyCode && existingAction !== action) {
                console.log(`🎮 InputConfig: Removing duplicate mapping: ${existingAction} had ${keyCode}`);
            }
        }
        
        // Update mapping
        this.currentMappings[action] = keyCode;
        
        // Save to storage
        await this.saveToStorage();
        
        // Notify all systems about the change
        this.notifyMappingChanged(action, keyCode);
        
        console.log(`🎮 InputConfig: Updated successfully. New mappings:`, this.currentMappings);
    }

    /**
     * Reset to default mappings
     */
    async resetToDefaults() {
        console.log('🎮 InputConfig: Resetting to defaults');
        this.currentMappings = { ...this.defaultMappings };
        await this.saveToStorage();
        this.notifyAllMappingsChanged();
    }

    /**
     * Notify systems about mapping change
     */
    notifyMappingChanged(action, keyCode) {
        eventSystem.emit(GAME_EVENTS.INPUT_BIND_CHANGE, {
            action,
            keyCode,
            settings: this.getMappings()  // Send complete current mappings
        });
    }

    /**
     * Notify systems about all mappings changed (reset)
     */
    notifyAllMappingsChanged() {
        eventSystem.emit(GAME_EVENTS.INPUT_BIND_CHANGE, {
            action: 'reset',
            settings: this.getMappings()
        });
    }

    /**
     * Validate key code
     */
    isValidKeyCode(keyCode) {
        // Block system keys
        const blockedKeys = ['Escape', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'];
        return !blockedKeys.includes(keyCode);
    }

    /**
     * Get default mapping for action
     */
    getDefaultMapping(action) {
        return this.defaultMappings[action];
    }

    /**
     * Check if current mappings differ from defaults
     */
    hasCustomMappings() {
        return JSON.stringify(this.currentMappings) !== JSON.stringify(this.defaultMappings);
    }

    /**
     * Get all actions mapped to a specific key
     */
    getActionsForKey(keyCode) {
        const actions = [];
        for (const [action, key] of Object.entries(this.currentMappings)) {
            if (key === keyCode) {
                actions.push(action);
            }
        }
        return actions;
    }

    /**
     * Debug info
     */
    getDebugInfo() {
        return {
            isLoaded: this.isLoaded,
            currentMappings: this.currentMappings,
            defaultMappings: this.defaultMappings,
            hasCustomMappings: this.hasCustomMappings()
        };
    }
}

// Create global singleton instance
const inputConfig = new InputConfigManager();

// Make available globally for debugging
if (typeof window !== 'undefined') {
    window.TetrisInputConfig = inputConfig;
}

export default inputConfig;