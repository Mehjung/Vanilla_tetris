/**
 * StorageSystem.js
 * 
 * Phase 2: Centralized Storage Management System
 * - Ersetzt scattered storage.js direct calls
 * - Unified persistence interface
 * - Data validation and migration
 * - Multiple storage backends support
 */

import IGameSystem from '../interfaces/IGameSystem.js';

class StorageSystem extends IGameSystem {
    constructor() {
        super('StorageSystem', ['ConfigManager']);
        
        this.storageBackend = null;
        this.storagePrefix = 'tetris_deluxe_';
        this.version = '1.0';
        
        // Data schemas for validation
        this.schemas = {
            gameState: {
                gameState: 'object',
                statistics: 'object', 
                timestamp: 'number'
            },
            highScores: {
                score: 'number',
                level: 'number',
                lines: 'number',
                playTime: 'number',
                timestamp: 'number'
            },
            settings: {
                version: 'string',
                data: 'object',
                timestamp: 'number'
            }
        };
        
        // Cache for frequently accessed data
        this.cache = new Map();
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
    }

    /**
     * Initialize StorageSystem
     */
    async onInitialize() {
        this.configManager = this.dependentSystems.ConfigManager;
        const storageConfig = this.configManager.getSystemConfig('storage');
        
        // Initialize storage backend
        await this.initializeStorageBackend(storageConfig);
        
        // Migrate old data if needed
        await this.migrateDataIfNeeded();
        
        this.log('StorageSystem initialized with backend:', this.storageBackend.type);
    }

    /**
     * Start lifecycle
     */
    async onStart() {
        this.log('StorageSystem started');
    }

    /**
     * Stop lifecycle
     */
    async onStop() {
        // Clear cache and cleanup
        this.cache.clear();
        this.log('StorageSystem stopped');
    }

    // === Game State Persistence ===

    /**
     * Save game state
     */
    async saveGameState(gameStateData) {
        console.log(`💾 [NEW STORAGE SYSTEM] Saving game state: Score=${gameStateData.score || 0}, Level=${gameStateData.level || 1}, Lines=${gameStateData.lines || 0}`);
        
        try {
            this.validateData('gameState', gameStateData);
            
            const key = this.getKey('currentGame');
            const dataWithVersion = {
                ...gameStateData,
                version: this.version,
                timestamp: Date.now()
            };
            
            await this.storageBackend.setItem(key, JSON.stringify(dataWithVersion));
            this.updateCache('gameState', dataWithVersion);
            
            console.log(`💾 [NEW STORAGE SYSTEM] Game state saved successfully to key: ${key}`);
            return true;
            
        } catch (error) {
            console.error('❌ [NEW STORAGE SYSTEM] Failed to save game state:', error);
            return false;
        }
    }

    /**
     * Load game state
     */
    async loadGameState() {
        console.log(`💾 [NEW STORAGE SYSTEM] Loading game state...`);
        
        try {
            // Check cache first
            const cached = this.getFromCache('gameState');
            if (cached) {
                console.log(`💾 [NEW STORAGE SYSTEM] Game state loaded from cache: Score=${cached.score || 0}, Level=${cached.level || 1}`);
                return cached;
            }

            const key = this.getKey('currentGame');
            const data = await this.storageBackend.getItem(key);
            
            if (!data) {
                console.log(`💾 [NEW STORAGE SYSTEM] No saved game state found`);
                return null;
            }

            const parsedData = JSON.parse(data);
            this.validateData('gameState', parsedData);
            
            this.updateCache('gameState', parsedData);
            console.log(`💾 [NEW STORAGE SYSTEM] Game state loaded from storage: Score=${parsedData.score || 0}, Level=${parsedData.level || 1}`);
            
            return parsedData;
            
        } catch (error) {
            console.error('❌ [NEW STORAGE SYSTEM] Failed to load game state:', error);
            return null;
        }
    }

    /**
     * Clear saved game state
     */
    async clearGameState() {
        try {
            const key = this.getKey('currentGame');
            await this.storageBackend.removeItem(key);
            this.clearFromCache('gameState');
            
            this.log('Game state cleared');
            return true;
            
        } catch (error) {
            console.error('StorageSystem: Failed to clear game state:', error);
            return false;
        }
    }

    // === High Scores Management ===

    /**
     * Get high scores list
     */
    async getHighScores(limit = 10) {
        try {
            // Check cache first
            const cached = this.getFromCache('highScores');
            if (cached) {
                return cached.slice(0, limit);
            }

            const key = this.getKey('highScores');
            const data = await this.storageBackend.getItem(key);
            
            if (!data) {
                return [];
            }

            const highScores = JSON.parse(data);
            
            // Sort by score descending
            const sortedScores = highScores
                .filter(score => this.validateData('highScores', score, false))
                .sort((a, b) => b.score - a.score)
                .slice(0, limit);
            
            this.updateCache('highScores', sortedScores);
            return sortedScores;
            
        } catch (error) {
            console.error('StorageSystem: Failed to get high scores:', error);
            return [];
        }
    }

    /**
     * Save high score
     */
    async saveHighScore(scoreData) {
        try {
            this.validateData('highScores', scoreData);
            
            // Get existing scores
            const existingScores = await this.getHighScores(100); // Get more for processing
            
            // Add new score
            const updatedScores = [...existingScores, scoreData]
                .sort((a, b) => b.score - a.score)
                .slice(0, 50); // Keep top 50
            
            const key = this.getKey('highScores');
            await this.storageBackend.setItem(key, JSON.stringify(updatedScores));
            
            this.updateCache('highScores', updatedScores);
            this.log('High score saved:', scoreData.score);
            
            return true;
            
        } catch (error) {
            console.error('StorageSystem: Failed to save high score:', error);
            return false;
        }
    }

    /**
     * Clear all high scores
     */
    async clearHighScores() {
        try {
            const key = this.getKey('highScores');
            await this.storageBackend.removeItem(key);
            this.clearFromCache('highScores');
            
            this.log('High scores cleared');
            return true;
            
        } catch (error) {
            console.error('StorageSystem: Failed to clear high scores:', error);
            return false;
        }
    }

    // === Settings Management ===

    /**
     * Save user settings
     */
    async saveSettings(settingsData) {
        console.log(`💾 [NEW STORAGE SYSTEM] Saving settings:`, Object.keys(settingsData));
        
        try {
            const dataWithVersion = {
                version: this.version,
                data: settingsData,
                timestamp: Date.now()
            };
            
            this.validateData('settings', dataWithVersion);
            
            const key = this.getKey('settings');
            await this.storageBackend.setItem(key, JSON.stringify(dataWithVersion));
            
            this.updateCache('settings', dataWithVersion);
            console.log(`💾 [NEW STORAGE SYSTEM] Settings saved successfully to key: ${key}`);
            
            return true;
            
        } catch (error) {
            console.error('❌ [NEW STORAGE SYSTEM] Failed to save settings:', error);
            return false;
        }
    }

    /**
     * Load user settings
     */
    async loadSettings() {
        try {
            // Check cache first
            const cached = this.getFromCache('settings');
            if (cached) {
                return cached.data;
            }

            const key = this.getKey('settings');
            const data = await this.storageBackend.getItem(key);
            
            if (!data) {
                const defaultSettings = this.getDefaultSettings();
                console.log('StorageSystem: No saved settings found, using defaults');
                return defaultSettings;
            }

            let parsedData;
            try {
                parsedData = JSON.parse(data);
            } catch (parseError) {
                console.warn('StorageSystem: Failed to parse saved settings, using defaults:', parseError);
                return this.getDefaultSettings();
            }
            
            // BEST PRACTICE: Robust validation with graceful fallback
            if (parsedData && typeof parsedData === 'object') {
                // Check if it's the new format (with version and data)
                if ('data' in parsedData && 'version' in parsedData) {
                    try {
                        this.validateData('settings', parsedData);
                    } catch (validationError) {
                        console.warn('StorageSystem: Settings validation failed, using defaults:', validationError);
                        return this.getDefaultSettings();
                    }
                } else if ('data' in parsedData) {
                    // Legacy format without version - accept it
                    console.log('StorageSystem: Loading legacy settings format');
                    try {
                        this.validateData('settings', parsedData);
                    } catch (validationError) {
                        console.warn('StorageSystem: Legacy settings validation failed, using defaults:', validationError);
                        return this.getDefaultSettings();
                    }
                } else {
                    // Very old format or corrupted data - try direct validation
                    console.log('StorageSystem: Attempting to migrate old settings format');
                    try {
                        // Wrap in expected format and validate
                        const wrappedData = { data: parsedData, version: "1", timestamp: Date.now() };
                        this.validateData('settings', wrappedData);
                        parsedData = wrappedData;
                    } catch (migrationError) {
                        console.warn('StorageSystem: Settings migration failed, using defaults:', migrationError);
                        return this.getDefaultSettings();
                    }
                }
            } else {
                console.warn('StorageSystem: Invalid saved settings format, using defaults');
                return this.getDefaultSettings();
            }
            
            this.updateCache('settings', parsedData);
            this.log('Settings loaded successfully');
            
            return parsedData.data;
            
        } catch (error) {
            console.error('StorageSystem: Failed to load settings:', error);
            const defaultSettings = this.getDefaultSettings();
            console.log('StorageSystem: Using default settings due to error');
            return defaultSettings;
        }
    }

    /**
     * Get default settings
     */
    getDefaultSettings() {
        return {
            gameplay: {
                ghostPiece: true,
                holdEnabled: true,
                nextPieces: 3,
                lockDelay: 500
            },
            controls: {
                moveLeft: 'ArrowLeft',
                moveRight: 'ArrowRight',
                softDrop: 'ArrowDown',
                hardDrop: 'KeyW',
                rotateClockwise: 'ArrowUp',
                rotateCounterClockwise: 'KeyS',
                hold: 'KeyC',
                pause: 'KeyP'
            },
            graphics: {
                theme: 'classic',
                particleEffects: true,
                screenShake: true,
                animations: true,
                showFPS: false
            },
            audio: {
                masterVolume: 70,
                musicVolume: 50,
                sfxVolume: 80,
                audioTheme: 'classic'
            }
        };
    }

    // === Statistics Management ===

    /**
     * Save game statistics
     */
    async saveStatistics(statisticsData) {
        try {
            const key = this.getKey('statistics');
            const dataWithTimestamp = {
                ...statisticsData,
                lastUpdated: Date.now()
            };
            
            await this.storageBackend.setItem(key, JSON.stringify(dataWithTimestamp));
            this.updateCache('statistics', dataWithTimestamp);
            
            this.log('Statistics saved successfully');
            return true;
            
        } catch (error) {
            console.error('StorageSystem: Failed to save statistics:', error);
            return false;
        }
    }

    /**
     * Load game statistics
     */
    async loadStatistics() {
        try {
            // Check cache first
            const cached = this.getFromCache('statistics');
            if (cached) {
                return cached;
            }

            const key = this.getKey('statistics');
            const data = await this.storageBackend.getItem(key);
            
            if (!data) {
                return this.getDefaultStatistics();
            }

            const parsedData = JSON.parse(data);
            this.updateCache('statistics', parsedData);
            
            return parsedData;
            
        } catch (error) {
            console.error('StorageSystem: Failed to load statistics:', error);
            return this.getDefaultStatistics();
        }
    }

    /**
     * Get default statistics
     */
    getDefaultStatistics() {
        return {
            totalGames: 0,
            totalScore: 0,
            totalLines: 0,
            totalPlayTime: 0,
            bestScore: 0,
            bestLevel: 0,
            averageScore: 0,
            lastUpdated: Date.now()
        };
    }

    // === Data Management ===

    /**
     * Export all data
     */
    async exportData() {
        try {
            const data = {
                version: this.version,
                exportDate: Date.now(),
                gameState: await this.loadGameState(),
                highScores: await this.getHighScores(50),
                settings: await this.loadSettings(),
                statistics: await this.loadStatistics()
            };
            
            this.log('Data exported successfully');
            return data;
            
        } catch (error) {
            console.error('StorageSystem: Failed to export data:', error);
            return null;
        }
    }

    /**
     * Import data
     */
    async importData(importData) {
        try {
            if (!importData || importData.version !== this.version) {
                throw new Error('Invalid import data or version mismatch');
            }

            // Import each data type
            if (importData.gameState) {
                await this.saveGameState(importData.gameState);
            }
            
            if (importData.highScores && Array.isArray(importData.highScores)) {
                for (const score of importData.highScores) {
                    await this.saveHighScore(score);
                }
            }
            
            if (importData.settings) {
                await this.saveSettings(importData.settings);
            }
            
            if (importData.statistics) {
                await this.saveStatistics(importData.statistics);
            }
            
            // Clear cache to force reload
            this.cache.clear();
            
            this.log('Data imported successfully');
            return true;
            
        } catch (error) {
            console.error('StorageSystem: Failed to import data:', error);
            return false;
        }
    }

    /**
     * Clear all data
     */
    async clearAllData() {
        try {
            const keys = ['currentGame', 'highScores', 'settings', 'statistics'];
            
            for (const keyType of keys) {
                const key = this.getKey(keyType);
                await this.storageBackend.removeItem(key);
            }
            
            this.cache.clear();
            this.log('All data cleared');
            
            return true;
            
        } catch (error) {
            console.error('StorageSystem: Failed to clear all data:', error);
            return false;
        }
    }

    // === Internal Methods ===

    /**
     * Initialize storage backend
     */
    async initializeStorageBackend(storageConfig) {
        // Use localStorage as primary backend
        if (typeof localStorage !== 'undefined') {
            this.storageBackend = {
                type: 'localStorage',
                getItem: (key) => Promise.resolve(localStorage.getItem(key)),
                setItem: (key, value) => Promise.resolve(localStorage.setItem(key, value)),
                removeItem: (key) => Promise.resolve(localStorage.removeItem(key)),
                clear: () => Promise.resolve(localStorage.clear())
            };
            return;
        }

        // Fallback to memory storage
        const memoryStorage = new Map();
        this.storageBackend = {
            type: 'memory',
            getItem: (key) => Promise.resolve(memoryStorage.get(key) || null),
            setItem: (key, value) => Promise.resolve(memoryStorage.set(key, value)),
            removeItem: (key) => Promise.resolve(memoryStorage.delete(key)),
            clear: () => Promise.resolve(memoryStorage.clear())
        };
        
        console.warn('StorageSystem: Using memory storage - data will not persist');
    }

    /**
     * Generate storage key
     */
    getKey(keyType) {
        return `${this.storagePrefix}${keyType}`;
    }

    /**
     * Validate data against schema
     */
    validateData(schemaName, data, throwOnError = true) {
        const schema = this.schemas[schemaName];
        if (!schema) {
            return true;
        }

        try {
            for (const [field, expectedType] of Object.entries(schema)) {
                if (!(field in data)) {
                    throw new Error(`Missing required field: ${field}`);
                }

                const actualType = typeof data[field];
                if (actualType !== expectedType) {
                    throw new Error(`Field ${field} should be ${expectedType}, got ${actualType}`);
                }
            }
            return true;
            
        } catch (error) {
            if (throwOnError) {
                throw new Error(`Data validation failed for ${schemaName}: ${error.message}`);
            }
            return false;
        }
    }

    /**
     * Cache management
     */
    updateCache(key, data) {
        this.cache.set(key, {
            data: data,
            timestamp: Date.now()
        });
    }

    /**
     * Get data from cache if not expired
     */
    getFromCache(key) {
        const cached = this.cache.get(key);
        if (!cached) {
            return null;
        }

        if (Date.now() - cached.timestamp > this.cacheTimeout) {
            this.cache.delete(key);
            return null;
        }

        return cached.data;
    }

    /**
     * Clear specific key from cache
     */
    clearFromCache(key) {
        this.cache.delete(key);
    }

    /**
     * Migrate data from older versions
     */
    async migrateDataIfNeeded() {
        try {
            // Check if old storage.js data exists
            const oldGameData = localStorage.getItem('tetris_gameState');
            const oldSettingsData = localStorage.getItem('tetris_settings');
            const oldHighScores = localStorage.getItem('tetris_highScores');

            if (oldGameData || oldSettingsData || oldHighScores) {
                this.log('Found old data, migrating...');
                
                // Migrate old data to new format
                if (oldGameData) {
                    const parsedGameData = JSON.parse(oldGameData);
                    await this.saveGameState({
                        gameState: parsedGameData,
                        statistics: {},
                        timestamp: Date.now()
                    });
                    localStorage.removeItem('tetris_gameState');
                }

                if (oldSettingsData) {
                    const parsedSettings = JSON.parse(oldSettingsData);
                    await this.saveSettings(parsedSettings);
                    localStorage.removeItem('tetris_settings');
                }

                if (oldHighScores) {
                    const parsedHighScores = JSON.parse(oldHighScores);
                    if (Array.isArray(parsedHighScores)) {
                        for (const score of parsedHighScores) {
                            await this.saveHighScore({
                                ...score,
                                timestamp: score.timestamp || Date.now()
                            });
                        }
                    }
                    localStorage.removeItem('tetris_highScores');
                }

                this.log('Data migration completed');
            }
            
        } catch (error) {
            console.error('StorageSystem: Data migration failed:', error);
        }
    }

    /**
     * Internal logging
     */
    log(...args) {
        if (this.configManager?.getSystemConfig('storage')?.debugMode) {
            console.log('[StorageSystem]', ...args);
        }
    }
}

export default StorageSystem;