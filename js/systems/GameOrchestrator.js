/**
 * GameOrchestrator.js
 * 
 * Phase 6: Final Orchestration System
 * - Command Pattern für alle Game Actions
 * - Event System Koordination
 * - Eliminiert alle Legacy Zyklen
 * - Zentrale Koordination aller Systeme
 * - Finale Migration vom Legacy TetrisGame
 */

import IGameSystem from '../interfaces/IGameSystem.js';

export default class GameOrchestrator extends IGameSystem {
    constructor() {
        super('GameOrchestrator', [
            'GameManager', 'StorageSystem', 'MIDISystem',
            'AnimationSystem', 'MetricsSystem', 'GameBoardCore', 'PieceSystem',
            'CanvasRenderer', 'ThemeApplier', 'CoordinatesCalculator',
            'UIFacade', 'NotificationManager', 'LineClearCoordinator'
        ]);
        
        // Command Pattern Implementation
        this.commandHistory = [];
        this.undoStack = [];
        this.redoStack = [];
        
        // Remove internal event system - using DI EventSystem now
        
        // System References
        this.gameManager = null;
        this.storageSystem = null;
        this.audioSystem = null;
        this.animationSystem = null;
        this.metricsSystem = null;
        this.gameBoardCore = null;
        this.pieceSystem = null;
        this.canvasRenderer = null;
        this.themeApplier = null;
        this.coordinatesCalculator = null;
        this.uiFacade = null;
        this.notificationManager = null;
        this.lineClearCoordinator = null;
        
        // Game Loop State
        this.gameLoopId = null;
        this.isRunning = false;
        this.lastFrameTime = 0;
        this.deltaTime = 0;
        
        // Performance Tracking
        this.performanceMetrics = {
            frameCount: 0,
            averageFrameTime: 0,
            commandsExecuted: 0
        };
        
        // Game Start State
        this.gameStartState = 'WAITING_FOR_START'; // WAITING_FOR_START, PLAYING
        this.welcomeMessageId = null;
        
        // Settings state tracking (Gaming Best Practice)
        this.settingsState = {
            wasGamePausedBeforeSettings: false,
            gameStateBeforeSettings: null
        };
    }

    async onInitialize() {
        // Get all system references
        await this.initializeSystemReferences();
        
        // Setup Event System
        this.setupEventSystem();
        
        // Setup Command System
        this.setupCommandSystem();
        
        // Register event listeners
        this.registerEventListeners();
    }

    async initializeSystemReferences() {
        // Phase 2: Core Systems
        this.gameManager = this.getDependency('GameManager');
        this.storageSystem = this.getDependency('StorageSystem');
        this.audioSystem = this.getDependency('MIDISystem');
        this.eventSystem = this.systemFactory.eventSystem;
        
        // Phase 3: Specialized Systems
        this.animationSystem = this.getDependency('AnimationSystem');
        this.metricsSystem = this.getDependency('MetricsSystem');
        this.gameBoardCore = this.getDependency('GameBoardCore');
        
        // Phase 7: Piece System
        this.pieceSystem = this.getDependency('PieceSystem');
        
        // Phase 4: Rendering Systems
        this.canvasRenderer = this.getDependency('CanvasRenderer');
        this.themeApplier = this.getDependency('ThemeApplier');
        this.coordinatesCalculator = this.getDependency('CoordinatesCalculator');
        
        // Phase 5: UI Systems
        this.uiFacade = this.getDependency('UIFacade');
        this.notificationManager = this.getDependency('NotificationManager');
        this.lineClearCoordinator = this.getDependency('LineClearCoordinator');
        this.uiUpdateCoordinator = this.getDependency('UIUpdateCoordinator');
        this.settingsManager = this.getDependency('SettingsManager');
        
        // State management for settings pause/resume UX
        this.preSettingsGameState = null; // Track state before opening settings
    }

    setupEventSystem() {
        // No need to register event types - using DI EventSystem
    }

    setupCommandSystem() {
        // Game commands
        this.registerCommand('START_GAME', this.startGame.bind(this));
        this.registerCommand('FIRST_GAME_START', this.firstGameStart.bind(this));
        this.registerCommand('PAUSE_GAME', this.pauseGame.bind(this));
        this.registerCommand('RESUME_GAME', this.resumeGame.bind(this));
        this.registerCommand('RESTART_GAME', this.restartGame.bind(this));
        this.registerCommand('NEW_GAME', this.newGame.bind(this));
        this.registerCommand('STOP_GAME', this.stopGame.bind(this));
        this.registerCommand('GAME_OVER', this.gameOver.bind(this));
        
        // Special input commands (context-sensitive)
        this.registerCommand('SPACE_PRESSED', this.handleSpacePressed.bind(this));
        
        // Settings commands (Clean Architecture: GameOrchestrator coordinates UI flow)
        this.registerCommand('TOGGLE_SETTINGS', this.toggleSettings.bind(this));
        this.registerCommand('OPEN_SETTINGS', this.openSettings.bind(this));
        this.registerCommand('CLOSE_SETTINGS', this.closeSettings.bind(this));
        
        // Piece commands
        this.registerCommand('MOVE_LEFT', this.movePieceLeft.bind(this));
        this.registerCommand('MOVE_RIGHT', this.movePieceRight.bind(this));
        this.registerCommand('SOFT_DROP', this.softDrop.bind(this));
        this.registerCommand('HARD_DROP', this.hardDrop.bind(this));
        this.registerCommand('ROTATE_CW', this.rotatePieceCW.bind(this));
        this.registerCommand('ROTATE_CCW', this.rotatePieceCCW.bind(this));
        this.registerCommand('HOLD_PIECE', this.holdPiece.bind(this));
        
        // System commands
        this.registerCommand('SAVE_GAME', this.saveGame.bind(this));
        this.registerCommand('LOAD_GAME', this.loadGame.bind(this));
        this.registerCommand('CHANGE_THEME', this.changeTheme.bind(this));
        this.registerCommand('TOGGLE_SOUND', this.toggleSound.bind(this));
    }

    registerEventListeners() {
        if (!this.eventSystem) {
            return;
        }
        
        // Listen for piece lock events
        this.eventSystem.on('PIECE_LOCKED', (data) => {
            this.handlePieceLocked(data);
        });
        
        // Listen for line clear completion
        this.eventSystem.on('LINES_CLEARED', (data) => {
            this.handleLinesCleared(data);
        });
        
        // Listen for New Game requests from UI (Game Over Modal)
        this.eventSystem.on('NEW_GAME_REQUESTED', (data) => {
            this.handleNewGameRequested(data);
        });
        
        // Listen for Input Commands from InputSystem (Clean Architecture)
        this.eventSystem.on('INPUT_COMMAND', (data) => {
            this.handleInputCommand(data.command);
        });
        
        // REMOVED: UI_UPDATE forwarding - UIFacade now listens directly (Clean Architecture)
        
        // Listen for Theme Change requests from UIFacade (Clean Architecture)
        this.eventSystem.on('THEME_CHANGE_REQUESTED', (data) => {
            this.handleThemeChangeRequested(data);
        });
        
        // Listen for Sound Toggle requests from UIFacade (Clean Architecture)
        this.eventSystem.on('SOUND_TOGGLE_REQUESTED', (data) => {
            this.handleSoundToggleRequested(data);
        });
        
        // Listen for Fullscreen Toggle requests from UIFacade (Clean Architecture)
        this.eventSystem.on('FULLSCREEN_TOGGLE_REQUESTED', (data) => {
            this.handleFullscreenToggleRequested(data);
        });
        
        // Listen for Fullscreen State Changes (ESC key, external changes)
        this.eventSystem.on('FULLSCREEN_STATE_CHANGED', (data) => {
            this.updateFullscreenButtonIcon(data.isFullscreen);
        });
        
        // Listen for Settings Button Events (Clean Architecture)
        this.eventSystem.on('SETTINGS_BUTTON_CLICKED', (data) => {
            this.handleSettingsButtonClicked(data);
        });
        
        this.eventSystem.on('SETTINGS_CLOSE_REQUESTED', (data) => {
            this.handleSettingsCloseRequested(data);
        });
    }

    async onStart() {
        this.isRunning = true;
        await this.startGameLoop();
        
        // Emit initial UI update via coordinator
        this.uiUpdateCoordinator?.scheduleUIUpdate('GameOrchestrator', this.getGameState(), 'normal');
        
        // 🎯 ARCHITECTURE: Emit initial PRE_GAME state for empty next pieces
        this.eventSystem?.emit('GAME_STATE_CHANGED', {
            previousState: null,
            currentState: 'WAITING_FOR_START',
            timestamp: Date.now(),
            reason: 'INITIAL_LOAD'
        });
        
        // Welcome message moved to Bootstrap after loading screen is hidden
    }

    showWelcomeMessage() {
        if (this.gameStartState === 'WAITING_FOR_START' && this.notificationManager?.isReady()) {
            this.welcomeMessageId = this.notificationManager.showWelcomeMessage();
        } else {
        }
    }

    async onStop() {
        this.isRunning = false;
        if (this.gameLoopId) {
            cancelAnimationFrame(this.gameLoopId);
            this.gameLoopId = null;
        }
    }

    // === Game Loop ===

    async startGameLoop() {
        const gameLoop = (currentTime) => {
            if (!this.isRunning) {
                return;
            }
            
            this.deltaTime = currentTime - this.lastFrameTime;
            this.lastFrameTime = currentTime;
            
            
            // Events are handled by DI EventSystem
            
            // Update systems
            this.updateSystems();
            
            // Render
            this.render();
            
            // Update performance metrics
            this.updatePerformanceMetrics();
            
            this.gameLoopId = requestAnimationFrame(gameLoop);
        };
        
        this.lastFrameTime = performance.now();
        this.gameLoopId = requestAnimationFrame(gameLoop);
    }

    updateSystems() {
        
        // Update game state
        if (this.gameManager && this.gameManager.getState() === 'playing') {
            // PURE ARCHITECTURE: Update PieceSystem with deltaTime for auto-dropping
            if (this.pieceSystem && this.deltaTime > 0) {
                this.pieceSystem.update(this.deltaTime);
            }
            
            // Update UI with live metrics every 500ms
            this.metricsUpdateTimer = (this.metricsUpdateTimer || 0) + this.deltaTime;
            if (this.metricsUpdateTimer >= 500) { // Update every 500ms
                this.metricsUpdateTimer = 0;
                this.uiUpdateCoordinator?.scheduleUIUpdate('GameOrchestrator', this.getGameState(), 'low');
            }
        } else {
        }
    }

    render() {
        if (this.canvasRenderer) {
            this.canvasRenderer.render();
        }
    }

    // === Command Pattern Implementation ===

    registerCommand(commandName, commandFunction) {
        if (!this.commands) {
            this.commands = new Map();
        }
        this.commands.set(commandName, commandFunction);
    }

    async executeCommand(commandName, ...args) {
        if (!this.commands.has(commandName)) {
            return false;
        }
        
        const command = {
            name: commandName,
            args: args,
            timestamp: Date.now(),
            executed: false
        };
        
        try {
            const result = await this.commands.get(commandName)(...args);
            command.executed = true;
            command.result = result;
            
            this.commandHistory.push(command);
            this.performanceMetrics.commandsExecuted++;
            
            return result;
            
        } catch (error) {
            command.error = error;
            this.commandHistory.push(command);
            return false;
        }
    }

    // === Event System removed - using DI EventSystem ===

    // === Game Commands ===

    async startGame() {
        await this.gameManager.startNewGame();
        await this.gameBoardCore.reset();
        await this.uiFacade.refreshAllUI();
        
        // 🐟 ENTFERNT: Doppeltes Event - GameManager emittiert bereits game.gameStarted
        // this.eventSystem?.emit('GAME_START');
        // Legacy System zeigt bereits korrekte Start-Notification
        
        return true;
    }

    async firstGameStart() {
        // STEP 1: Initialize audio on first game start (loads and starts Tone.js)
        if (this.audioSystem && !this.audioSystem.audioContextReady) {
            await this.audioSystem.initializeOnUserGesture();
        }
        
        // STEP 2: Hide welcome message
        if (this.notificationManager && this.welcomeMessageId) {
            this.notificationManager.hideWelcomeMessage();
            this.welcomeMessageId = null;
        }
        
        // STEP 3: Change internal state
        this.gameStartState = 'PLAYING';
        
        // 🎯 ARCHITECTURE: Emit game state change for PRE_GAME system
        this.eventSystem?.emit('GAME_STATE_CHANGED', {
            previousState: 'WAITING_FOR_START',
            currentState: 'PLAYING',
            timestamp: Date.now()
        });
        
        // STEP 4: Initialize game systems (SEQUENTIAL, no events yet)
        await this.gameManager.startNewGame();
        await this.gameBoardCore.reset();
        
        // STEP 5: Spawn first piece
        if (this.pieceSystem) {
            const spawnResult = this.pieceSystem.spawnNextPiece();
            if (!spawnResult.success) {
                await this.executeCommand('GAME_OVER');
                return false;
            }
        }
        
        // STEP 6: Update UI state (COORDINATED, after all systems ready)
        this.uiFacade?.updateGameState('playing');
        
        // 🐟 ENTFERNT: Doppeltes Event - GameManager hat bereits game.gameStarted emittiert
        // this.eventSystem?.emit('FIRST_GAME_START');
        // Legacy System zeigt bereits korrekte Start-Notification
        return true;
    }

    // Context-sensitive Space handler (übertragen aus Legacy)
    async handleSpacePressed() {
        const currentGameState = this.gameManager?.getState() || 'idle';
        
        // DESIGN CHANGE: Space is ONLY for game start, never pause/resume
        if (this.gameStartState === 'WAITING_FOR_START') {
            // Initial game start - Tone.js will be started in firstGameStart()
            await this.executeCommand('FIRST_GAME_START');
        } else if (currentGameState === 'game_over') {
            // Restart game
            await this.executeCommand('RESTART_GAME');
        } else {
            // REMOVED: Space pause/resume logic - that's the configurable pause key's job
            // Space is a system key only for game start/restart
            console.log('[GameOrchestrator] Space pressed but game already running - use configured pause key');
        }
        
        return true;
    }

    async pauseGame() {
        // GAMING STANDARD: P key should toggle pause/resume like Space
        const currentGameState = this.gameManager?.getState() || 'idle';
        
        if (currentGameState === 'playing') {
            // Pause game
            this.gameManager.pauseGame(); // Not async in GameManager
            this.uiFacade?.updateGameState('paused');
            this.eventSystem?.emit('GAME_PAUSE');
            this.notificationManager?.showStatus('Game Paused', 'info');
            return true;
        } else if (currentGameState === 'paused') {
            // Resume game
            this.gameManager.resumeGame(); // Not async in GameManager
            this.uiFacade?.updateGameState('playing');
            this.eventSystem?.emit('GAME_RESUME');
            this.notificationManager?.showStatus('Game Resumed', 'success');
            return true;
        }
        
        // Invalid state for pause/resume
        return false;
    }

    async resumeGame() {
        // COORDINATED: Update game state, then UI, then events
        this.gameManager.resumeGame(); // Not async in GameManager
        this.uiFacade?.updateGameState('playing');
        this.eventSystem?.emit('GAME_RESUME');
        this.notificationManager?.showStatus('Game Resumed', 'success');
        return true;
    }

    async restartGame() {
        // COORDINATED: System state, then game logic, then UI, then events
        this.gameStartState = 'PLAYING';
        
        // 🐟 CLEAN ARCHITECTURE: GameOrchestrator = Coordination ONLY
        // NO direct system calls - everything through events
        await this.gameManager.restartGame();
        await this.gameBoardCore.reset();
        // 🐟 CLEAN: PieceSystem reset through method call (acceptable - direct dependency)
        if (this.pieceSystem && this.pieceSystem.reset) {
            this.pieceSystem.reset();
        }
        
        // 🐟 CLEAN: Spawn first piece - this will trigger events automatically
        if (this.pieceSystem) {
            const spawnResult = this.pieceSystem.spawnNextPiece();
            if (!spawnResult.success) {
                await this.executeCommand('GAME_OVER');
                return false;
            }
        }
        
        // 🐟 CLEAN ARCHITECTURE: NO manual CanvasRenderer calls
        // CanvasRenderer listens to events and updates automatically
        
        // COORDINATED: Update UI state AFTER all systems are ready
        this.uiFacade?.updateGameState('playing');
        
        // Legacy System zeigt bereits korrekte Start-Notification
        return true;
    }

    async newGame() {
        // COORDINATED: Complete reset like F5 refresh
        this.gameStartState = 'WAITING_FOR_START';
        
        // 🎯 ARCHITECTURE: Emit game state change for PRE_GAME system
        this.eventSystem?.emit('GAME_STATE_CHANGED', {
            previousState: 'PLAYING',
            currentState: 'WAITING_FOR_START',
            timestamp: Date.now()
        });
        
        // 🐟 SAUBERE ARCHITEKTUR: Eine Funktion = Ein Reset
        await this.gameManager.resetToInitialState(); // 🐟 SRP-FIX: Emittiert jetzt game.gameStarted für System Reset
        await this.gameBoardCore.reset();
        
        // Clear piece system completely
        if (this.pieceSystem) {
            this.pieceSystem.reset();
        }
        
        // 🔧 CLEAN ARCHITECTURE: Reset UI with actual game state
        this.uiFacade?.updateGameState('idle');
        
        // 🔧 FIX: Use actual game state instead of hard-coded values
        const currentGameState = this.getGameState();
        this.uiUpdateCoordinator?.scheduleUIUpdate('GameOrchestrator', currentGameState, 'normal');
        
        // Show welcome message like initial load
        this.showWelcomeMessage();
        
        // Legacy System zeigt bereits korrekte Start-Notification
        return true;
    }

    async stopGame() {
        await this.gameManager.stopGame();
        this.eventSystem?.emit('GAME_STOP');
        return true;
    }

    async gameOver() {
        // COORDINATED: Game state, then UI, then events
        await this.gameManager.endGame();
        this.gameStartState = 'WAITING_FOR_START';
        
        // 🎯 ARCHITECTURE: Emit game state change for PRE_GAME system
        this.eventSystem?.emit('GAME_STATE_CHANGED', {
            previousState: 'PLAYING',
            currentState: 'WAITING_FOR_START',
            timestamp: Date.now()
        });
        
        // Update UI to game over state
        this.uiFacade?.updateGameState('game_over');
        
        // Get game stats for modal
        const gameStats = this.getGameState();
        const metricsData = this.metricsSystem?.getCurrentMetrics();
        
        // Combine game stats with metrics for modal display
        const modalStats = {
            score: gameStats.score || 0,
            level: gameStats.level || 1,
            lines: gameStats.lines || 0,
            gameTime: metricsData?.gameTime || 0
        };
        
        // Show Game Over Modal instead of simple toast
        this.notificationManager?.showGameOverModal(modalStats);
        
        // Emit events AFTER systems are updated
        this.eventSystem?.emit('GAME_OVER');
        return true;
    }

    // === Settings Commands (Clean Architecture) ===

    /**
     * Toggle settings modal - handles TOGGLE_SETTINGS command from InputSystem
     */
    async toggleSettings() {
        // Gaming Best Practice: Context-sensitive ESC behavior (like Space key)
        const currentGameState = this.gameManager?.getState() || 'idle';
        
        // Block settings during game over (Gaming Industry Standard)
        if (currentGameState === 'game_over') {
            this.log('Settings blocked during game over screen');
            return false;
        }
        
        // CONTEXT-SENSITIVE LOGIC: Match Space key behavior for consistency
        if (this.gameStartState === 'WAITING_FOR_START') {
            // Before game starts: ESC opens settings directly (no pause needed)
            if (this.settingsManager && !this.settingsManager.isModalOpen) {
                await this.settingsManager.open();
                this.log('Settings opened - game not started yet');
                return true;
            } else if (this.settingsManager && this.settingsManager.isModalOpen) {
                await this.settingsManager.close();
                this.log('Settings closed - game not started yet');
                return true;
            }
        }
        
        // DURING GAMEPLAY: Standard toggle with pause logic
        if (this.settingsManager) {
            if (this.settingsManager.isModalOpen) {
                // CLOSE SETTINGS: Smart resume logic with stored state
                await this.settingsManager.close();
                
                // Resume game if we paused it for settings (using stored state)
                if (!this.settingsState.wasGamePausedBeforeSettings && currentGameState === 'paused') {
                    this.gameManager.resumeGame(); // Direct call, no toast
                    this.uiFacade?.updateGameState('playing');
                    this.eventSystem?.emit('GAME_RESUME');
                    // NO notification toast for silent resume
                    this.log('Game silently resumed after settings close');
                }
                
                // Reset settings state
                this.settingsState.wasGamePausedBeforeSettings = false;
                this.settingsState.gameStateBeforeSettings = null;
                
                this.log('Settings closed via toggle');
            } else {
                // OPEN SETTINGS: Smart pause logic with state capture
                // Capture ORIGINAL state BEFORE pausing
                this.settingsState.wasGamePausedBeforeSettings = (currentGameState === 'paused');
                this.settingsState.gameStateBeforeSettings = currentGameState;
                
                if (!this.settingsState.wasGamePausedBeforeSettings && currentGameState === 'playing') {
                    // Silent pause for settings (NO TOAST)
                    this.gameManager.pauseGame(); // Direct call, no toast
                    this.uiFacade?.updateGameState('paused');
                    this.eventSystem?.emit('GAME_PAUSE');
                    // NO notification toast for settings pause
                    this.log('Game silently paused for settings');
                }
                
                await this.settingsManager.open();
                this.log('Settings opened via toggle');
            }
            
            this.log('Settings toggled via GameOrchestrator command');
        } else {
            this.warn('SettingsManager not available for toggle command');
        }
        return true;
    }

    /**
     * Open settings modal - handles OPEN_SETTINGS command
     */
    async openSettings() {
        // Gaming Best Practice: Validate game state before opening settings
        const currentGameState = this.gameManager?.getState();
        
        // Block settings during game over (Gaming Industry Standard)
        if (currentGameState === 'game_over') {
            this.log('Settings blocked during game over screen');
            return false;
        }
        
        if (this.settingsManager) {
            // SMART STATE MANAGEMENT: Remember state before opening settings
            this.preSettingsGameState = currentGameState;
            this.log(`Remembered pre-settings state: ${this.preSettingsGameState}`);
            
            // Silent pause logic for settings (NO TOAST)
            if (currentGameState === 'playing') {
                // Silent pause for settings (NO TOAST)
                this.gameManager.pauseGame(); // Direct call, no toast
                this.uiFacade?.updateGameState('paused');
                this.eventSystem?.emit('GAME_PAUSE');
                // NO notification toast for settings pause
                this.log('Game silently paused for settings');
            }
            
            await this.settingsManager.open();
            this.log('Settings opened via GameOrchestrator command');
        } else {
            this.warn('SettingsManager not available for open command');
        }
        return true;
    }

    /**
     * Close settings modal - handles CLOSE_SETTINGS command
     */
    async closeSettings() {
        if (this.settingsManager) {
            await this.settingsManager.close();
            
            // SMART STATE RESTORATION: Restore exact pre-settings state
            this.log(`Restoring pre-settings state: ${this.preSettingsGameState}`);
            
            if (this.preSettingsGameState === 'playing') {
                // Only resume if game was playing BEFORE settings
                this.gameManager.resumeGame(); // Direct call, no toast
                this.uiFacade?.updateGameState('playing');
                this.eventSystem?.emit('GAME_RESUME');
                this.log('Game silently resumed after settings close (was playing before)');
            } else if (this.preSettingsGameState === 'paused') {
                // Game was already paused before settings - keep it paused!
                this.log('Game remains paused (was paused before settings)');
            }
            
            // Clear the stored state
            this.preSettingsGameState = null;
            
            this.log('Settings closed via GameOrchestrator command');
        } else {
            this.warn('SettingsManager not available for close command');
        }
        return true;
    }

    // === Piece Commands ===

    async movePieceLeft() {
        // CRITICAL FIX: Keine Piece-Bewegung während Pause
        const gameState = this.gameManager?.getState();
        if (gameState !== 'playing') {
            return false;
        }
        
        // REMOVED: Hard drop animation blocking - was too aggressive
        // Line clears need to work!
        
        if (this.pieceSystem) {
            const result = this.pieceSystem.movePiece(-1, 0);
            if (result) {
                this.eventSystem?.emit('PIECE_MOVE', { direction: 'left' });
                this.eventSystem?.emit('PLAYER_ACTION', { type: 'move', direction: 'left' });
                this.audioSystem?.playSound('move');
            }
            return result;
        }
        return false;
    }

    async movePieceRight() {
        // CRITICAL FIX: Keine Piece-Bewegung während Pause
        const gameState = this.gameManager?.getState();
        if (gameState !== 'playing') {
            return false;
        }
        
        // REMOVED: Hard drop animation blocking - was too aggressive
        // Line clears need to work!
        
        if (this.pieceSystem) {
            const result = this.pieceSystem.movePiece(1, 0);
            if (result) {
                this.eventSystem?.emit('PIECE_MOVE', { direction: 'right' });
                this.eventSystem?.emit('PLAYER_ACTION', { type: 'move', direction: 'right' });
                this.audioSystem?.playSound('move');
            }
            return result;
        }
        return false;
    }

    async softDrop() {
        // CRITICAL FIX: Keine Piece-Bewegung während Pause
        const gameState = this.gameManager?.getState();
        if (gameState !== 'playing') {
            return false;
        }
        
        if (this.pieceSystem) {
            const result = this.pieceSystem.movePiece(0, 1);
            if (result) {
                this.eventSystem?.emit('PIECE_MOVE', { direction: 'down' });
                this.eventSystem?.emit('PLAYER_ACTION', { type: 'drop', soft: true });
                this.gameManager.addScore(1, 'soft_drop'); // Soft drop bonus
            }
            return result;
        }
        return false;
    }

    async hardDrop() {
        // CRITICAL FIX: Keine Piece-Bewegung während Pause
        const gameState = this.gameManager?.getState();
        if (gameState !== 'playing') {
            return 0;
        }
        
        // Check if animation is already active
        const isAnimationActive = this.animationSystem?.isHardDropActive();
        if (this.pieceSystem) {
            const dropDistance = this.pieceSystem.hardDrop();
            if (dropDistance > 0) {
                this.gameManager.addScore(dropDistance * 2, 'hard_drop'); // Hard drop bonus
                this.eventSystem?.emit('PLAYER_ACTION', { type: 'drop', hard: true });
                this.audioSystem?.playSound('drop');
                
                // Line clears and piece spawning are handled automatically via PIECE_LOCKED events
            }
            return dropDistance;
        }
        return 0;
    }

    async rotatePieceCW() {
        // CRITICAL FIX: Keine Piece-Bewegung während Pause
        const gameState = this.gameManager?.getState();
        if (gameState !== 'playing') {
            return false;
        }
        
        // REMOVED: Hard drop animation blocking - was too aggressive
        // Line clears need to work!
        
        if (this.pieceSystem) {
            const result = this.pieceSystem.rotatePiece(1);
            if (result) {
                this.eventSystem?.emit('PIECE_ROTATE', { direction: 'cw' });
                this.eventSystem?.emit('PLAYER_ACTION', { type: 'rotate', direction: 'cw' });
                this.audioSystem?.playSound('rotate');
            }
            return result;
        }
        return false;
    }

    async rotatePieceCCW() {
        // CRITICAL FIX: Keine Piece-Bewegung während Pause
        const gameState = this.gameManager?.getState();
        if (gameState !== 'playing') {
            return false;
        }
        
        // REMOVED: Hard drop animation blocking - was too aggressive
        // Line clears need to work!
        
        if (this.pieceSystem) {
            const result = this.pieceSystem.rotatePiece(-1);
            if (result) {
                this.eventSystem?.emit('PIECE_ROTATE', { direction: 'ccw' });
                this.eventSystem?.emit('PLAYER_ACTION', { type: 'rotate', direction: 'ccw' });
                this.audioSystem?.playSound('rotate');
            }
            return result;
        }
        return false;
    }

    async holdPiece() {
        // CRITICAL FIX: Keine Piece-Bewegung während Pause
        const gameState = this.gameManager?.getState();
        if (gameState !== 'playing') {
            return false;
        }
        
        if (this.pieceSystem) {
            const result = this.pieceSystem.holdPiece();
            if (result && result.success) {
                this.eventSystem?.emit('PIECE_HOLD', {
                    heldPiece: result.heldPiece,
                    currentPiece: result.currentPiece
                });
                this.eventSystem?.emit('PLAYER_ACTION', { type: 'hold' });
                this.audioSystem?.playSound('hold');
                this.uiFacade?.updateHoldPiece(result.heldPiece);
                
                // FALLBACK: Get nextPieces from PieceSystem if needed
                if (this.pieceSystem?.getNextPieces) {
                    const nextPieces = this.pieceSystem.getNextPieces();
                    this.uiFacade?.updateNextPieces(nextPieces);
                }
            }
            return result;
        }
        return false;
    }

    // === System Commands ===

    async saveGame() {
        const gameState = this.getGameState();
        const result = await this.storageSystem?.saveGameState(gameState);
        
        if (result) {
            this.notificationManager?.showStatus('Game Saved!', 'success');
        } else {
            this.notificationManager?.showError('Failed to save game');
        }
        
        return result;
    }

    async loadGame() {
        const gameState = await this.storageSystem?.loadGameState();
        
        if (gameState) {
            await this.gameManager.loadState(gameState);
            await this.uiFacade?.refreshAllUI();
            this.notificationManager?.showStatus('Game Loaded!', 'success');
            return true;
        } else {
            this.notificationManager?.showError('No saved game found');
            return false;
        }
    }

    async changeTheme(themeName) {
        try {
            const result = await this.themeApplier?.setTheme(themeName);
            if (result) {
                this.eventSystem?.emit('THEME_CHANGE', { theme: themeName });
                
                if (this.notificationManager) {
                    this.notificationManager.showStatus(`Theme changed to ${themeName}`, 'info');
                } else {
                }
            } else {
            }
            
            return result;
            
        } catch (error) {
            return false;
        }
    }

    async toggleSound() {
        const isMuted = await this.audioSystem?.toggleMute();
        
        // CRITICAL FIX: audioSystem.toggleMute() returns isMuted (true = muted, false = enabled)
        // We need to invert this for our UI logic
        const soundEnabled = !isMuted;
        
        const status = soundEnabled ? 'enabled' : 'disabled';
        this.notificationManager?.showStatus(`Sound ${status}`, 'info');
        
        // Return soundEnabled (not isMuted) for consistent UI logic
        return soundEnabled;
    }

    // === Event Handlers ===

    onScoreUpdate(scoreData) {
        this.uiFacade?.updateGameStats(scoreData);
        
        if (scoreData.points > 0) {
            this.notificationManager?.showScore(scoreData.points, scoreData.multiplier || 1);
        }
    }

    onLevelUp(levelData) {
        this.notificationManager?.showLevelUp(levelData.level);
        this.audioSystem?.playGameSound('levelUp');
    }

    onLinesCleared(clearData) {
        this.gameManager?.updateScore(clearData.points);
        this.gameManager?.updateLines(clearData.count);
        
        // 🐟 FIX: NICHT sofort UI_UPDATE emittieren - MetricsSystem macht das nach Update
        // Das verhindert Lines-Flash von 0 → korrekter Wert
        // this.eventSystem?.emit('UI_UPDATE', this.getGameState());
    }

    onUIUpdate(gameData) {
        this.uiFacade?.updateGameStats(gameData);
    }

    // === Central Event Handlers ===

    handlePieceLocked(data) {
        // If no lines were found, spawn next piece immediately
        if (data.linesFound === 0) {
            this.spawnNextPiece();
        }
        // If lines were found, wait for LINE_CLEAR_COMPLETE event
        else {
        }
    }

    handleLinesCleared(data) {
        this.spawnNextPiece();
    }

    /**
     * Handles NEW_GAME_REQUESTED events from UI components (Game Over Modal)
     * Follows existing architecture: Event → Command execution
     */
    handleNewGameRequested(data) {
        // Validate request source and type
        if (data?.source === 'GameOverModal' && data?.resetType === 'FULL_RESET') {
            // Execute existing NEW_GAME command through Command Pattern
            this.executeCommand('NEW_GAME').then(result => {
                if (result) {
                } else {
                }
            }).catch(error => {
            });
        } else {
        }
    }

    handleThemeChangeRequested(data) {
        // Validate theme change request
        if (data?.theme) {
            // Execute existing CHANGE_THEME command through Command Pattern
            this.executeCommand('CHANGE_THEME', data.theme).then(result => {
                if (result) {
                } else {
                }
            }).catch(error => {
            });
        } else {
        }
    }

    handleSoundToggleRequested(data) {
        // Execute existing TOGGLE_SOUND command through Command Pattern
        this.executeCommand('TOGGLE_SOUND').then(result => {
            if (result !== undefined) {
                // Update sound button icon
                this.updateSoundButtonIcon(result);
            } else {
            }
        }).catch(error => {
        });
    }

    updateSoundButtonIcon(soundEnabled) {
        try {
            const soundBtn = document.getElementById('sound-btn');
            if (soundBtn) {
                // Icon change: 🔊 (enabled) ↔ 🔇 (disabled)
                const newIcon = soundEnabled ? '🔊' : '🔇';
                const newTitle = soundEnabled ? 'Mute Sound' : 'Enable Sound';
                
                soundBtn.textContent = newIcon;
                soundBtn.title = newTitle;
            } else {
            }
        } catch (error) {
        }
    }

    handleFullscreenToggleRequested(data) {
        try {
            const isCurrentlyFullscreen = !!document.fullscreenElement;
            if (isCurrentlyFullscreen) {
                // Exit fullscreen
                document.exitFullscreen().then(() => {
                    this.notificationManager?.showStatus('Exited fullscreen', 'info');
                }).catch(error => {
                    this.notificationManager?.showStatus('Failed to exit fullscreen', 'error');
                });
            } else {
                // Enter fullscreen
                document.documentElement.requestFullscreen().then(() => {
                    this.notificationManager?.showStatus('Entered fullscreen', 'info');
                }).catch(error => {
                    this.notificationManager?.showStatus('Failed to enter fullscreen', 'error');
                });
            }
        } catch (error) {
            this.notificationManager?.showStatus('Fullscreen not supported', 'error');
        }
    }

    updateFullscreenButtonIcon(isFullscreen) {
        try {
            const fullscreenBtn = document.getElementById('fullscreen-btn');
            if (fullscreenBtn) {
                // Icon change: ⛶ (enter fullscreen) ↔ ⛉ (exit fullscreen)
                const newIcon = isFullscreen ? '⛉' : '⛶';
                const newTitle = isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen';
                
                fullscreenBtn.textContent = newIcon;
                fullscreenBtn.title = newTitle;
            } else {
            }
        } catch (error) {
        }
    }

    /**
     * Handle Input Commands from InputSystem (Clean Architecture)
     * InputSystem -> EventSystem -> GameOrchestrator -> Command Pattern
     */
    handleInputCommand(command) {
        // Route input commands to corresponding game commands
        this.executeCommand(command).catch(error => {
        });
    }

    /**
     * Handle Settings Button Events (Clean Architecture)
     * SettingsManager UI → Event → GameOrchestrator → Command Pattern
     */
    handleSettingsButtonClicked(data) {
        // Route settings button clicks through proper Command Pattern
        this.executeCommand('OPEN_SETTINGS').then(result => {
            if (result) {
                this.log(`Settings opened via ${data.source} button`);
            } else {
                this.warn(`Failed to open settings via ${data.source} button`);
            }
        }).catch(error => {
            this.error('Settings button click handler error:', error);
        });
    }

    handleSettingsCloseRequested(data) {
        // Route settings close requests through proper Command Pattern
        this.executeCommand('CLOSE_SETTINGS').then(result => {
            if (result) {
                this.log(`Settings closed via ${data.source}`);
            } else {
                this.warn(`Failed to close settings via ${data.source}`);
            }
        }).catch(error => {
            this.error('Settings close request handler error:', error);
        });
    }

    spawnNextPiece() {
        if (this.pieceSystem) {
            const spawnResult = this.pieceSystem.spawnNextPiece();
            if (!spawnResult.success) {
                this.executeCommand('GAME_OVER');
            } else {
                // 🐟 CLEAN ARCHITECTURE: NO manual CanvasRenderer calls
                // CanvasRenderer listens to piece spawn events automatically
                
                // COORDINATED: Force render to show new piece and updated previews
                if (this.canvasRenderer) {
                    this.canvasRenderer.render();
                }
            }
        }
    }

    // === Helper Methods ===

    getGameState() {
        // 🐟 CLEAN ARCHITECTURE: Konsolidierte UI-Daten aus BEIDEN Systemen
        // MetricsSystem hat authoritative Lines-Daten, GameManager hat Score/Level
        const metricsData = this.metricsSystem?.getCurrentMetrics();
        
        return {
            // 🐟 FIX: Lines aus MetricsSystem nehmen (authoritative source)
            score: this.gameManager?.getScore() || 0,
            level: this.gameManager?.getLevel() || 1,
            lines: metricsData?.lines || 0,  // 🐟 MetricsSystem als Lines-Authority
            
            // System data
            status: this.gameManager?.getState(),
            board: this.gameBoardCore?.getBoardState(),
            metrics: metricsData,
            performance: this.performanceMetrics
        };
    }

    updatePerformanceMetrics() {
        this.performanceMetrics.frameCount++;
        this.performanceMetrics.averageFrameTime = 
            (this.performanceMetrics.averageFrameTime + this.deltaTime) / 2;
    }

    // === Status and Debug ===

    getStatus() {
        return {
            ...super.getStatus(),
            isRunning: this.isRunning,
            gameLoopActive: !!this.gameLoopId,
            commandsExecuted: this.performanceMetrics.commandsExecuted,
            registeredCommands: this.commands?.size || 0,
            performance: this.performanceMetrics
        };
    }

    debug() {
    }

    /**
     * Logging helpers
     */
    log(...args) {
        console.log(`[GameOrchestrator]`, ...args);
    }

    warn(...args) {
        console.warn(`[GameOrchestrator]`, ...args);
    }

    error(...args) {
        console.error(`[GameOrchestrator]`, ...args);
    }
}

// === Ende GameOrchestrator ===
