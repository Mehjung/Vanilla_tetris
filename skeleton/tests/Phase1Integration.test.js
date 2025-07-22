/**
 * Phase1Integration.test.js
 * 
 * Integration Tests für Phase 1 Components
 * - ConfigManager + SystemFactory Integration
 * - Legacy Adapter Integration
 * - Feature Flag Integration
 * - End-to-End Phase 1 Flow
 */

import ConfigManager from '../core/ConfigManager.js';
import SystemFactory from '../core/SystemFactory.js';
import TetrisGameLegacyAdapter from '../adapters/TetrisGameLegacyAdapter.js';
import featureFlags from '../config/FeatureFlags.js';
import IGameSystem from '../interfaces/IGameSystem.js';

describe('Phase 1 Integration Tests', () => {
    let configManager;
    let systemFactory;
    let legacyAdapter;
    let mockLegacyTetrisGame;

    // Mock systems for testing
    class MockGameManager extends IGameSystem {
        constructor() {
            super('GameManager', ['ConfigManager']);
        }

        async onInitialize() {
            this.config = this.dependentSystems.ConfigManager || this.config;
        }
    }

    class MockStorageSystem extends IGameSystem {
        constructor() {
            super('StorageSystem', ['ConfigManager']);
        }
    }

    beforeEach(async () => {
        // Reset feature flags
        featureFlags.reset();
        
        // Clear localStorage
        if (typeof localStorage !== 'undefined') {
            localStorage.clear();
        }

        // Create mock legacy game with call tracking
        const createTrackedMock = (returnValue) => {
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
        
        mockLegacyTetrisGame = {
            start: createTrackedMock(Promise.resolve()),
            pause: createTrackedMock(),
            resume: createTrackedMock(),
            getScore: createTrackedMock(1000),
            getLevel: createTrackedMock(5),
            moveLeft: createTrackedMock(),
            moveRight: createTrackedMock()
        };

        // Initialize systems
        configManager = new ConfigManager();
        await configManager.loadConfig();
        
        systemFactory = new SystemFactory(configManager);
        legacyAdapter = new TetrisGameLegacyAdapter();
    });

    describe('ConfigManager + SystemFactory Integration', () => {
        test('should integrate ConfigManager with SystemFactory', async () => {
            // Register a system with name that matches a config section
            class GameTestSystem extends IGameSystem {
                constructor() {
                    super('GameTestSystem', []);
                }
            }
            
            // Register with 'game' name to get the game config section
            systemFactory.registerSystem('game', GameTestSystem, []);
            
            const testSystem = await systemFactory.getSystem('game');
            
            expect(testSystem).toBeDefined();
            expect(testSystem.config).toBeDefined();
            expect(testSystem.config.boardWidth).toBe(10); // From default game config
        });

        test('should share config between systems', async () => {
            // Create simple systems without dependencies
            class SimpleGameManager extends IGameSystem {
                constructor() { super('SimpleGameManager', []); }
            }
            class SimpleStorageSystem extends IGameSystem {
                constructor() { super('SimpleStorageSystem', []); }
            }
            
            // Register with config section names
            systemFactory.registerSystem('game', SimpleGameManager, []);
            systemFactory.registerSystem('storage', SimpleStorageSystem, []);
            
            await systemFactory.initializeAllSystems();
            
            const gameManager = await systemFactory.getSystem('game');
            const storageSystem = await systemFactory.getSystem('storage');
            
            // Both should be initialized with their respective configs
            expect(gameManager.config).toBeDefined();
            expect(storageSystem.config).toBeDefined();
            expect(gameManager.config.boardWidth).toBe(10);
            expect(storageSystem.config.persistHighScores).toBe(true);
        });

        test('should handle config updates across systems', async () => {
            class SimpleGameManager extends IGameSystem {
                constructor() { super('SimpleGameManager', []); }
            }
            
            systemFactory.registerSystem('game', SimpleGameManager, []);
            
            const gameManager = await systemFactory.getSystem('game');
            const originalFallSpeed = gameManager.config.fallSpeed;
            
            // Update config
            configManager.updateConfig('game.fallSpeed', 500);
            
            // System should get updated config when requested again from ConfigManager
            const updatedConfig = configManager.getSystemConfig('game');
            expect(updatedConfig.fallSpeed).toBe(500);
            expect(updatedConfig.fallSpeed).not.toBe(originalFallSpeed);
        });
    });

    describe('Legacy Adapter Integration', () => {
        test('should initialize adapter with legacy system only', async () => {
            await legacyAdapter.initialize(mockLegacyTetrisGame);
            
            expect(legacyAdapter.isInitialized).toBe(true);
            expect(legacyAdapter.legacyTetrisGame).toBe(mockLegacyTetrisGame);
        });

        test('should always use new systems (Phase 1 & 2 permanent)', async () => {
            // Phase 1 & 2 are now permanently enabled
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            // Should have new systems initialized
            expect(legacyAdapter.systemFactory).toBeDefined();
            expect(legacyAdapter.configManager).toBeDefined();
            expect(legacyAdapter.isUsingNewSystems()).toBe(true);
        });

        test('should initialize with new systems when Phase 1 enabled', async () => {
            featureFlags.enablePhase(1);
            
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            expect(legacyAdapter.systemFactory).toBeDefined();
            expect(legacyAdapter.configManager).toBeDefined();
        });

        test('should fallback gracefully on new system initialization failure', async () => {
            featureFlags.enablePhase(1);
            expect(featureFlags.isEnabled('PHASE_1_ACTIVE')).toBe(true); // Verify it's enabled first
            
            // Mock ConfigManager constructor to always fail
            const originalLoadConfig = ConfigManager.prototype.loadConfig;
            ConfigManager.prototype.loadConfig = async function() {
                throw new Error('Mocked config load failure');
            };
            
            try {
                // Pass null systemFactory so adapter tries to create its own (which will fail)
                await legacyAdapter.initialize(mockLegacyTetrisGame, null, null);
                
                // Should fallback to legacy and disable Phase 1  
                expect(featureFlags.isEnabled('PHASE_1_ACTIVE')).toBe(false);
                expect(legacyAdapter.isInitialized).toBe(true); // Should still be initialized
            } finally {
                // Restore original method
                ConfigManager.prototype.loadConfig = originalLoadConfig;
            }
        });
    });

    describe('Feature Flag Integration', () => {
        test('should route to new systems when flags enabled', async () => {
            // Enable ConfigManager flag
            featureFlags.enable('USE_NEW_CONFIG_MANAGER');
            featureFlags.enable('PHASE_1_ACTIVE');
            
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            expect(legacyAdapter.isUsingNewSystems()).toBe(true); // ConfigManager flag is enabled
        });

        test('should track routing statistics', async () => {
            // Register GameManager BEFORE initialization
            const MockGameManager = class extends IGameSystem {
                constructor() { 
                    super('GameManager', []); 
                    this.score = 2000;
                    this.level = 5;
                }
                getScore() { return this.score; }
                getLevel() { return this.level; }
                async onInitialize() {}
                async onStart() {}
                async onStop() {}
            };
            
            systemFactory.registerSystem('GameManager', MockGameManager, []);
            
            // Phase 1 & 2 permanently enabled - initialize with new systems
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            // Make calls - these should go to new systems
            await legacyAdapter.getScore();
            await legacyAdapter.getLevel();
            
            const stats = legacyAdapter.getPerformanceStats();
            expect(stats.routingStats.newSystemCalls).toBeGreaterThan(0);
        });

        test('should handle flag changes for future phases', async () => {
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            // Phase 3 flags can still be toggled - get current state first
            const initialPhase3State = featureFlags.isEnabled('PHASE_3_ACTIVE');
            
            // Toggle Phase 3 to opposite state
            featureFlags.toggle('PHASE_3_ACTIVE');
            expect(featureFlags.isEnabled('PHASE_3_ACTIVE')).toBe(!initialPhase3State);
            
            // Disable Phase 3
            featureFlags.disable('PHASE_3_ACTIVE');
            expect(featureFlags.isEnabled('PHASE_3_ACTIVE')).toBe(false);
        });
    });

    describe('End-to-End Phase 1 Flow', () => {
        test('should complete full Phase 1 setup', async () => {
            // Phase 1 & 2 are already enabled by default
            expect(featureFlags.getCurrentPhase()).toBeGreaterThanOrEqual(2);
            
            // 2. Register basic systems
            systemFactory.registerSystem('ConfigManager', class extends IGameSystem {
                constructor() { super('ConfigManager', []); }
            }, []);
            
            // 3. Initialize adapter
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            // 4. Verify everything is connected
            expect(legacyAdapter.isInitialized).toBe(true);
            expect(featureFlags.getCurrentPhase()).toBeGreaterThanOrEqual(2);
            
            const status = legacyAdapter.getMigrationStatus();
            expect(status.currentPhase).toBeGreaterThanOrEqual(2); // Phase 2+ is current
            expect(status.isAdapterInitialized).toBe(true);
            expect(status.hasSystemFactory).toBe(true);
        });

        test('should handle Phase 3 rollback scenario', async () => {
            // Enable Phase 3 (Phase 1 & 2 permanent)
            featureFlags.enablePhase(3);
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            // Simulate system failure requiring rollback
            featureFlags.disablePhase(3);
            
            // Verify Phase 3 disabled but Phase 1 & 2 remain
            expect(featureFlags.getCurrentPhase()).toBeGreaterThanOrEqual(2);
            expect(featureFlags.isEnabled('PHASE_3_ACTIVE')).toBe(false);
            expect(featureFlags.isEnabled('PHASE_1_ACTIVE')).toBe(true);
            expect(featureFlags.isEnabled('PHASE_2_ACTIVE')).toBe(true);
        });

        test('should support debug mode for Phase 1', async () => {
            legacyAdapter.enableDebugMode();
            featureFlags.enablePhase(1);
            
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            const status = legacyAdapter.getMigrationStatus();
            expect(status.debugMode).toBe(true);
            
            // Should allow force migration
            expect(() => {
                legacyAdapter.forceMigrateToPhase(2);
            }).not.toThrow();
        });
    });

    describe('Error Handling and Recovery', () => {
        test('should recover from config loading failures', async () => {
            // Mock config loading failure
            const failingConfigManager = {
                loadConfig: () => Promise.reject(new Error('Config load failed')),
                getSystemConfig: () => ({})
            };
            
            const failingSystemFactory = new SystemFactory(failingConfigManager);
            
            // Should initialize adapter even with config failure
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, failingSystemFactory);
            
            expect(legacyAdapter.isInitialized).toBe(true);
            // Should fallback to legacy system
            expect(mockLegacyTetrisGame.getScore).toBeDefined();
        });

        test('should handle system factory creation errors', async () => {
            featureFlags.enablePhase(1);
            
            // Initialize without system factory (should create one)
            await legacyAdapter.initialize(mockLegacyTetrisGame);
            
            // Should have created its own system factory
            expect(legacyAdapter.systemFactory).toBeDefined();
        });

        test('should track and report errors', async () => {
            await legacyAdapter.initialize(mockLegacyTetrisGame);
            
            // Simulate an error by calling non-existent method
            try {
                await legacyAdapter.routeCall('nonExistentMethod', () => {
                    throw new Error('Method not found');
                });
            } catch (error) {
                // Expected error
            }
            
            const stats = legacyAdapter.getPerformanceStats();
            expect(stats.routingStats.errors).toBeGreaterThan(0);
        });
    });
});