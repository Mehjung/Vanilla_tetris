import { jest } from '@jest/globals';

// Mock dependencies before importing the class under test
jest.unstable_mockModule('../interfaces/IGameSystem.js', () => ({
    default: class MockIGameSystem {
        constructor(systemName, dependencies) {
            this.systemName = systemName;
            this.dependencies = dependencies;
            this.isInitialized = false;
            this.isStarted = false;
        }
        
        // Implement the real initialize logic instead of mocking it away
        async initialize(config, dependentSystems, systemFactory) {
            if (this.isInitialized) {
                throw new Error(`System ${this.systemName} is already initialized`);
            }

            this.config = config;
            this.dependentSystems = dependentSystems;
            this.systemFactory = systemFactory;

            // Validate dependencies
            for (const depName of this.dependencies) {
                if (!dependentSystems[depName]) {
                    throw new Error(`Required dependency '${depName}' not provided to ${this.systemName}`);
                }
            }

            await this.onInitialize();
            this.isInitialized = true;
        }
        
        async start() {
            if (!this.isInitialized) {
                throw new Error(`System ${this.systemName} must be initialized before starting`);
            }
            if (this.isStarted) {
                return;
            }

            await this.onStart();
            this.isStarted = true;
        }
        
        async stop() {
            if (!this.isStarted) {
                return;
            }

            await this.onStop();
            this.isStarted = false;
        }
        
        async destroy() { 
            if (this.isStarted) {
                await this.stop();
            }
            if (this.isInitialized) {
                await this.onDestroy();
                this.isInitialized = false;
            }

            // Clear references
            this.config = null;
            this.dependentSystems = null;
            this.systemFactory = null;
        }
        
        isReady() { return this.isInitialized && this.isStarted; }
        
        getDependency(systemName) {
            if (!this.dependentSystems || !this.dependentSystems[systemName]) {
                throw new Error(`Dependency '${systemName}' not available in ${this.systemName}`);
            }
            return this.dependentSystems[systemName];
        }
        
        getStatus() {
            return {
                systemName: this.systemName,
                isInitialized: this.isInitialized,
                isStarted: this.isStarted,
                isReady: this.isReady()
            };
        }
        
        async onInitialize() {}
        async onStart() {}
        async onStop() {}
        async onDestroy() {}
    }
}));

// Mock DOM - Use spies on real JSDOM functions
const createMockElement = () => ({
    textContent: '',
    className: '',
    classList: { add: jest.fn(), remove: jest.fn(), contains: jest.fn(() => false) },
    addEventListener: jest.fn(),
    appendChild: jest.fn(),
    removeChild: jest.fn(),
    parentNode: { removeChild: jest.fn() },
    style: { cssText: '' },
    id: ''
});

// We'll set up spies after JSDOM is available
let createElementSpy;
let bodyAppendChildSpy;

global.setTimeout = jest.fn((fn, delay) => {
    // Only execute animation timeouts immediately (short delays)
    // Don't execute auto-remove timeouts (long delays)
    if (typeof fn === 'function' && delay && delay <= 50) {
        fn();
    }
    return 1; // Return fake timer ID
});

const { default: NotificationManager } = await import('../systems/NotificationManager.js');

describe('NotificationManager', () => {
    let notificationManager;

    beforeEach(() => {
        // Reset all mocks
        jest.clearAllMocks();
        
        // Set up spies on real JSDOM functions and make them return mock elements
        createElementSpy = jest.spyOn(document, 'createElement').mockImplementation(() => createMockElement());
        bodyAppendChildSpy = jest.spyOn(document.body, 'appendChild').mockImplementation(() => {});
        
        // Create NotificationManager instance
        notificationManager = new NotificationManager();
    });

    describe('Constructor', () => {
        test('should initialize with correct system name and no dependencies', () => {
            expect(notificationManager.systemName).toBe('NotificationManager');
            expect(notificationManager.dependencies).toEqual([]);
        });

        test('should initialize with empty notification state', () => {
            expect(notificationManager.notifications).toEqual([]);
            expect(notificationManager.notificationContainer).toBe(null);
            expect(notificationManager.maxNotifications).toBe(5);
            expect(notificationManager.nextId).toBe(1);
        });

        test('should have predefined notification types', () => {
            expect(notificationManager.notificationTypes).toHaveProperty('info');
            expect(notificationManager.notificationTypes).toHaveProperty('success');
            expect(notificationManager.notificationTypes).toHaveProperty('warning');
            expect(notificationManager.notificationTypes).toHaveProperty('error');
            expect(notificationManager.notificationTypes).toHaveProperty('achievement');
            expect(notificationManager.notificationTypes).toHaveProperty('score');
        });
    });

    describe('Initialization', () => {
        test('should create notification container during initialization', async () => {
            await notificationManager.initialize({}, {}, null);

            // Verify DOM operations were called correctly
            expect(createElementSpy).toHaveBeenCalledWith('div');
            expect(bodyAppendChildSpy).toHaveBeenCalled();
            expect(notificationManager.notificationContainer).not.toBe(null);
        });

        test('should set container properties correctly', async () => {
            await notificationManager.initialize({}, {}, null);

            const container = notificationManager.notificationContainer;
            expect(container.className).toBe('notification-container');
            expect(container.id).toBe('notification-container');
            expect(container.style.cssText).toContain('position: fixed');
        });
    });

    describe('Basic Notification Display', () => {
        beforeEach(async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();
        });

        test('should show notification with basic parameters', () => {
            const id = notificationManager.show('info', 'Test Title', 'Test Message');

            expect(id).toBe(1);
            expect(notificationManager.notifications).toHaveLength(1);
            expect(notificationManager.notifications[0]).toMatchObject({
                id: 1,
                type: 'info',
                title: 'Test Title',
                message: 'Test Message'
            });
        });

        test('should create DOM element for notification', () => {
            notificationManager.show('success', 'Success!');

            // Verify createElement was called for notification element
            expect(createElementSpy).toHaveBeenCalledWith('div');
            // Verify appendChild was called on the container
            expect(notificationManager.notificationContainer.appendChild).toHaveBeenCalled();
        });

        test('should increment notification ID', () => {
            const id1 = notificationManager.show('info', 'First');
            const id2 = notificationManager.show('info', 'Second');

            expect(id1).toBe(1);
            expect(id2).toBe(2);
        });

        test('should handle unknown notification type', () => {
            const id = notificationManager.show('unknown', 'Test');

            expect(notificationManager.notifications[0].type).toBe('info');
        });

        test('should not show notification when not ready', () => {
            notificationManager.isStarted = false;
            
            const id = notificationManager.show('info', 'Test');

            expect(id).toBe(null);
            expect(notificationManager.notifications).toHaveLength(0);
        });
    });

    describe('Notification Removal', () => {
        beforeEach(async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();
        });

        test('should remove notification by ID', () => {
            const id = notificationManager.show('info', 'Test');
            expect(notificationManager.notifications).toHaveLength(1);

            notificationManager.remove(id);
            expect(notificationManager.notifications).toHaveLength(0);
        });

        test('should handle removal of non-existent notification', () => {
            expect(() => {
                notificationManager.remove(999);
            }).not.toThrow();
        });

        test('should add hiding class before removal', () => {
            const id = notificationManager.show('info', 'Test');
            const notification = notificationManager.notifications[0];
            
            notificationManager.remove(id);

            expect(notification.element.classList.remove).toHaveBeenCalledWith('show');
            expect(notification.element.classList.add).toHaveBeenCalledWith('hiding');
        });
    });

    describe('Clear All Notifications', () => {
        beforeEach(async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();
        });

        test('should clear all notifications', () => {
            notificationManager.show('info', 'First');
            notificationManager.show('success', 'Second');
            notificationManager.show('warning', 'Third');

            expect(notificationManager.notifications).toHaveLength(3);

            notificationManager.clearAllNotifications();
            expect(notificationManager.notifications).toHaveLength(0);
        });
    });

    describe('Specialized Notification Methods', () => {
        beforeEach(async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();
        });

        test('should show score notification', () => {
            const id = notificationManager.showScore(1500, 2);

            expect(notificationManager.notifications[0]).toMatchObject({
                type: 'score',
                title: '+1.500 (x2)', // German locale uses . as thousands separator
                duration: 1500
            });
        });

        test('should show level up notification', () => {
            const id = notificationManager.showLevelUp(5);

            expect(notificationManager.notifications[0]).toMatchObject({
                type: 'success',
                title: 'Level Up!',
                message: 'Level 5 reached',
                duration: 3000
            });
        });

        test('should show lines clear notifications', () => {
            const testCases = [
                [1, 'Single!', 'success'],
                [2, 'Double!', 'success'],
                [3, 'Triple!', 'success'],
                [4, 'Tetris!', 'achievement'],
                [5, '5 lines!', 'success']
            ];

            testCases.forEach(([count, expectedTitle, expectedType], index) => {
                notificationManager.clearAllNotifications();
                notificationManager.showLinesClear(count);

                expect(notificationManager.notifications[0]).toMatchObject({
                    type: expectedType,
                    title: expectedTitle,
                    duration: 2000
                });
            });
        });

        test('should show combo notification', () => {
            const id = notificationManager.showCombo(3);

            expect(notificationManager.notifications[0]).toMatchObject({
                type: 'achievement',
                title: '3 COMBO!',
                duration: 2000
            });
        });

        test('should not show combo for count less than 2', () => {
            const id = notificationManager.showCombo(1);
            expect(id).toBe(null);
            expect(notificationManager.notifications).toHaveLength(0);
        });

        test('should show achievement notification', () => {
            const id = notificationManager.showAchievement('Master!', 'You cleared 100 lines', '🎯');

            expect(notificationManager.notifications[0]).toMatchObject({
                type: 'achievement',
                title: 'Master!',
                message: 'You cleared 100 lines',
                duration: 4000,
                options: { customIcon: '🎯' }
            });
        });

        test('should show error notification', () => {
            const id = notificationManager.showError('Something went wrong');

            expect(notificationManager.notifications[0]).toMatchObject({
                type: 'error',
                title: 'Error',
                message: 'Something went wrong',
                duration: 5000
            });
        });

        test('should show status notification', () => {
            const id = notificationManager.showStatus('System ready', 'success');

            expect(notificationManager.notifications[0]).toMatchObject({
                type: 'success',
                title: 'System',
                message: 'System ready',
                duration: 3000
            });
        });
    });

    describe('Max Notifications Limit', () => {
        beforeEach(async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();
        });

        test('should enforce maximum notification limit', () => {
            // Add more than maxNotifications
            for (let i = 0; i < 7; i++) {
                notificationManager.show('info', `Notification ${i + 1}`);
            }

            expect(notificationManager.notifications.length).toBeLessThanOrEqual(
                notificationManager.maxNotifications
            );
        });
    });

    describe('Notification Content Creation', () => {
        beforeEach(async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();
        });

        test('should create content with title and message', () => {
            const notification = {
                title: 'Test Title',
                message: 'Test Message',
                options: {}
            };
            const config = notificationManager.notificationTypes.info;

            const content = notificationManager.createNotificationContent(notification, config);

            // Verify createElement was called for content creation
            expect(createElementSpy).toHaveBeenCalledWith('div');
        });

        test('should handle notification without message', () => {
            const notification = {
                title: 'Test Title',
                message: '',
                options: {}
            };
            const config = notificationManager.notificationTypes.info;

            expect(() => {
                notificationManager.createNotificationContent(notification, config);
            }).not.toThrow();
        });

        test('should use custom icon when provided', () => {
            const notification = {
                title: 'Test',
                message: '',
                options: { customIcon: '🎯' }
            };
            const config = notificationManager.notificationTypes.achievement;

            expect(() => {
                notificationManager.createNotificationContent(notification, config);
            }).not.toThrow();
        });
    });

    describe('System Lifecycle', () => {
        test('should start correctly', async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();

            expect(notificationManager.isReady()).toBe(true);
        });

        test('should stop and clear notifications', async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();
            
            notificationManager.show('info', 'Test');
            expect(notificationManager.notifications).toHaveLength(1);

            await notificationManager.stop();
            expect(notificationManager.notifications).toHaveLength(0);
        });

        test('should destroy and clean up container', async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.destroy();

            expect(notificationManager.notificationContainer).toBe(null);
            expect(notificationManager.notifications).toEqual([]);
        });
    });

    describe('Status and Debug', () => {
        test('should return system status', async () => {
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();

            const status = notificationManager.getStatus();

            expect(status).toMatchObject({
                systemName: 'NotificationManager',
                isReady: true,
                activeNotifications: 0,
                maxNotifications: 5,
                containerExists: true
            });
        });

        test('should provide debug information', async () => {
            const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
            
            await notificationManager.initialize({}, {}, null);
            await notificationManager.start();
            
            notificationManager.show('info', 'Debug Test');
            notificationManager.debug();

            expect(consoleSpy).toHaveBeenCalledWith('NotificationManager Debug:');
            
            consoleSpy.mockRestore();
        });
    });
});