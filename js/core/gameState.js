/**
 * TETRIS DELUXE - Game State Management
 * Advanced state management with event integration
 */

import eventSystem, { GAME_EVENTS } from './eventSystem.js';

// Game State Constants
export const GAME_STATES = {
    LOADING: 'loading',
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'game_over',
    SETTINGS: 'settings'
};

export const GAME_MODES = {
    MARATHON: 'marathon',
    SPRINT: 'sprint',
    ULTRA: 'ultra',
    SURVIVAL: 'survival'
};

class GameState {
    constructor() {
        this.state = {
            // Game State
            currentState: GAME_STATES.LOADING,
            gameMode: GAME_MODES.MARATHON,
            
            // Game Board
            board: this.createEmptyBoard(),
            boardWidth: 10,
            boardHeight: 20,
            
            // Current Piece
            currentPiece: null,
            currentPieceX: 0,
            currentPieceY: 0,
            currentPieceRotation: 0,
            
            // Piece Queue
            nextPieces: [],
            heldPiece: null,
            canHold: true,
            
            // Score & Progress
            score: 0,
            level: 1,
            lines: 0,
            totalPieces: 0,
            
            // Statistics
            statistics: {
                piecesPerSecond: 0,
                attacksPerMinute: 0,
                efficiency: 0,
                tSpins: 0,
                tetrises: 0,
                perfectClears: 0,
                maxCombo: 0,
                currentCombo: 0
            },
            
            // Timing
            gameStartTime: 0,
            totalGameTime: 0,
            lastFrameTime: 0,
            dropTime: 0,
            lockDelay: 500,
            
            // Game Settings
            settings: {
                ghostPiece: true,
                holdEnabled: true,
                nextPiecesCount: 5,
                lockDelay: 500,
                softDropSpeed: 50,
                hardDrop: true,
                
                // Graphics
                theme: 'classic',
                particleEffects: true,
                screenShake: true,
                animations: true,
                showFPS: false,
                
                // Audio
                masterVolume: 0.7,
                musicVolume: 0.5,
                sfxVolume: 0.8,
                audioTheme: 'classic',
                
                // Controls
                controls: {
                    moveLeft: 'ArrowLeft',
                    moveRight: 'ArrowRight',
                    softDrop: 'ArrowDown',
                    hardDrop: 'Space',
                    rotateCW: 'ArrowUp',
                    rotateCCW: 'KeyZ',
                    hold: 'KeyC',
                    pause: 'KeyP'
                }
            },
            
            // Performance
            performance: {
                fps: 60,
                averageFPS: 60,
                frameCount: 0,
                lastFPSUpdate: 0
            }
        };
        
        this.subscribers = new Map();
        this.history = [];
        this.maxHistorySize = 100;
        
        this.initializeEventListeners();
    }

    /**
     * Initialize event system listeners
     */
    initializeEventListeners() {
        // REMOVED: Let TetrisGame coordinate GAME_START
        // REMOVED: Let TetrisGame coordinate GAME_PAUSE
        // REMOVED: Let TetrisGame coordinate GAME_RESUME
        // REMOVED: Let TetrisGame coordinate GAME_OVER
        // REMOVED: Conflicted with TetrisGame restart - let TetrisGame handle restart coordination
        
        // Remove duplicate scoring events - let ScoringSystem handle these
        // eventSystem.on(GAME_EVENTS.SCORE_UPDATE, (event) => this.updateScore(event.data));
        // eventSystem.on(GAME_EVENTS.LEVEL_UP, () => this.levelUp());
        // eventSystem.on(GAME_EVENTS.LINE_CLEAR, (event) => this.handleLineClear(event.data));
    }

    /**
     * Create empty game board
     */
    createEmptyBoard() {
        return Array(20).fill().map(() => Array(10).fill(0));
    }

    /**
     * Get current state
     */
    get() {
        return { ...this.state };
    }

    /**
     * Get specific state property
     */
    getProperty(path) {
        return path.split('.').reduce((obj, key) => obj?.[key], this.state);
    }

    /**
     * Update state
     */
    setState(updates, saveToHistory = true) {
        if (saveToHistory) {
            this.saveToHistory();
        }
        
        const oldState = { ...this.state };
        this.state = this.deepMerge(this.state, updates);
        
        // Notify subscribers
        this.notifySubscribers(oldState, this.state);
        
        // Emit state change event
        eventSystem.emit('state:change', {
            oldState,
            newState: this.state,
            updates
        });
    }

    /**
     * Subscribe to state changes
     */
    subscribe(callback, filter = null) {
        const id = this.generateId();
        this.subscribers.set(id, { callback, filter });
        return id;
    }

    /**
     * Unsubscribe from state changes
     */
    unsubscribe(id) {
        return this.subscribers.delete(id);
    }

    /**
     * Notify all subscribers
     */
    notifySubscribers(oldState, newState) {
        for (const [id, subscriber] of this.subscribers) {
            try {
                if (!subscriber.filter || subscriber.filter(oldState, newState)) {
                    subscriber.callback(newState, oldState);
                }
            } catch (error) {
                console.error(`Error in state subscriber ${id}:`, error);
            }
        }
    }

    /**
     * Game control methods
     */
    startGame() {
        this.setState({
            currentState: GAME_STATES.PLAYING,
            gameStartTime: Date.now(),
            score: 0,
            level: 1,
            lines: 0,
            totalPieces: 0,
            board: this.createEmptyBoard(),
            statistics: {
                ...this.state.statistics,
                currentCombo: 0,
                piecesPerSecond: 0
            }
        });
    }

    pauseGame() {
        if (this.state.currentState === GAME_STATES.PLAYING) {
            this.setState({
                currentState: GAME_STATES.PAUSED
            });
        }
    }

    resumeGame() {
        if (this.state.currentState === GAME_STATES.PAUSED) {
            this.setState({
                currentState: GAME_STATES.PLAYING
            });
        }
    }

    gameOver() {
        this.setState({
            currentState: GAME_STATES.GAME_OVER,
            totalGameTime: Date.now() - this.state.gameStartTime
        });
        
        // Calculate final statistics
        this.calculateFinalStatistics();
    }

    restartGame() {
        this.startGame();
    }

    /**
     * Score and progression methods
     */
    updateScore(scoreData) {
        const { points, lines, reason } = scoreData;
        
        this.setState({
            score: this.state.score + points,
            lines: this.state.lines + lines
        });
        
        // Check for level up
        const newLevel = Math.floor(this.state.lines / 10) + 1;
        if (newLevel > this.state.level) {
            eventSystem.emit(GAME_EVENTS.LEVEL_UP);
        }
    }

    levelUp() {
        const newLevel = this.state.level + 1;
        this.setState({
            level: newLevel,
            dropTime: Math.max(50, 1000 - (newLevel * 50))
        });
    }

    handleLineClear(lineClearData) {
        const { linesCleared, isTSpin, isPerfectClear } = lineClearData;
        
        // Update statistics
        const statistics = { ...this.state.statistics };
        
        if (linesCleared === 4) {
            statistics.tetrises++;
        }
        
        if (isTSpin) {
            statistics.tSpins++;
        }
        
        if (isPerfectClear) {
            statistics.perfectClears++;
        }
        
        // Update combo
        if (linesCleared > 0) {
            statistics.currentCombo++;
            statistics.maxCombo = Math.max(statistics.maxCombo, statistics.currentCombo);
        } else {
            statistics.currentCombo = 0;
        }
        
        this.setState({ statistics });
    }

    /**
     * Performance tracking
     */
    updatePerformance(fps) {
        const performance = { ...this.state.performance };
        performance.fps = fps;
        performance.frameCount++;
        
        const now = Date.now();
        if (now - performance.lastFPSUpdate > 1000) {
            performance.averageFPS = Math.round(
                (performance.averageFPS * 0.9) + (fps * 0.1)
            );
            performance.lastFPSUpdate = now;
        }
        
        this.setState({ performance });
        
        // Emit performance warning if needed (ignore invalid FPS readings)
        if (fps < 30 && fps > 5) {
            eventSystem.emit(GAME_EVENTS.PERFORMANCE_WARNING, { fps });
        }
    }

    /**
     * Settings management
     */
    updateSettings(settingsUpdate) {
        this.setState({
            settings: this.deepMerge(this.state.settings, settingsUpdate)
        });
    }

    /**
     * History management
     */
    saveToHistory() {
        this.history.push({
            state: JSON.parse(JSON.stringify(this.state)),
            timestamp: Date.now()
        });
        
        if (this.history.length > this.maxHistorySize) {
            this.history.shift();
        }
    }

    undo() {
        if (this.history.length > 0) {
            const previousState = this.history.pop();
            this.state = previousState.state;
            this.notifySubscribers({}, this.state);
        }
    }

    /**
     * Calculate final game statistics
     */
    calculateFinalStatistics() {
        const gameTime = (Date.now() - this.state.gameStartTime) / 1000;
        const statistics = { ...this.state.statistics };
        
        statistics.piecesPerSecond = this.state.totalPieces / gameTime;
        statistics.attacksPerMinute = (statistics.tetrises + statistics.tSpins) / (gameTime / 60);
        statistics.efficiency = this.state.lines / this.state.totalPieces;
        
        this.setState({ statistics });
    }

    /**
     * Utility methods
     */
    deepMerge(target, source) {
        const result = { ...target };
        
        for (const key in source) {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                result[key] = this.deepMerge(target[key] || {}, source[key]);
            } else {
                result[key] = source[key];
            }
        }
        
        return result;
    }

    generateId() {
        return `subscriber_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Debug methods
     */
    debug() {
        console.log('Game State Debug:', this.state);
        console.log('Subscribers:', this.subscribers.size);
        console.log('History size:', this.history.length);
    }

    reset() {
        this.state = {
            ...this.state,
            currentState: GAME_STATES.MENU,
            board: this.createEmptyBoard(),
            score: 0,
            level: 1,
            lines: 0,
            totalPieces: 0,
            statistics: {
                piecesPerSecond: 0,
                attacksPerMinute: 0,
                efficiency: 0,
                tSpins: 0,
                tetrises: 0,
                perfectClears: 0,
                maxCombo: 0,
                currentCombo: 0
            }
        };
        
        this.history = [];
    }
}

// Create global game state instance
const gameState = new GameState();

// Export as default and named export
export default gameState;
export { GameState };

// Make available globally for debugging
if (typeof window !== 'undefined') {
    window.TetrisGameState = gameState;
    window.GAME_STATES = GAME_STATES;
    window.GAME_MODES = GAME_MODES;
}