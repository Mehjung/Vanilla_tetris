/**
 * Tetris Deluxe - Scoring System
 * Advanced scoring with T-spins, combos, and statistics
 */

import eventSystem, { GAME_EVENTS } from '../core/eventSystem.js';
import gameState from '../core/gameState.js';

/**
 * Scoring constants
 */
export const SCORING_CONFIG = {
    SINGLE: 100,
    DOUBLE: 300, 
    TRIPLE: 500,
    TETRIS: 800,
    T_SPIN_MINI: 100,
    T_SPIN_SINGLE: 800,
    T_SPIN_DOUBLE: 1200,
    T_SPIN_TRIPLE: 1600,
    SOFT_DROP: 1,
    HARD_DROP: 2,
    COMBO_BASE: 50,
    PERFECT_CLEAR: 10000
};

/**
 * Level progression constants
 */
export const LEVEL_CONFIG = {
    LINES_PER_LEVEL: 10,
    MAX_LEVEL: 30,
    INITIAL_FALL_TIME: 1000, // ms
    MIN_FALL_TIME: 50,       // ms
    SPEEDUP_FACTOR: 0.8
};

/**
 * Advanced scoring system with T-spins, combos, and statistics
 */
export class ScoringSystem {
    constructor() {
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.combo = 0;
        this.backToBack = 0;
        
        // Advanced statistics
        this.statistics = {
            totalPieces: 0,
            singles: 0,
            doubles: 0,
            triples: 0,
            tetrises: 0,
            tSpins: {
                mini: 0,
                single: 0,
                double: 0,
                triple: 0
            },
            perfectClears: 0,
            maxCombo: 0,
            maxBackToBack: 0,
            piecesPerSecond: 0,
            attacksPerMinute: 0,
            efficiency: 0
        };
        
        // Timing statistics
        this.gameStartTime = 0;
        this.lastPieceTime = 0;
        this.totalDropTime = 0;
        
        this.setupEventListeners();
    }

    /**
     * Setup event system listeners
     */
    setupEventListeners() {
        eventSystem.on(GAME_EVENTS.LINE_CLEAR_COMPLETE, (event) => {
            this.handleLineClear(event.data);
        });
        
        eventSystem.on(GAME_EVENTS.PIECE_LOCK, (event) => {
            this.handlePieceLock(event.data);
        });
        
        eventSystem.on(GAME_EVENTS.PIECE_HARD_DROP, (event) => {
            this.handleHardDrop(event.data);
        });
        
        eventSystem.on(GAME_EVENTS.PIECE_MOVE, (event) => {
            // Check if piece moved down (soft drop)
            if (event.data && event.data.direction === 'down') {
                this.handleSoftDrop();
            }
        });
        
        // REMOVED: TetrisGame will call startGame() directly
        
        // REMOVED: TetrisGame now handles restart coordination directly
    }

    /**
     * Start game timing
     */
    startGame() {
        this.gameStartTime = Date.now();
        this.lastPieceTime = this.gameStartTime;
    }

    /**
     * Handle line clearing
     */
    handleLineClear(data) {
        console.log('📊 LINE_CLEAR_COMPLETE received:', data);
        const { lines: lineCount, isTSpin, isMini, isPerfectClear } = data;
        
        if (lineCount === 0) return;
        
        let points = 0;
        let isSpecialMove = false;
        
        // Calculate base points
        if (isTSpin) {
            isSpecialMove = true;
            if (isMini) {
                points = SCORING_CONFIG.T_SPIN_MINI;
                this.statistics.tSpins.mini++;
            } else {
                switch (lineCount) {
                    case 1:
                        points = SCORING_CONFIG.T_SPIN_SINGLE;
                        this.statistics.tSpins.single++;
                        break;
                    case 2:
                        points = SCORING_CONFIG.T_SPIN_DOUBLE;
                        this.statistics.tSpins.double++;
                        break;
                    case 3:
                        points = SCORING_CONFIG.T_SPIN_TRIPLE;
                        this.statistics.tSpins.triple++;
                        break;
                }
            }
        } else {
            switch (lineCount) {
                case 1:
                    points = SCORING_CONFIG.SINGLE;
                    this.statistics.singles++;
                    break;
                case 2:
                    points = SCORING_CONFIG.DOUBLE;
                    this.statistics.doubles++;
                    break;
                case 3:
                    points = SCORING_CONFIG.TRIPLE;
                    this.statistics.triples++;
                    break;
                case 4:
                    points = SCORING_CONFIG.TETRIS;
                    this.statistics.tetrises++;
                    isSpecialMove = true;
                    break;
            }
        }
        
        // Apply level multiplier
        points *= this.level;
        
        // Handle back-to-back bonus
        if (isSpecialMove) {
            if (this.backToBack > 0) {
                points = Math.floor(points * 1.5); // 50% bonus
            }
            this.backToBack++;
            this.statistics.maxBackToBack = Math.max(this.statistics.maxBackToBack, this.backToBack);
        } else {
            this.backToBack = 0;
        }
        
        // Handle combo bonus
        if (lineCount > 0) {
            this.combo++;
            const comboBonus = SCORING_CONFIG.COMBO_BASE * this.combo * this.level;
            points += comboBonus;
            this.statistics.maxCombo = Math.max(this.statistics.maxCombo, this.combo);
        } else {
            this.combo = 0;
        }
        
        // Perfect clear bonus
        if (isPerfectClear) {
            points += SCORING_CONFIG.PERFECT_CLEAR;
            this.statistics.perfectClears++;
        }
        
        // Update totals
        this.score += points;
        this.lines += lineCount;
        
        // Check for level up
        this.checkLevelUp();
        
        // Update game state
        this.updateGameState();
        
        // Emit scoring event
        eventSystem.emit(GAME_EVENTS.SCORE_UPDATE, {
            points: points,
            totalScore: this.score,
            level: this.level,
            lines: this.lines,
            combo: this.combo,
            backToBack: this.backToBack,
            isSpecialMove: isSpecialMove,
            isTSpin: isTSpin,
            isPerfectClear: isPerfectClear
        });
        
        console.log(`💯 Score: +${points} (Total: ${this.score.toLocaleString()}) | Level: ${this.level} | Lines: ${this.lines}`);
    }

    /**
     * Handle piece locking
     */
    handlePieceLock(data) {
        this.statistics.totalPieces++;
        this.lastPieceTime = Date.now();
        
        // Update timing statistics
        this.updateTimingStatistics();
    }

    /**
     * Handle hard drop
     */
    handleHardDrop(data) {
        const points = data.distance * SCORING_CONFIG.HARD_DROP;
        this.score += points;
        this.updateGameState();
        
        eventSystem.emit(GAME_EVENTS.SCORE_UPDATE, {
            points: points,
            totalScore: this.score,
            type: 'hard_drop',
            distance: data.distance
        });
    }

    /**
     * Handle soft drop
     */
    handleSoftDrop() {
        this.score += SCORING_CONFIG.SOFT_DROP;
        this.updateGameState();
    }

    /**
     * Check for level up
     */
    checkLevelUp() {
        const newLevel = Math.min(
            Math.floor(this.lines / LEVEL_CONFIG.LINES_PER_LEVEL) + 1,
            LEVEL_CONFIG.MAX_LEVEL
        );
        
        if (newLevel > this.level) {
            this.level = newLevel;
            
            eventSystem.emit(GAME_EVENTS.LEVEL_UP, {
                level: this.level,
                fallTime: this.calculateFallTime()
            });
            
            console.log(`📈 Level up! Now level ${this.level}`);
        }
    }

    /**
     * Calculate fall time for current level
     */
    calculateFallTime() {
        const fallTime = LEVEL_CONFIG.INITIAL_FALL_TIME * 
                        Math.pow(LEVEL_CONFIG.SPEEDUP_FACTOR, this.level - 1);
        
        return Math.max(fallTime, LEVEL_CONFIG.MIN_FALL_TIME);
    }

    /**
     * Update timing statistics
     */
    updateTimingStatistics() {
        const now = Date.now();
        const gameTime = (now - this.gameStartTime) / 1000; // seconds
        
        if (gameTime > 0) {
            this.statistics.piecesPerSecond = this.statistics.totalPieces / gameTime;
            
            // APM = (lines sent / time) * 60
            // Lines sent = total lines cleared (each line cleared sends attack lines)
            const linesSent = this.lines; // Total lines cleared
            this.statistics.attacksPerMinute = (linesSent / gameTime) * 60;
            
            console.log('📊 APM Calculation (Correct Formula):', {
                totalLinesCleared: this.lines,
                gameTimeSeconds: gameTime.toFixed(1),
                linesSentPerSecond: (linesSent / gameTime).toFixed(2),
                apm: this.statistics.attacksPerMinute.toFixed(1)
            });
            
            // Calculate efficiency (lines per piece)
            this.statistics.efficiency = this.statistics.totalPieces > 0 ? 
                                       this.lines / this.statistics.totalPieces : 0;
        }
    }

    /**
     * Get current grade/rank
     */
    getGrade() {
        const pps = this.statistics.piecesPerSecond;
        const apm = this.statistics.attacksPerMinute;
        const efficiency = this.statistics.efficiency;
        
        // Simple grading system
        if (pps >= 3 && apm >= 40 && efficiency >= 2.5) return 'S+';
        if (pps >= 2.5 && apm >= 30 && efficiency >= 2.0) return 'S';
        if (pps >= 2 && apm >= 20 && efficiency >= 1.5) return 'A';
        if (pps >= 1.5 && apm >= 15 && efficiency >= 1.2) return 'B';
        if (pps >= 1 && apm >= 10 && efficiency >= 1.0) return 'C';
        return 'D';
    }

    /**
     * Update game state
     */
    updateGameState() {
        // Update timing statistics first
        this.updateTimingStatistics();
        
        gameState.setState({
            score: this.score,
            level: this.level,
            lines: this.lines,
            statistics: { ...this.statistics }
        });
        
        console.log('📊 Updated game state - APM:', this.statistics.attacksPerMinute.toFixed(1));
    }

    /**
     * Get scoring summary
     */
    getSummary() {
        this.updateTimingStatistics();
        
        return {
            score: this.score,
            level: this.level,
            lines: this.lines,
            combo: this.combo,
            backToBack: this.backToBack,
            statistics: { ...this.statistics },
            grade: this.getGrade(),
            gameTime: this.gameStartTime > 0 ? 
                     (Date.now() - this.gameStartTime) / 1000 : 0
        };
    }

    /**
     * Reset scoring system
     */
    reset() {
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.combo = 0;
        this.backToBack = 0;
        
        this.statistics = {
            totalPieces: 0,
            singles: 0,
            doubles: 0,
            triples: 0,
            tetrises: 0,
            tSpins: {
                mini: 0,
                single: 0,
                double: 0,
                triple: 0
            },
            perfectClears: 0,
            maxCombo: 0,
            maxBackToBack: 0,
            piecesPerSecond: 0,
            attacksPerMinute: 0,
            efficiency: 0
        };
        
        this.gameStartTime = 0;
        this.lastPieceTime = 0;
        this.totalDropTime = 0;
        
        this.updateGameState();
    }

    /**
     * Debug scoring system
     */
    debug() {
        console.log('💯 Scoring System Debug:');
        console.log(`Score: ${this.score.toLocaleString()}`);
        console.log(`Level: ${this.level}`);
        console.log(`Lines: ${this.lines}`);
        console.log(`Combo: ${this.combo}`);
        console.log(`Back-to-Back: ${this.backToBack}`);
        console.log(`Grade: ${this.getGrade()}`);
        console.log('Statistics:', this.statistics);
    }
}

// Create global instance
export const scoringSystem = new ScoringSystem();

// Global debug access
if (typeof window !== 'undefined') {
    window.TetrisScoring = scoringSystem;
}

export default scoringSystem;