/**
 * GameManager.test.js
 * 
 * Unit Tests für GameManager (Phase 2)
 * - Game state management
 * - Score and level calculations  
 * - Event system integration
 * - Storage integration
 */

import GameManager from '../systems/GameManager.js';
import IGameSystem from '../interfaces/IGameSystem.js';

describe('GameManager Tests', () => {
    let gameManager;
    let mockConfigManager;
    let mockStorageSystem;

    // Create mock systems
    const createMockConfigManager = () => ({
        getSystemConfig: (name) => {
            const configs = {
                game: {
                    fallSpeed: 1000,
                    debugMode: false,
                    boardWidth: 10,
                    boardHeight: 20
                }
            };
            return configs[name] || {};
        }
    });

    const createMockStorageSystem = () => {
        const mockStorageSystem = {
            getHighScores: createMockFunction([]),
            saveHighScore: createMockFunction(true),
            loadGameState: createMockFunction(null),
            saveGameState: createMockFunction(true)
        };
        return mockStorageSystem;
    };

    const createMockFunction = (returnValue) => {
        const mock = (...args) => Promise.resolve(returnValue);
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
        mockConfigManager = createMockConfigManager();
        mockStorageSystem = createMockStorageSystem();

        gameManager = new GameManager();
        
        // Initialize with mock dependencies
        await gameManager.initialize(
            {}, // config (will be fetched from ConfigManager)
            {
                ConfigManager: mockConfigManager,
                StorageSystem: mockStorageSystem
            },
            null // systemFactory
        );
    });

    describe('Initialization', () => {
        test('should extend IGameSystem', () => {
            expect(gameManager).toBeInstanceOf(IGameSystem);
        });

        test('should initialize with correct dependencies', () => {
            expect(gameManager.systemName).toBe('GameManager');
            expect(gameManager.dependencies).toEqual(['ConfigManager', 'StorageSystem']);
        });

        test('should initialize with default game state', async () => {
            const state = gameManager.getFullState();
            
            expect(state.gameState.status).toBe('idle');
            expect(state.gameState.score).toBe(0);
            expect(state.gameState.level).toBe(1);
            expect(state.gameState.lines).toBe(0);
            expect(state.gameState.fallSpeed).toBe(1000);
        });

        test('should load persisted state if available', async () => {
            mockStorageSystem.loadGameState = createMockFunction({
                gameState: {
                    status: 'idle',
                    score: 1000,
                    level: 5,
                    lines: 42
                },
                statistics: {
                    piecesPlaced: 100
                }
            });

            const newGameManager = new GameManager();
            await newGameManager.initialize(
                {},
                {
                    ConfigManager: mockConfigManager,
                    StorageSystem: mockStorageSystem
                },
                null
            );

            expect(mockStorageSystem.loadGameState.called).toBe(true);
            expect(newGameManager.getScore()).toBe(1000);
            expect(newGameManager.getLevel()).toBe(5);
            expect(newGameManager.getLines()).toBe(42);
        });
    });

    describe('Game Control', () => {
        test('should start new game', async () => {
            const result = await gameManager.startNewGame();
            
            expect(result.status).toBe('playing');
            expect(result.score).toBe(0);
            expect(result.level).toBe(1);
            expect(result.lines).toBe(0);
            expect(result.gameStartTime).toBeDefined();
            expect(gameManager.isPlaying()).toBe(true);
        });

        test('should pause and resume game', async () => {
            await gameManager.startNewGame();
            
            // Test pause
            const pauseResult = gameManager.pauseGame();
            expect(pauseResult).toBe(true);
            expect(gameManager.isPaused()).toBe(true);
            expect(gameManager.getState()).toBe('paused');
            
            // Test resume
            const resumeResult = gameManager.resumeGame();
            expect(resumeResult).toBe(true);
            expect(gameManager.isPaused()).toBe(false);
            expect(gameManager.getState()).toBe('playing');
        });

        test('should not pause if not playing', () => {
            const result = gameManager.pauseGame();
            expect(result).toBe(false);
        });

        test('should not resume if not paused', async () => {
            await gameManager.startNewGame();
            
            const result = gameManager.resumeGame();
            expect(result).toBe(false);
        });

        test('should toggle pause correctly', async () => {
            await gameManager.startNewGame();
            
            // First toggle should pause
            let result = gameManager.togglePause();
            expect(result).toBe(true);
            expect(gameManager.isPaused()).toBe(true);
            
            // Second toggle should resume
            result = gameManager.togglePause();
            expect(result).toBe(true);
            expect(gameManager.isPaused()).toBe(false);
        });

        test('should end game', async () => {
            await gameManager.startNewGame();
            
            const result = await gameManager.endGame();
            expect(result).toBe(true);
            expect(gameManager.isGameOver()).toBe(true);
            expect(gameManager.getState()).toBe('game_over');
        });

        test('should restart game', async () => {
            await gameManager.startNewGame();
            gameManager.addScore(1000);
            gameManager.addLines(5);
            
            const result = await gameManager.restartGame();
            
            expect(result.status).toBe('playing');
            expect(result.score).toBe(0);
            expect(result.level).toBe(1);
            expect(result.lines).toBe(0);
        });
    });

    describe('Score Management', () => {
        beforeEach(async () => {
            await gameManager.startNewGame();
        });

        test('should add score correctly', () => {
            const result = gameManager.addScore(100, 'test');
            
            expect(result).toBe(true);
            expect(gameManager.getScore()).toBe(100);
        });

        test('should not add score when not playing', async () => {
            await gameManager.endGame();
            
            const result = gameManager.addScore(100);
            expect(result).toBe(false);
            expect(gameManager.getScore()).toBe(0);
        });

        test('should calculate line clear score correctly', () => {
            // Test single line clear
            gameManager.addLines(1);
            expect(gameManager.getScore()).toBe(100); // 100 * level 1
            
            // Reset and test tetris (need to reset combo too)
            gameManager.gameState.score = 0;
            gameManager.gameState.combo = 0;
            gameManager.addLines(4);
            expect(gameManager.getScore()).toBe(800); // 800 * level 1
        });

        test('should handle combo system', () => {
            gameManager.addLines(1); // First clear, combo = 1
            expect(gameManager.gameState.combo).toBe(1);
            
            gameManager.addLines(2); // Second clear, combo = 2, bonus = 50
            expect(gameManager.gameState.combo).toBe(2);
            expect(gameManager.getScore()).toBe(450); // 100 + (300 + 50) = 450
            
            gameManager.resetCombo();
            expect(gameManager.gameState.combo).toBe(0);
        });

        test('should level up correctly', () => {
            // Add 10 lines to trigger level up
            gameManager.addLines(10);
            
            expect(gameManager.getLevel()).toBe(2);
            expect(gameManager.gameState.fallSpeed).toBe(950); // 1000 - 50
        });

        test('should track piece placement', () => {
            gameManager.addPiecePlaced();
            gameManager.addPiecePlaced();
            
            const stats = gameManager.getStatistics();
            expect(stats.piecesPlaced).toBe(2);
        });
    });

    describe('State Validation', () => {
        test('should validate state transitions', async () => {
            // Valid transition: idle -> playing
            expect(() => gameManager.validateStateTransition('playing')).not.toThrow();
            
            // Invalid transition: idle -> paused  
            expect(() => gameManager.validateStateTransition('paused')).toThrow();
        });

        test('should allow valid state transitions', async () => {
            await gameManager.startNewGame();
            
            // playing -> paused is valid
            expect(() => gameManager.validateStateTransition('paused')).not.toThrow();
            
            // playing -> game_over is valid
            expect(() => gameManager.validateStateTransition('game_over')).not.toThrow();
        });
    });

    describe('Event System', () => {
        test('should add and notify state listeners', async () => {
            let eventReceived = null;
            let dataReceived = null;
            
            gameManager.addStateListener('gameStarted', (event, data) => {
                eventReceived = event;
                dataReceived = data;
            });
            
            await gameManager.startNewGame();
            
            expect(eventReceived).toBe('gameStarted');
            expect(dataReceived).toBeDefined();
            expect(dataReceived.status).toBe('playing');
        });

        test('should remove state listeners', async () => {
            let callCount = 0;
            const listener = () => callCount++;
            
            gameManager.addStateListener('scoreChanged', listener);
            gameManager.removeStateListener('scoreChanged', listener);
            
            await gameManager.startNewGame();
            gameManager.addScore(100);
            
            expect(callCount).toBe(0);
        });

        test('should handle listener errors gracefully', async () => {
            const errorListener = () => { throw new Error('Listener error'); };
            
            gameManager.addStateListener('gameStarted', errorListener);
            
            // Should not throw despite listener error
            expect(async () => {
                await gameManager.startNewGame();
            }).not.toThrow();
        });
    });

    describe('Statistics', () => {
        beforeEach(async () => {
            await gameManager.startNewGame();
        });

        test('should track line clear statistics', () => {
            gameManager.addLines(1); // single
            gameManager.addLines(2); // double
            gameManager.addLines(4); // tetris
            
            const stats = gameManager.getStatistics();
            expect(stats.linesCleared.single).toBe(1);
            expect(stats.linesCleared.double).toBe(1);
            expect(stats.linesCleared.tetris).toBe(1);
        });

        test('should calculate performance metrics', () => {
            gameManager.addPiecePlaced();
            gameManager.addPiecePlaced();
            
            const stats = gameManager.getStatistics();
            expect(stats.piecesPlaced).toBe(2);
            expect(typeof stats.actionsPerMinute).toBe('number');
            expect(typeof stats.piecesPerSecond).toBe('number');
        });

        test('should track max combo', () => {
            gameManager.addLines(1);
            gameManager.addLines(1);
            gameManager.addLines(1);
            
            const stats = gameManager.getStatistics();
            expect(stats.maxCombo).toBe(3);
        });

        test('should reset statistics on new game', async () => {
            gameManager.addPiecePlaced();
            gameManager.addLines(1);
            
            await gameManager.restartGame();
            
            const stats = gameManager.getStatistics();
            expect(stats.piecesPlaced).toBe(0);
            expect(stats.linesCleared.single).toBe(0);
        });
    });

    describe('Storage Integration', () => {
        test('should save high score', async () => {
            await gameManager.startNewGame();
            gameManager.addScore(5000);
            
            await gameManager.endGame();
            
            expect(mockStorageSystem.getHighScores.called).toBe(true);
        });

        test('should save game state on stop', async () => {
            await gameManager.onStart();
            await gameManager.onStop();
            
            expect(mockStorageSystem.saveGameState.called).toBe(true);
        });
    });

    describe('Error Handling', () => {
        test('should handle storage errors gracefully', async () => {
            mockStorageSystem.loadGameState = createMockFunction(Promise.reject(new Error('Storage error')));
            
            const newGameManager = new GameManager();
            
            expect(async () => {
                await newGameManager.initialize(
                    {},
                    {
                        ConfigManager: mockConfigManager,
                        StorageSystem: mockStorageSystem
                    },
                    null
                );
            }).not.toThrow();
        });

        test('should handle high score save errors', async () => {
            mockStorageSystem.saveHighScore = createMockFunction(Promise.reject(new Error('Save error')));
            
            await gameManager.startNewGame();
            gameManager.addScore(1000);
            
            expect(async () => {
                await gameManager.endGame();
            }).not.toThrow();
        });
    });

    describe('Time Management', () => {
        test('should track play time correctly', async () => {
            await gameManager.startNewGame();
            
            // Simulate some play time
            gameManager.gameState.gameStartTime = Date.now() - 10000; // 10 seconds ago
            
            const playTime = gameManager.getEffectivePlayTime();
            expect(playTime).toBeGreaterThan(9000);
            expect(playTime).toBeLessThan(11000);
        });

        test('should exclude paused time from play time', async () => {
            await gameManager.startNewGame();
            
            gameManager.gameState.gameStartTime = Date.now() - 10000; // 10 seconds ago
            gameManager.gameState.pausedTime = 5000; // 5 seconds paused
            
            const playTime = gameManager.getEffectivePlayTime();
            expect(playTime).toBeLessThan(6000); // Should be around 5 seconds
        });
    });
});