/**
 * SystemFactory.test.js
 * 
 * Tests für SystemFactory
 * - System Registration
 * - Dependency Resolution
 * - Circular Dependency Detection
 * - Lifecycle Management
 */

import SystemFactory from '../core/SystemFactory.js';
import ConfigManager from '../core/ConfigManager.js';
import IGameSystem from '../interfaces/IGameSystem.js';

describe('SystemFactory', () => {
    let systemFactory;
    let configManager;

    // Mock System Classes for testing
    class MockSystemA extends IGameSystem {
        constructor() {
            super('MockSystemA', []);
        }
    }

    class MockSystemB extends IGameSystem {
        constructor() {
            super('MockSystemB', ['MockSystemA']);
        }
    }

    class MockSystemC extends IGameSystem {
        constructor() {
            super('MockSystemC', ['MockSystemB']);
        }
    }

    // Circular dependency test systems
    class MockCircularA extends IGameSystem {
        constructor() {
            super('MockCircularA', ['MockCircularB']);
        }
    }

    class MockCircularB extends IGameSystem {
        constructor() {
            super('MockCircularB', ['MockCircularA']);
        }
    }

    beforeEach(async () => {
        configManager = new ConfigManager();
        await configManager.loadConfig();
        systemFactory = new SystemFactory(configManager);
    });

    describe('System Registration', () => {
        test('should register system successfully', () => {
            systemFactory.registerSystem('TestSystem', MockSystemA);
            
            expect(systemFactory.isSystemRegistered('TestSystem')).toBe(true);
            expect(systemFactory.getRegisteredSystemNames()).toContain('TestSystem');
        });

        test('should prevent duplicate registration', () => {
            systemFactory.registerSystem('TestSystem', MockSystemA);
            
            expect(() => {
                systemFactory.registerSystem('TestSystem', MockSystemB);
            }).toThrow("System 'TestSystem' is already registered");
        });

        test('should validate SystemClass', () => {
            expect(() => {
                systemFactory.registerSystem('InvalidSystem', 'not-a-class');
            }).toThrow("SystemClass for 'InvalidSystem' must be a constructor function");
        });

        test('should store dependencies correctly', () => {
            systemFactory.registerSystem('MockSystemA', MockSystemA, []);
            systemFactory.registerSystem('MockSystemB', MockSystemB, ['MockSystemA']);
            
            const status = systemFactory.getSystemStatus();
            expect(status.MockSystemB.dependencies).toEqual(['MockSystemA']);
        });
    });

    describe('System Creation', () => {
        beforeEach(() => {
            systemFactory.registerSystem('MockSystemA', MockSystemA, []);
            systemFactory.registerSystem('MockSystemB', MockSystemB, ['MockSystemA']);
        });

        test('should create system instance', async () => {
            const systemA = await systemFactory.getSystem('MockSystemA');
            
            expect(systemA).toBeInstanceOf(MockSystemA);
            expect(systemA.isInitialized).toBe(true);
        });

        test('should return same instance on subsequent calls', async () => {
            const system1 = await systemFactory.getSystem('MockSystemA');
            const system2 = await systemFactory.getSystem('MockSystemA');
            
            expect(system1).toBe(system2);
        });

        test('should resolve dependencies', async () => {
            const systemB = await systemFactory.getSystem('MockSystemB');
            
            expect(systemB.dependentSystems.MockSystemA).toBeInstanceOf(MockSystemA);
        });

        test('should throw error for unregistered system', async () => {
            await expect(systemFactory.getSystem('UnknownSystem'))
                .rejects.toThrow("System 'UnknownSystem' is not registered");
        });
    });

    describe('Dependency Resolution', () => {
        beforeEach(() => {
            systemFactory.registerSystem('MockSystemA', MockSystemA, []);
            systemFactory.registerSystem('MockSystemB', MockSystemB, ['MockSystemA']);
            systemFactory.registerSystem('MockSystemC', MockSystemC, ['MockSystemB']);
        });

        test('should resolve dependency chain', async () => {
            const systemC = await systemFactory.getSystem('MockSystemC');
            
            expect(systemC.dependentSystems.MockSystemB).toBeInstanceOf(MockSystemB);
            expect(systemC.dependentSystems.MockSystemB.dependentSystems.MockSystemA)
                .toBeInstanceOf(MockSystemA);
        });

        test('should calculate correct initialization order', () => {
            const order = systemFactory.getInitializationOrder();
            
            expect(order.indexOf('MockSystemA')).toBeLessThan(order.indexOf('MockSystemB'));
            expect(order.indexOf('MockSystemB')).toBeLessThan(order.indexOf('MockSystemC'));
        });
    });

    describe('Circular Dependency Detection', () => {
        test('should detect circular dependencies', () => {
            systemFactory.registerSystem('MockCircularA', MockCircularA, ['MockCircularB']);
            systemFactory.registerSystem('MockCircularB', MockCircularB, ['MockCircularA']);
            
            expect(() => {
                systemFactory.detectCircularDependencies('MockCircularA');
            }).toThrow('Circular dependency detected');
        });

        test('should prevent creating systems with circular deps', async () => {
            systemFactory.registerSystem('MockCircularA', MockCircularA, ['MockCircularB']);
            systemFactory.registerSystem('MockCircularB', MockCircularB, ['MockCircularA']);
            
            await expect(systemFactory.getSystem('MockCircularA'))
                .rejects.toThrow('Circular dependency detected');
        });
    });

    describe('Lifecycle Management', () => {
        class MockLifecycleSystem extends IGameSystem {
            constructor() {
                super('MockLifecycleSystem', []);
                this.startCalled = false;
                this.stopCalled = false;
                this.destroyCalled = false;
            }

            async onStart() {
                this.startCalled = true;
            }

            async onStop() {
                this.stopCalled = true;
            }

            async onDestroy() {
                this.destroyCalled = true;
            }
        }

        beforeEach(() => {
            systemFactory.registerSystem('MockLifecycleSystem', MockLifecycleSystem, []);
        });

        test('should initialize all systems', async () => {
            await systemFactory.initializeAllSystems();
            
            const status = systemFactory.getSystemStatus();
            expect(status.MockLifecycleSystem.initialized).toBe(true);
        });

        test('should start all systems', async () => {
            await systemFactory.initializeAllSystems();
            await systemFactory.startAllSystems();
            
            const system = await systemFactory.getSystem('MockLifecycleSystem');
            expect(system.startCalled).toBe(true);
            
            const status = systemFactory.getSystemStatus();
            expect(status.MockLifecycleSystem.started).toBe(true);
        });

        test('should stop all systems', async () => {
            await systemFactory.initializeAllSystems();
            await systemFactory.startAllSystems();
            await systemFactory.stopAllSystems();
            
            const system = await systemFactory.getSystem('MockLifecycleSystem');
            expect(system.stopCalled).toBe(true);
            
            const status = systemFactory.getSystemStatus();
            expect(status.MockLifecycleSystem.started).toBe(false);
        });

        test('should shutdown all systems', async () => {
            // Create and start system first
            await systemFactory.initializeAllSystems();
            await systemFactory.startAllSystems();
            
            // Get system reference before shutdown
            const system = await systemFactory.getSystem('MockLifecycleSystem');
            
            // Now shutdown
            await systemFactory.shutdownSystems();
            
            // Check that destroy was called
            expect(system.destroyCalled).toBe(true);
            
            const status = systemFactory.getSystemStatus();
            expect(status.MockLifecycleSystem.initialized).toBe(false);
        });

        test('should prevent system creation during shutdown', async () => {
            systemFactory.isShuttingDown = true;
            
            await expect(systemFactory.getSystem('MockLifecycleSystem'))
                .rejects.toThrow('SystemFactory is shutting down');
        });
    });

    describe('Error Handling', () => {
        class FailingSystem extends IGameSystem {
            constructor() {
                super('FailingSystem', []);
            }

            async onInitialize() {
                throw new Error('Initialization failed');
            }
        }

        test('should handle system initialization failure', async () => {
            systemFactory.registerSystem('FailingSystem', FailingSystem, []);
            
            await expect(systemFactory.getSystem('FailingSystem'))
                .rejects.toThrow('System creation failed');
            
            const status = systemFactory.getSystemStatus();
            expect(status.FailingSystem.status).toBe('error');
        });

        test('should handle start failure gracefully', async () => {
            class FailingStartSystem extends IGameSystem {
                constructor() {
                    super('FailingStartSystem', []);
                }
                
                async onStart() {
                    throw new Error('Start failed');
                }
            }

            systemFactory.registerSystem('FailingStartSystem', FailingStartSystem, []);
            await systemFactory.initializeAllSystems();
            
            await expect(systemFactory.startAllSystems())
                .rejects.toThrow('Start failed');
        });
    });

    describe('System Status', () => {
        beforeEach(() => {
            systemFactory.registerSystem('MockStatusSystem', MockSystemA, []);
        });

        test('should provide system status', async () => {
            const status = systemFactory.getSystemStatus();
            
            expect(status.MockStatusSystem).toBeDefined();
            expect(status.MockStatusSystem.status).toBe('registered');
            expect(status.MockStatusSystem.initialized).toBe(false);
            expect(status.MockStatusSystem.hasInstance).toBe(false);
        });

        test('should update status after creation', async () => {
            await systemFactory.getSystem('MockStatusSystem');
            
            const status = systemFactory.getSystemStatus();
            expect(status.MockStatusSystem.status).toBe('ready');
            expect(status.MockStatusSystem.initialized).toBe(true);
            expect(status.MockStatusSystem.hasInstance).toBe(true);
        });
    });
});