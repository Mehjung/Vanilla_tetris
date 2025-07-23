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
        
        async onInitialize() {}
        async onStart() {}
        async onStop() {}
        async onDestroy() {}
    }
}));

// Mock DOM elements
const createMockElement = () => ({
    textContent: '',
    className: '',
    classList: { add: jest.fn(), remove: jest.fn(), contains: jest.fn(() => false) },
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
});

// Create fresh mock elements for each test
const getMockElements = () => ({
    score: createMockElement(),
    level: createMockElement(),
    lines: createMockElement(),
    'game-state': createMockElement(),
    'next-piece': createMockElement(),
    'hold-piece': createMockElement(),
    'settings-panel': createMockElement(),
    'game-board': createMockElement(),
    'settings-button': createMockElement()
});

let mockElements;

// Mock document methods  
const mockGetElementById = jest.fn((id) => mockElements?.[id] || createMockElement());

global.document = {
    getElementById: mockGetElementById,
    createElement: jest.fn(() => ({
        className: '',
        style: { cssText: '' },
        appendChild: jest.fn(),
        addEventListener: jest.fn()
    })),
    body: { appendChild: jest.fn() }
};

// Create proper window mock
const mockWindow = {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
};
global.window = mockWindow;

const { default: UIFacade } = await import('../systems/UIFacade.js');

describe('UIFacade', () => {
    let uiFacade;
    let mockNotificationManager;

    beforeEach(() => {
        // Reset mocks
        jest.clearAllMocks();
        
        // Create fresh mock elements for each test
        mockElements = getMockElements();
        
        // Reset and re-assign document.getElementById mock
        mockGetElementById.mockImplementation((id) => mockElements[id] || createMockElement());
        global.document.getElementById = mockGetElementById;
        
        // Reset window mock and ensure it's globally available
        mockWindow.addEventListener.mockClear();
        mockWindow.removeEventListener.mockClear();
        global.window = mockWindow;
        
        // Create mock notification manager
        mockNotificationManager = {
            show: jest.fn(),
            showScore: jest.fn(),
            showLevelUp: jest.fn(),
            showLinesClear: jest.fn()
        };

        // Create UIFacade instance
        uiFacade = new UIFacade();
        
        // Set up dependencies
        uiFacade.dependentSystems = {
            NotificationManager: mockNotificationManager
        };
    });

    describe('Constructor', () => {
        test('should initialize with correct system name and dependencies', () => {
            expect(uiFacade.systemName).toBe('UIFacade');
            expect(uiFacade.dependencies).toEqual(['NotificationManager']);
        });

        test('should initialize with empty state', () => {
            expect(uiFacade.currentGameData).toBe(null);
            expect(uiFacade.uiElements).toBe(null);
            expect(uiFacade.eventListeners).toEqual([]);
        });
    });

    describe('Initialization', () => {
        test('should cache UI elements during initialization', async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            
            await uiFacade.initialize({}, dependentSystems, null);

            expect(mockGetElementById).toHaveBeenCalledWith('score');
            expect(mockGetElementById).toHaveBeenCalledWith('level');
            expect(mockGetElementById).toHaveBeenCalledWith('lines');
            expect(uiFacade.uiElements).not.toBe(null);
        });

        test('should get notification manager dependency', async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            
            expect(uiFacade.notificationManager).toBe(mockNotificationManager);
        });

        test('should initialize UI state with default values', async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            
            expect(uiFacade.currentGameData).toEqual({
                score: 0,
                level: 1,
                lines: 0
            });
        });
    });

    describe('Game Stats Updates', () => {
        beforeEach(async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            await uiFacade.start();
        });

        test('should update score display', () => {
            const gameData = { score: 1500, level: 2, lines: 5 };
            uiFacade.updateGameStats(gameData);

            expect(uiFacade.uiElements.score.textContent).toBe('1500');
            expect(uiFacade.uiElements.level.textContent).toBe('2');
            expect(uiFacade.uiElements.lines.textContent).toBe('5');
        });

        test('should store current game data', () => {
            const gameData = { score: 1500, level: 2, lines: 5 };
            uiFacade.updateGameStats(gameData);

            expect(uiFacade.currentGameData).toEqual(gameData);
        });

        test('should trigger level up notification', () => {
            // Set initial data
            uiFacade.currentGameData = { score: 1000, level: 1, lines: 0 };
            
            // Update with higher level
            const newData = { score: 1500, level: 2, lines: 5 };
            uiFacade.updateGameStats(newData);

            expect(mockNotificationManager.show).toHaveBeenCalledWith(
                'success', 'Level 2!', '', 3000
            );
        });

        test('should trigger lines cleared notification', () => {
            // Set initial data
            uiFacade.currentGameData = { score: 1000, level: 1, lines: 5 };
            
            // Update with more lines
            const newData = { score: 1500, level: 1, lines: 9 };
            uiFacade.updateGameStats(newData);

            expect(mockNotificationManager.show).toHaveBeenCalledWith(
                'info', 'Tetris!', '', 2000
            );
        });

        test('should not update if not ready', () => {
            uiFacade.isStarted = false;
            
            const gameData = { score: 1500, level: 2, lines: 5 };
            uiFacade.updateGameStats(gameData);

            expect(uiFacade.uiElements.score.textContent).toBe('');
        });
    });

    describe('Game State Updates', () => {
        beforeEach(async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            await uiFacade.start();
        });

        test('should update game state display', () => {
            uiFacade.updateGameState('PLAYING');

            expect(uiFacade.uiElements.gameState.textContent).toBe('Playing');
            expect(uiFacade.uiElements.gameState.className).toBe('game-state playing');
        });

        test('should format game states correctly', () => {
            const testCases = [
                ['PLAYING', 'Playing'],
                ['PAUSED', 'Paused'],
                ['GAME_OVER', 'Game Over'],
                ['WAITING', 'Ready'],
                ['UNKNOWN', 'UNKNOWN']
            ];

            testCases.forEach(([input, expected]) => {
                uiFacade.updateGameState(input);
                expect(uiFacade.uiElements.gameState.textContent).toBe(expected);
            });
        });

        test('should update game board state classes', () => {
            uiFacade.updateGameState('PAUSED');
            expect(uiFacade.uiElements.gameBoard.className).toBe('game-board state-paused');
        });
    });

    describe('Notifications', () => {
        beforeEach(async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            await uiFacade.start();
        });

        test('should show notification via NotificationManager', () => {
            uiFacade.showNotification('success', 'Test Message', '', 2000);

            expect(mockNotificationManager.show).toHaveBeenCalledWith(
                'success', 'Test Message', '', 2000
            );
        });

        test('should handle missing notification manager gracefully', () => {
            uiFacade.notificationManager = null;
            
            // Should not throw
            expect(() => {
                uiFacade.showNotification('info', 'Test');
            }).not.toThrow();
        });
    });

    describe('Piece Updates', () => {
        beforeEach(async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            await uiFacade.start();
        });

        test('should update next piece display', () => {
            const pieceData = { type: 'T' };
            uiFacade.updateNextPiece(pieceData);

            expect(uiFacade.uiElements.nextPiece.textContent).toBe('T');
            expect(uiFacade.uiElements.nextPiece.className).toBe('next-piece T');
        });

        test('should update hold piece display', () => {
            const pieceData = { type: 'I' };
            uiFacade.updateHoldPiece(pieceData);

            expect(uiFacade.uiElements.holdPiece.textContent).toBe('I');
            expect(uiFacade.uiElements.holdPiece.className).toBe('hold-piece I');
        });

        test('should clear hold piece when empty', () => {
            uiFacade.updateHoldPiece(null);

            expect(uiFacade.uiElements.holdPiece.textContent).toBe('');
            expect(uiFacade.uiElements.holdPiece.className).toBe('hold-piece empty');
        });

        test('should handle missing UI elements gracefully', () => {
            uiFacade.uiElements.nextPiece = null;
            
            expect(() => {
                uiFacade.updateNextPiece({ type: 'O' });
            }).not.toThrow();
        });
    });

    describe('Settings Panel', () => {
        beforeEach(async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            await uiFacade.start();
        });

        test('should toggle settings panel visibility', () => {
            uiFacade.toggleSettingsPanel(true);
            expect(uiFacade.uiElements.settingsPanel.classList.add).toHaveBeenCalledWith('visible');

            uiFacade.toggleSettingsPanel(false);
            expect(uiFacade.uiElements.settingsPanel.classList.remove).toHaveBeenCalledWith('visible');
        });

        test('should apply theme settings', () => {
            // Mock document.body properly
            const mockBody = { className: '' };
            Object.defineProperty(global.document, 'body', {
                value: mockBody,
                writable: true
            });
            
            const settings = { theme: 'dark' };
            uiFacade.applySettings(settings);

            expect(mockBody.className).toBe('theme-dark');
        });

        test('should show settings applied notification', () => {
            const settings = { theme: 'neon' };
            uiFacade.applySettings(settings);

            expect(mockNotificationManager.show).toHaveBeenCalledWith(
                'info', 'Settings applied', '', 2000
            );
        });
    });

    describe('Event Listeners', () => {
        test('should track event listeners for cleanup', async () => {
            // Mock settings button
            const mockSettingsBtn = { addEventListener: jest.fn() };
            mockElements['settings-button'] = mockSettingsBtn;

            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);

            // Verify that the settings button listener was added
            expect(mockSettingsBtn.addEventListener).toHaveBeenCalledWith('click', expect.any(Function));
            
            // Verify that both listeners are tracked in eventListeners array
            expect(uiFacade.eventListeners).toHaveLength(2);
            
            // Verify the event listeners are structured correctly
            expect(uiFacade.eventListeners[0]).toMatchObject({
                element: mockSettingsBtn,
                event: 'click',
                handler: expect.any(Function)
            });
            
            expect(uiFacade.eventListeners[1]).toMatchObject({
                event: 'resize',
                handler: expect.any(Function)
            });
        });

        test('should remove all event listeners on destroy', async () => {
            // Initialize first to create event listeners
            const mockSettingsBtn = { 
                addEventListener: jest.fn(), 
                removeEventListener: jest.fn() 
            };
            
            mockElements['settings-button'] = mockSettingsBtn;
            
            
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            
            // Verify event listeners were added
            expect(uiFacade.eventListeners.length).toBeGreaterThan(0);
            
            await uiFacade.destroy();

            expect(uiFacade.eventListeners).toHaveLength(0);
        });
    });

    describe('System Lifecycle', () => {
        test('should handle start correctly', async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            await uiFacade.start();

            expect(uiFacade.isReady()).toBe(true);
        });

        test('should handle stop correctly', async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            await uiFacade.start();
            await uiFacade.stop();

            expect(uiFacade.isStarted).toBe(false);
        });

        test('should clean up on destroy', async () => {
            const dependentSystems = { NotificationManager: mockNotificationManager };
            await uiFacade.initialize({}, dependentSystems, null);
            await uiFacade.destroy();

            expect(uiFacade.uiElements).toBe(null);
            expect(uiFacade.currentGameData).toBe(null);
        });
    });

    describe('Utility Methods', () => {
        test('should get correct lines cleared message', () => {
            expect(uiFacade.getLinesClearedMessage(1)).toBe('Single!');
            expect(uiFacade.getLinesClearedMessage(2)).toBe('Double!');
            expect(uiFacade.getLinesClearedMessage(3)).toBe('Triple!');
            expect(uiFacade.getLinesClearedMessage(4)).toBe('Tetris!');
            expect(uiFacade.getLinesClearedMessage(5)).toBe('5 lines!');
        });

        test('should format game state correctly', () => {
            expect(uiFacade.formatGameState('PLAYING')).toBe('Playing');
            expect(uiFacade.formatGameState('PAUSED')).toBe('Paused');
            expect(uiFacade.formatGameState('GAME_OVER')).toBe('Game Over');
            expect(uiFacade.formatGameState('WAITING')).toBe('Ready');
            expect(uiFacade.formatGameState('CUSTOM')).toBe('CUSTOM');
        });
    });
});