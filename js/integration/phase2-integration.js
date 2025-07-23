/**
 * Phase 2 Integration
 * 
 * Integrates Phase 2 Core Systems (GameManager, StorageSystem, AudioSystem)
 * into the existing Tetris game with Legacy Adapter routing.
 */

// Phase 2 Integration - Essential logs only

import featureFlags from '../../skeleton/config/FeatureFlags.js';
import TetrisGameLegacyAdapterSingleton from '../../skeleton/adapters/TetrisGameLegacyAdapter.js';

class Phase2Integration {
    constructor() {
        this.isInitialized = false;
        this.legacyAdapter = null;
        this.phase2SystemsActive = false;
        
        // Phase2Integration initialized
    }

    async initialize(tetrisGame) {
        try {
            if (this.isInitialized) return;

            // Enable Phase 2
            featureFlags.enableDebugMode();
            featureFlags.enablePhase(2);
            
            if (!featureFlags.isEnabled('PHASE_2_ACTIVE')) return;

            // Get Legacy Adapter Singleton with Phase 2 support
            this.legacyAdapter = TetrisGameLegacyAdapterSingleton.getInstance();
            if (!this.legacyAdapter.isInitialized) {
                const gameForAdapter = tetrisGame === 'mock_game' ? this.createMockGame() : tetrisGame;
                await this.legacyAdapter.initialize(gameForAdapter);
            }

            // Verify Phase 2 systems are registered
            if (this.legacyAdapter.systemFactory) {
                const registeredSystems = this.legacyAdapter.systemFactory.getRegisteredSystemNames();
                const phase2Systems = ['GameManager', 'StorageSystem', 'AudioSystem'];
                this.phase2SystemsActive = phase2Systems.every(system => registeredSystems.includes(system));
                
                if (this.phase2SystemsActive) {
                    console.log('Phase2Integration: ✓ Systems active:', phase2Systems.join(', '));
                }
            }

            this.setupPhase2Integration();
            this.isInitialized = true;

        } catch (error) {
            console.error('❌ Phase2Integration: Initialization failed:', error);
            throw error;
        }
    }

    setupPhase2Integration() {
        // Hook into game events to demonstrate Phase 2 systems are working
        if (window.eventSystem) {
            // Essential event listeners only - removed debug logs
            window.eventSystem.on('GAME_START', (data) => {
                // GameManager active
            });
            window.eventSystem.on('SCORE_UPDATE', (data) => {
                // GameManager active  
            });
            window.eventSystem.on('SETTINGS_CHANGED', (data) => {
                // StorageSystem active
            });
        }

        this.replaceLegacyFunctions();
    }

    createMockGame() {
        return {
            start: () => {},
            pause: () => {},
            resume: () => {},
            restart: () => {},
            stop: () => {},
            getScore: () => 0,
            getLevel: () => 1,
            getLines: () => 0,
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

    replaceLegacyFunctions() {
        // Hook into score updates
        if (window.gameState && this.phase2SystemsActive) {
            const originalUpdateScore = window.gameState.updateScore?.bind(window.gameState);
            
            if (originalUpdateScore) {
                window.gameState.updateScore = (score, reason) => {
                    // Route through Phase 2 GameManager if available
                    if (this.legacyAdapter?.systemFactory) {
                        try {
                            const gameManager = this.legacyAdapter.systemFactory.getSystem('GameManager');
                            if (gameManager) {
                                return gameManager.addScore(score, reason);
                            }
                        } catch (error) {
                            // Fallback to legacy silently
                        }
                    }
                    return originalUpdateScore(score, reason);
                };
            }
        }

        // Hook into storage operations
        if (window.localStorage && this.phase2SystemsActive) {
            const originalSetItem = window.localStorage.setItem.bind(window.localStorage);
            
            window.localStorage.setItem = (key, value) => {
                if (key.includes('tetris') || key.includes('game') || key.includes('settings')) {
                    // Route through Phase 2 StorageSystem if available
                    if (this.legacyAdapter?.systemFactory) {
                        try {
                            const storageSystem = this.legacyAdapter.systemFactory.getSystem('StorageSystem');
                            if (storageSystem && key.includes('settings')) {
                                return storageSystem.saveSettings(JSON.parse(value));
                            } else if (storageSystem && (key.includes('game') || key.includes('tetris'))) {
                                return storageSystem.saveGameState(JSON.parse(value));
                            }
                        } catch (error) {
                            // Fallback to legacy silently
                        }
                    }
                }
                return originalSetItem(key, value);
            };
        }
    }

    logMigrationStatus() {
        // Only log if debug mode is enabled
        if (!featureFlags.isActive('DEBUG_MIGRATION')) return;
        
        console.log(`Phase2: ${this.isInitialized ? '✓' : '✗'} | Systems: ${this.phase2SystemsActive ? '✓' : '✗'}`);
    }

    getStatus() {
        return {
            initialized: this.isInitialized,
            phase2Active: this.phase2SystemsActive,
            legacyAdapter: !!this.legacyAdapter,
            enabledFlags: featureFlags.getEnabledFlags(),
            registeredSystems: this.legacyAdapter?.systemFactory?.getRegisteredSystemNames() || []
        };
    }
}

// Initialize Phase 2 when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    try {
        // Wait for TetrisGame to be available
        const waitForGame = () => new Promise((resolve) => {
            let attempts = 0;
            const maxAttempts = 50;
            
            const check = () => {
                attempts++;
                
                const game = window.tetrisGame || window.game || window.TetrisGame || 
                            (window.gameBoard && { gameBoard: window.gameBoard }) ||
                            'mock_game';
                
                if (game && game !== 'mock_game') {
                    resolve(game);
                } else if (attempts >= maxAttempts) {
                    resolve('mock_game');
                } else {
                    setTimeout(check, 100);
                }
            };
            check();
        });

        const tetrisGame = await waitForGame();
        const phase2Integration = new Phase2Integration();
        await phase2Integration.initialize(tetrisGame);

        // Make available globally for debugging
        window.phase2Integration = phase2Integration;

    } catch (error) {
        console.error('Phase2Integration: Failed to initialize:', error);
    }
});

export default Phase2Integration;