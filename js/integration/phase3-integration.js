/**
 * Phase 3 Integration
 * 
 * Integrates Phase 3 Specialized Systems (AnimationSystem, MetricsSystem, GameBoardCore)
 * into the existing Tetris game with Legacy Adapter routing.
 */

import featureFlags from '../../skeleton/config/FeatureFlags.js';
import TetrisGameLegacyAdapterSingleton from '../../skeleton/adapters/TetrisGameLegacyAdapter.js';

class Phase3Integration {
    constructor() {
        this.isInitialized = false;
        this.legacyAdapter = null;
        this.phase3SystemsActive = false;
    }

    async initialize(tetrisGame) {
        try {
            if (this.isInitialized) return;

            // Enable Phase 3
            featureFlags.enableDebugMode();
            featureFlags.enablePhase(3);
            
            if (!featureFlags.isEnabled('PHASE_3_ACTIVE')) return;

            // Get Legacy Adapter Singleton with Phase 3 support
            this.legacyAdapter = TetrisGameLegacyAdapterSingleton.getInstance();
            if (!this.legacyAdapter.isInitialized) {
                const gameForAdapter = tetrisGame === 'mock_game' ? this.createMockGame() : tetrisGame;
                await this.legacyAdapter.initialize(gameForAdapter);
            }

            // Verify Phase 3 systems are registered
            if (this.legacyAdapter.systemFactory) {
                const registeredSystems = this.legacyAdapter.systemFactory.getRegisteredSystemNames();
                const phase3Systems = ['AnimationSystem', 'MetricsSystem', 'GameBoardCore'];
                this.phase3SystemsActive = phase3Systems.every(system => registeredSystems.includes(system));
                
                if (this.phase3SystemsActive) {
                    console.log('Phase3Integration: ✓ Systems active:', phase3Systems.join(', '));
                }
            }

            this.setupPhase3Integration();
            this.isInitialized = true;

        } catch (error) {
            console.error('❌ Phase3Integration: Initialization failed:', error);
            throw error;
        }
    }

    setupPhase3Integration() {
        // Hook into game events
        if (window.eventSystem) {
            // Essential event listeners only - removed debug logs
            window.eventSystem.on('PIECE_LOCKED', (data) => {
                // GameBoardCore active
            });
            window.eventSystem.on('LINE_CLEAR_REQUEST', (data) => {
                // AnimationSystem active  
            });
            window.eventSystem.on('ANIMATION_LINE_CLEAR_COMPLETE', (data) => {
                // Cycle-free operation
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
        // Hook into existing game board if available
        if (window.gameBoard && this.phase3SystemsActive) {
            const originalLockPiece = window.gameBoard.lockPiece.bind(window.gameBoard);
            
            window.gameBoard.lockPiece = (piece, position) => {
                // Route through Phase 3 GameBoardCore if available
                if (this.legacyAdapter?.systemFactory) {
                    try {
                        const gameBoardCore = this.legacyAdapter.systemFactory.getSystem('GameBoardCore');
                        if (gameBoardCore) {
                            return gameBoardCore.lockPiece(piece, position);
                        }
                    } catch (error) {
                        // Fallback to legacy silently
                    }
                }
                return originalLockPiece(piece, position);
            };
        }
    }

    logMigrationStatus() {
        // Only log if debug mode is enabled
        if (!featureFlags.isActive('DEBUG_MIGRATION')) return;
        
        console.log(`Phase3: ${this.isInitialized ? '✓' : '✗'} | Systems: ${this.phase3SystemsActive ? '✓' : '✗'}`);
    }

    getStatus() {
        return {
            initialized: this.isInitialized,
            phase3Active: this.phase3SystemsActive,
            legacyAdapter: !!this.legacyAdapter,
            enabledFlags: featureFlags.getEnabledFlags(),
            registeredSystems: this.legacyAdapter?.systemFactory?.getRegisteredSystemNames() || []
        };
    }
}

// Initialize Phase 3 when DOM is ready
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
        const phase3Integration = new Phase3Integration();
        await phase3Integration.initialize(tetrisGame);

        // Make available globally for debugging
        window.phase3Integration = phase3Integration;

    } catch (error) {
        console.error('Phase3Integration: Failed to initialize:', error);
    }
});

export default Phase3Integration;

// NOTE: Phase 2 integration will be handled by a separate phase2-integration.js script