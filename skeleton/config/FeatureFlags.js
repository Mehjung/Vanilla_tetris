/**
 * FeatureFlags.js
 * 
 * Feature Flag System für schrittweise Migration
 * - Phase-basierte Feature Flags
 * - Runtime Enable/Disable
 * - Development Tools
 * - Rollback Support
 */

class FeatureFlags {
    constructor() {
        this.flags = new Map();
        this.listeners = new Map();
        this.phase = 2; // Phase 1 & 2 are permanently enabled
        this.debugMode = false;
        
        this.initializeDefaultFlags();
        this.loadPersistedFlags();
    }

    /**
     * Initialize default flag states
     */
    initializeDefaultFlags() {
        // Phase 1: Foundation ✅ ACTIVATED (Required for Phase 2)
        this.flags.set('PHASE_1_ACTIVE', true);
        this.flags.set('USE_NEW_CONFIG_MANAGER', true);
        this.flags.set('USE_NEW_SYSTEM_FACTORY', true);

        // Phase 2: Core Systems ✅ ACTIVATED
        this.flags.set('PHASE_2_ACTIVE', true);
        this.flags.set('USE_NEW_GAME_MANAGER', true);
        this.flags.set('USE_NEW_STORAGE_SYSTEM', true);
        this.flags.set('USE_NEW_AUDIO_SYSTEM', true);

        // Phase 3: Specialized Systems ✅ ACTIVATED
        this.flags.set('PHASE_3_ACTIVE', true);
        this.flags.set('USE_NEW_ANIMATION_SYSTEM', true);
        this.flags.set('USE_NEW_METRICS_SYSTEM', true);
        this.flags.set('USE_NEW_GAME_BOARD_CORE', true);

        // Phase 4: Rendering Systems ✅ ACTIVATED
        this.flags.set('PHASE_4_ACTIVE', true);
        this.flags.set('USE_NEW_CANVAS_RENDERER', true);
        this.flags.set('USE_NEW_THEME_APPLIER', true);
        this.flags.set('USE_NEW_COORDINATES_CALCULATOR', true);

        // Phase 5: UI Systems ✅ ACTIVATED
        this.flags.set('PHASE_5_ACTIVE', true);
        this.flags.set('USE_NEW_UI_FACADE', true);
        this.flags.set('USE_NEW_NOTIFICATION_MANAGER', true);
        this.flags.set('USE_NEW_LINE_CLEAR_COORDINATOR', true);

        // Phase 6: Orchestration ✅ ACTIVATED (Final Migration)
        this.flags.set('PHASE_6_ACTIVE', true);
        this.flags.set('USE_NEW_GAME_ORCHESTRATOR', true);

        // Debug/Development Flags
        this.flags.set('DEBUG_MIGRATION', false);
        this.flags.set('VALIDATE_SYSTEM_BOUNDARIES', false);
        this.flags.set('LOG_SYSTEM_TRANSITIONS', false);
        this.flags.set('PERFORMANCE_MONITORING', false);
    }

    /**
     * Load persisted flags from localStorage
     */
    loadPersistedFlags() {
        if (typeof localStorage === 'undefined') {
            return;
        }

        try {
            const stored = localStorage.getItem('tetris_feature_flags');
            if (stored) {
                const persistedFlags = JSON.parse(stored);
                for (const [key, value] of Object.entries(persistedFlags)) {
                    if (this.flags.has(key)) {
                        this.flags.set(key, value);
                    }
                }
            }
        } catch (error) {
            console.warn('FeatureFlags: Failed to load persisted flags:', error);
        }
    }

    /**
     * Persist flags to localStorage
     */
    persistFlags() {
        if (typeof localStorage === 'undefined') {
            return;
        }

        try {
            const flagsObj = {};
            for (const [key, value] of this.flags.entries()) {
                flagsObj[key] = value;
            }
            localStorage.setItem('tetris_feature_flags', JSON.stringify(flagsObj));
        } catch (error) {
            console.warn('FeatureFlags: Failed to persist flags:', error);
        }
    }

    /**
     * Enable a feature flag
     */
    enable(flagName) {
        if (!this.flags.has(flagName)) {
            console.warn(`FeatureFlags: Unknown flag '${flagName}'`);
            return false;
        }

        const wasEnabled = this.flags.get(flagName);
        this.flags.set(flagName, true);
        
        if (!wasEnabled) {
            this.log(`Enabled: ${flagName}`);
            this.notifyListeners(flagName, true);
            this.persistFlags();
        }

        return true;
    }

    /**
     * Disable a feature flag
     */
    disable(flagName) {
        if (!this.flags.has(flagName)) {
            console.warn(`FeatureFlags: Unknown flag '${flagName}'`);
            return false;
        }

        // Prevent disabling permanent flags (Phase 1-4 after implementation)
        const permanentFlags = [
            'PHASE_1_ACTIVE', 'USE_NEW_CONFIG_MANAGER', 'USE_NEW_SYSTEM_FACTORY',
            'PHASE_2_ACTIVE', 'USE_NEW_GAME_MANAGER', 'USE_NEW_STORAGE_SYSTEM', 'USE_NEW_AUDIO_SYSTEM',
            'PHASE_3_ACTIVE', 'USE_NEW_ANIMATION_SYSTEM', 'USE_NEW_METRICS_SYSTEM', 'USE_NEW_GAME_BOARD_CORE',
            'PHASE_4_ACTIVE', 'USE_NEW_CANVAS_RENDERER', 'USE_NEW_THEME_APPLIER', 'USE_NEW_COORDINATES_CALCULATOR'
        ];
        
        if (permanentFlags.includes(flagName)) {
            this.log(`Cannot disable permanent flag: ${flagName}`);
            return false;
        }

        const wasEnabled = this.flags.get(flagName);
        this.flags.set(flagName, false);
        
        if (wasEnabled) {
            this.log(`Disabled: ${flagName}`);
            this.notifyListeners(flagName, false);
            this.persistFlags();
        }

        return true;
    }

    /**
     * Check if flag is enabled
     */
    isEnabled(flagName) {
        return this.flags.get(flagName) || false;
    }

    /**
     * Toggle a flag
     */
    toggle(flagName) {
        const current = this.isEnabled(flagName);
        return current ? this.disable(flagName) : this.enable(flagName);
    }

    /**
     * Enable all flags for a specific phase and all preceding phases
     */
    enablePhase(phaseNumber) {
        // Enable all phases up to the specified phase
        for (let p = 1; p <= phaseNumber; p++) {
            const phaseFlags = this.getPhaseFlags(p);
            
            this.log(`Enabling Phase ${p}:`, phaseFlags);
            
            for (const flagName of phaseFlags) {
                const result = this.enable(flagName);
                if (!result && p === phaseNumber) {
                    console.warn(`Failed to enable flag ${flagName} for Phase ${p}`);
                }
            }
        }

        this.phase = Math.max(this.phase, phaseNumber);
        this.persistFlags();
    }

    /**
     * Disable all flags for a specific phase and higher
     * NOTE: Phase 1-4 are permanent after implementation and cannot be disabled
     */
    disablePhase(phaseNumber) {
        // Phase 1-4 are permanent after implementation - cannot be disabled
        if (phaseNumber <= 4) {
            this.log(`Cannot disable Phase ${phaseNumber} - Phase 1-4 are permanent after implementation`);
            return;
        }
        
        // Only disable the specified phase and higher, but respect permanent flags
        for (let p = phaseNumber; p <= 6; p++) {
            const phaseFlags = this.getPhaseFlags(p);
            
            this.log(`Disabling Phase ${p}:`, phaseFlags);
            
            for (const flagName of phaseFlags) {
                this.disable(flagName); // This will respect permanent flag protection
            }
        }

        this.phase = Math.max(4, phaseNumber - 1); // Never go below Phase 4 after implementation
        this.persistFlags();
    }

    /**
     * Get all flags for a specific phase
     */
    getPhaseFlags(phaseNumber) {
        const phaseMap = {
            1: ['PHASE_1_ACTIVE', 'USE_NEW_CONFIG_MANAGER', 'USE_NEW_SYSTEM_FACTORY'],
            2: ['PHASE_2_ACTIVE', 'USE_NEW_GAME_MANAGER', 'USE_NEW_STORAGE_SYSTEM', 'USE_NEW_AUDIO_SYSTEM'],
            3: ['PHASE_3_ACTIVE', 'USE_NEW_ANIMATION_SYSTEM', 'USE_NEW_METRICS_SYSTEM', 'USE_NEW_GAME_BOARD_CORE'],
            4: ['PHASE_4_ACTIVE', 'USE_NEW_CANVAS_RENDERER', 'USE_NEW_THEME_APPLIER', 'USE_NEW_COORDINATES_CALCULATOR'],
            5: ['PHASE_5_ACTIVE', 'USE_NEW_UI_FACADE', 'USE_NEW_NOTIFICATION_MANAGER', 'USE_NEW_LINE_CLEAR_COORDINATOR'],
            6: ['PHASE_6_ACTIVE', 'USE_NEW_GAME_ORCHESTRATOR']
        };

        return phaseMap[phaseNumber] || [];
    }

    /**
     * Check if new system should be used (with fallback logic)
     */
    useNewSystem(systemFlagName) {
        return this.isEnabled(systemFlagName);
    }

    /**
     * Add listener for flag changes
     */
    addListener(flagName, callback) {
        if (!this.listeners.has(flagName)) {
            this.listeners.set(flagName, []);
        }
        this.listeners.get(flagName).push(callback);
    }

    /**
     * Remove listener
     */
    removeListener(flagName, callback) {
        if (this.listeners.has(flagName)) {
            const callbacks = this.listeners.get(flagName);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    /**
     * Notify listeners of flag changes
     */
    notifyListeners(flagName, newValue) {
        if (this.listeners.has(flagName)) {
            for (const callback of this.listeners.get(flagName)) {
                try {
                    callback(flagName, newValue);
                } catch (error) {
                    console.error(`FeatureFlags: Listener error for ${flagName}:`, error);
                }
            }
        }
    }

    /**
     * Get current phase number
     */
    getCurrentPhase() {
        for (let phase = 6; phase >= 1; phase--) {
            if (this.isEnabled(`PHASE_${phase}_ACTIVE`)) {
                return phase;
            }
        }
        return 0;
    }

    /**
     * Get all enabled flags
     */
    getEnabledFlags() {
        const enabled = [];
        for (const [name, isEnabled] of this.flags.entries()) {
            if (isEnabled) {
                enabled.push(name);
            }
        }
        return enabled;
    }

    /**
     * Get migration status
     */
    getMigrationStatus() {
        const currentPhase = this.getCurrentPhase();
        const enabledFlags = this.getEnabledFlags();
        
        return {
            currentPhase,
            enabledFlags,
            totalPhases: 6,
            progressPercent: Math.round((currentPhase / 6) * 100),
            debugMode: this.isEnabled('DEBUG_MIGRATION')
        };
    }

    /**
     * Development: Force migrate to specific phase
     */
    forceMigrateToPhase(targetPhase) {
        if (!this.debugMode && !this.isEnabled('DEBUG_MIGRATION')) {
            throw new Error('Force migration only available in debug mode');
        }

        if (targetPhase < 0 || targetPhase > 6) {
            throw new Error('Phase must be between 0 and 6');
        }

        this.log(`Force migrating to Phase ${targetPhase}`);

        // Disable all phases first
        this.disablePhase(1);

        // Enable phases up to target
        for (let phase = 1; phase <= targetPhase; phase++) {
            this.enablePhase(phase);
        }

        return this.getMigrationStatus();
    }

    /**
     * Development: Enable debug mode
     */
    enableDebugMode() {
        this.debugMode = true;
        this.enable('DEBUG_MIGRATION');
        this.enable('LOG_SYSTEM_TRANSITIONS');
        console.log('FeatureFlags: Debug mode enabled');
    }

    /**
     * Development: Get all flags (for debugging)
     */
    getAllFlags() {
        const allFlags = {};
        for (const [name, value] of this.flags.entries()) {
            allFlags[name] = value;
        }
        return allFlags;
    }

    /**
     * Reset all flags to default
     */
    reset() {
        this.log('Resetting all flags to defaults');
        this.initializeDefaultFlags();
        // Set phase based on what is actually enabled after initialization
        this.phase = this.getCurrentPhase();
        this.debugMode = false;
        this.persistFlags();
    }

    /**
     * Internal logging with debug flag check
     */
    log(...args) {
        if (this.debugMode || this.isEnabled('DEBUG_MIGRATION')) {
            console.log('[FeatureFlags]', ...args);
        }
    }
}

// Create singleton instance
const featureFlags = new FeatureFlags();

export default featureFlags;