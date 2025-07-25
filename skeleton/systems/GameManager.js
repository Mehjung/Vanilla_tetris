/**
 * GameManager.js
 * 
 * Phase 2: Core Game State Management System
 * - Ersetzt GameState.js mit zyklenfreier Architektur
 * - Zentrales State Management ohne Mixed Concerns
 * - Event-driven State Transitions
 * - Validation und Persistence Integration
 */

import IGameSystem from '../interfaces/IGameSystem.js';

class GameManager extends IGameSystem {
    constructor() {
        super();
        
        // Game state
        this.gameState = {
            status: 'idle',
            score: 0,
            level: 1,
            lines: 0,
            fallSpeed: 1000,
            isPaused: false,
            isGameOver: false,
            gameStartTime: null,
            pausedTime: 0,
            totalPlayTime: 0,
            combo: 0
        };
        
        // 🐟 CLEAN ARCHITECTURE: GameManager = Game Statistics ONLY
        this.statistics = {
            piecesPlaced: 0,
            linesCleared: {
                single: 0,
                double: 0,
                triple: 0,
                tetris: 0
            },
            perfectClears: 0,
            maxCombo: 0
            // 🐟 REMOVED: actionsPerMinute, piecesPerSecond -> MetricsSystem responsibility
        };

        // State change listeners
        this.stateListeners = new Map();
        
        // 🐟 REMOVED: Performance tracking -> MetricsSystem responsibility
        // this.lastActionTime = 0;
        // this.actionCount = 0;
    }

    /**
     * Initialize GameManager with dependencies
     */
    async onInitialize() {
        this.configManager = this.dependentSystems.ConfigManager;
        this.storageSystem = this.dependentSystems.StorageSystem;
        this.eventSystem = this.systemFactory.eventSystem;
        
        // Load configuration
        const gameConfig = this.configManager.getSystemConfig('game');
        this.gameState.fallSpeed = gameConfig.fallSpeed || 1000;
        
        // Initialize state from storage if available
        await this.loadPersistedState();
        
        // Setup event listeners for scoring
        this.setupEventListeners();
        
        this.log('GameManager initialized with state:', this.gameState.status);
    }

    /**
     * Start lifecycle
     */
    async onStart() {
        this.log('GameManager started');
    }

    /**
     * Stop lifecycle  
     */
    async onStop() {
        await this.saveCurrentState();
        this.log('GameManager stopped');
    }

    // === Game Control Methods ===

    /**
     * Start a new game
     */
    async startNewGame() {
        console.log(`🎮 [NEW GAME MANAGER] Starting new game...`);
        
        this.validateStateTransition('playing');
        
        // Reset game state
        this.gameState = {
            ...this.gameState,
            status: 'playing',
            score: 0,
            level: 1,
            lines: 0,
            combo: 0,
            isPaused: false,
            gameStartTime: Date.now(),
            pausedTime: 0,
            totalPlayTime: 0
        };

        // Reset statistics
        this.resetStatistics();
        
        this.notifyStateChange('gameStarted', this.gameState);
        
        // Emit UI update event for fresh start
        this.emitUIUpdate();
        
        console.log(`🎮 [NEW GAME MANAGER] New game started successfully - Level: ${this.gameState.level}, Score: ${this.gameState.score}`);
        
        return this.gameState;
    }

    /**
     * Pause the game
     */
    pauseGame() {
        if (this.gameState.status !== 'playing') {
            this.log('Cannot pause game - not playing');
            return false;
        }

        this.gameState.status = 'paused';
        this.gameState.isPaused = true;
        this.gameState.pauseStartTime = Date.now();
        
        this.notifyStateChange('gamePaused', this.gameState);
        this.log('Game paused');
        
        return true;
    }

    /**
     * Resume the game
     */
    resumeGame() {
        if (this.gameState.status !== 'paused') {
            this.log('Cannot resume game - not paused');
            return false;
        }

        // Track paused time
        if (this.gameState.pauseStartTime) {
            this.gameState.pausedTime += Date.now() - this.gameState.pauseStartTime;
            delete this.gameState.pauseStartTime;
        }

        this.gameState.status = 'playing';
        this.gameState.isPaused = false;
        
        this.notifyStateChange('gameResumed', this.gameState);
        this.log('Game resumed');
        
        return true;
    }

    /**
     * Toggle pause state
     */
    togglePause() {
        return this.gameState.isPaused ? this.resumeGame() : this.pauseGame();
    }

    /**
     * End current game
     */
    async endGame() {
        if (this.gameState.status === 'idle') {
            return false;
        }

        const finalScore = this.gameState.score;
        const finalLevel = this.gameState.level;
        const finalLines = this.gameState.lines;

        // 🐟 CLEAN: Total play time calculated by MetricsSystem
        // this.calculateTotalPlayTime(); -> MetricsSystem responsibility

        this.gameState.status = 'game_over';
        
        // Save high score if applicable
        await this.handleHighScore(finalScore);
        
        this.notifyStateChange('gameEnded', {
            score: finalScore,
            level: finalLevel,
            lines: finalLines,
            playTime: this.gameState.totalPlayTime,
            statistics: { ...this.statistics }
        });
        
        this.log(`Game ended - Score: ${finalScore}, Level: ${finalLevel}, Lines: ${finalLines}`);
        
        return true;
    }

    /**
     * Restart the game
     */
    async restartGame() {
        await this.endGame();
        return await this.startNewGame();
    }

    // === Score and Level Management ===

    /**
     * Add score points
     */
    addScore(points, reason = 'unknown') {
        if (this.gameState.status !== 'playing') {
            return false;
        }

        this.gameState.score += points;
        console.log(`🎮 [NEW GAME MANAGER] Score added: +${points} points (${reason}) - New total: ${this.gameState.score}`);
        
        // Check for level up
        this.checkLevelUp();
        
        this.notifyStateChange('scoreChanged', {
            score: this.gameState.score,
            pointsAdded: points,
            reason: reason
        });

        // Emit UI update event
        this.emitUIUpdate();
        
        return true;
    }

    /**
     * Add cleared lines and calculate score
     */
    addLines(linesCleared, lineTypes = []) {
        if (this.gameState.status !== 'playing' || linesCleared === 0) {
            return false;
        }

        this.gameState.lines += linesCleared;
        console.log(`🎮 [NEW GAME MANAGER] Lines cleared: ${linesCleared} - New total: ${this.gameState.lines} - Combo: ${this.gameState.combo + 1}`);
        
        // Calculate score based on line clear type
        const baseScore = this.calculateLineScore(linesCleared, lineTypes);
        const comboBonus = this.calculateComboBonus();
        const levelMultiplier = this.gameState.level;
        
        const totalScore = (baseScore + comboBonus) * levelMultiplier;
        
        this.addScore(totalScore, `${linesCleared} lines cleared`);
        
        // Update statistics
        this.updateLineClearStatistics(linesCleared, lineTypes);
        
        // Update combo
        this.gameState.combo += 1;
        if (this.gameState.combo > this.statistics.maxCombo) {
            this.statistics.maxCombo = this.gameState.combo;
            console.log(`🎮 [NEW GAME MANAGER] New max combo record: ${this.statistics.maxCombo}`);
        }
        
        this.notifyStateChange('linesCleared', {
            linesCleared,
            totalLines: this.gameState.lines,
            score: totalScore,
            combo: this.gameState.combo
        });

        // Emit UI update event
        this.emitUIUpdate();
        
        return true;
    }

    /**
     * Reset combo (when no lines cleared)
     */
    resetCombo() {
        if (this.gameState.combo > 0) {
            this.gameState.combo = 0;
            this.notifyStateChange('comboReset', { combo: 0 });
        }
    }

    /**
     * Add placed piece statistics
     */
    addPiecePlaced() {
        if (this.gameState.status !== 'playing') {
            return;
        }

        // 🐟 CLEAN ARCHITECTURE: GameManager = Game Statistics ONLY
        this.statistics.piecesPlaced++;
        // 🐟 REMOVED: updatePerformanceMetrics() -> MetricsSystem responsibility
        
        this.notifyStateChange('piecePlaced', {
            piecesPlaced: this.statistics.piecesPlaced
        });
    }

    // === State Getters ===

    /**
     * Get current score
     */
    getScore() {
        return this.gameState.score;
    }

    /**
     * Get current level
     */
    getLevel() {
        return this.gameState.level;
    }

    /**
     * Get lines cleared
     */
    getLines() {
        return this.gameState.lines;
    }

    /**
     * Get current game state
     */
    getState() {
        return this.gameState.status;
    }

    /**
     * Get full game state (for debugging/save)
     */
    getFullState() {
        return {
            gameState: { ...this.gameState },
            statistics: { ...this.statistics }
        };
    }

    /**
     * Get game statistics
     */
    getStatistics() {
        // 🐟 CLEAN ARCHITECTURE: GameManager = Game Statistics ONLY
        // Performance metrics (PPS, APM) are retrieved from MetricsSystem
        return { ...this.statistics };
    }

    /**
     * Check if game is playing
     */
    isPlaying() {
        return this.gameState.status === 'playing';
    }

    /**
     * Check if game is paused
     */
    isPaused() {
        return this.gameState.status === 'paused';
    }

    /**
     * Check if game is over
     */
    isGameOver() {
        return this.gameState.status === 'game_over';
    }

    // === Event System ===

    /**
     * Add state change listener
     */
    addStateListener(event, callback) {
        if (!this.stateListeners.has(event)) {
            this.stateListeners.set(event, []);
        }
        this.stateListeners.get(event).push(callback);
    }

    /**
     * Remove state change listener
     */
    removeStateListener(event, callback) {
        if (this.stateListeners.has(event)) {
            const callbacks = this.stateListeners.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    /**
     * Notify state change listeners
     */
    notifyStateChange(event, data) {
        if (this.stateListeners.has(event)) {
            for (const callback of this.stateListeners.get(event)) {
                try {
                    callback(event, data);
                } catch (error) {
                    console.error(`GameManager: State listener error for ${event}:`, error);
                }
            }
        }

        // Also emit global event for system integration
        if (this.systemFactory && this.systemFactory.eventSystem) {
            this.systemFactory.eventSystem.emit(`game.${event}`, data);
        }
    }

    // === Event System Integration ===

    /**
     * Setup event listeners for scoring and game events
     */
    setupEventListeners() {
        if (!this.eventSystem) return;

        // Listen for line clear events from LineClearCoordinator
        this.eventSystem.on('LINES_CLEARED', (data) => {
            this.handleLinesCleared(data);
        });

        // Listen for piece placement events 
        this.eventSystem.on('PIECE_LOCKED', (data) => {
            this.handlePiecePlaced(data);
        });

        // Listen for UI update requests
        this.eventSystem.on('UI_UPDATE_REQUEST', () => {
            this.emitUIUpdate();
        });

        console.log('GameManager: Event listeners setup complete');
    }

    /**
     * Handle lines cleared event for scoring
     */
    handleLinesCleared(data) {
        const { lines, count, clearType } = data;
        console.log(`🎮 [GAME MANAGER] Lines cleared event: ${count} lines (${clearType})`);

        // Add lines to game state and calculate score
        this.addLines(count, clearType);
    }

    /**
     * Handle piece placed event
     */
    handlePiecePlaced(data) {
        // 🐟 CLEAN ARCHITECTURE: GameManager = Game Statistics ONLY
        this.statistics.piecesPlaced++;
        // 🐟 REMOVED: updatePerformanceMetrics() -> MetricsSystem responsibility
        this.resetCombo(); // Reset combo if no lines were cleared
    }

    /**
     * Emit UI update with current game state
     */
    emitUIUpdate() {
        this.eventSystem.emit('GAME_STATE_UPDATE', {
            score: this.gameState.score,
            lines: this.gameState.lines,
            level: this.gameState.level,
            status: this.gameState.status,
            statistics: this.statistics
        });
    }

    // === Internal Methods ===

    /**
     * Validate state transitions
     */
    validateStateTransition(newStatus) {
        const validTransitions = {
            'idle': ['playing'],
            'playing': ['paused', 'game_over', 'restarting'],
            'paused': ['playing', 'game_over', 'restarting'],
            'game_over': ['playing', 'idle'],
            'restarting': ['playing']
        };

        const currentStatus = this.gameState.status;
        if (!validTransitions[currentStatus]?.includes(newStatus)) {
            throw new Error(`Invalid state transition from ${currentStatus} to ${newStatus}`);
        }
    }

    /**
     * Check if level should increase
     */
    checkLevelUp() {
        const linesPerLevel = 10;
        const expectedLevel = Math.floor(this.gameState.lines / linesPerLevel) + 1;
        
        if (expectedLevel > this.gameState.level) {
            const oldLevel = this.gameState.level;
            this.gameState.level = expectedLevel;
            
            // Increase fall speed
            this.gameState.fallSpeed = Math.max(50, 1000 - (this.gameState.level - 1) * 50);
            
            this.notifyStateChange('levelUp', {
                oldLevel,
                newLevel: this.gameState.level,
                newFallSpeed: this.gameState.fallSpeed
            });
            
            this.log(`Level up! ${oldLevel} -> ${this.gameState.level}`);
        }
    }

    /**
     * Calculate score for line clears
     */
    calculateLineScore(linesCleared, lineTypes) {
        const scoreTable = {
            1: 100,  // Single
            2: 300,  // Double  
            3: 500,  // Triple
            4: 800   // Tetris
        };

        return scoreTable[linesCleared] || 0;
    }

    /**
     * Calculate combo bonus
     */
    calculateComboBonus() {
        return this.gameState.combo * 50;
    }

    /**
     * Update line clear statistics
     */
    updateLineClearStatistics(linesCleared, lineTypes) {
        const typeMap = {
            1: 'single',
            2: 'double', 
            3: 'triple',
            4: 'tetris'
        };

        const type = typeMap[linesCleared];
        if (type && this.statistics.linesCleared[type] !== undefined) {
            this.statistics.linesCleared[type]++;
        }
    }

    // 🐟 REMOVED: updatePerformanceMetrics() -> MetricsSystem responsibility

    // 🐟 REMOVED: getEffectivePlayTime() -> MetricsSystem responsibility

    // 🐟 REMOVED: calculateTotalPlayTime() -> MetricsSystem responsibility

    /**
     * Reset game statistics
     */
    resetStatistics() {
        // 🐟 CLEAN ARCHITECTURE: GameManager = Game Statistics ONLY
        // Performance metrics (PPS, APM) are handled by MetricsSystem
        this.statistics = {
            piecesPlaced: 0,
            linesCleared: {
                single: 0,
                double: 0,
                triple: 0,
                tetris: 0
            },
            perfectClears: 0,
            maxCombo: 0
            // 🐟 REMOVED: actionsPerMinute, piecesPerSecond -> MetricsSystem responsibility
        };
        
        // 🐟 REMOVED: actionCount, lastActionTime -> MetricsSystem responsibility
    }

    /**
     * Reset to initial state like F5 refresh
     * BEST PRACTICE: Complete clean state for New Game functionality
     */
    async resetToInitialState() {
        console.log('🎮 [GAME MANAGER] Resetting to initial state (like F5)...');
        
        // Reset game state to initial values
        this.gameState = {
            status: 'idle',
            score: 0,
            level: 1,
            lines: 0,
            fallSpeed: 1000,
            isPaused: false,
            isGameOver: false,
            sessionStartTime: null,
            totalPlayTime: 0,
            combo: 0
        };
        
        // Reset all statistics
        this.resetStatistics();
        
        // 🐟 SRP-FIX: Emit game.gameStarted für Complete System Reset (wie F5)
        // MetricsSystem und andere Systems brauchen Reset-Signal
        this.eventSystem.emit('game.gameStarted', {
            gameState: this.gameState,
            context: 'COMPLETE_RESET'
        });
        
        console.log('🎮 [GAME MANAGER] Reset to initial state completed - game.gameStarted emitted for system reset');
    }

    /**
     * Handle high score saving
     */
    async handleHighScore(score) {
        try {
            if (this.storageSystem) {
                const highScores = await this.storageSystem.getHighScores();
                const isHighScore = !highScores.length || score > Math.min(...highScores.map(hs => hs.score));
                
                if (isHighScore) {
                    await this.storageSystem.saveHighScore({
                        score,
                        level: this.gameState.level,
                        lines: this.gameState.lines,
                        playTime: this.gameState.totalPlayTime,
                        timestamp: Date.now()
                    });
                    
                    this.notifyStateChange('newHighScore', { score });
                }
            }
        } catch (error) {
            this.log('Failed to handle high score:', error);
        }
    }

    /**
     * Load persisted game state
     */
    async loadPersistedState() {
        try {
            if (this.storageSystem) {
                const savedState = await this.storageSystem.loadGameState();
                if (savedState && savedState.gameState) {
                    // Only restore if it's a valid non-playing state
                    if (savedState.gameState.status === 'idle') {
                        this.gameState = { ...this.gameState, ...savedState.gameState };
                        this.statistics = { ...this.statistics, ...savedState.statistics };
                        this.log('Loaded persisted game state');
                    }
                }
            }
        } catch (error) {
            this.log('Failed to load persisted state:', error);
        }
    }

    /**
     * Save current state
     */
    async saveCurrentState() {
        try {
            if (this.storageSystem) {
                await this.storageSystem.saveGameState({
                    gameState: this.gameState,
                    statistics: this.statistics,
                    timestamp: Date.now()
                });
                this.log('Saved current game state');
                return true;
            }
            return false;
        } catch (error) {
            this.log('Failed to save current state:', error);
            return false;
        }
    }

    /**
     * Internal logging
     */
    log(...args) {
        if (this.configManager?.getSystemConfig('game')?.debugMode) {
            console.log('[GameManager]', ...args);
        }
    }
}

export default GameManager;