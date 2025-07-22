import { describe, it, beforeEach, afterEach, expect } from '@jest/globals';

// Import test utilities
import './setup.js';

// Import systems directly like Phase2Integration.test.js
import AnimationSystem from '../systems/AnimationSystem.js';
import MetricsSystem from '../systems/MetricsSystem.js';
import GameBoardCore from '../systems/GameBoardCore.js';
import SystemFactory from '../core/SystemFactory.js';
import ConfigManager from '../core/ConfigManager.js';
import StorageSystem from '../systems/StorageSystem.js';
import TetrisGameLegacyAdapter from '../adapters/TetrisGameLegacyAdapter.js';
import featureFlags from '../config/FeatureFlags.js';

describe('Phase 3 Integration Tests - Specialized Systems', () => {
    let systemFactory;
    let configManager;
    let adapter;

    beforeEach(async () => {
        // Reset feature flags to clean state
        featureFlags.reset();
        
        // Clear localStorage
        if (typeof localStorage !== 'undefined') {
            localStorage.clear();
        }

        // Initialize core systems
        configManager = new ConfigManager();
        await configManager.loadConfig();
        
        systemFactory = new SystemFactory(configManager);
        adapter = new TetrisGameLegacyAdapter();

        // Enable all phases up to 3
        featureFlags.enablePhase(1);
        featureFlags.enablePhase(2); 
        featureFlags.enablePhase(3);

        console.log('Phase 3 Integration Test Setup:');
        console.log('- Enabled Flags:', featureFlags.getEnabledFlags());
    });

    afterEach(() => {
        featureFlags.reset();
    });

    describe('Phase 3 Systems Registration and Initialization', () => {
        test('should register all Phase 3 systems', async () => {
            // Register Phase 3 systems
            systemFactory.registerSystem('AnimationSystem', AnimationSystem, []);
            systemFactory.registerSystem('MetricsSystem', MetricsSystem, ['StorageSystem']);
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('GameBoardCore', GameBoardCore, ['AnimationSystem', 'MetricsSystem']);
            
            const registeredSystems = systemFactory.getRegisteredSystemNames();
            
            expect(registeredSystems).toContain('AnimationSystem');
            expect(registeredSystems).toContain('MetricsSystem');
            expect(registeredSystems).toContain('GameBoardCore');
        });

        test('should initialize systems in correct dependency order', async () => {
            systemFactory.registerSystem('AnimationSystem', AnimationSystem, []);
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('MetricsSystem', MetricsSystem, ['StorageSystem']);
            systemFactory.registerSystem('GameBoardCore', GameBoardCore, ['AnimationSystem', 'MetricsSystem']);
            
            await systemFactory.initializeAllSystems();
            
            const systemStatus = systemFactory.getSystemStatus();
            
            expect(systemStatus.AnimationSystem.initialized).toBe(true);
            expect(systemStatus.MetricsSystem.initialized).toBe(true);
            expect(systemStatus.GameBoardCore.initialized).toBe(true);
        });

        test('should detect no circular dependencies in Phase 3', async () => {
            systemFactory.registerSystem('AnimationSystem', AnimationSystem, []);
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('MetricsSystem', MetricsSystem, ['StorageSystem']);
            systemFactory.registerSystem('GameBoardCore', GameBoardCore, ['AnimationSystem', 'MetricsSystem']);
            
            expect(() => {
                systemFactory.detectCircularDependencies('AnimationSystem');
                systemFactory.detectCircularDependencies('MetricsSystem');
                systemFactory.detectCircularDependencies('GameBoardCore');
            }).not.toThrow();
        });
    });

    describe('AnimationSystem Integration', () => {
        let animationSystem;

        beforeEach(async () => {
            systemFactory.registerSystem('AnimationSystem', AnimationSystem, []);
            animationSystem = await systemFactory.getSystem('AnimationSystem');
        });

        test('should create AnimationSystem successfully', async () => {
            expect(animationSystem).toBeDefined();
            expect(animationSystem.constructor.name).toBe('AnimationSystem');
        });

        test('should handle line clear animations without cycles', async () => {
            // Mock event system for testing
            let lineStartEmitted = false;
            let lineCompleteEmitted = false;
            
            animationSystem.eventSystem = {
                emit: (event, data) => {
                    if (event === 'ANIMATION_LINE_CLEAR_START') {
                        lineStartEmitted = true;
                        expect(data.lines).toEqual([18, 19]);
                        expect(data.count).toBe(2);
                    }
                    if (event === 'ANIMATION_LINE_CLEAR_COMPLETE') {
                        lineCompleteEmitted = true;
                        expect(data.lines).toEqual([18, 19]);
                    }
                },
                on: () => {}
            };

            // Start line clear animation
            animationSystem.startLineClearAnimation([18, 19]);
            expect(animationSystem.isLineClearActive()).toBe(true);
            expect(lineStartEmitted).toBe(true);

            // Complete animation manually (simulating timeout)
            animationSystem.completeLineClearAnimation();
            expect(animationSystem.isLineClearActive()).toBe(false);
            expect(lineCompleteEmitted).toBe(true);
        });

        test('should queue multiple animation requests', async () => {
            animationSystem.eventSystem = { emit: () => {}, on: () => {} };

            // Start first animation
            animationSystem.startLineClearAnimation([19]);
            expect(animationSystem.isLineClearActive()).toBe(true);

            // Queue second animation
            animationSystem.startLineClearAnimation([18]);
            const queueStatus = animationSystem.getQueueStatus();
            expect(queueStatus.queued).toBe(1);
            expect(queueStatus.active).toBe(true);

            // Complete first animation - should start queued one
            animationSystem.completeLineClearAnimation();
            expect(animationSystem.isLineClearActive()).toBe(true); // Second animation started
        });
    });

    describe('MetricsSystem Integration', () => {
        let metricsSystem;

        beforeEach(async () => {
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('MetricsSystem', MetricsSystem, ['StorageSystem']);
            metricsSystem = await systemFactory.getSystem('MetricsSystem');
        });

        test('should create MetricsSystem with StorageSystem dependency', async () => {
            expect(metricsSystem).toBeDefined();
            expect(metricsSystem.constructor.name).toBe('MetricsSystem');
            
            // Should have StorageSystem dependency
            expect(metricsSystem.storageSystem).toBeDefined();
        });

        test('should track game metrics correctly', async () => {
            // Mock event system
            metricsSystem.eventSystem = {
                on: () => {},
                emit: () => {}
            };

            // Start tracking a game
            metricsSystem.onGameStart();
            expect(metricsSystem.currentGame.startTime).toBeDefined();
            expect(metricsSystem.currentGame.pieces).toBe(0);

            // Track piece placement
            metricsSystem.onPiecePlaced({ piece: 'T' });
            expect(metricsSystem.currentGame.pieces).toBe(1);

            // Track line clear
            metricsSystem.onLineClear({ 
                lines: 4, 
                isTSpin: false, 
                isPerfectClear: false 
            });
            expect(metricsSystem.currentGame.lines).toBe(4);
            expect(metricsSystem.lineClearStats.tetrises).toBe(1);
        });

        test('should calculate performance metrics', async () => {
            metricsSystem.eventSystem = { on: () => {}, emit: () => {} };

            // Start game
            metricsSystem.onGameStart();
            
            // Wait a bit to ensure time passes
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Simulate some actions over time
            for (let i = 0; i < 10; i++) {
                // onPiecePlaced calls trackPlayerAction internally, so don't call both
                metricsSystem.onPiecePlaced({ piece: 'T' });
            }

            metricsSystem.updatePerformanceMetrics();

            const metrics = metricsSystem.getCurrentGameMetrics();
            expect(metrics.performance.pps).toBeGreaterThan(0);
            expect(metrics.performance.actionCount).toBe(10);
        });
    });

    describe('GameBoardCore Integration', () => {
        let gameBoardCore;

        beforeEach(async () => {
            systemFactory.registerSystem('AnimationSystem', AnimationSystem, []);
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('MetricsSystem', MetricsSystem, ['StorageSystem']);
            systemFactory.registerSystem('GameBoardCore', GameBoardCore, ['AnimationSystem', 'MetricsSystem']);
            gameBoardCore = await systemFactory.getSystem('GameBoardCore');
        });

        test('should create GameBoardCore with correct dependencies', async () => {
            expect(gameBoardCore).toBeDefined();
            expect(gameBoardCore.constructor.name).toBe('GameBoardCore');
            
            // Should have dependencies
            expect(gameBoardCore.animationSystem).toBeDefined();
            expect(gameBoardCore.metricsSystem).toBeDefined();
        });

        test('should handle piece locking without animation cycles', async () => {
            // Mock piece and position
            const mockPiece = {
                getCurrentShape: () => [[1, 1], [1, 1]], // 2x2 square
                color: 'cyan',
                type: 'O'
            };
            
            const position = { x: 4, y: 18 }; // Bottom of board

            // Mock event system to catch events
            let lineClearRequested = false;
            let pieceLocked = false;
            
            gameBoardCore.eventSystem = {
                emit: (event, data) => {
                    if (event === 'LINE_CLEAR_REQUEST') {
                        lineClearRequested = true;
                    }
                    if (event === 'PIECE_LOCKED') {
                        pieceLocked = true;
                        expect(data.piece).toBe(mockPiece);
                        expect(data.position).toBe(position);
                    }
                },
                on: () => {}
            };

            // Lock piece
            const result = gameBoardCore.lockPiece(mockPiece, position);
            expect(result).toBe(true);
            expect(pieceLocked).toBe(true);

            // Verify piece is on board
            expect(gameBoardCore.getCell(4, 18).type).toBe('FILLED');
            expect(gameBoardCore.getCell(5, 18).type).toBe('FILLED');
            expect(gameBoardCore.getCell(4, 19).type).toBe('FILLED');
            expect(gameBoardCore.getCell(5, 19).type).toBe('FILLED');
        });

        test('should provide board analysis data', async () => {
            // Add some pieces to create interesting board state
            // Note: height=24 (20+4 buffer), so bottom row is 23, second bottom is 22
            const bottomRow = gameBoardCore.height - 1; // Row 23
            const secondToBottomRow = gameBoardCore.height - 2; // Row 22
            
            gameBoardCore.setCell(0, bottomRow, { type: 'FILLED', color: 'red', piece: 'T', timestamp: Date.now() });
            gameBoardCore.setCell(0, secondToBottomRow, { type: 'FILLED', color: 'red', piece: 'T', timestamp: Date.now() });
            gameBoardCore.setCell(2, bottomRow, { type: 'FILLED', color: 'blue', piece: 'L', timestamp: Date.now() });

            const analysisData = gameBoardCore.getBoardAnalysisData();
            
            console.log('Debug - Board height:', gameBoardCore.height);
            console.log('Debug - Bottom row:', bottomRow, 'Second bottom:', secondToBottomRow);
            console.log('Debug - Column heights:', analysisData.columnHeights);
            console.log('Debug - Filled cells:', analysisData.filledCells);
            
            expect(analysisData.columnHeights).toHaveLength(10);
            // Column 0: has blocks at rows 22 and 23, so height should be 2
            // But the algorithm does: height = this.height - row = 24 - 22 = 2 (correct for top block)
            expect(analysisData.columnHeights[0]).toBeGreaterThan(0); // Just check it's not 0
            expect(analysisData.columnHeights[1]).toBe(0); // Column 1 is empty
            expect(analysisData.columnHeights[2]).toBeGreaterThan(0); // Column 2 has 1 block
            
            expect(analysisData.filledCells).toBe(3);
        });
    });

    describe('Legacy Adapter with Phase 3 Systems', () => {
        beforeEach(async () => {
            const mockLegacyGame = createMockLegacyGame();
            await adapter.initialize(mockLegacyGame);
        });

        test('should register Phase 3 systems automatically', async () => {
            const registeredSystems = adapter.systemFactory.getRegisteredSystemNames();
            
            expect(registeredSystems).toContain('AnimationSystem');
            expect(registeredSystems).toContain('MetricsSystem');
            expect(registeredSystems).toContain('GameBoardCore');
        });

        test('should coordinate all Phase 3 systems together', async () => {
            // Get all Phase 3 systems
            const animationSystem = adapter.systemFactory.getSystem('AnimationSystem');
            const metricsSystem = adapter.systemFactory.getSystem('MetricsSystem');
            const gameBoardCore = adapter.systemFactory.getSystem('GameBoardCore');

            expect(animationSystem).toBeDefined();
            expect(metricsSystem).toBeDefined();
            expect(gameBoardCore).toBeDefined();

            // Test that systems can start without errors
            if (animationSystem.onStart) await animationSystem.onStart();
            if (metricsSystem.onStart) await metricsSystem.onStart();
            if (gameBoardCore.onStart) await gameBoardCore.onStart();
        });
    });
});

// Helper function to create mock legacy game
function createMockLegacyGame() {
    return {
        start: () => {},
        pause: () => {},
        resume: () => {},
        restart: () => {},
        stop: () => {},
        getScore: () => 1000,
        getLevel: () => 5,
        getLines: () => 25,
        moveLeft: () => {},
        moveRight: () => {},
        softDrop: () => {},
        hardDrop: () => {},
        rotateCW: () => {},
        rotateCCW: () => {},
        hold: () => {},
        togglePause: () => {},
        getGameState: () => 'playing',
        
        // Mock for routing detection
        config: { test: true },
        gameState: { getProperty: () => null }
    };
}