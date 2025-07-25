/**
 * TETRIS DELUXE - Local Storage Management
 * Handles persistent game data and settings
 * Hook test comment - second attempt
 */

class Storage {
    constructor() {
        this.prefix = 'tetris_deluxe_';
        this.version = '1.0.0';
        this.isAvailable = this.checkAvailability();
        
        // Default settings
        this.defaults = {
            settings: {
                theme: 'classic',
                masterVolume: 0.7,
                musicVolume: 0.5,
                sfxVolume: 0.8,
                ghostPiece: true,
                holdEnabled: true,
                nextPiecesCount: 5,
                particleEffects: true,
                screenShake: true,
                animations: true,
                showFPS: false,
                controls: {
                    moveLeft: 'ArrowLeft',
                    moveRight: 'ArrowRight',
                    softDrop: 'ArrowDown',
                    hardDrop: 'KeyW',
                    rotateClockwise: 'ArrowUp',
                    rotateCounterClockwise: 'KeyS',
                    hold: 'KeyC',
                    pause: 'Space'
                }
            },
            highScores: {
                marathon: [],
                sprint: [],
                ultra: [],
                survival: []
            },
            statistics: {
                totalGamesPlayed: 0,
                totalPlayTime: 0,
                totalLinesCleared: 0,
                totalScore: 0,
                bestLevel: 1,
                averageScore: 0,
                favoriteTheme: 'classic'
            }
        };
    }

    /**
     * Check if localStorage is available
     */
    checkAvailability() {
        try {
            const test = '__storage_test__';
            localStorage.setItem(test, test);
            localStorage.removeItem(test);
            return true;
        } catch (e) {
            console.warn('localStorage not available, using fallback storage');
            return false;
        }
    }

    /**
     * Get full key with prefix
     */
    getKey(key) {
        return `${this.prefix}${key}`;
    }

    /**
     * Set item in storage
     */
    set(key, value) {
        if (!this.isAvailable) {
            console.warn('Storage not available');
            return false;
        }

        try {
            const data = {
                value,
                version: this.version,
                timestamp: Date.now()
            };
            localStorage.setItem(this.getKey(key), JSON.stringify(data));
            return true;
        } catch (error) {
            console.error('Failed to save to storage:', error);
            return false;
        }
    }

    /**
     * Get item from storage
     */
    get(key, defaultValue = null) {
        if (!this.isAvailable) {
            return defaultValue;
        }

        try {
            const item = localStorage.getItem(this.getKey(key));
            if (item === null) {
                return defaultValue;
            }

            const data = JSON.parse(item);
            
            // Check version compatibility
            if (data.version !== this.version) {
                console.warn(`Storage version mismatch for ${key}. Expected ${this.version}, got ${data.version}`);
                // Could handle migration here
            }

            return data.value;
        } catch (error) {
            console.error('Failed to read from storage:', error);
            return defaultValue;
        }
    }

    /**
     * Remove item from storage
     */
    remove(key) {
        if (!this.isAvailable) return false;

        try {
            localStorage.removeItem(this.getKey(key));
            return true;
        } catch (error) {
            console.error('Failed to remove from storage:', error);
            return false;
        }
    }

    /**
     * Clear all game data
     */
    clear() {
        if (!this.isAvailable) return false;

        try {
            const keys = Object.keys(localStorage);
            keys.forEach(key => {
                if (key.startsWith(this.prefix)) {
                    localStorage.removeItem(key);
                }
            });
            return true;
        } catch (error) {
            console.error('Failed to clear storage:', error);
            return false;
        }
    }

    /**
     * Get all stored keys
     */
    getAllKeys() {
        if (!this.isAvailable) return [];

        const keys = Object.keys(localStorage);
        return keys
            .filter(key => key.startsWith(this.prefix))
            .map(key => key.replace(this.prefix, ''));
    }

    /**
     * Game-specific storage methods
     */

    /**
     * Save game settings
     */
    saveSettings(settings) {
        try {
            // SIMPLE: Use Object.assign instead of deepMerge to avoid circular refs
            const mergedSettings = Object.assign({}, this.defaults.settings, settings);
            return this.set('settings', mergedSettings);
        } catch (error) {
            console.error('Storage saveSettings error:', error);
            return false;
        }
    }

    /**
     * Load game settings
     */
    loadSettings() {
        try {
            const saved = this.get('settings', {});
            
            // Migration: Check if old hardDrop mapping exists and update it
            if (saved.controls && saved.controls.hardDrop === 'Space') {
                console.log('🔄 Migrating old hardDrop mapping from Space to KeyW');
                saved.controls.hardDrop = 'KeyW';
                this.saveSettings(saved); // Save the migrated settings
            }
            
// SIMPLE: Use Object.assign instead of deepMerge to avoid circular refs
            return Object.assign({}, this.defaults.settings, saved);
        } catch (error) {
            console.error('Storage loadSettings error:', error);
            return this.defaults.settings;
        }
    }

    /**
     * Save high score
     */
    saveHighScore(mode, scoreData) {
        const highScores = this.get('highScores', this.defaults.highScores);
        
        if (!highScores[mode]) {
            highScores[mode] = [];
        }

        // Add new score
        highScores[mode].push({
            score: scoreData.score,
            level: scoreData.level,
            lines: scoreData.lines,
            time: scoreData.time,
            date: new Date().toISOString(),
            playerName: scoreData.playerName || 'Anonymous'
        });

        // Sort by score (descending) and keep top 10
        highScores[mode].sort((a, b) => b.score - a.score);
        highScores[mode] = highScores[mode].slice(0, 10);

        return this.set('highScores', highScores);
    }

    /**
     * Get high scores for a mode
     */
    getHighScores(mode) {
        const highScores = this.get('highScores', this.defaults.highScores);
        return highScores[mode] || [];
    }

    /**
     * Update game statistics
     */
    updateStatistics(gameData) {
        const stats = this.get('statistics', this.defaults.statistics);
        
        stats.totalGamesPlayed++;
        stats.totalPlayTime += gameData.playTime || 0;
        stats.totalLinesCleared += gameData.lines || 0;
        stats.totalScore += gameData.score || 0;
        stats.bestLevel = Math.max(stats.bestLevel, gameData.level || 1);
        stats.averageScore = Math.round(stats.totalScore / stats.totalGamesPlayed);
        
        // Track favorite theme
        if (gameData.theme) {
            stats.favoriteTheme = gameData.theme;
        }

        return this.set('statistics', stats);
    }

    /**
     * Get game statistics
     */
    getStatistics() {
        return this.get('statistics', this.defaults.statistics);
    }

    /**
     * Export all game data
     */
    exportData() {
        const data = {
            version: this.version,
            exportDate: new Date().toISOString(),
            settings: this.get('settings', {}),
            highScores: this.get('highScores', {}),
            statistics: this.get('statistics', {}),
            customData: this.get('customData', {})
        };

        return JSON.stringify(data, null, 2);
    }

    /**
     * Import game data
     */
    importData(jsonData) {
        try {
            const data = JSON.parse(jsonData);
            
            // Validate data structure
            if (!data.version) {
                throw new Error('Invalid data format');
            }

            // Import each section
            if (data.settings) {
                this.saveSettings(data.settings);
            }
            
            if (data.highScores) {
                this.set('highScores', data.highScores);
            }
            
            if (data.statistics) {
                this.set('statistics', data.statistics);
            }
            
            if (data.customData) {
                this.set('customData', data.customData);
            }

            return true;
        } catch (error) {
            console.error('Failed to import data:', error);
            return false;
        }
    }

    /**
     * Get storage usage information
     */
    getStorageInfo() {
        if (!this.isAvailable) {
            return {
                available: false,
                used: 0,
                total: 0,
                percentage: 0
            };
        }

        try {
            let used = 0;
            const keys = this.getAllKeys();
            
            keys.forEach(key => {
                const item = localStorage.getItem(this.getKey(key));
                if (item) {
                    used += item.length;
                }
            });

            // Estimate total localStorage capacity (typically 5-10MB)
            const estimatedTotal = 5 * 1024 * 1024; // 5MB
            
            return {
                available: true,
                used,
                total: estimatedTotal,
                percentage: (used / estimatedTotal) * 100,
                keys: keys.length
            };
        } catch (error) {
            console.error('Failed to get storage info:', error);
            return {
                available: true,
                used: 0,
                total: 0,
                percentage: 0,
                keys: 0
            };
        }
    }

    /**
     * Deep merge utility
     */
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

    /**
     * Debug storage contents
     */
    debug() {
        console.log('Storage Debug Information:');
        console.log('Available:', this.isAvailable);
        console.log('Version:', this.version);
        
        const info = this.getStorageInfo();
        console.log('Usage:', `${(info.used / 1024).toFixed(2)}KB / ${(info.total / 1024 / 1024).toFixed(2)}MB (${info.percentage.toFixed(1)}%)`);
        console.log('Keys:', info.keys);
        
        const keys = this.getAllKeys();
        keys.forEach(key => {
            const value = this.get(key);
            console.log(`  ${key}:`, typeof value === 'object' ? Object.keys(value) : value);
        });
    }
}

// Create global storage instance
const storage = new Storage();

// Export as default and named export
export default storage;
export { Storage };

// Make available globally for debugging
if (typeof window !== 'undefined') {
    window.TetrisStorage = storage;
}