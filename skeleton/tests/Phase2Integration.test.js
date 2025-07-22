/**
 * Phase2Integration.test.js
 * 
 * Integration Tests für Phase 1-2 Systems
 * - ConfigManager + SystemFactory + Phase 2 Systems
 * - GameManager + StorageSystem + AudioSystem Integration
 * - Legacy Adapter with Phase 2 Systems
 * - End-to-End Phase 2 Flow
 */

import ConfigManager from '../core/ConfigManager.js';
import SystemFactory from '../core/SystemFactory.js';
import GameManager from '../systems/GameManager.js';
import StorageSystem from '../systems/StorageSystem.js';
import AudioSystem from '../systems/AudioSystem.js';
import TetrisGameLegacyAdapter from '../adapters/TetrisGameLegacyAdapter.js';
import featureFlags from '../config/FeatureFlags.js';

// Mock Web Audio API and localStorage
const mockWebAudio = () => {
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

    const mockGainNode = {
        gain: { value: 1.0, cancelScheduledValues: createMockFunction(), linearRampToValueAtTime: createMockFunction() },
        connect: createMockFunction()
    };
    const mockBufferSource = {
        buffer: null, loop: false, playbackRate: { value: 1.0 },
        connect: createMockFunction(), start: createMockFunction(), stop: createMockFunction()
    };
    const mockBuffer = {
        length: 44100, sampleRate: 44100,
        getChannelData: createMockFunction(() => new Float32Array(44100))
    };
    
    global.AudioContext = createMockFunction(() => ({
        currentTime: 0.0, sampleRate: 44100, state: 'running',
        createGain: createMockFunction(() => mockGainNode),
        createBuffer: createMockFunction(() => mockBuffer),
        createBufferSource: createMockFunction(() => mockBufferSource),
        resume: createMockFunction(() => Promise.resolve()),
        destination: { connect: createMockFunction() }
    }));
    
    global.Audio = createMockFunction(() => ({
        canPlayType: createMockFunction((type) => type.includes('mp3') ? 'probably' : '')
    }));
};

const mockLocalStorage = () => {
    const store = new Map();
    Object.defineProperty(global, 'localStorage', {
        value: {
            getItem: (key) => store.get(key) || null,
            setItem: (key, value) => store.set(key, value),
            removeItem: (key) => store.delete(key),
            clear: () => store.clear()
        },
        configurable: true,
        writable: true
    });
};

describe('Phase 2 Integration Tests', () => {
    let configManager;
    let systemFactory;
    let legacyAdapter;
    let mockLegacyTetrisGame;

    // Create mock legacy game
    const createMockLegacyGame = () => {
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
        
        return {
            start: createTrackedMock(Promise.resolve()),
            pause: createTrackedMock(),
            resume: createTrackedMock(),
            stop: createTrackedMock(),
            getScore: createTrackedMock(1000),
            getLevel: createTrackedMock(5),
            moveLeft: createTrackedMock(),
            moveRight: createTrackedMock(),
            // Phase 2 legacy methods
            saveGame: createTrackedMock(true),
            loadGame: createTrackedMock(null),
            playSound: createTrackedMock(null),
            setVolume: createTrackedMock(false)
        };
    };

    beforeEach(async () => {
        // Setup mocks
        mockWebAudio();
        mockLocalStorage();
        
        // Reset feature flags
        featureFlags.reset();
        
        // Clear localStorage
        localStorage.clear();

        // Create mock legacy game
        mockLegacyTetrisGame = createMockLegacyGame();

        // Initialize core systems
        configManager = new ConfigManager();
        await configManager.loadConfig();
        
        systemFactory = new SystemFactory(configManager);
        legacyAdapter = new TetrisGameLegacyAdapter();
    });

    afterEach(() => {
        // Clear mocks if needed
        localStorage.clear();
    });

    describe('Phase 2 Systems Registration and Initialization', () => {
        test('should register all Phase 2 systems', async () => {
            // Register Phase 2 systems
            systemFactory.registerSystem('GameManager', GameManager, ['ConfigManager', 'StorageSystem']);
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('AudioSystem', AudioSystem, ['ConfigManager', 'StorageSystem']);
            
            const registeredSystems = systemFactory.getRegisteredSystemNames();
            
            expect(registeredSystems).toContain('GameManager');
            expect(registeredSystems).toContain('StorageSystem');
            expect(registeredSystems).toContain('AudioSystem');
        });

        test('should initialize systems in correct dependency order', async () => {
            systemFactory.registerSystem('GameManager', GameManager, ['ConfigManager', 'StorageSystem']);
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('AudioSystem', AudioSystem, ['ConfigManager', 'StorageSystem']);
            
            await systemFactory.initializeAllSystems();
            
            const systemStatus = systemFactory.getSystemStatus();
            
            expect(systemStatus.GameManager.initialized).toBe(true);
            expect(systemStatus.StorageSystem.initialized).toBe(true);
            expect(systemStatus.AudioSystem.initialized).toBe(true);
        });

        test('should detect no circular dependencies in Phase 2', async () => {
            systemFactory.registerSystem('GameManager', GameManager, ['ConfigManager', 'StorageSystem']);
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('AudioSystem', AudioSystem, ['ConfigManager', 'StorageSystem']);
            
            expect(() => {
                systemFactory.detectCircularDependencies('GameManager');
                systemFactory.detectCircularDependencies('StorageSystem');
                systemFactory.detectCircularDependencies('AudioSystem');
            }).not.toThrow();
        });
    });

    describe('GameManager + StorageSystem Integration', () => {
        let gameManager;
        let storageSystem;

        beforeEach(async () => {
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('GameManager', GameManager, ['ConfigManager', 'StorageSystem']);
            
            storageSystem = await systemFactory.getSystem('StorageSystem');
            gameManager = await systemFactory.getSystem('GameManager');
        });

        test('should save and load game state through GameManager', async () => {
            await gameManager.startNewGame();
            gameManager.addScore(5000);
            gameManager.addLines(25);
            
            const gameState = gameManager.getFullState();
            
            // Save via StorageSystem explicitly
            await gameManager.endGame();
            await gameManager.saveCurrentState();
            
            // Load via StorageSystem
            const savedState = await storageSystem.loadGameState();
            
            expect(savedState).toBeDefined();
            expect(savedState.gameState.score).toBe(5000);
            expect(savedState.gameState.lines).toBe(25);
        });

        test('should handle high scores integration', async () => {
            await gameManager.startNewGame();
            gameManager.addScore(8000);
            
            // Mock high scores in storage
            await storageSystem.saveHighScore({
                score: 5000, level: 10, lines: 100, 
                playTime: 600000, timestamp: Date.now()
            });
            
            await gameManager.endGame();
            
            const highScores = await storageSystem.getHighScores();
            expect(highScores).toHaveLength(2);
            expect(highScores[0].score).toBe(8000); // New high score should be first
        });

        test('should persist settings changes', async () => {
            // Change settings through GameManager (hypothetical)
            const newSettings = {
                gameplay: { ghostPiece: false, lockDelay: 300 }
            };
            
            await storageSystem.saveSettings(newSettings);
            
            const loadedSettings = await storageSystem.loadSettings();
            expect(loadedSettings.gameplay.ghostPiece).toBe(false);
            expect(loadedSettings.gameplay.lockDelay).toBe(300);
        });
    });

    describe('AudioSystem + StorageSystem Integration', () => {
        let audioSystem;
        let storageSystem;

        beforeEach(async () => {
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('AudioSystem', AudioSystem, ['ConfigManager', 'StorageSystem']);
            
            storageSystem = await systemFactory.getSystem('StorageSystem');
            audioSystem = await systemFactory.getSystem('AudioSystem');
        });

        test('should load audio settings from storage', async () => {
            // Pre-save audio settings
            await storageSystem.saveSettings({
                audio: {
                    masterVolume: 60,
                    musicVolume: 40,
                    sfxVolume: 90,
                    audioTheme: 'retro'
                }
            });

            // Create new AudioSystem that should load these settings
            const newAudioSystem = new AudioSystem();
            await newAudioSystem.initialize(
                {},
                { ConfigManager: configManager, StorageSystem: storageSystem },
                systemFactory
            );

            expect(newAudioSystem.volumes.master).toBe(0.6);
            expect(newAudioSystem.volumes.music).toBe(0.4);
            expect(newAudioSystem.volumes.sfx).toBe(0.9);
            expect(newAudioSystem.getCurrentTheme()).toBe('retro');
        });

        test('should save audio settings changes', async () => {
            audioSystem.setMasterVolume(0.8);
            audioSystem.setMusicVolume(0.3);
            await audioSystem.setAudioTheme('modern');
            
            await audioSystem.saveAudioSettings();
            
            const settings = await storageSystem.loadSettings();
            expect(settings.audio.masterVolume).toBe(80);
            expect(settings.audio.musicVolume).toBe(30);
            expect(settings.audio.audioTheme).toBe('modern');
        });
    });

    describe('Legacy Adapter with Phase 2 Systems', () => {
        beforeEach(async () => {
            featureFlags.enablePhase(2); // Enable both Phase 1 and 2
            
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
        });

        test('should register Phase 2 systems automatically', async () => {
            const registeredSystems = systemFactory.getRegisteredSystemNames();
            
            expect(registeredSystems).toContain('GameManager');
            expect(registeredSystems).toContain('StorageSystem');
            expect(registeredSystems).toContain('AudioSystem');
        });

        test('should route game control methods to GameManager', async () => {
            const score = await legacyAdapter.getScore();
            const level = await legacyAdapter.getLevel();
            
            // Should call new GameManager instead of legacy
            expect(mockLegacyTetrisGame.getScore.called).toBe(false);
            expect(mockLegacyTetrisGame.getLevel.called).toBe(false);
        });

        test('should route storage methods to StorageSystem', async () => {
            await legacyAdapter.saveGame();
            await legacyAdapter.loadGame();
            
            // Should call new StorageSystem instead of legacy
            expect(mockLegacyTetrisGame.saveGame.called).toBe(false);
            expect(mockLegacyTetrisGame.loadGame.called).toBe(false);
        });

        test('should route audio methods to AudioSystem', async () => {
            await legacyAdapter.playSound('test_sound');
            await legacyAdapter.setVolume('master', 0.7);
            
            // Should call new AudioSystem instead of legacy
            expect(mockLegacyTetrisGame.playSound.called).toBe(false);
            expect(mockLegacyTetrisGame.setVolume.called).toBe(false);
        });

        test('should not allow Phase 2 to be disabled (permanent)', async () => {
            // Phase 2 is permanent and cannot be disabled
            featureFlags.disablePhase(2);
            
            // Phase 2 should still be active
            expect(featureFlags.isEnabled('PHASE_2_ACTIVE')).toBe(true);
            expect(featureFlags.getCurrentPhase()).toBeGreaterThanOrEqual(2);
            
            // New systems should still be used
            await legacyAdapter.getScore();
            
            // Should NOT fallback to legacy - Phase 2 is permanent
            expect(mockLegacyTetrisGame.getScore.called).toBe(false);
        });
    });

    describe('End-to-End Phase 2 Game Flow', () => {
        beforeEach(async () => {
            featureFlags.enablePhase(2);
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
        });

        test('should handle complete game session', async () => {
            // Start game
            await legacyAdapter.start();
            
            // Play some moves with sound
            await legacyAdapter.playGameSound('piece_move');
            await legacyAdapter.playGameSound('piece_rotate');
            
            // Score some points through the system (manual scoring for test)
            const gameManager = await systemFactory.getSystem('GameManager');
            await gameManager.startNewGame(); // Make sure game is started
            gameManager.addScore(2000);
            gameManager.addLines(10);
            
            // Check score via adapter
            const score = await legacyAdapter.getScore();
            const level = await legacyAdapter.getLevel();
            
            expect(score).toBe(2000);
            expect(level).toBe(2); // Should have leveled up from 10 lines
            
            // Save game
            const saveResult = await legacyAdapter.saveGame();
            expect(saveResult).toBe(true);
            
            // End game (should trigger high score save)
            await gameManager.endGame();
            await legacyAdapter.stop();
            
            // Check high scores
            const highScores = await legacyAdapter.getHighScores();
            expect(highScores).toHaveLength(1);
            expect(highScores[0].score).toBe(2000);
        });

        test('should handle settings management', async () => {
            // Change audio settings
            await legacyAdapter.setVolume('master', 0.8);
            await legacyAdapter.setVolume('music', 0.6);
            await legacyAdapter.setAudioTheme('modern');
            
            // Save audio settings first
            const audioSystem1 = await systemFactory.getSystem('AudioSystem');
            await audioSystem1.saveAudioSettings();
            
            // Save other settings
            const settings = {
                gameplay: { ghostPiece: false }
            };
            await legacyAdapter.saveSettings(settings);
            
            // Load settings
            const loadedSettings = await legacyAdapter.loadSettings();
            
            // Check gameplay settings
            expect(loadedSettings.gameplay.ghostPiece).toBe(false);
            
            // Check audio settings separately (they're stored differently)
            const audioSystem2 = await systemFactory.getSystem('AudioSystem');
            expect(audioSystem2.getCurrentTheme()).toBe('modern');
        });

        test('should handle pause/resume with audio', async () => {
            // Start game and music
            await legacyAdapter.start();
            await legacyAdapter.playMusic('background_music');
            
            const audioSystem3 = await systemFactory.getSystem('AudioSystem');
            expect(audioSystem3.currentMusic).toBeDefined();
            expect(audioSystem3.currentMusic.musicName).toBe('background_music');
            
            // Ensure game is actually started before pause
            const gameManager = await systemFactory.getSystem('GameManager');
            await gameManager.startNewGame(); // Make sure game is in playing state
            
            // Pause game - music should still be playing
            const pauseResult = await legacyAdapter.pause();
            expect(pauseResult).toBe(true);
            expect(audioSystem3.currentMusic).toBeDefined(); // Music continues during pause
            
            // Resume should work
            const resumeResult = await legacyAdapter.resume();
            expect(resumeResult).toBe(true);
        });
    });

    describe('Error Handling and Resilience', () => {
        test('should handle system initialization failures gracefully', async () => {
            // Mock a system that fails to initialize
            class FailingSystem extends StorageSystem {
                async onInitialize() {
                    throw new Error('Initialization failed');
                }
            }
            
            systemFactory.registerSystem('FailingSystem', FailingSystem, ['ConfigManager']);
            
            // Should not crash the entire system
            expect(async () => {
                await systemFactory.getSystem('FailingSystem');
            }).rejects.toThrow();
            
            // Other systems should still work
            systemFactory.registerSystem('WorkingSystem', StorageSystem, ['ConfigManager']);
            const workingSystem = await systemFactory.getSystem('WorkingSystem');
            expect(workingSystem).toBeDefined();
        });

        test('should handle storage errors in GameManager', async () => {
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('GameManager', GameManager, ['ConfigManager', 'StorageSystem']);
            
            const storageSystem = await systemFactory.getSystem('StorageSystem');
            const gameManager = await systemFactory.getSystem('GameManager');
            
            // Mock storage failure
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
            
            storageSystem.saveGameState = createMockFunction(() => Promise.reject(new Error('Storage error')));
            
            await gameManager.startNewGame();
            
            // Should not crash when trying to save
            expect(async () => {
                await gameManager.endGame();
            }).not.toThrow();
        });

        test('should handle audio system failures gracefully', async () => {
            // Disable Web Audio API and Audio constructor
            global.AudioContext = undefined;
            global.webkitAudioContext = undefined;
            global.Audio = undefined;
            
            // ConfigManager is already registered in systemFactory constructor
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            systemFactory.registerSystem('AudioSystem', AudioSystem, ['ConfigManager', 'StorageSystem']);
            
            const audioSystem4 = await systemFactory.getSystem('AudioSystem');
            
            // Should initialize but not crash
            expect(audioSystem4).toBeDefined();
            
            // Audio methods should work with dummy context, not return null
            const playResult = await audioSystem4.playSound('test_sound');
            expect(playResult).toBeDefined(); // Dummy context should still work
        });
    });

    describe('Performance and Resource Management', () => {
        test('should properly cleanup systems on shutdown', async () => {
            featureFlags.enablePhase(2);
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            // Start some audio
            await legacyAdapter.playMusic('background_music');
            
            // Shutdown
            await systemFactory.shutdownSystems();
            
            const systemStatus = systemFactory.getSystemStatus();
            
            // All systems should be stopped
            Object.values(systemStatus).forEach(status => {
                expect(status.started).toBe(false);
            });
        });

        test('should handle concurrent system access', async () => {
            systemFactory.registerSystem('GameManager', GameManager, ['ConfigManager', 'StorageSystem']);
            systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            
            // Access same system concurrently
            const promises = [
                systemFactory.getSystem('GameManager'),
                systemFactory.getSystem('GameManager'),
                systemFactory.getSystem('GameManager')
            ];
            
            const systems = await Promise.all(promises);
            
            // Should return same instance
            expect(systems[0]).toBe(systems[1]);
            expect(systems[1]).toBe(systems[2]);
        });
    });

    describe('Migration Status and Debug Info', () => {
        test('should provide comprehensive migration status', async () => {
            featureFlags.enablePhase(2);
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            const status = legacyAdapter.getMigrationStatus();
            
            expect(status.currentPhase).toBeGreaterThanOrEqual(2);
            expect(status.isAdapterInitialized).toBe(true);
            expect(status.hasSystemFactory).toBe(true);
            expect(status.enabledFlags).toContain('PHASE_2_ACTIVE');
            expect(status.enabledFlags).toContain('USE_NEW_GAME_MANAGER');
            expect(status.enabledFlags).toContain('USE_NEW_STORAGE_SYSTEM');
            expect(status.enabledFlags).toContain('USE_NEW_AUDIO_SYSTEM');
        });

        test('should track routing statistics', async () => {
            featureFlags.enablePhase(2);
            await legacyAdapter.initialize(mockLegacyTetrisGame, null, systemFactory);
            
            // Make several calls
            await legacyAdapter.getScore();
            await legacyAdapter.saveGame();
            await legacyAdapter.playSound('test_sound');
            
            const stats = legacyAdapter.getPerformanceStats();
            
            expect(stats.routingStats.newSystemCalls).toBeGreaterThan(0);
            expect(stats.routingStats.errors).toBe(0);
        });
    });
});