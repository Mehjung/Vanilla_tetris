/**
 * StorageSystem.test.js
 * 
 * Unit Tests für StorageSystem (Phase 2)
 * - Data persistence and retrieval
 * - Data validation and schemas  
 * - Cache management
 * - Migration functionality
 */

import StorageSystem from '../systems/StorageSystem.js';
import IGameSystem from '../interfaces/IGameSystem.js';

describe('StorageSystem Tests', () => {
    let storageSystem;
    let mockConfigManager;
    let mockLocalStorage;

    // Mock localStorage
    const createMockLocalStorage = () => {
        const store = new Map();
        return {
            getItem: (key) => store.get(key) || null,
            setItem: (key, value) => store.set(key, value),
            removeItem: (key) => store.delete(key),
            clear: () => store.clear(),
            get length() { return store.size; }
        };
    };

    const createMockConfigManager = () => ({
        getSystemConfig: (name) => {
            const configs = {
                storage: {
                    debugMode: false,
                    persistHighScores: true,
                    cacheTimeout: 300000 // 5 minutes
                }
            };
            return configs[name] || {};
        }
    });

    const createMockFunction = (returnValue) => {
        const mock = (...args) => returnValue;
        mock.calls = [];
        mock.called = false;
        mock.callCount = 0;
        
        const trackedMock = (...args) => {
            mock.called = true;
            mock.callCount++;
            mock.calls.push(args);
            return mock(...args);
        };
        
        trackedMock.calls = mock.calls;
        Object.defineProperty(trackedMock, 'called', { get: () => mock.called });
        Object.defineProperty(trackedMock, 'callCount', { get: () => mock.callCount });
        
        return trackedMock;
    };

    beforeEach(async () => {
        // Mock localStorage globally
        mockLocalStorage = createMockLocalStorage();
        Object.defineProperty(global, 'localStorage', {
            value: mockLocalStorage,
            configurable: true,
            writable: true
        });
        
        mockConfigManager = createMockConfigManager();
        
        storageSystem = new StorageSystem();
        
        // Initialize with mock dependencies
        await storageSystem.initialize(
            {},
            { ConfigManager: mockConfigManager },
            null
        );
    });

    afterEach(() => {
        if (global.localStorage && typeof global.localStorage.clear === 'function') {
            global.localStorage.clear();
        }
    });

    describe('Initialization', () => {
        test('should extend IGameSystem', () => {
            expect(storageSystem).toBeInstanceOf(IGameSystem);
        });

        test('should initialize with correct dependencies', () => {
            expect(storageSystem.systemName).toBe('StorageSystem');
            expect(storageSystem.dependencies).toEqual(['ConfigManager']);
        });

        test('should initialize localStorage backend', async () => {
            expect(storageSystem.storageBackend).toBeDefined();
            expect(storageSystem.storageBackend.type).toBe('localStorage');
        });

        test('should initialize memory backend when localStorage unavailable', async () => {
            delete global.localStorage;
            
            const newStorageSystem = new StorageSystem();
            await newStorageSystem.initialize(
                {},
                { ConfigManager: mockConfigManager },
                null
            );
            
            expect(newStorageSystem.storageBackend.type).toBe('memory');
        });
    });

    describe('Game State Management', () => {
        const mockGameState = {
            gameState: {
                status: 'playing',
                score: 1000,
                level: 5,
                lines: 42
            },
            statistics: {
                piecesPlaced: 100,
                maxCombo: 8
            },
            timestamp: Date.now()
        };

        test('should save game state', async () => {
            const result = await storageSystem.saveGameState(mockGameState);
            
            expect(result).toBe(true);
            
            const saved = await mockLocalStorage.getItem('tetris_deluxe_currentGame');
            expect(saved).toBeDefined();
            
            const parsed = JSON.parse(saved);
            expect(parsed.gameState.score).toBe(1000);
            expect(parsed.version).toBe('1.0');
        });

        test('should load game state', async () => {
            await storageSystem.saveGameState(mockGameState);
            
            const loaded = await storageSystem.loadGameState();
            
            expect(loaded).toBeDefined();
            expect(loaded.gameState.score).toBe(1000);
            expect(loaded.gameState.level).toBe(5);
            expect(loaded.statistics.piecesPlaced).toBe(100);
        });

        test('should return null when no game state exists', async () => {
            const loaded = await storageSystem.loadGameState();
            
            expect(loaded).toBeNull();
        });

        test('should clear game state', async () => {
            await storageSystem.saveGameState(mockGameState);
            
            const clearResult = await storageSystem.clearGameState();
            expect(clearResult).toBe(true);
            
            const loaded = await storageSystem.loadGameState();
            expect(loaded).toBeNull();
        });

        test('should validate game state data', async () => {
            const invalidGameState = {
                gameState: 'invalid', // should be object
                statistics: {},
                timestamp: 'invalid' // should be number
            };

            const result = await storageSystem.saveGameState(invalidGameState);
            expect(result).toBe(false);
        });
    });

    describe('High Scores Management', () => {
        const mockHighScores = [
            { score: 5000, level: 10, lines: 100, playTime: 600000, timestamp: Date.now() },
            { score: 4000, level: 8, lines: 80, playTime: 500000, timestamp: Date.now() },
            { score: 3000, level: 6, lines: 60, playTime: 400000, timestamp: Date.now() }
        ];

        test('should save high score', async () => {
            const newScore = {
                score: 6000,
                level: 12,
                lines: 120,
                playTime: 700000,
                timestamp: Date.now()
            };

            const result = await storageSystem.saveHighScore(newScore);
            expect(result).toBe(true);
            
            const highScores = await storageSystem.getHighScores();
            expect(highScores[0].score).toBe(6000);
        });

        test('should get high scores sorted by score', async () => {
            // Save scores in random order
            for (const score of mockHighScores) {
                await storageSystem.saveHighScore(score);
            }

            const highScores = await storageSystem.getHighScores();
            
            expect(highScores).toHaveLength(3);
            expect(highScores[0].score).toBe(5000);
            expect(highScores[1].score).toBe(4000);
            expect(highScores[2].score).toBe(3000);
        });

        test('should limit high scores to specified count', async () => {
            for (const score of mockHighScores) {
                await storageSystem.saveHighScore(score);
            }

            const limitedScores = await storageSystem.getHighScores(2);
            expect(limitedScores).toHaveLength(2);
        });

        test('should return empty array when no high scores exist', async () => {
            const highScores = await storageSystem.getHighScores();
            expect(highScores).toEqual([]);
        });

        test('should clear all high scores', async () => {
            for (const score of mockHighScores) {
                await storageSystem.saveHighScore(score);
            }

            const clearResult = await storageSystem.clearHighScores();
            expect(clearResult).toBe(true);
            
            const highScores = await storageSystem.getHighScores();
            expect(highScores).toEqual([]);
        });

        test('should validate high score data', async () => {
            const invalidScore = {
                score: 'invalid', // should be number
                level: 5,
                lines: 50,
                playTime: 'invalid', // should be number  
                timestamp: Date.now()
            };

            const result = await storageSystem.saveHighScore(invalidScore);
            expect(result).toBe(false);
        });
    });

    describe('Settings Management', () => {
        const mockSettings = {
            gameplay: {
                ghostPiece: true,
                holdEnabled: false,
                lockDelay: 300
            },
            controls: {
                moveLeft: 'ArrowLeft',
                hardDrop: 'Space'
            }
        };

        test('should save settings', async () => {
            const result = await storageSystem.saveSettings(mockSettings);
            expect(result).toBe(true);
            
            const saved = await mockLocalStorage.getItem('tetris_deluxe_settings');
            expect(saved).toBeDefined();
            
            const parsed = JSON.parse(saved);
            expect(parsed.data.gameplay.ghostPiece).toBe(true);
            expect(parsed.version).toBe('1.0');
        });

        test('should load settings', async () => {
            await storageSystem.saveSettings(mockSettings);
            
            const loaded = await storageSystem.loadSettings();
            
            expect(loaded.gameplay.ghostPiece).toBe(true);
            expect(loaded.gameplay.holdEnabled).toBe(false);
            expect(loaded.controls.moveLeft).toBe('ArrowLeft');
        });

        test('should return default settings when none exist', async () => {
            const settings = await storageSystem.loadSettings();
            
            expect(settings).toBeDefined();
            expect(settings.gameplay.ghostPiece).toBe(true);
            expect(settings.controls.moveLeft).toBe('ArrowLeft');
            expect(settings.graphics.theme).toBe('classic');
            expect(settings.audio.masterVolume).toBe(70);
        });
    });

    describe('Statistics Management', () => {
        const mockStatistics = {
            totalGames: 50,
            totalScore: 100000,
            totalLines: 500,
            bestScore: 8000,
            averageScore: 2000
        };

        test('should save statistics', async () => {
            const result = await storageSystem.saveStatistics(mockStatistics);
            expect(result).toBe(true);
            
            const saved = await mockLocalStorage.getItem('tetris_deluxe_statistics');
            expect(saved).toBeDefined();
        });

        test('should load statistics', async () => {
            await storageSystem.saveStatistics(mockStatistics);
            
            const loaded = await storageSystem.loadStatistics();
            
            expect(loaded.totalGames).toBe(50);
            expect(loaded.bestScore).toBe(8000);
            expect(loaded.lastUpdated).toBeDefined();
        });

        test('should return default statistics when none exist', async () => {
            const stats = await storageSystem.loadStatistics();
            
            expect(stats).toBeDefined();
            expect(stats.totalGames).toBe(0);
            expect(stats.totalScore).toBe(0);
            expect(stats.bestScore).toBe(0);
            expect(stats.lastUpdated).toBeDefined();
        });
    });

    describe('Data Import/Export', () => {
        test('should export all data', async () => {
            // Setup test data
            const gameState = {
                gameState: { score: 1000 },
                statistics: { piecesPlaced: 50 },
                timestamp: Date.now()
            };
            const settings = { gameplay: { ghostPiece: true } };
            const score = { score: 5000, level: 10, lines: 100, playTime: 600000, timestamp: Date.now() };
            const stats = { totalGames: 10 };

            await storageSystem.saveGameState(gameState);
            await storageSystem.saveSettings(settings);
            await storageSystem.saveHighScore(score);
            await storageSystem.saveStatistics(stats);

            const exportedData = await storageSystem.exportData();
            
            expect(exportedData).toBeDefined();
            expect(exportedData.version).toBe('1.0');
            expect(exportedData.gameState).toBeDefined();
            expect(exportedData.settings).toBeDefined();
            expect(exportedData.highScores).toHaveLength(1);
            expect(exportedData.statistics).toBeDefined();
        });

        test('should import data', async () => {
            const importData = {
                version: '1.0',
                exportDate: Date.now(),
                gameState: {
                    gameState: { score: 2000 },
                    statistics: { piecesPlaced: 100 },
                    timestamp: Date.now()
                },
                settings: { gameplay: { ghostPiece: false } },
                highScores: [
                    { score: 9000, level: 15, lines: 150, playTime: 800000, timestamp: Date.now() }
                ],
                statistics: { totalGames: 20 }
            };

            const result = await storageSystem.importData(importData);
            expect(result).toBe(true);
            
            // Verify imported data
            const gameState = await storageSystem.loadGameState();
            const settings = await storageSystem.loadSettings();
            const highScores = await storageSystem.getHighScores();
            const statistics = await storageSystem.loadStatistics();

            expect(gameState.gameState.score).toBe(2000);
            expect(settings.gameplay.ghostPiece).toBe(false);
            expect(highScores[0].score).toBe(9000);
            expect(statistics.totalGames).toBe(20);
        });

        test('should reject invalid import data', async () => {
            const invalidData = {
                version: '0.9', // wrong version
                exportDate: Date.now()
            };

            const result = await storageSystem.importData(invalidData);
            expect(result).toBe(false);
        });
    });

    describe('Cache Management', () => {
        test('should cache loaded data', async () => {
            const gameState = {
                gameState: { score: 1000 },
                statistics: { piecesPlaced: 50 },
                timestamp: Date.now()
            };

            await storageSystem.saveGameState(gameState);
            
            // First load - should hit storage
            await storageSystem.loadGameState();
            
            // Clear storage but keep cache
            await mockLocalStorage.removeItem('tetris_deluxe_currentGame');
            
            // Second load - should hit cache
            const cached = await storageSystem.loadGameState();
            expect(cached).toBeDefined();
            expect(cached.gameState.score).toBe(1000);
        });

        test('should expire cache after timeout', async () => {
            // Set very short cache timeout
            storageSystem.cacheTimeout = 10; // 10ms

            const gameState = {
                gameState: { score: 1000 },
                statistics: { piecesPlaced: 50 },
                timestamp: Date.now()
            };

            await storageSystem.saveGameState(gameState);
            await storageSystem.loadGameState(); // Load to cache
            
            // Wait for cache to expire
            await new Promise(resolve => setTimeout(resolve, 20));
            
            // Clear storage
            await mockLocalStorage.removeItem('tetris_deluxe_currentGame');
            
            // Should return null (cache expired)
            const expired = await storageSystem.loadGameState();
            expect(expired).toBeNull();
        });
    });

    describe('Data Migration', () => {
        test('should migrate old storage.js data', async () => {
            // Setup old format data
            mockLocalStorage.setItem('tetris_gameState', JSON.stringify({ score: 5000 }));
            mockLocalStorage.setItem('tetris_settings', JSON.stringify({ theme: 'dark' }));
            mockLocalStorage.setItem('tetris_highScores', JSON.stringify([
                { score: 8000, level: 10, lines: 100, playTime: 300000, timestamp: Date.now() }
            ]));

            // Create new storage system to trigger migration
            const newStorageSystem = new StorageSystem();
            await newStorageSystem.initialize(
                {},
                { ConfigManager: mockConfigManager },
                null
            );

            // Verify migration
            const gameState = await newStorageSystem.loadGameState();
            const settings = await newStorageSystem.loadSettings();
            const highScores = await newStorageSystem.getHighScores();

            expect(gameState.gameState.score).toBe(5000);
            expect(settings.theme).toBe('dark');
            expect(Array.isArray(highScores)).toBe(true);
            expect(highScores.length).toBeGreaterThan(0);
            expect(highScores[0].score).toBe(8000);

            // Old data should be removed
            expect(mockLocalStorage.getItem('tetris_gameState')).toBeNull();
            expect(mockLocalStorage.getItem('tetris_settings')).toBeNull();
            expect(mockLocalStorage.getItem('tetris_highScores')).toBeNull();
        });
    });

    describe('Error Handling', () => {
        test('should handle storage backend errors gracefully', async () => {
            // Mock storage error
            storageSystem.storageBackend.getItem = () => {
                throw new Error('Storage error');
            };

            const result = await storageSystem.loadGameState();
            expect(result).toBeNull();
        });

        test('should handle invalid JSON data', async () => {
            mockLocalStorage.setItem('tetris_deluxe_currentGame', 'invalid json');
            
            const result = await storageSystem.loadGameState();
            expect(result).toBeNull();
        });

        test('should handle validation errors', async () => {
            const invalidData = {
                gameState: 'should be object',
                statistics: 'should be object',
                timestamp: 'should be number'
            };

            const result = await storageSystem.saveGameState(invalidData);
            expect(result).toBe(false);
        });
    });

    describe('Data Cleanup', () => {
        test('should clear all data', async () => {
            // Setup test data
            await storageSystem.saveGameState({
                gameState: { score: 1000 },
                statistics: {},
                timestamp: Date.now()
            });
            await storageSystem.saveSettings({ theme: 'dark' });
            await storageSystem.saveHighScore({
                score: 5000, level: 10, lines: 100, playTime: 600000, timestamp: Date.now()
            });
            await storageSystem.saveStatistics({ totalGames: 10 });

            const result = await storageSystem.clearAllData();
            expect(result).toBe(true);

            // Verify all data cleared
            expect(await storageSystem.loadGameState()).toBeNull();
            expect(await storageSystem.getHighScores()).toEqual([]);
            
            // Settings and statistics should return defaults
            const settings = await storageSystem.loadSettings();
            const statistics = await storageSystem.loadStatistics();
            expect(settings.gameplay.ghostPiece).toBe(true); // default
            expect(statistics.totalGames).toBe(0); // default
        });
    });
});