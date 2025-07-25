/**
 * ConfigManager.js
 * 
 * Zentrale Konfigurationsverwaltung für das Tetris-System
 * - Environment-basierte Overrides
 * - Validation von Config-Werten  
 * - Default-Werte für alle Systeme
 * - Runtime Config-Updates
 */

class ConfigManager {
    constructor() {
        this.config = {};
        this.defaultConfig = this.getDefaultConfig();
        this.environmentConfig = {};
        this.isInitialized = false;
    }

    /**
     * Lädt die Basis-Konfiguration
     */
    async loadConfig() {
        try {
            // 1. Start with defaults
            this.config = { ...this.defaultConfig };

            // 2. Load environment overrides
            await this.loadEnvironmentConfig();

            // 3. Merge environment config
            this.mergeEnvironmentConfig();

            // 4. Validate final config
            this.validateConfig();

            this.isInitialized = true;
            console.log('ConfigManager: Configuration loaded successfully');
            
            return this.config;
        } catch (error) {
            console.error('ConfigManager: Failed to load configuration:', error);
            throw new Error(`Configuration loading failed: ${error.message}`);
        }
    }

    /**
     * Umgebungs-spezifische Config laden (localStorage, environment vars, etc.)
     */
    async loadEnvironmentConfig() {
        // Load from localStorage if available
        if (typeof localStorage !== 'undefined') {
            try {
                const stored = localStorage.getItem('tetris_config');
                if (stored) {
                    this.environmentConfig = JSON.parse(stored);
                }
            } catch (error) {
                console.warn('ConfigManager: Could not load config from localStorage:', error);
            }
        }

        // Load from environment variables (Node.js context)
        if (typeof process !== 'undefined' && process.env) {
            const envConfig = {};
            
            // Parse environment variables with TETRIS_ prefix
            Object.keys(process.env).forEach(key => {
                if (key.startsWith('TETRIS_')) {
                    const configPath = key.replace('TETRIS_', '').toLowerCase().replace('_', '.');
                    this.setNestedValue(envConfig, configPath, this.parseEnvValue(process.env[key]));
                }
            });

            this.environmentConfig = { ...this.environmentConfig, ...envConfig };
        }
    }

    /**
     * Environment config mit defaults mergen
     */
    mergeEnvironmentConfig() {
        this.config = this.deepMerge(this.config, this.environmentConfig);
    }

    /**
     * Validiert die finale Konfiguration
     */
    validateConfig() {
        const requiredFields = [
            'game.boardWidth',
            'game.boardHeight', 
            'game.fallSpeed',
            'rendering.canvasId',
            'audio.enabled'
        ];

        for (const field of requiredFields) {
            const value = this.getNestedValue(this.config, field);
            if (value === undefined || value === null) {
                throw new Error(`Required configuration field missing: ${field}`);
            }
        }

        // Validate value ranges
        if (this.config.game.boardWidth < 8 || this.config.game.boardWidth > 20) {
            throw new Error('game.boardWidth must be between 8 and 20');
        }

        if (this.config.game.boardHeight < 16 || this.config.game.boardHeight > 30) {
            throw new Error('game.boardHeight must be between 16 and 30');
        }
    }

    /**
     * Gibt system-spezifische Konfiguration zurück
     */
    getSystemConfig(systemName) {
        if (!this.isInitialized) {
            throw new Error('ConfigManager not initialized. Call loadConfig() first.');
        }

        // Map system names to config keys
        const systemConfigMap = {
            'AnimationSystem': 'animation',
            'MetricsSystem': 'metrics', 
            'GameBoardCore': 'board',
            'AudioSystem': 'audio',
            'GameManager': 'game',
            'StorageSystem': 'storage',
            // Phase 4: Rendering Systems
            'ThemeApplier': 'rendering',
            'CoordinatesCalculator': 'rendering',
            'CanvasRenderer': 'rendering',
            // Phase 5: UI Systems  
            'UIFacade': 'rendering',
            'NotificationManager': 'rendering',
            'LineClearCoordinator': 'animation',
            // Phase 6: Final Orchestration
            'GameOrchestrator': 'game',
            // Phase 7: Piece System
            'PieceSystem': 'game',
            
            // Core Infrastructure
            'EventSystem': 'events',
            'InputSystem': 'input' // 🐟 FIX: InputSystem Configuration
        };

        const configKey = systemConfigMap[systemName] || systemName.toLowerCase();
        const systemConfig = this.config[configKey];
        
        if (!systemConfig) {
            console.warn(`ConfigManager: No configuration found for system: ${systemName}`);
            return {};
        }

        return { ...systemConfig };
    }

    /**
     * Runtime Config-Update mit Validation
     */
    updateConfig(path, value) {
        if (!this.isInitialized) {
            throw new Error('ConfigManager not initialized. Call loadConfig() first.');
        }

        const oldValue = this.getNestedValue(this.config, path);
        this.setNestedValue(this.config, path, value);

        try {
            this.validateConfig();
            
            // Persist to localStorage if available
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('tetris_config', JSON.stringify(this.environmentConfig));
            }

            console.log(`ConfigManager: Updated ${path}: ${oldValue} → ${value}`);
        } catch (error) {
            // Rollback on validation error
            this.setNestedValue(this.config, path, oldValue);
            throw new Error(`Config update failed: ${error.message}`);
        }
    }

    /**
     * Vollständige Konfiguration abrufen
     */
    getConfig() {
        if (!this.isInitialized) {
            throw new Error('ConfigManager not initialized. Call loadConfig() first.');
        }
        return { ...this.config };
    }

    /**
     * Default-Konfiguration definieren
     */
    getDefaultConfig() {
        return {
            game: {
                boardWidth: 10,
                boardHeight: 20,
                fallSpeed: 1000,
                lockDelay: 500,
                showNextPieces: 3,
                enableHold: true,
                enableGhost: true
            },
            rendering: {
                canvasId: 'tetris-canvas',
                blockSize: 30,
                theme: 'classic',
                showGridLines: true,
                enableAnimations: true,
                frameRate: 60
            },
            audio: {
                enabled: true,
                volume: 0.7,
                soundEffects: true,
                music: true
            },
            input: {
                repeatDelay: 150,
                repeatInterval: 50,
                keyBindings: {
                    moveLeft: 'ArrowLeft',
                    moveRight: 'ArrowRight', 
                    softDrop: 'ArrowDown',
                    hardDrop: 'KeyW',
                    rotateCW: 'ArrowUp',
                    rotateCCW: 'KeyS',
                    hold: 'KeyC',
                    pause: 'KeyP'
                }
            },
            storage: {
                persistHighScores: true,
                persistSettings: true,
                maxHighScores: 10
            },
            animation: {
                lineClearDuration: 200,
                flashDuration: 100,
                particleEffects: true
            },
            events: {
                enabled: true,
                debugMode: false,
                maxListeners: 100,
                queueSize: 1000
            },
            metrics: {
                trackPerformance: true,
                trackBoardAnalysis: true,
                persistStatistics: true,
                sessionTimeouts: {
                    inactivityThreshold: 30000,
                    sessionEndThreshold: 300000
                }
            },
            board: {
                width: 10,
                height: 20,
                bufferZone: 4
            },
            development: {
                debugMode: false,
                showFPS: false,
                validateSystemBoundaries: false
            }
        };
    }

    // Utility methods
    parseEnvValue(value) {
        // Try to parse as JSON first
        try {
            return JSON.parse(value);
        } catch {
            // Return as string if not valid JSON
            return value;
        }
    }

    deepMerge(target, source) {
        const result = { ...target };
        
        for (const key in source) {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                result[key] = this.deepMerge(target[key] || {}, source[key]);
            } else {
                result[key] = source[key];
            }
        }
        
        return result;
    }

    getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => current?.[key], obj);
    }

    setNestedValue(obj, path, value) {
        const keys = path.split('.');
        const lastKey = keys.pop();
        const target = keys.reduce((current, key) => {
            if (!current[key]) current[key] = {};
            return current[key];
        }, obj);
        target[lastKey] = value;
    }
}

export default ConfigManager;