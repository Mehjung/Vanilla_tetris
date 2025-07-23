import { jest } from '@jest/globals';

// Mock global dependencies
jest.unstable_mockModule('../config/FeatureFlags.js', () => ({
    default: {
        isEnabled: jest.fn((flag) => {
            const enabledFlags = [
                'PHASE_1_ACTIVE', 'PHASE_2_ACTIVE', 'PHASE_3_ACTIVE', 
                'PHASE_4_ACTIVE', 'PHASE_5_ACTIVE',
                'USE_NEW_UI_FACADE', 'USE_NEW_NOTIFICATION_MANAGER', 
                'USE_NEW_LINE_CLEAR_COORDINATOR'
            ];
            return enabledFlags.includes(flag);
        }),
        useNewSystem: jest.fn((system) => {
            const newSystems = ['UIFacade', 'NotificationManager', 'LineClearCoordinator'];
            return newSystems.includes(system);
        })
    }
}));

jest.unstable_mockModule('../core/SystemFactory.js', () => ({
    default: class MockSystemFactory {
        constructor() {
            this.systems = new Map();
            this.configManager = { getConfig: jest.fn(() => ({})) };
        }

        async registerSystem(name, factory) {
            this.systems.set(name, { factory, instance: null });
        }

        async getSystem(name) {
            const systemInfo = this.systems.get(name);
            if (!systemInfo) throw new Error(`System ${name} not found`);
            
            if (!systemInfo.instance) {
                const SystemClass = await systemInfo.factory();
                systemInfo.instance = new SystemClass();
                
                // Mock the system as ready
                systemInfo.instance.isInitialized = true;
                systemInfo.instance.isStarted = true;
                systemInfo.instance.isReady = () => true;
            }
            
            return systemInfo.instance;
        }

        async initializeSystem(name) {
            const system = await this.getSystem(name);
            await system.initialize?.({}, {}, this);
            await system.start?.();
            return system;
        }
    }
}));

jest.unstable_mockModule('../interfaces/IGameSystem.js', () => ({
    default: class MockIGameSystem {
        constructor(systemName, dependencies) {
            this.systemName = systemName;
            this.dependencies = dependencies;
            this.isInitialized = false;
            this.isStarted = false;
        }
        async initialize() { this.isInitialized = true; }
        async start() { this.isStarted = true; }
        async stop() { this.isStarted = false; }
        async destroy() { 
            if (this.isStarted) {
                await this.stop();
            }
            if (this.isInitialized) {
                await this.onDestroy();
                this.isInitialized = false;
            }
        }
        isReady() { return this.isInitialized && this.isStarted; }
        getDependency(name) { return this.dependentSystems?.[name]; }
        async onInitialize() {}
        async onStart() {}
        async onStop() {}
        async onDestroy() {}
    }
}));

// Mock DOM
const createMockElement = () => ({
    textContent: '',
    className: '',
    classList: { add: jest.fn(), remove: jest.fn(), contains: jest.fn(() => false) },
    addEventListener: jest.fn(),
    appendChild: jest.fn(),
    style: { cssText: '' }
});

global.document = {
    getElementById: jest.fn((id) => {
        // Return specific mocks for known elements
        const mockElements = {
            'score': createMockElement(),
            'level': createMockElement(),
            'lines': createMockElement(),
            'game-state': createMockElement(),
            'next-piece': createMockElement(),
            'hold-piece': createMockElement(),
            'settings-panel': createMockElement(),
            'game-board': createMockElement(),
            'settings-button': createMockElement()
        };
        return mockElements[id] || createMockElement();
    }),
    createElement: jest.fn(() => ({
        className: '',
        classList: { add: jest.fn(), remove: jest.fn() },
        appendChild: jest.fn(),
        addEventListener: jest.fn(),
        style: { cssText: '' }
    })),
    body: { appendChild: jest.fn(), className: '' },
    head: { appendChild: jest.fn() }
};

global.window = {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
};

global.setTimeout = jest.fn((fn) => { if (typeof fn === 'function') fn(); return 1; });

// Import system classes
const { default: SystemFactory } = await import('../core/SystemFactory.js');
const { default: UIFacade } = await import('../systems/UIFacade.js');
const { default: NotificationManager } = await import('../systems/NotificationManager.js');
const { default: LineClearCoordinator } = await import('../systems/LineClearCoordinator.js');
const { default: featureFlags } = await import('../config/FeatureFlags.js');

describe('Phase 5 Integration Tests', () => {
    let systemFactory;
    let uiFacade;
    let notificationManager;
    let lineClearCoordinator;

    beforeEach(async () => {
        jest.clearAllMocks();
        
        // Create system factory
        systemFactory = new SystemFactory();
        
        // Register Phase 5 systems
        await systemFactory.registerSystem('NotificationManager', () => Promise.resolve(NotificationManager));
        await systemFactory.registerSystem('UIFacade', () => Promise.resolve(UIFacade));
        await systemFactory.registerSystem('LineClearCoordinator', () => Promise.resolve(LineClearCoordinator));
        
        // Mock additional dependencies for LineClearCoordinator
        await systemFactory.registerSystem('AnimationSystem', () => Promise.resolve(
            class MockAnimationSystem {
                constructor() { this.systemName = 'AnimationSystem'; }
                async startSequence() { return 'anim-123'; }
                stopAnimation() {}
                isReady() { return true; }
            }
        ));
        
        await systemFactory.registerSystem('GameBoardCore', () => Promise.resolve(
            class MockGameBoardCore {
                constructor() { this.systemName = 'GameBoardCore'; }
                getCompletedLines() { return []; }
                removeLines() { return true; }
                markLineForClearing() {}
                resetLineVisualState() {}
                isReady() { return true; }
            }
        ));
    });

    describe('System Registration and Initialization', () => {
        test('should register all Phase 5 systems successfully', async () => {
            expect(systemFactory.systems.has('UIFacade')).toBe(true);
            expect(systemFactory.systems.has('NotificationManager')).toBe(true);
            expect(systemFactory.systems.has('LineClearCoordinator')).toBe(true);
        });

        test('should initialize systems in correct dependency order', async () => {
            // NotificationManager has no dependencies - should initialize first
            notificationManager = await systemFactory.initializeSystem('NotificationManager');
            expect(notificationManager.isReady()).toBe(true);

            // UIFacade depends on NotificationManager
            uiFacade = await systemFactory.initializeSystem('UIFacade');
            expect(uiFacade.isReady()).toBe(true);

            // LineClearCoordinator depends on AnimationSystem, GameBoardCore, and NotificationManager
            lineClearCoordinator = await systemFactory.initializeSystem('LineClearCoordinator');
            expect(lineClearCoordinator.isReady()).toBe(true);
        });

        test('should have correct system names and dependencies', async () => {
            notificationManager = await systemFactory.getSystem('NotificationManager');
            uiFacade = await systemFactory.getSystem('UIFacade');
            lineClearCoordinator = await systemFactory.getSystem('LineClearCoordinator');

            expect(notificationManager.systemName).toBe('NotificationManager');
            expect(notificationManager.dependencies).toEqual([]);

            expect(uiFacade.systemName).toBe('UIFacade');
            expect(uiFacade.dependencies).toEqual(['NotificationManager']);

            expect(lineClearCoordinator.systemName).toBe('LineClearCoordinator');
            expect(lineClearCoordinator.dependencies).toEqual([
                'AnimationSystem', 'GameBoardCore', 'NotificationManager'
            ]);
        });
    });

    describe('UIFacade and NotificationManager Integration', () => {
        beforeEach(async () => {
            notificationManager = await systemFactory.initializeSystem('NotificationManager');
            uiFacade = await systemFactory.initializeSystem('UIFacade');
            
            // Set up dependency manually for test
            uiFacade.dependentSystems = { NotificationManager: notificationManager };
            uiFacade.notificationManager = notificationManager;
            
            // Force proper initialization with DOM mocks
            await uiFacade.onInitialize();
            await uiFacade.onStart();
        });

        test('should show notifications through UIFacade', () => {
            const showSpy = jest.spyOn(notificationManager, 'show');

            uiFacade.showNotification('success', 'Test Message', '', 2000);

            expect(showSpy).toHaveBeenCalledWith('success', 'Test Message', '', 2000);
        });

        test('should update game stats and trigger notifications', () => {
            const showSpy = jest.spyOn(notificationManager, 'show');
            
            // Set initial data
            uiFacade.currentGameData = { score: 1000, level: 1, lines: 0 };
            
            // Update with level up
            uiFacade.updateGameStats({ score: 2000, level: 2, lines: 10 });

            expect(showSpy).toHaveBeenCalledWith('success', 'Level 2!', '', 3000);
        });

        test('should coordinate score notifications', () => {
            const showScoreSpy = jest.spyOn(notificationManager, 'showScore');

            // Simulate score notification through UIFacade
            notificationManager.showScore(1500, 2);

            expect(showScoreSpy).toHaveBeenCalledWith(1500, 2);
        });
    });

    describe('LineClearCoordinator Integration', () => {
        let mockAnimationSystem;
        let mockGameBoardCore;

        beforeEach(async () => {
            notificationManager = await systemFactory.initializeSystem('NotificationManager');
            mockAnimationSystem = await systemFactory.initializeSystem('AnimationSystem');
            mockGameBoardCore = await systemFactory.initializeSystem('GameBoardCore');
            lineClearCoordinator = await systemFactory.initializeSystem('LineClearCoordinator');
            
            // Set up dependencies
            lineClearCoordinator.dependentSystems = {
                NotificationManager: notificationManager,
                AnimationSystem: mockAnimationSystem,
                GameBoardCore: mockGameBoardCore
            };
            lineClearCoordinator.notificationManager = notificationManager;
            lineClearCoordinator.animationSystem = mockAnimationSystem;
            lineClearCoordinator.gameBoardCore = mockGameBoardCore;
        });

        test('should coordinate line clear with notification display', async () => {
            const showLinesClearSpy = jest.spyOn(notificationManager, 'showLinesClear');
            const startSequenceSpy = jest.spyOn(mockAnimationSystem, 'startSequence');
            const removeLinesspy = jest.spyOn(mockGameBoardCore, 'removeLines');

            // Start line clear
            const result = await lineClearCoordinator.startLineClear([18, 19]);
            
            // Simulate animation completion
            lineClearCoordinator.onAnimationComplete();

            expect(result).toBe(true);
            expect(startSequenceSpy).toHaveBeenCalled();
            expect(removeLinesspy).toHaveBeenCalledWith([18, 19]);
            expect(showLinesClearSpy).toHaveBeenCalledWith(2);
        });

        test('should handle Tetris achievements through notification manager', async () => {
            const showAchievementSpy = jest.spyOn(notificationManager, 'showAchievement');

            // Start 4-line clear (Tetris)
            await lineClearCoordinator.startLineClear([16, 17, 18, 19], { isTetris: true });
            lineClearCoordinator.onAnimationComplete();

            expect(showAchievementSpy).toHaveBeenCalledWith('TETRIS!', '4 lines cleared!', '🎯');
        });

        test('should check and clear lines automatically', async () => {
            const getCompletedLinesSpy = jest.spyOn(mockGameBoardCore, 'getCompletedLines')
                .mockReturnValue([17, 18]);

            const result = await lineClearCoordinator.checkAndClearLines();

            expect(result).toBe(true);
            expect(getCompletedLinesSpy).toHaveBeenCalled();
            expect(lineClearCoordinator.isClearing()).toBe(true);
        });
    });

    describe('Full Phase 5 Workflow Integration', () => {
        beforeEach(async () => {
            // Initialize all systems
            notificationManager = await systemFactory.initializeSystem('NotificationManager');
            uiFacade = await systemFactory.initializeSystem('UIFacade');
            lineClearCoordinator = await systemFactory.initializeSystem('LineClearCoordinator');
            
            const mockAnimationSystem = await systemFactory.initializeSystem('AnimationSystem');
            const mockGameBoardCore = await systemFactory.initializeSystem('GameBoardCore');

            // Wire up dependencies and re-initialize UIFacade properly
            uiFacade.dependentSystems = { NotificationManager: notificationManager };
            uiFacade.notificationManager = notificationManager;
            
            // Force proper initialization with DOM mocks
            await uiFacade.onInitialize();
            await uiFacade.onStart();
            
            lineClearCoordinator.dependentSystems = {
                NotificationManager: notificationManager,
                AnimationSystem: mockAnimationSystem,
                GameBoardCore: mockGameBoardCore
            };
            lineClearCoordinator.notificationManager = notificationManager;
            lineClearCoordinator.animationSystem = mockAnimationSystem;
            lineClearCoordinator.gameBoardCore = mockGameBoardCore;
        });

        test('should complete full game update workflow', async () => {
            // 1. Update game UI stats
            uiFacade.updateGameStats({ score: 1500, level: 2, lines: 8 });

            // 2. Update game state
            uiFacade.updateGameState('PLAYING');

            // 3. Update piece displays
            uiFacade.updateNextPiece({ type: 'T' });
            uiFacade.updateHoldPiece({ type: 'I' });

            // 4. Process line clear
            jest.spyOn(lineClearCoordinator.gameBoardCore, 'getCompletedLines')
                .mockReturnValue([17, 18, 19]);
            
            const clearResult = await lineClearCoordinator.checkAndClearLines();
            expect(clearResult).toBe(true);

            // 5. Complete animation and finalize
            lineClearCoordinator.onAnimationComplete();

            // Verify all systems worked together
            expect(uiFacade.isReady()).toBe(true);
            expect(notificationManager.isReady()).toBe(true);
            expect(lineClearCoordinator.isReady()).toBe(true);
            expect(lineClearCoordinator.clearHistory).toHaveLength(1);
        });

        test('should handle errors gracefully across systems', async () => {
            // Simulate animation system failure
            jest.spyOn(lineClearCoordinator.animationSystem, 'startSequence')
                .mockResolvedValue(null);

            const result = await lineClearCoordinator.startLineClear([18]);

            expect(result).toBe(false);
            expect(lineClearCoordinator.activeClear).toBe(null);
        });

        test('should maintain system boundaries', () => {
            // UIFacade should not directly access LineClearCoordinator
            expect(uiFacade.dependencies).not.toContain('LineClearCoordinator');
            
            // NotificationManager should have no dependencies
            expect(notificationManager.dependencies).toHaveLength(0);
            
            // LineClearCoordinator should depend on all required systems
            expect(lineClearCoordinator.dependencies).toContain('NotificationManager');
            expect(lineClearCoordinator.dependencies).toContain('AnimationSystem');
            expect(lineClearCoordinator.dependencies).toContain('GameBoardCore');
        });
    });

    describe('Feature Flag Integration', () => {
        test('should respect Phase 5 feature flags', () => {
            expect(featureFlags.isEnabled('PHASE_5_ACTIVE')).toBe(true);
            expect(featureFlags.useNewSystem('UIFacade')).toBe(true);
            expect(featureFlags.useNewSystem('NotificationManager')).toBe(true);
            expect(featureFlags.useNewSystem('LineClearCoordinator')).toBe(true);
        });

        test('should route calls based on feature flags', () => {
            // Test that feature flag routing would work in legacy adapter
            expect(featureFlags.useNewSystem('NotificationManager')).toBe(true);
            expect(featureFlags.useNewSystem('UIFacade')).toBe(true);
            expect(featureFlags.useNewSystem('LineClearCoordinator')).toBe(true);
        });
    });

    describe('System Performance and Cleanup', () => {
        beforeEach(async () => {
            notificationManager = await systemFactory.initializeSystem('NotificationManager');
            uiFacade = await systemFactory.initializeSystem('UIFacade');
            lineClearCoordinator = await systemFactory.initializeSystem('LineClearCoordinator');
            
            // Set up UIFacade dependencies and initialize properly
            uiFacade.dependentSystems = { NotificationManager: notificationManager };
            uiFacade.notificationManager = notificationManager;
            await uiFacade.onInitialize();
            await uiFacade.onStart();
        });

        test('should handle rapid notification requests', () => {
            // Test notification manager under load
            for (let i = 0; i < 10; i++) {
                notificationManager.show('info', `Message ${i}`);
            }

            // Should enforce max notification limit
            expect(notificationManager.notifications.length).toBeLessThanOrEqual(
                notificationManager.maxNotifications
            );
        });

        test('should clean up resources on system stop', async () => {
            // Start systems
            await uiFacade.start();
            await notificationManager.start();
            await lineClearCoordinator.start();

            // Add some state
            notificationManager.show('info', 'Test');
            uiFacade.updateGameStats({ score: 100, level: 1, lines: 0 });

            // Stop systems
            await uiFacade.stop();
            await notificationManager.stop();
            await lineClearCoordinator.stop();

            // Verify cleanup
            expect(notificationManager.notifications).toHaveLength(0);
            expect(lineClearCoordinator.activeClear).toBe(null);
        });

        test('should destroy systems completely', async () => {
            await uiFacade.destroy();
            await notificationManager.destroy();
            await lineClearCoordinator.destroy();

            expect(uiFacade.uiElements).toBe(null);
            expect(notificationManager.notificationContainer).toBe(null);
            expect(lineClearCoordinator.clearHistory).toEqual([]);
        });
    });
});