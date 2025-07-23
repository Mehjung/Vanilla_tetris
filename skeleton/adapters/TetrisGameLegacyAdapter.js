/**
 * TetrisGameLegacyAdapter.js
 * 
 * Bridge zwischen dem alten TetrisGame Code und dem neuen System
 * - Feature Flag basiertes Routing
 * - API Kompatibilität 
 * - Fallback-Mechanismen
 * - Migration Status Tracking
 */

import featureFlags from '../config/FeatureFlags.js';
import ConfigManager from '../core/ConfigManager.js';
import SystemFactory from '../core/SystemFactory.js';

class TetrisGameLegacyAdapter {
    constructor() {
        this.legacyTetrisGame = null;
        this.newOrchestrator = null;
        this.systemFactory = null;
        this.configManager = null;
        this.isInitialized = false;
        
        // Track routing statistics
        this.routingStats = {
            newSystemCalls: 0,
            legacyFallbacks: 0,
            errors: 0
        };

        // API method mappings
        this.apiMethods = [
            'start', 'pause', 'resume', 'stop', 'restart',
            'getScore', 'getLevel', 'getLines', 'getGameState',
            'moveLeft', 'moveRight', 'softDrop', 'hardDrop', 
            'rotateCW', 'rotateCCW', 'hold', 'togglePause',
            // Phase 2: Storage methods
            'saveGame', 'loadGame', 'saveSettings', 'loadSettings',
            'getHighScores', 'saveHighScore', 'clearData',
            // Phase 2: Audio methods
            'playSound', 'playMusic', 'stopMusic', 'setVolume',
            'toggleMute', 'setAudioTheme'
        ];
    }

    /**
     * Initialize adapter with legacy and new systems
     */
    async initialize(legacyTetrisGame, newOrchestrator = null, systemFactory = null) {
        try {
            this.legacyTetrisGame = legacyTetrisGame;
            this.newOrchestrator = newOrchestrator;
            
            // Initialize new systems if Phase 1 is active
            if (featureFlags.isEnabled('PHASE_1_ACTIVE')) {
                await this.initializeNewSystems(systemFactory);
            }

            this.isInitialized = true;
            this.log('Legacy Adapter initialized successfully');
            
        } catch (error) {
            console.error('TetrisGameLegacyAdapter: Initialization failed:', error);
            throw new Error(`Adapter initialization failed: ${error.message}`);
        }
    }

    /**
     * Initialize new system architecture
     */
    async initializeNewSystems(systemFactory = null) {
        try {
            // Create or use provided SystemFactory
            if (!systemFactory) {
                this.configManager = new ConfigManager();
                await this.configManager.loadConfig();
                
                this.systemFactory = new SystemFactory(this.configManager);
            } else {
                this.systemFactory = systemFactory;
                this.configManager = systemFactory.configManager;
            }

            // Register Phase 2 systems if Phase 2 is active
            if (featureFlags.isEnabled('PHASE_2_ACTIVE')) {
                await this.registerPhase2Systems();
            }

            // Register Phase 3 systems if Phase 3 is active
            if (featureFlags.isEnabled('PHASE_3_ACTIVE')) {
                await this.registerPhase3Systems();
            }

            // Register Phase 4 systems if Phase 4 is active
            if (featureFlags.isEnabled('PHASE_4_ACTIVE')) {
                await this.registerPhase4Systems();
            }

            // Register Phase 5 systems if Phase 5 is active
            if (featureFlags.isEnabled('PHASE_5_ACTIVE')) {
                await this.registerPhase5Systems();
            }

            // Register Phase 6 systems if Phase 6 is active
            if (featureFlags.isEnabled('PHASE_6_ACTIVE')) {
                await this.registerPhase6Systems();
            }

            this.log('New systems initialized');
            
        } catch (error) {
            this.log('Failed to initialize new systems, falling back to legacy:', error);
            featureFlags.disable('PHASE_1_ACTIVE');
            featureFlags.disable('PHASE_2_ACTIVE');
        }
    }

    /**
     * Register Phase 2 systems
     */
    async registerPhase2Systems() {
        try {
            const { default: GameManager } = await import('../systems/GameManager.js');
            const { default: StorageSystem } = await import('../systems/StorageSystem.js');
            const { default: AudioSystem } = await import('../systems/AudioSystem.js');

            // Register systems with dependencies
            this.systemFactory.registerSystem('GameManager', GameManager, ['ConfigManager', 'StorageSystem']);
            this.systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
            this.systemFactory.registerSystem('AudioSystem', AudioSystem, ['ConfigManager', 'StorageSystem']);

            this.log('Phase 2 systems registered successfully');
            
        } catch (error) {
            console.error('TetrisGameLegacyAdapter: Failed to register Phase 2 systems:', error);
            featureFlags.disable('PHASE_2_ACTIVE');
            throw error;
        }
    }

    async registerPhase3Systems() {
        try {
            const { default: AnimationSystem } = await import('../systems/AnimationSystem.js');
            const { default: MetricsSystem } = await import('../systems/MetricsSystem.js');
            const { default: GameBoardCore } = await import('../systems/GameBoardCore.js');

            // Register Phase 3 systems with dependencies
            this.systemFactory.registerSystem('AnimationSystem', AnimationSystem, []);
            this.systemFactory.registerSystem('MetricsSystem', MetricsSystem, ['StorageSystem']);
            this.systemFactory.registerSystem('GameBoardCore', GameBoardCore, ['AnimationSystem', 'MetricsSystem']);

            console.log('🚀 [LEGACY ADAPTER] Phase 3 systems registered successfully: AnimationSystem, MetricsSystem, GameBoardCore');
            this.log('Phase 3 systems registered successfully');
            
        } catch (error) {
            console.error('TetrisGameLegacyAdapter: Failed to register Phase 3 systems:', error);
            featureFlags.disable('PHASE_3_ACTIVE');
            throw error;
        }
    }

    /**
     * Register Phase 4 Systems (Rendering)
     */
    async registerPhase4Systems() {
        try {
            const { default: CanvasRenderer } = await import('../systems/CanvasRenderer.js');
            const { default: ThemeApplier } = await import('../systems/ThemeApplier.js');
            const { default: CoordinatesCalculator } = await import('../systems/CoordinatesCalculator.js');

            // Register Phase 4 systems with dependencies
            this.systemFactory.registerSystem('ThemeApplier', ThemeApplier, []);
            this.systemFactory.registerSystem('CoordinatesCalculator', CoordinatesCalculator, []);
            this.systemFactory.registerSystem('CanvasRenderer', CanvasRenderer, ['ThemeApplier', 'CoordinatesCalculator']);

            console.log('🎨 [LEGACY ADAPTER] Phase 4 systems registered successfully: CanvasRenderer, ThemeApplier, CoordinatesCalculator');
            this.log('Phase 4 systems registered successfully');
            
        } catch (error) {
            console.error('TetrisGameLegacyAdapter: Failed to register Phase 4 systems:', error);
            featureFlags.disable('PHASE_4_ACTIVE');
            throw error;
        }
    }

    /**
     * Register Phase 5 Systems: UI Systems
     */
    async registerPhase5Systems() {
        console.log('🏗️ Registering Phase 5 systems...');
        
        try {
            // Register UIFacade
            await this.systemFactory.registerSystem('UIFacade', () =>
                import('../systems/UIFacade.js').then(module => module.default)
            );
            
            // Register NotificationManager
            await this.systemFactory.registerSystem('NotificationManager', () =>
                import('../systems/NotificationManager.js').then(module => module.default)
            );
            
            // Register LineClearCoordinator
            await this.systemFactory.registerSystem('LineClearCoordinator', () =>
                import('../systems/LineClearCoordinator.js').then(module => module.default)
            );
            
            console.log('✅ Phase 5 systems registered successfully');
            
        } catch (error) {
            console.error('❌ Failed to register Phase 5 systems:', error);
            throw error;
        }
    }

    /**
     * Register Phase 6 Systems: Final Orchestration
     */
    async registerPhase6Systems() {
        console.log('👑 Registering Phase 6 systems (FINAL)...');
        
        try {
            // Register GameOrchestrator - The Final System
            await this.systemFactory.registerSystem('GameOrchestrator', () =>
                import('../systems/GameOrchestrator.js').then(module => module.default)
            );
            
            console.log('🎉 Phase 6 GameOrchestrator registered successfully - FINAL MIGRATION READY!');
            
        } catch (error) {
            console.error('❌ Failed to register Phase 6 systems:', error);
            throw error;
        }
    }

    // === Game Control Methods ===

    /**
     * Start the game
     */
    async start() {
        return this.routeCall('start', async () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return await this.newOrchestrator.startGame();
            } else {
                return this.legacyTetrisGame.start();
            }
        });
    }

    /**
     * Pause the game
     */
    pause() {
        return this.routeCall('pause', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_MANAGER')) {
                return this.systemFactory.getSystem('GameManager').then(gm => gm.pauseGame());
            } else {
                return this.legacyTetrisGame.pause();
            }
        });
    }

    /**
     * Resume the game
     */
    resume() {
        return this.routeCall('resume', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_MANAGER')) {
                return this.systemFactory.getSystem('GameManager').then(gm => gm.resumeGame());
            } else {
                return this.legacyTetrisGame.resume();
            }
        });
    }

    /**
     * Stop the game
     */
    stop() {
        return this.routeCall('stop', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return this.newOrchestrator.stopGame();
            } else {
                return this.legacyTetrisGame.stop();
            }
        });
    }

    /**
     * Restart the game
     */
    restart() {
        return this.routeCall('restart', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return this.newOrchestrator.restartGame();
            } else {
                return this.legacyTetrisGame.restart();
            }
        });
    }

    // === Game State Methods ===

    /**
     * Get current score
     */
    getScore() {
        return this.routeCall('getScore', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_MANAGER')) {
                return this.systemFactory.getSystem('GameManager').then(gm => gm.getScore());
            } else {
                return this.legacyTetrisGame.getScore();
            }
        });
    }

    /**
     * Get current level
     */
    getLevel() {
        return this.routeCall('getLevel', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_MANAGER')) {
                return this.systemFactory.getSystem('GameManager').then(gm => gm.getLevel());
            } else {
                return this.legacyTetrisGame.getLevel();
            }
        });
    }

    /**
     * Get lines cleared
     */
    getLines() {
        return this.routeCall('getLines', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_MANAGER')) {
                return this.systemFactory.getSystem('GameManager').then(gm => gm.getLines());
            } else {
                return this.legacyTetrisGame.getLines();
            }
        });
    }

    /**
     * Get current game state
     */
    getGameState() {
        return this.routeCall('getGameState', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_MANAGER')) {
                return this.systemFactory.getSystem('GameManager').then(gm => gm.getState());
            } else {
                return this.legacyTetrisGame.getGameState();
            }
        });
    }

    // === Input Methods ===

    /**
     * Move piece left
     */
    moveLeft() {
        return this.routeCall('moveLeft', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return this.newOrchestrator.executeCommand('MOVE_LEFT');
            } else {
                return this.legacyTetrisGame.moveLeft();
            }
        });
    }

    /**
     * Move piece right
     */
    moveRight() {
        return this.routeCall('moveRight', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return this.newOrchestrator.executeCommand('MOVE_RIGHT');
            } else {
                return this.legacyTetrisGame.moveRight();
            }
        });
    }

    /**
     * Soft drop
     */
    softDrop() {
        return this.routeCall('softDrop', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return this.newOrchestrator.executeCommand('SOFT_DROP');
            } else {
                return this.legacyTetrisGame.softDrop();
            }
        });
    }

    /**
     * Hard drop
     */
    hardDrop() {
        return this.routeCall('hardDrop', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return this.newOrchestrator.executeCommand('HARD_DROP');
            } else {
                return this.legacyTetrisGame.hardDrop();
            }
        });
    }

    /**
     * Rotate clockwise
     */
    rotateCW() {
        return this.routeCall('rotateCW', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return this.newOrchestrator.executeCommand('ROTATE_CW');
            } else {
                return this.legacyTetrisGame.rotateCW();
            }
        });
    }

    /**
     * Rotate counter-clockwise
     */
    rotateCCW() {
        return this.routeCall('rotateCCW', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return this.newOrchestrator.executeCommand('ROTATE_CCW');
            } else {
                return this.legacyTetrisGame.rotateCCW();
            }
        });
    }

    /**
     * Hold piece
     */
    hold() {
        return this.routeCall('hold', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_ORCHESTRATOR')) {
                return this.newOrchestrator.executeCommand('HOLD');
            } else {
                return this.legacyTetrisGame.hold();
            }
        });
    }

    /**
     * Toggle pause
     */
    togglePause() {
        return this.routeCall('togglePause', () => {
            if (featureFlags.useNewSystem('USE_NEW_GAME_MANAGER')) {
                return this.systemFactory.getSystem('GameManager').then(gm => gm.togglePause());
            } else {
                return this.legacyTetrisGame.togglePause();
            }
        });
    }

    // === Phase 5: UI Systems Methods ===

    /**
     * Update game UI statistics 
     */
    updateGameUI(gameData) {
        if (featureFlags.useNewSystem('UIFacade')) {
            return this.routeCall('UIFacade', 'updateGameStats', [gameData]);
        } else {
            return this.legacyTetrisGame?.gameUI?.updateGameStats(gameData);
        }
    }

    /**
     * Update game state display
     */
    updateGameState(state) {
        if (featureFlags.useNewSystem('UIFacade')) {
            return this.routeCall('UIFacade', 'updateGameState', [state]);
        } else {
            return this.legacyTetrisGame?.gameUI?.updateStateDisplays();
        }
    }

    /**
     * Show notification
     */
    showNotification(type, title, message = '', duration = null) {
        if (featureFlags.useNewSystem('NotificationManager')) {
            return this.routeCall('NotificationManager', 'show', [type, title, message, duration]);
        } else {
            return this.legacyTetrisGame?.gameUI?.showNotification({
                title,
                message,
                type,
                duration
            });
        }
    }

    /**
     * Show score notification
     */
    showScoreNotification(points, multiplier = 1) {
        if (featureFlags.useNewSystem('NotificationManager')) {
            return this.routeCall('NotificationManager', 'showScore', [points, multiplier]);
        } else {
            return this.showNotification('score', `+${points.toLocaleString()}`, '', 1500);
        }
    }

    /**
     * Show level up notification
     */
    showLevelUpNotification(level) {
        if (featureFlags.useNewSystem('NotificationManager')) {
            return this.routeCall('NotificationManager', 'showLevelUp', [level]);
        } else {
            return this.legacyTetrisGame?.gameUI?.showLevelUpEffect();
        }
    }

    /**
     * Show lines cleared notification
     */
    showLinesClearedNotification(count) {
        if (featureFlags.useNewSystem('NotificationManager')) {
            return this.routeCall('NotificationManager', 'showLinesClear', [count]);
        } else {
            const messages = { 1: 'Single!', 2: 'Double!', 3: 'Triple!', 4: 'Tetris!' };
            const title = messages[count] || `${count} lines!`;
            return this.showNotification('success', title, '', 2000);
        }
    }

    /**
     * Initiate line clear sequence
     */
    startLineClear(lines, options = {}) {
        if (featureFlags.useNewSystem('LineClearCoordinator')) {
            return this.routeCall('LineClearCoordinator', 'startLineClear', [lines, options]);
        } else {
            return this.legacyTetrisGame?.gameBoard?.startLineClearAnimation(lines);
        }
    }

    /**
     * Check and clear completed lines
     */
    checkAndClearLines() {
        if (featureFlags.useNewSystem('LineClearCoordinator')) {
            return this.routeCall('LineClearCoordinator', 'checkAndClearLines', []);
        } else {
            // Legacy line clearing logic would be handled by GameBoard
            const completedLines = this.legacyTetrisGame?.gameBoard?.checkForCompletedLines();
            if (completedLines && completedLines.length > 0) {
                return this.legacyTetrisGame?.gameBoard?.startLineClearAnimation(completedLines);
            }
            return false;
        }
    }

    /**
     * Update next piece display
     */
    updateNextPiece(pieceData) {
        if (featureFlags.useNewSystem('UIFacade')) {
            return this.routeCall('UIFacade', 'updateNextPiece', [pieceData]);
        } else {
            // Legacy update handled by GameUI
            return this.legacyTetrisGame?.gameUI?.updateUI();
        }
    }

    /**
     * Update hold piece display
     */
    updateHoldPiece(pieceData) {
        if (featureFlags.useNewSystem('UIFacade')) {
            return this.routeCall('UIFacade', 'updateHoldPiece', [pieceData]);
        } else {
            // Legacy update handled by GameUI
            return this.legacyTetrisGame?.gameUI?.updateUI();
        }
    }

    /**
     * Toggle settings panel
     */
    toggleSettingsPanel(show = null) {
        if (featureFlags.useNewSystem('UIFacade')) {
            return this.routeCall('UIFacade', 'toggleSettingsPanel', [show]);
        } else {
            // Legacy settings panel handling
            const settingsPanel = document.getElementById('settings-panel');
            if (settingsPanel) {
                const shouldShow = show !== null ? show : 
                    !settingsPanel.classList.contains('visible');
                settingsPanel.classList.toggle('visible', shouldShow);
            }
        }
    }

    /**
     * Apply settings to UI
     */
    applyUISettings(settings) {
        if (featureFlags.useNewSystem('UIFacade')) {
            return this.routeCall('UIFacade', 'applySettings', [settings]);
        } else {
            // Legacy settings application
            if (settings.theme) {
                document.body.className = `theme-${settings.theme}`;
            }
        }
    }

    /**
     * Show game over screen
     */
    showGameOver() {
        if (featureFlags.useNewSystem('UIFacade')) {
            // In new system, this might be handled differently
            // For now, delegate to legacy for game over modal
            return this.legacyTetrisGame?.gameUI?.showGameOver();
        } else {
            return this.legacyTetrisGame?.gameUI?.showGameOver();
        }
    }

    /**
     * Hide all UI overlays
     */
    hideAllOverlays() {
        if (featureFlags.useNewSystem('UIFacade')) {
            // For now, delegate to legacy for overlay management
            return this.legacyTetrisGame?.gameUI?.hideAllOverlays();
        } else {
            return this.legacyTetrisGame?.gameUI?.hideAllOverlays();
        }
    }

    /**
     * Reset UI to initial state
     */
    resetUI() {
        if (featureFlags.useNewSystem('UIFacade')) {
            return this.routeCall('UIFacade', 'refreshAllUI', []);
        } else {
            return this.legacyTetrisGame?.gameUI?.resetUI();
        }
    }

    // === Storage System Methods (Phase 2) ===

    /**
     * Save game state
     */
    async saveGame() {
        return this.routeCall('saveGame', async () => {
            if (featureFlags.useNewSystem('USE_NEW_STORAGE_SYSTEM')) {
                const storageSystem = await this.systemFactory.getSystem('StorageSystem');
                const gameManager = await this.systemFactory.getSystem('GameManager');
                const gameData = {
                    ...gameManager.getFullState(),
                    timestamp: Date.now()
                };
                return await storageSystem.saveGameState(gameData);
            } else {
                // Legacy storage via window.storage or similar
                return this.legacyTetrisGame.saveGame ? this.legacyTetrisGame.saveGame() : false;
            }
        });
    }

    /**
     * Load game state
     */
    async loadGame() {
        return this.routeCall('loadGame', async () => {
            if (featureFlags.useNewSystem('USE_NEW_STORAGE_SYSTEM')) {
                const storageSystem = await this.systemFactory.getSystem('StorageSystem');
                return await storageSystem.loadGameState();
            } else {
                return this.legacyTetrisGame.loadGame ? this.legacyTetrisGame.loadGame() : null;
            }
        });
    }

    /**
     * Save settings
     */
    async saveSettings(settingsData) {
        return this.routeCall('saveSettings', async () => {
            if (featureFlags.useNewSystem('USE_NEW_STORAGE_SYSTEM')) {
                const storageSystem = await this.systemFactory.getSystem('StorageSystem');
                return await storageSystem.saveSettings(settingsData);
            } else {
                return this.legacyTetrisGame.saveSettings ? this.legacyTetrisGame.saveSettings(settingsData) : false;
            }
        });
    }

    /**
     * Load settings
     */
    async loadSettings() {
        return this.routeCall('loadSettings', async () => {
            if (featureFlags.useNewSystem('USE_NEW_STORAGE_SYSTEM')) {
                const storageSystem = await this.systemFactory.getSystem('StorageSystem');
                return await storageSystem.loadSettings();
            } else {
                return this.legacyTetrisGame.loadSettings ? this.legacyTetrisGame.loadSettings() : {};
            }
        });
    }

    /**
     * Get high scores
     */
    async getHighScores(limit = 10) {
        return this.routeCall('getHighScores', async () => {
            if (featureFlags.useNewSystem('USE_NEW_STORAGE_SYSTEM')) {
                const storageSystem = await this.systemFactory.getSystem('StorageSystem');
                return await storageSystem.getHighScores(limit);
            } else {
                return this.legacyTetrisGame.getHighScores ? this.legacyTetrisGame.getHighScores(limit) : [];
            }
        });
    }

    /**
     * Save high score
     */
    async saveHighScore(scoreData) {
        return this.routeCall('saveHighScore', async () => {
            if (featureFlags.useNewSystem('USE_NEW_STORAGE_SYSTEM')) {
                const storageSystem = await this.systemFactory.getSystem('StorageSystem');
                return await storageSystem.saveHighScore(scoreData);
            } else {
                return this.legacyTetrisGame.saveHighScore ? this.legacyTetrisGame.saveHighScore(scoreData) : false;
            }
        });
    }

    /**
     * Clear all data
     */
    async clearData() {
        return this.routeCall('clearData', async () => {
            if (featureFlags.useNewSystem('USE_NEW_STORAGE_SYSTEM')) {
                const storageSystem = await this.systemFactory.getSystem('StorageSystem');
                return await storageSystem.clearAllData();
            } else {
                return this.legacyTetrisGame.clearData ? this.legacyTetrisGame.clearData() : false;
            }
        });
    }

    // === Audio System Methods (Phase 2) ===

    /**
     * Play sound effect
     */
    async playSound(soundName, options = {}) {
        return this.routeCall('playSound', async () => {
            if (featureFlags.useNewSystem('USE_NEW_AUDIO_SYSTEM')) {
                const audioSystem = await this.systemFactory.getSystem('AudioSystem');
                return await audioSystem.playSound(soundName, options);
            } else {
                // Dummy sound for legacy fallback
                return this.legacyTetrisGame.playSound ? this.legacyTetrisGame.playSound(soundName, options) : { 
                    soundName, 
                    source: null, 
                    gainNode: null 
                };
            }
        });
    }

    /**
     * Play game sound by action
     */
    async playGameSound(action, options = {}) {
        return this.routeCall('playGameSound', async () => {
            if (featureFlags.useNewSystem('USE_NEW_AUDIO_SYSTEM')) {
                const audioSystem = await this.systemFactory.getSystem('AudioSystem');
                return await audioSystem.playGameSound(action, options);
            } else {
                // Dummy game sound for legacy fallback
                return this.legacyTetrisGame.playGameSound ? this.legacyTetrisGame.playGameSound(action, options) : {
                    action,
                    source: null,
                    gainNode: null
                };
            }
        });
    }

    /**
     * Play background music
     */
    async playMusic(musicName, options = {}) {
        return this.routeCall('playMusic', async () => {
            if (featureFlags.useNewSystem('USE_NEW_AUDIO_SYSTEM')) {
                const audioSystem = await this.systemFactory.getSystem('AudioSystem');
                return await audioSystem.playMusic(musicName, options);
            } else {
                return this.legacyTetrisGame.playMusic ? this.legacyTetrisGame.playMusic(musicName, options) : false;
            }
        });
    }

    /**
     * Stop current music
     */
    async stopMusic() {
        return this.routeCall('stopMusic', async () => {
            if (featureFlags.useNewSystem('USE_NEW_AUDIO_SYSTEM')) {
                const audioSystem = await this.systemFactory.getSystem('AudioSystem');
                return audioSystem.stopMusic();
            } else {
                return this.legacyTetrisGame.stopMusic ? this.legacyTetrisGame.stopMusic() : false;
            }
        });
    }

    /**
     * Set volume levels
     */
    async setVolume(volumeType, volume) {
        return this.routeCall('setVolume', async () => {
            if (featureFlags.useNewSystem('USE_NEW_AUDIO_SYSTEM')) {
                const audioSystem = await this.systemFactory.getSystem('AudioSystem');
                
                switch (volumeType) {
                    case 'master':
                        return audioSystem.setMasterVolume(volume);
                    case 'music':
                        return audioSystem.setMusicVolume(volume);
                    case 'sfx':
                        return audioSystem.setSFXVolume(volume);
                    default:
                        throw new Error(`Unknown volume type: ${volumeType}`);
                }
            } else {
                return this.legacyTetrisGame.setVolume ? this.legacyTetrisGame.setVolume(volumeType, volume) : false;
            }
        });
    }

    /**
     * Toggle mute
     */
    async toggleMute() {
        return this.routeCall('toggleMute', async () => {
            if (featureFlags.useNewSystem('USE_NEW_AUDIO_SYSTEM')) {
                const audioSystem = await this.systemFactory.getSystem('AudioSystem');
                return audioSystem.toggleMute();
            } else {
                return this.legacyTetrisGame.toggleMute ? this.legacyTetrisGame.toggleMute() : false;
            }
        });
    }

    /**
     * Set audio theme
     */
    async setAudioTheme(themeName) {
        return this.routeCall('setAudioTheme', async () => {
            if (featureFlags.useNewSystem('USE_NEW_AUDIO_SYSTEM')) {
                const audioSystem = await this.systemFactory.getSystem('AudioSystem');
                return await audioSystem.setAudioTheme(themeName);
            } else {
                return this.legacyTetrisGame.setAudioTheme ? this.legacyTetrisGame.setAudioTheme(themeName) : false;
            }
        });
    }

    // === Rendering System Methods (Phase 4) ===

    /**
     * Set visual theme
     */
    async setTheme(themeName) {
        return this.routeCall('setTheme', async () => {
            if (featureFlags.useNewSystem('USE_NEW_THEME_APPLIER')) {
                const themeApplier = await this.systemFactory.getSystem('ThemeApplier');
                return themeApplier.setTheme(themeName);
            } else {
                // Legacy theme switching via renderer
                return this.legacyTetrisGame.setTheme ? this.legacyTetrisGame.setTheme(themeName) : false;
            }
        });
    }

    /**
     * Get available themes
     */
    async getAvailableThemes() {
        return this.routeCall('getAvailableThemes', async () => {
            if (featureFlags.useNewSystem('USE_NEW_THEME_APPLIER')) {
                const themeApplier = await this.systemFactory.getSystem('ThemeApplier');
                return themeApplier.getAvailableThemes();
            } else {
                // Legacy theme list
                return this.legacyTetrisGame.getAvailableThemes ? this.legacyTetrisGame.getAvailableThemes() : [];
            }
        });
    }

    /**
     * Get current theme
     */
    async getCurrentTheme() {
        return this.routeCall('getCurrentTheme', async () => {
            if (featureFlags.useNewSystem('USE_NEW_THEME_APPLIER')) {
                const themeApplier = await this.systemFactory.getSystem('ThemeApplier');
                return themeApplier.getCurrentTheme();
            } else {
                // Legacy current theme
                return this.legacyTetrisGame.getCurrentTheme ? this.legacyTetrisGame.getCurrentTheme() : 'classic';
            }
        });
    }

    /**
     * Update canvas size/viewport
     */
    async updateViewport(width, height) {
        return this.routeCall('updateViewport', async () => {
            if (featureFlags.useNewSystem('USE_NEW_COORDINATES_CALCULATOR')) {
                const coordsCalc = await this.systemFactory.getSystem('CoordinatesCalculator');
                coordsCalc.updateCanvasConfig({ width, height });
                coordsCalc.recalculate();
                return { width, height, success: true };
            } else {
                // Legacy viewport update
                return this.legacyTetrisGame.updateViewport ? this.legacyTetrisGame.updateViewport(width, height) : { success: false };
            }
        });
    }

    /**
     * Get render performance stats
     */
    async getRenderStats() {
        return this.routeCall('getRenderStats', async () => {
            if (featureFlags.useNewSystem('USE_NEW_CANVAS_RENDERER')) {
                const canvasRenderer = await this.systemFactory.getSystem('CanvasRenderer');
                return canvasRenderer.getRenderStats();
            } else {
                // Legacy render stats (if available)
                return this.legacyTetrisGame.getRenderStats ? this.legacyTetrisGame.getRenderStats() : { framesRendered: 0, averageFrameTime: 0 };
            }
        });
    }

    /**
     * Force render refresh
     */
    async refreshRender() {
        return this.routeCall('refreshRender', async () => {
            if (featureFlags.useNewSystem('USE_NEW_CANVAS_RENDERER')) {
                const canvasRenderer = await this.systemFactory.getSystem('CanvasRenderer');
                canvasRenderer.clearRenderQueue();
                return true;
            } else {
                // Legacy render refresh
                return this.legacyTetrisGame.refreshRender ? this.legacyTetrisGame.refreshRender() : false;
            }
        });
    }

    // === Development & Debug Methods ===

    /**
     * Get migration status
     */
    getMigrationStatus() {
        return {
            ...featureFlags.getMigrationStatus(),
            routingStats: { ...this.routingStats },
            isAdapterInitialized: this.isInitialized,
            hasLegacySystem: !!this.legacyTetrisGame,
            hasNewOrchestrator: !!this.newOrchestrator,
            hasSystemFactory: !!this.systemFactory
        };
    }

    /**
     * Force migrate to specific phase (Development only)
     */
    forceMigrateToPhase(phaseNumber) {
        if (!featureFlags.isEnabled('DEBUG_MIGRATION')) {
            throw new Error('Force migration only available in debug mode');
        }

        this.log(`Force migrating to Phase ${phaseNumber}`);
        return featureFlags.forceMigrateToPhase(phaseNumber);
    }

    /**
     * Enable debug logging
     */
    enableDebugMode() {
        featureFlags.enableDebugMode();
        this.log('Debug mode enabled for Legacy Adapter');
    }

    /**
     * Get performance stats
     */
    getPerformanceStats() {
        return {
            routingStats: this.routingStats,
            flagStats: featureFlags.getMigrationStatus()
        };
    }

    // === Internal Methods ===

    /**
     * Route method calls with error handling and fallback
     */
    routeCall(methodName, implementation) {
        try {
            const result = implementation();
            
            // Track successful new system usage
            if (this.isUsingNewSystems()) {
                this.routingStats.newSystemCalls++;
            }

            // Log system transitions if enabled
            if (featureFlags.isEnabled('LOG_SYSTEM_TRANSITIONS')) {
                this.log(`${methodName}: routed to ${this.isUsingNewSystems() ? 'new' : 'legacy'} system`);
            }

            return result;
            
        } catch (error) {
            this.routingStats.errors++;
            
            // Always warn about new system failures
            console.warn(`🔄 TetrisGameLegacyAdapter: New system failed for ${methodName}, falling back to legacy:`, error);
            
            this.log(`Error in ${methodName}, attempting fallback:`, error);
            
            // Attempt fallback to legacy system
            return this.fallbackToLegacy(methodName, error);
        }
    }

    /**
     * Fallback to legacy system on errors
     */
    fallbackToLegacy(methodName, originalError) {
        try {
            this.routingStats.legacyFallbacks++;
            
            if (!this.legacyTetrisGame || typeof this.legacyTetrisGame[methodName] !== 'function') {
                throw new Error(`Legacy fallback not available for ${methodName}`);
            }

            // Info about successful fallback
            console.info(`✅ TetrisGameLegacyAdapter: Successfully fell back to legacy system for ${methodName}`);
            this.log(`Falling back to legacy system for ${methodName}`);
            return this.legacyTetrisGame[methodName]();
            
        } catch (fallbackError) {
            // Critical error - both systems failed
            console.error(`❌ TetrisGameLegacyAdapter: CRITICAL - Both new and legacy systems failed for ${methodName}:`, {
                originalError: originalError.message,
                fallbackError: fallbackError.message
            });
            
            this.log(`Legacy fallback also failed for ${methodName}:`, fallbackError);
            throw new Error(`Both new system and legacy fallback failed for ${methodName}: ${originalError.message}`);
        }
    }

    /**
     * Check if any new systems are being used
     */
    isUsingNewSystems() {
        const newSystemFlags = [
            // Phase 1
            'USE_NEW_CONFIG_MANAGER',
            'USE_NEW_SYSTEM_FACTORY',
            // Phase 2
            'USE_NEW_GAME_MANAGER',
            'USE_NEW_STORAGE_SYSTEM',
            'USE_NEW_AUDIO_SYSTEM',
            // Phase 3-6 (for future phases)
            'USE_NEW_ANIMATION_SYSTEM',
            'USE_NEW_METRICS_SYSTEM',
            'USE_NEW_GAME_BOARD_CORE',
            'USE_NEW_CANVAS_RENDERER',
            'USE_NEW_THEME_APPLIER',
            'USE_NEW_COORDINATES_CALCULATOR',
            'USE_NEW_UI_FACADE',
            'USE_NEW_NOTIFICATION_MANAGER',
            'USE_NEW_LINE_CLEAR_COORDINATOR',
            'USE_NEW_GAME_ORCHESTRATOR'
        ];

        return newSystemFlags.some(flag => featureFlags.isEnabled(flag));
    }

    /**
     * Internal logging
     */
    log(...args) {
        if (featureFlags.isEnabled('DEBUG_MIGRATION')) {
            console.log('[TetrisGameLegacyAdapter]', ...args);
        }
    }
}

// Singleton instance to prevent multiple adapter initializations
let singletonInstance = null;

export default class TetrisGameLegacyAdapterSingleton {
    static getInstance() {
        if (!singletonInstance) {
            singletonInstance = new TetrisGameLegacyAdapter();
        }
        return singletonInstance;
    }
    
    static resetInstance() {
        if (singletonInstance) {
            singletonInstance = null;
        }
    }
    
    // For backward compatibility, also export the class directly
    static create() {
        return new TetrisGameLegacyAdapter();
    }
}

// Export both singleton and direct class for compatibility
export { TetrisGameLegacyAdapter };