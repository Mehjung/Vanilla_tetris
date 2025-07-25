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
            'GameManager', 'StorageSystem', 'AudioSystem',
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
    }

    async onInitialize() {
        console.log('GameOrchestrator: Initializing final orchestration system...');
        
        // Get all system references
        await this.initializeSystemReferences();
        
        // Setup Event System
        this.setupEventSystem();
        
        // Setup Command System
        this.setupCommandSystem();
        
        // Register event listeners
        this.registerEventListeners();
        
        console.log('GameOrchestrator: All systems orchestrated and ready');
    }

    async initializeSystemReferences() {
        // Phase 2: Core Systems
        this.gameManager = this.getDependency('GameManager');
        this.storageSystem = this.getDependency('StorageSystem');
        this.audioSystem = this.getDependency('AudioSystem');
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
    }

    setupEventSystem() {
        // No need to register event types - using DI EventSystem
        console.log('GameOrchestrator: Using dependency-injected EventSystem');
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
            console.error('GameOrchestrator: EventSystem not available for listeners');
            return;
        }
        
        // Listen for piece lock events
        this.eventSystem.on('PIECE_LOCKED', (data) => {
            console.log('🎮 GameOrchestrator: PIECE_LOCKED event received:', data);
            this.handlePieceLocked(data);
        });
        
        // Listen for line clear completion
        this.eventSystem.on('LINES_CLEARED', (data) => {
            console.log('🎮 GameOrchestrator: LINES_CLEARED event received:', data);
            this.handleLinesCleared(data);
        });
        
        // Listen for New Game requests from UI (Game Over Modal)
        this.eventSystem.on('NEW_GAME_REQUESTED', (data) => {
            console.log('🎮 GameOrchestrator: NEW_GAME_REQUESTED event received:', data);
            this.handleNewGameRequested(data);
        });
        
        // Listen for Input Commands from InputSystem (Clean Architecture)
        this.eventSystem.on('INPUT_COMMAND', (data) => {
            console.log('🎮 GameOrchestrator: INPUT_COMMAND event received:', data.command);
            this.handleInputCommand(data.command);
        });
        
        // REMOVED: UI_UPDATE forwarding - UIFacade now listens directly (Clean Architecture)
        
        // Listen for Theme Change requests from UIFacade (Clean Architecture)
        this.eventSystem.on('THEME_CHANGE_REQUESTED', (data) => {
            console.log('🎮 GameOrchestrator: THEME_CHANGE_REQUESTED event received:', data);
            this.handleThemeChangeRequested(data);
        });
        
        // Listen for Sound Toggle requests from UIFacade (Clean Architecture)
        this.eventSystem.on('SOUND_TOGGLE_REQUESTED', (data) => {
            console.log('🎮 GameOrchestrator: SOUND_TOGGLE_REQUESTED event received:', data);
            this.handleSoundToggleRequested(data);
        });
        
        // Listen for Fullscreen Toggle requests from UIFacade (Clean Architecture)
        this.eventSystem.on('FULLSCREEN_TOGGLE_REQUESTED', (data) => {
            console.log('🎮 GameOrchestrator: FULLSCREEN_TOGGLE_REQUESTED event received:', data);
            this.handleFullscreenToggleRequested(data);
        });
        
        // Listen for Fullscreen State Changes (ESC key, external changes)
        this.eventSystem.on('FULLSCREEN_STATE_CHANGED', (data) => {
            console.log('🎮 GameOrchestrator: FULLSCREEN_STATE_CHANGED event received:', data);
            this.updateFullscreenButtonIcon(data.isFullscreen);
        });
        
        console.log('GameOrchestrator: Event listeners registered');
    }

    async onStart() {
        console.log('GameOrchestrator: Starting game orchestration...');
        
        this.isRunning = true;
        await this.startGameLoop();
        
        // Emit initial UI update
        this.eventSystem?.emit('UI_UPDATE', this.getGameState());
        
        // Welcome message moved to Bootstrap after loading screen is hidden
    }

    showWelcomeMessage() {
        console.log('🔍 DEBUG: NotificationManager state -', 'isInitialized:', this.notificationManager?.isInitialized, 'container:', !!this.notificationManager?.notificationContainer);
        console.log('🔍 DEBUG: showWelcomeMessage called - gameStartState:', this.gameStartState);
        if (this.gameStartState === 'WAITING_FOR_START' && this.notificationManager?.isReady()) {
            console.log('🔍 DEBUG: Calling showWelcomeMessage on NotificationManager');
            this.welcomeMessageId = this.notificationManager.showWelcomeMessage();
            console.log('🔍 DEBUG: Welcome message ID returned:', this.welcomeMessageId);
            console.log('GameOrchestrator: Welcome message displayed, waiting for user input');
        } else {
            console.log('🔍 DEBUG: Conditions not met - gameStartState:', this.gameStartState, 'isReady:', this.notificationManager?.isReady());
        }
    }

    async onStop() {
        console.log('GameOrchestrator: Stopping game orchestration...');
        
        this.isRunning = false;
        if (this.gameLoopId) {
            cancelAnimationFrame(this.gameLoopId);
            this.gameLoopId = null;
        }
    }

    // === Game Loop ===

    async startGameLoop() {
        console.log('🔄 [GAME LOOP] Starting game loop...');
        
        const gameLoop = (currentTime) => {
            if (!this.isRunning) {
                console.log('⚠️ [GAME LOOP] Game loop stopping - isRunning = false');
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
        console.log('🚀 [GAME LOOP] Game loop started with ID:', this.gameLoopId);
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
                this.eventSystem?.emit('UI_UPDATE', this.getGameState());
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
            console.warn(`GameOrchestrator: Unknown command: ${commandName}`);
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
            console.error(`GameOrchestrator: Command execution failed: ${commandName}`, error);
            command.error = error;
            this.commandHistory.push(command);
            return false;
        }
    }

    // === Event System removed - using DI EventSystem ===

    // === Game Commands ===

    async startGame() {
        console.log('GameOrchestrator: Starting new game...');
        
        await this.gameManager.startNewGame();
        await this.gameBoardCore.reset();
        await this.uiFacade.refreshAllUI();
        
        // 🐟 ENTFERNT: Doppeltes Event - GameManager emittiert bereits game.gameStarted
        // this.eventSystem?.emit('GAME_START');
        // Legacy System zeigt bereits korrekte Start-Notification
        
        return true;
    }

    async firstGameStart() {
        console.log('🎮 [GAME ORCHESTRATOR] First game start - SEQUENTIAL coordination...');
        
        // STEP 1: Hide welcome message
        if (this.notificationManager && this.welcomeMessageId) {
            this.notificationManager.hideWelcomeMessage();
            this.welcomeMessageId = null;
        }
        
        // STEP 2: Change internal state
        this.gameStartState = 'PLAYING';
        
        // STEP 3: Initialize game systems (SEQUENTIAL, no events yet)
        await this.gameManager.startNewGame();
        await this.gameBoardCore.reset();
        
        // STEP 4: Spawn first piece
        if (this.pieceSystem) {
            const spawnResult = this.pieceSystem.spawnNextPiece();
            if (!spawnResult.success) {
                console.error('GameOrchestrator: Failed to spawn first piece:', spawnResult.reason);
                await this.executeCommand('GAME_OVER');
                return false;
            }
            console.log('GameOrchestrator: First piece spawned successfully:', spawnResult.piece.type);
        }
        
        // STEP 5: Update UI state (COORDINATED, after all systems ready)
        this.uiFacade?.updateGameState('playing');
        
        // 🐟 ENTFERNT: Doppeltes Event - GameManager hat bereits game.gameStarted emittiert
        // this.eventSystem?.emit('FIRST_GAME_START');
        // Legacy System zeigt bereits korrekte Start-Notification
        
        console.log('🎮 [GAME ORCHESTRATOR] First game start completed - all systems coordinated');
        return true;
    }

    // Context-sensitive Space handler (übertragen aus Legacy)
    async handleSpacePressed() {
        // BEST PRACTICE: Initialize audio on first user gesture
        if (this.audioSystem && !this.audioSystem.audioContextReady) {
            console.log('GameOrchestrator: Initializing audio on first user gesture');
            await this.audioSystem.initializeOnUserGesture();
        }
        
        const currentGameState = this.gameManager?.getState() || 'idle';
        
        console.log(`🎮 [SPACE DEBUG] Space pressed - gameStartState: ${this.gameStartState}, gameState: ${currentGameState}`);
        
        // Legacy-Pattern: Space-Verhalten basierend auf aktuellem State
        if (this.gameStartState === 'WAITING_FOR_START') {
            // Initial game start
            console.log('🎮 [SPACE DEBUG] Executing FIRST_GAME_START');
            await this.executeCommand('FIRST_GAME_START');
        } else if (currentGameState === 'playing') {
            // Pause game
            console.log('🎮 [SPACE DEBUG] Executing PAUSE_GAME');
            await this.executeCommand('PAUSE_GAME');
        } else if (currentGameState === 'paused') {
            // Resume game  
            console.log('🎮 [SPACE DEBUG] Executing RESUME_GAME');
            await this.executeCommand('RESUME_GAME');
        } else if (currentGameState === 'game_over') {
            // Restart game
            console.log('🎮 [SPACE DEBUG] Executing RESTART_GAME');
            await this.executeCommand('RESTART_GAME');
        } else {
            console.warn(`🎮 [SPACE DEBUG] Unhandled state combination: ${this.gameStartState}/${currentGameState}`);
        }
        
        return true;
    }

    async pauseGame() {
        // COORDINATED: Update game state, then UI, then events
        this.gameManager.pauseGame(); // Not async in GameManager
        this.uiFacade?.updateGameState('paused');
        this.eventSystem?.emit('GAME_PAUSE');
        this.notificationManager?.showStatus('Game Paused', 'info');
        return true;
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
        console.log('🎮 [GAME ORCHESTRATOR] Restart game - CLEAN ARCHITECTURE restart...');
        
        // COORDINATED: System state, then game logic, then UI, then events
        this.gameStartState = 'PLAYING';
        
        // 🐟 CLEAN ARCHITECTURE: GameOrchestrator = Coordination ONLY
        // NO direct system calls - everything through events
        
        console.log('🐟 CLEAN: Calling gameManager.restartGame() - will emit game.gameStarted event');
        await this.gameManager.restartGame();
        console.log('🐟 CLEAN: gameManager.restartGame() completed - events emitted');
        
        console.log('🐟 CLEAN: Calling gameBoardCore.reset()');
        await this.gameBoardCore.reset();
        console.log('🐟 CLEAN: gameBoardCore.reset() completed');
        
        // 🐟 CLEAN: PieceSystem reset through method call (acceptable - direct dependency)
        if (this.pieceSystem && this.pieceSystem.reset) {
            console.log('🐟 CLEAN: Calling pieceSystem.reset()');
            this.pieceSystem.reset();
            console.log('🐟 CLEAN: pieceSystem.reset() completed');
        }
        
        // 🐟 CLEAN: Spawn first piece - this will trigger events automatically
        if (this.pieceSystem) {
            console.log('🐟 CLEAN: Spawning first piece - events will handle display updates');
            const spawnResult = this.pieceSystem.spawnNextPiece();
            if (!spawnResult.success) {
                console.error('GameOrchestrator: Failed to spawn piece on restart');
                await this.executeCommand('GAME_OVER');
                return false;
            }
            console.log('🐟 CLEAN: First piece spawned - events will update displays automatically');
        }
        
        // 🐟 CLEAN ARCHITECTURE: NO manual CanvasRenderer calls
        // CanvasRenderer listens to events and updates automatically
        
        // COORDINATED: Update UI state AFTER all systems are ready
        this.uiFacade?.updateGameState('playing');
        
        // Legacy System zeigt bereits korrekte Start-Notification
        
        console.log('🎮 [GAME ORCHESTRATOR] New Game completed - Single Responsibility');
        return true;
    }

    async newGame() {
        console.log('🎮 [GAME ORCHESTRATOR] New Game - FULL RESET like F5...');
        
        // COORDINATED: Complete reset like F5 refresh
        this.gameStartState = 'WAITING_FOR_START';
        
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
        this.eventSystem?.emit('UI_UPDATE', currentGameState);
        
        // Show welcome message like initial load
        this.showWelcomeMessage();
        
        // Legacy System zeigt bereits korrekte Start-Notification
        
        console.log('🎮 [GAME ORCHESTRATOR] New Game completed - Single Responsibility');
        return true;
    }

    async stopGame() {
        await this.gameManager.stopGame();
        this.eventSystem?.emit('GAME_STOP');
        return true;
    }

    async gameOver() {
        console.log('GameOrchestrator: Game Over triggered - COORDINATED cleanup');
        
        // COORDINATED: Game state, then UI, then events
        await this.gameManager.endGame();
        this.gameStartState = 'WAITING_FOR_START';
        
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
        
        console.log('🎮 [GAME ORCHESTRATOR] Game Over completed - modal displayed');
        return true;
    }

    // === Piece Commands ===

    async movePieceLeft() {
        // CRITICAL FIX: Keine Piece-Bewegung während Pause
        const gameState = this.gameManager?.getState();
        if (gameState !== 'playing') {
            console.log(`🎮 GameOrchestrator: MOVE_LEFT blocked - game state: ${gameState}`);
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
            console.log(`🎮 GameOrchestrator: MOVE_RIGHT blocked - game state: ${gameState}`);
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
            console.log(`🎮 GameOrchestrator: SOFT_DROP blocked - game state: ${gameState}`);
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
        console.log('🎬 [HARD DROP DEBUG] GameOrchestrator.hardDrop() called');
        
        // CRITICAL FIX: Keine Piece-Bewegung während Pause
        const gameState = this.gameManager?.getState();
        console.log(`🎬 [HARD DROP DEBUG] Game state: ${gameState}`);
        
        if (gameState !== 'playing') {
            console.log(`🎮 GameOrchestrator: HARD_DROP blocked - game state: ${gameState}`);
            return 0;
        }
        
        // Check if animation is already active
        const isAnimationActive = this.animationSystem?.isHardDropActive();
        console.log(`🎬 [HARD DROP DEBUG] Animation already active: ${isAnimationActive}`);
        
        if (this.pieceSystem) {
            console.log('🎬 [HARD DROP DEBUG] Calling PieceSystem.hardDrop()');
            const dropDistance = this.pieceSystem.hardDrop();
            console.log(`🎬 [HARD DROP DEBUG] Drop distance returned: ${dropDistance}`);
            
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
            console.log(`🎮 GameOrchestrator: ROTATE_CW blocked - game state: ${gameState}`);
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
            console.log(`🎮 GameOrchestrator: ROTATE_CCW blocked - game state: ${gameState}`);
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
            console.log(`🎮 GameOrchestrator: HOLD_PIECE blocked - game state: ${gameState}`);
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
        console.log('🎮 [CHANGETHE DEBUG] changeTheme called with:', themeName);
        console.log('🎮 [CHANGETHE DEBUG] themeApplier available:', !!this.themeApplier);
        console.log('🎮 [CHANGETHE DEBUG] notificationManager available:', !!this.notificationManager);
        
        try {
            console.log('🎮 [CHANGETHE DEBUG] About to call themeApplier.setTheme...');
            const result = await this.themeApplier?.setTheme(themeName);
            console.log('🎮 [CHANGETHE DEBUG] themeApplier.setTheme result:', result);
            
            if (result) {
                console.log('🎮 [CHANGETHE DEBUG] Theme change successful, emitting event and showing toast');
                this.eventSystem?.emit('THEME_CHANGE', { theme: themeName });
                
                if (this.notificationManager) {
                    console.log('🎮 [CHANGETHE DEBUG] Calling notificationManager.showStatus');
                    this.notificationManager.showStatus(`Theme changed to ${themeName}`, 'info');
                    console.log('🎮 [CHANGETHE DEBUG] notificationManager.showStatus called');
                } else {
                    console.error('🎮 [CHANGETHE DEBUG] notificationManager is null/undefined!');
                }
            } else {
                console.error('🎮 [CHANGETHE DEBUG] Theme change failed - themeApplier.setTheme returned false');
            }
            
            return result;
            
        } catch (error) {
            console.error('🎮 [CHANGETHE DEBUG] Error in changeTheme:', error);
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
        
        console.log(`🎆 [GAME ORCHESTRATOR] Lines cleared: ${clearData.count} lines - UI wird von MetricsSystem aktualisiert`);
    }

    onUIUpdate(gameData) {
        this.uiFacade?.updateGameStats(gameData);
    }

    // === Central Event Handlers ===

    handlePieceLocked(data) {
        console.log('🎮 [GAME ORCHESTRATOR] handlePieceLocked called with data:', data);
        
        // If no lines were found, spawn next piece immediately
        if (data.linesFound === 0) {
            console.log('🚀 [GAME ORCHESTRATOR] No lines found, spawning next piece immediately');
            this.spawnNextPiece();
        }
        // If lines were found, wait for LINE_CLEAR_COMPLETE event
        else {
            console.log(`⏳ [GAME ORCHESTRATOR] ${data.linesFound} lines found, waiting for line clear completion`);
        }
    }

    handleLinesCleared(data) {
        console.log(`🎆 [GAME ORCHESTRATOR] handleLinesCleared called: ${data.count} lines cleared, spawning next piece`);
        this.spawnNextPiece();
    }

    /**
     * Handles NEW_GAME_REQUESTED events from UI components (Game Over Modal)
     * Follows existing architecture: Event → Command execution
     */
    handleNewGameRequested(data) {
        console.log('🎮 [GAME ORCHESTRATOR] handleNewGameRequested called:', data);
        
        // Validate request source and type
        if (data?.source === 'GameOverModal' && data?.resetType === 'FULL_RESET') {
            console.log('🎮 [GAME ORCHESTRATOR] Executing NEW_GAME command from Game Over Modal');
            
            // Execute existing NEW_GAME command through Command Pattern
            this.executeCommand('NEW_GAME').then(result => {
                if (result) {
                    console.log('🎮 [GAME ORCHESTRATOR] NEW_GAME command executed successfully');
                } else {
                    console.error('🎮 [GAME ORCHESTRATOR] NEW_GAME command failed');
                }
            }).catch(error => {
                console.error('🎮 [GAME ORCHESTRATOR] Error executing NEW_GAME command:', error);
            });
        } else {
            console.warn('🎮 [GAME ORCHESTRATOR] Invalid NEW_GAME_REQUESTED data:', data);
        }
    }

    handleThemeChangeRequested(data) {
        console.log('🎮 [GAME ORCHESTRATOR] handleThemeChangeRequested called:', data);
        
        // Validate theme change request
        if (data?.theme) {
            console.log(`🎮 [GAME ORCHESTRATOR] Executing CHANGE_THEME command for: ${data.theme}`);
            
            // Execute existing CHANGE_THEME command through Command Pattern
            this.executeCommand('CHANGE_THEME', data.theme).then(result => {
                if (result) {
                    console.log(`🎮 [GAME ORCHESTRATOR] CHANGE_THEME command executed successfully for: ${data.theme}`);
                } else {
                    console.error(`🎮 [GAME ORCHESTRATOR] CHANGE_THEME command failed for: ${data.theme}`);
                }
            }).catch(error => {
                console.error('🎮 [GAME ORCHESTRATOR] Error executing CHANGE_THEME command:', error);
            });
        } else {
            console.warn('🎮 [GAME ORCHESTRATOR] Invalid THEME_CHANGE_REQUESTED data:', data);
        }
    }

    handleSoundToggleRequested(data) {
        console.log('🔊 [GAME ORCHESTRATOR] handleSoundToggleRequested called:', data);
        
        // Execute existing TOGGLE_SOUND command through Command Pattern
        this.executeCommand('TOGGLE_SOUND').then(result => {
            if (result !== undefined) {
                console.log(`🔊 [GAME ORCHESTRATOR] TOGGLE_SOUND command executed successfully, sound is now: ${result ? 'enabled' : 'disabled'}`);
                
                // Update sound button icon
                this.updateSoundButtonIcon(result);
            } else {
                console.error('🔊 [GAME ORCHESTRATOR] TOGGLE_SOUND command failed');
            }
        }).catch(error => {
            console.error('🔊 [GAME ORCHESTRATOR] Error executing TOGGLE_SOUND command:', error);
        });
    }

    updateSoundButtonIcon(soundEnabled) {
        console.log(`🔊 [GAME ORCHESTRATOR] updateSoundButtonIcon called with soundEnabled: ${soundEnabled}`);
        
        try {
            const soundBtn = document.getElementById('sound-btn');
            if (soundBtn) {
                // Icon change: 🔊 (enabled) ↔ 🔇 (disabled)
                const newIcon = soundEnabled ? '🔊' : '🔇';
                const newTitle = soundEnabled ? 'Mute Sound' : 'Enable Sound';
                
                soundBtn.textContent = newIcon;
                soundBtn.title = newTitle;
                
                console.log(`🔊 [GAME ORCHESTRATOR] Sound button icon updated to: ${newIcon}`);
            } else {
                console.warn('🔊 [GAME ORCHESTRATOR] Sound button not found for icon update');
            }
        } catch (error) {
            console.error('🔊 [GAME ORCHESTRATOR] Error updating sound button icon:', error);
        }
    }

    handleFullscreenToggleRequested(data) {
        console.log('⛶ [GAME ORCHESTRATOR] handleFullscreenToggleRequested called:', data);
        
        try {
            const isCurrentlyFullscreen = !!document.fullscreenElement;
            console.log('⛶ [GAME ORCHESTRATOR] Current fullscreen state:', isCurrentlyFullscreen);
            
            if (isCurrentlyFullscreen) {
                // Exit fullscreen
                console.log('⛶ [GAME ORCHESTRATOR] Exiting fullscreen...');
                document.exitFullscreen().then(() => {
                    console.log('⛶ [GAME ORCHESTRATOR] Successfully exited fullscreen');
                    this.notificationManager?.showStatus('Exited fullscreen', 'info');
                }).catch(error => {
                    console.error('⛶ [GAME ORCHESTRATOR] Error exiting fullscreen:', error);
                    this.notificationManager?.showStatus('Failed to exit fullscreen', 'error');
                });
            } else {
                // Enter fullscreen
                console.log('⛶ [GAME ORCHESTRATOR] Entering fullscreen...');
                document.documentElement.requestFullscreen().then(() => {
                    console.log('⛶ [GAME ORCHESTRATOR] Successfully entered fullscreen');
                    this.notificationManager?.showStatus('Entered fullscreen', 'info');
                }).catch(error => {
                    console.error('⛶ [GAME ORCHESTRATOR] Error entering fullscreen:', error);
                    this.notificationManager?.showStatus('Failed to enter fullscreen', 'error');
                });
            }
        } catch (error) {
            console.error('⛶ [GAME ORCHESTRATOR] Error in handleFullscreenToggleRequested:', error);
            this.notificationManager?.showStatus('Fullscreen not supported', 'error');
        }
    }

    updateFullscreenButtonIcon(isFullscreen) {
        console.log(`⛶ [GAME ORCHESTRATOR] updateFullscreenButtonIcon called with isFullscreen: ${isFullscreen}`);
        
        try {
            const fullscreenBtn = document.getElementById('fullscreen-btn');
            if (fullscreenBtn) {
                // Icon change: ⛶ (enter fullscreen) ↔ ⛉ (exit fullscreen)
                const newIcon = isFullscreen ? '⛉' : '⛶';
                const newTitle = isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen';
                
                fullscreenBtn.textContent = newIcon;
                fullscreenBtn.title = newTitle;
                
                console.log(`⛶ [GAME ORCHESTRATOR] Fullscreen button icon updated to: ${newIcon}`);
            } else {
                console.warn('⛶ [GAME ORCHESTRATOR] Fullscreen button not found for icon update');
            }
        } catch (error) {
            console.error('⛶ [GAME ORCHESTRATOR] Error updating fullscreen button icon:', error);
        }
    }

    /**
     * Handle Input Commands from InputSystem (Clean Architecture)
     * InputSystem -> EventSystem -> GameOrchestrator -> Command Pattern
     */
    handleInputCommand(command) {
        console.log('🎹 [INPUT ROUTING] Input command received:', command);
        
        // Route input commands to corresponding game commands
        this.executeCommand(command).catch(error => {
            console.error('🎮 [GAME ORCHESTRATOR] Input command execution failed:', command, error);
        });
    }

    spawnNextPiece() {
        if (this.pieceSystem) {
            const spawnResult = this.pieceSystem.spawnNextPiece();
            if (!spawnResult.success) {
                console.log('GameOrchestrator: Game Over - cannot spawn next piece');
                this.executeCommand('GAME_OVER');
            } else {
                console.log('✅ GameOrchestrator: New piece spawned successfully');
                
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
        console.log('GameOrchestrator Debug:');
        console.log('Running:', this.isRunning);
        console.log('Game Loop:', !!this.gameLoopId);
        console.log('Performance:', this.performanceMetrics);
        console.log('Commands:', this.commands?.size || 0);
        console.log('Command History:', this.commandHistory.length);
    }
}

// === Ende GameOrchestrator ===
