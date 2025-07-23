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
        
        // Event System
        this.eventBus = new Map();
        this.eventQueue = [];
        this.isProcessingEvents = false;
        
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
            commandsExecuted: 0,
            eventsProcessed: 0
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
        // Core game events
        this.registerEventType('GAME_START');
        this.registerEventType('GAME_PAUSE');
        this.registerEventType('GAME_RESUME');
        this.registerEventType('GAME_OVER');
        this.registerEventType('GAME_RESTART');
        
        // Piece events
        this.registerEventType('PIECE_SPAWN');
        this.registerEventType('PIECE_MOVE');
        this.registerEventType('PIECE_ROTATE');
        this.registerEventType('PIECE_DROP');
        this.registerEventType('PIECE_LOCK');
        
        // Line clear events
        this.registerEventType('LINES_DETECTED');
        this.registerEventType('LINES_CLEARING');
        this.registerEventType('LINES_CLEARED');
        
        // Score events
        this.registerEventType('SCORE_UPDATE');
        this.registerEventType('LEVEL_UP');
        this.registerEventType('COMBO_UPDATE');
        
        // UI events
        this.registerEventType('UI_UPDATE');
        this.registerEventType('NOTIFICATION_SHOW');
        this.registerEventType('THEME_CHANGE');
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
        // GameManager events
        this.addEventListener('SCORE_UPDATE', this.onScoreUpdate.bind(this));
        this.addEventListener('LEVEL_UP', this.onLevelUp.bind(this));
        
        // LineClearCoordinator events
        this.addEventListener('LINES_CLEARED', this.onLinesCleared.bind(this));
        
        // UI events
        this.addEventListener('UI_UPDATE', this.onUIUpdate.bind(this));
    }

    async onStart() {
        console.log('GameOrchestrator: Starting game orchestration...');
        
        this.isRunning = true;
        await this.startGameLoop();
        
        // Emit initial UI update
        this.emitEvent('UI_UPDATE', this.getGameState());
        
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
            
            
            // Process events
            this.processEventQueue();
            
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
            
            // Emit command executed event
            this.emitEvent('COMMAND_EXECUTED', { command, result });
            
            return result;
            
        } catch (error) {
            console.error(`GameOrchestrator: Command execution failed: ${commandName}`, error);
            command.error = error;
            this.commandHistory.push(command);
            return false;
        }
    }

    // === Event System Implementation ===

    registerEventType(eventType) {
        if (!this.eventBus.has(eventType)) {
            this.eventBus.set(eventType, []);
        }
    }

    addEventListener(eventType, callback) {
        if (!this.eventBus.has(eventType)) {
            this.registerEventType(eventType);
        }
        this.eventBus.get(eventType).push(callback);
    }

    removeEventListener(eventType, callback) {
        if (this.eventBus.has(eventType)) {
            const listeners = this.eventBus.get(eventType);
            const index = listeners.indexOf(callback);
            if (index > -1) {
                listeners.splice(index, 1);
            }
        }
    }

    emitEvent(eventType, data = null) {
        const event = {
            type: eventType,
            data: data,
            timestamp: Date.now()
        };
        
        this.eventQueue.push(event);
        
        // Process immediately if not already processing
        if (!this.isProcessingEvents) {
            this.processEventQueue();
        }
    }

    processEventQueue() {
        if (this.isProcessingEvents || this.eventQueue.length === 0) {
            return;
        }
        
        this.isProcessingEvents = true;
        
        while (this.eventQueue.length > 0) {
            const event = this.eventQueue.shift();
            this.processEvent(event);
            this.performanceMetrics.eventsProcessed++;
        }
        
        this.isProcessingEvents = false;
    }

    processEvent(event) {
        if (!this.eventBus.has(event.type)) {
            return;
        }
        
        const listeners = this.eventBus.get(event.type);
        for (const listener of listeners) {
            try {
                listener(event.data);
            } catch (error) {
                console.error(`GameOrchestrator: Event listener error for ${event.type}:`, error);
            }
        }
    }

    // === Game Commands ===

    async startGame() {
        console.log('GameOrchestrator: Starting new game...');
        
        await this.gameManager.startNewGame();
        await this.gameBoardCore.reset();
        await this.uiFacade.refreshAllUI();
        
        this.emitEvent('GAME_START');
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
        
        this.emitEvent('FIRST_GAME_START');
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
        this.emitEvent('GAME_PAUSE');
        this.notificationManager?.showStatus('Game Paused', 'info');
        return true;
    }

    async resumeGame() {
        this.gameManager.resumeGame(); // Not async in GameManager
        this.emitEvent('GAME_RESUME');
        this.notificationManager?.showStatus('Game Resumed', 'success');
        return true;
    }

    async restartGame() {
        // Reset game start state for potential restart
        this.gameStartState = 'PLAYING';
        
        await this.gameManager.restartGame();
        await this.gameBoardCore.reset();
        await this.uiFacade.refreshAllUI();
        
        this.emitEvent('GAME_RESTART');
        this.notificationManager?.showStatus('Game Restarted!', 'info');
        return true;
    }

    async stopGame() {
        await this.gameManager.stopGame();
        this.emitEvent('GAME_STOP');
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
        
        this.emitEvent('GAME_OVER');
        return true;
    }

    // === Piece Commands ===

    async movePieceLeft() {
        if (this.pieceSystem) {
            const result = this.pieceSystem.movePiece(-1, 0);
            if (result) {
                this.emitEvent('PIECE_MOVE', { direction: 'left' });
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
                this.emitEvent('PIECE_MOVE', { direction: 'right' });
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
                this.emitEvent('PIECE_MOVE', { direction: 'down' });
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
                this.emitEvent('PIECE_DROP', { distance: dropDistance });
                this.gameManager.addScore(dropDistance * 2, 'hard_drop'); // Hard drop bonus
                this.audioSystem?.playSound('drop');
                
                // Check for line clears after piece is locked
                await this.checkAndClearLines();
                
                // Spawn next piece
                const spawnResult = this.pieceSystem.spawnNextPiece();
                if (!spawnResult.success) {
                    console.log('GameOrchestrator: Game Over - cannot spawn next piece');
                    await this.executeCommand('GAME_OVER');
                } else {
                    // Force render update after spawning new piece
                    this.emitEvent('UI_UPDATE', this.getGameState());
                }
            }
            return dropDistance;
        }
        return 0;
    }

    async rotatePieceCW() {
        if (this.pieceSystem) {
            const result = this.pieceSystem.rotatePiece(1);
            if (result) {
                this.emitEvent('PIECE_ROTATE', { direction: 'cw' });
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
                this.emitEvent('PIECE_ROTATE', { direction: 'ccw' });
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
                this.emitEvent('PIECE_HOLD');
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
            this.emitEvent('THEME_CHANGE', { theme: themeName });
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
        this.emitEvent('UI_UPDATE', this.getGameState());
    }

    onUIUpdate(gameData) {
        this.uiFacade?.updateGameStats(gameData);
    }

    // === Helper Methods ===

    async checkAndClearLines() {
        if (this.lineClearCoordinator) {
            return await this.lineClearCoordinator.checkAndClearLines();
        }
        return false;
    }

    getGameState() {
        return {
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
            eventsProcessed: this.performanceMetrics.eventsProcessed,
            registeredCommands: this.commands?.size || 0,
            registeredEvents: this.eventBus.size,
            eventQueueLength: this.eventQueue.length,
            performance: this.performanceMetrics
        };
    }

    debug() {
        console.log('GameOrchestrator Debug:');
        console.log('Running:', this.isRunning);
        console.log('Game Loop:', !!this.gameLoopId);
        console.log('Performance:', this.performanceMetrics);
        console.log('Commands:', this.commands?.size || 0);
        console.log('Events:', this.eventBus.size);
        console.log('Event Queue:', this.eventQueue.length);
        console.log('Command History:', this.commandHistory.length);
    }
}