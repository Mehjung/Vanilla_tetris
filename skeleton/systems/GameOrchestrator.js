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
        
        // Listen for UI update events and forward to UIFacade
        this.eventSystem.on('UI_UPDATE', (gameData) => {
            console.log('🎮 GameOrchestrator: UI_UPDATE event received, forwarding to UIFacade');
            this.onUIUpdate(gameData);
        });
        
        console.log('GameOrchestrator: Event listeners registered');
    }

    async onStart() {
        console.log('GameOrchestrator: Starting game orchestration...');
        
        this.isRunning = true;
        await this.startGameLoop();
        
        // Emit initial UI update
        this.eventSystem?.emit('UI_UPDATE', this.getGameState());
        
        // Show welcome message after a frame to ensure all systems are ready
        requestAnimationFrame(() => {
            this.showWelcomeMessage();
        });
    }

    showWelcomeMessage() {
        if (this.gameStartState === 'WAITING_FOR_START' && this.notificationManager?.isReady()) {
            this.welcomeMessageId = this.notificationManager.showWelcomeMessage();
            console.log('GameOrchestrator: Welcome message displayed, waiting for user input');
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
        
        this.eventSystem?.emit('GAME_START');
        this.notificationManager?.showStatus('Game Started!', 'success');
        
        return true;
    }

    async firstGameStart() {
        console.log('GameOrchestrator: First game start - spawning first piece...');
        
        // Hide welcome message
        if (this.notificationManager && this.welcomeMessageId) {
            this.notificationManager.hideWelcomeMessage();
            this.welcomeMessageId = null;
        }
        
        // Change to playing state
        this.gameStartState = 'PLAYING';
        
        // Enable input and start actual gameplay
        await this.gameManager.startNewGame();
        
        // CRITICAL: Spawn first piece to start gameplay
        if (this.pieceSystem) {
            const spawnResult = this.pieceSystem.spawnNextPiece();
            if (!spawnResult.success) {
                console.error('GameOrchestrator: Failed to spawn first piece:', spawnResult.reason);
                await this.executeCommand('GAME_OVER');
                return false;
            }
            console.log('GameOrchestrator: First piece spawned successfully:', spawnResult.piece.type);
        }
        
        this.eventSystem?.emit('FIRST_GAME_START');
        this.notificationManager?.showStatus('Game Started!', 'success');
        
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
        
        console.log(`GameOrchestrator: Space pressed in state: ${this.gameStartState}, game: ${currentGameState}`);
        
        // Legacy-Pattern: Space-Verhalten basierend auf aktuellem State
        if (this.gameStartState === 'WAITING_FOR_START') {
            // Initial game start
            await this.executeCommand('FIRST_GAME_START');
        } else if (currentGameState === 'playing') {
            // Pause game
            await this.executeCommand('PAUSE_GAME');
        } else if (currentGameState === 'paused') {
            // Resume game
            await this.executeCommand('RESUME_GAME');
        } else if (currentGameState === 'game_over') {
            // Restart game
            await this.executeCommand('RESTART_GAME');
        }
        
        return true;
    }

    async pauseGame() {
        this.gameManager.pauseGame(); // Not async in GameManager
        this.eventSystem?.emit('GAME_PAUSE');
        this.notificationManager?.showStatus('Game Paused', 'info');
        return true;
    }

    async resumeGame() {
        this.gameManager.resumeGame(); // Not async in GameManager
        this.eventSystem?.emit('GAME_RESUME');
        this.notificationManager?.showStatus('Game Resumed', 'success');
        return true;
    }

    async restartGame() {
        // Reset game start state for potential restart
        this.gameStartState = 'PLAYING';
        
        await this.gameManager.restartGame();
        await this.gameBoardCore.reset();
        await this.uiFacade.refreshAllUI();
        
        this.eventSystem?.emit('GAME_RESTART');
        this.notificationManager?.showStatus('Game Restarted!', 'info');
        return true;
    }

    async stopGame() {
        await this.gameManager.stopGame();
        this.eventSystem?.emit('GAME_STOP');
        return true;
    }

    async gameOver() {
        console.log('GameOrchestrator: Game Over triggered');
        
        // End current game
        await this.gameManager.endGame();
        
        // Reset game start state for potential restart
        this.gameStartState = 'WAITING_FOR_START';
        
        // Show game over notification
        this.notificationManager?.showStatus('Game Over!', 'error');
        
        this.eventSystem?.emit('GAME_OVER');
        return true;
    }

    // === Piece Commands ===

    async movePieceLeft() {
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
        if (this.pieceSystem) {
            const result = this.pieceSystem.holdPiece();
            if (result && result.success) {
                this.eventSystem?.emit('PIECE_HOLD');
                this.eventSystem?.emit('PLAYER_ACTION', { type: 'hold' });
                this.audioSystem?.playSound('hold');
                this.uiFacade?.updateHoldPiece(result.heldPiece);
                this.uiFacade?.updateNextPieces(this.pieceSystem.getNextPieces());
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
        const result = await this.themeApplier?.setTheme(themeName);
        
        if (result) {
            this.eventSystem?.emit('THEME_CHANGE', { theme: themeName });
            this.notificationManager?.showStatus(`Theme changed to ${themeName}`, 'info');
        }
        
        return result;
    }

    async toggleSound() {
        const result = await this.audioSystem?.toggleMute();
        const status = result ? 'enabled' : 'disabled';
        this.notificationManager?.showStatus(`Sound ${status}`, 'info');
        return result;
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
        
        // Update UI
        this.eventSystem?.emit('UI_UPDATE', this.getGameState());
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

    spawnNextPiece() {
        if (this.pieceSystem) {
            const spawnResult = this.pieceSystem.spawnNextPiece();
            if (!spawnResult.success) {
                console.log('GameOrchestrator: Game Over - cannot spawn next piece');
                this.executeCommand('GAME_OVER');
            } else {
                console.log('✅ GameOrchestrator: New piece spawned successfully, triggering render');
                // DIRECT SOLUTION: Force render immediately instead of relying on events
                if (this.canvasRenderer) {
                    this.canvasRenderer.render();
                }
            }
        }
    }

    // === Helper Methods ===

    getGameState() {
        return {
            // UI-compatible format (direct properties using correct getters)
            score: this.gameManager?.getScore() || 0,
            level: this.gameManager?.getLevel() || 1,
            lines: this.gameManager?.getLines() || 0,
            
            // System data
            status: this.gameManager?.getState(),
            board: this.gameBoardCore?.getBoardState(),
            metrics: this.metricsSystem?.getCurrentMetrics(),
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