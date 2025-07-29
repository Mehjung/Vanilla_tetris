import IGameSystem from '../interfaces/IGameSystem.js';

/**
 * LineClearCoordinator - Eliminiert Line Clear Zyklen
 * 
 * Phase 5: UI Systems
 * 
 * Eliminiert:
 * - GameBoard → startLineClearAnimation → completeClearAnimation cycle
 * - Direct animation control in GameBoard
 * - Mixed concerns between line detection and animation
 * 
 * Koordiniert:
 * - Line clear detection and validation
 * - Animation timing and progression
 * - Score calculation during line clears
 * - Event coordination between systems
 */
export default class LineClearCoordinator extends IGameSystem {
    constructor() {
        super('LineClearCoordinator', ['AnimationSystem', 'GameBoardCore', 'NotificationManager']);
        
        // Line clear state
        this.activeClear = null;
        this.clearHistory = [];
        
        // Animation configuration
        this.animationConfig = {
            clearDuration: 500,        // How long line clear animation takes
            flashInterval: 100,        // Flash frequency during clear
            fadeOutDuration: 200       // Final fade out time
        };
        
        // Dependencies
        this.animationSystem = null;
        this.gameBoardCore = null;
        this.notificationManager = null;
    }

    async onInitialize() {
        // Get dependencies
        this.animationSystem = this.getDependency('AnimationSystem');
        this.gameBoardCore = this.getDependency('GameBoardCore');
        this.notificationManager = this.getDependency('NotificationManager');
        // Get EventSystem via systemFactory
        this.eventSystem = this.systemFactory.eventSystem;
        
        // Setup event listeners for line clear detection
        this.setupEventListeners();
    }

    async onStart() {
        // Reset any active clears
        this.resetState();
    }

    async onStop() {
        // Cancel any active animations
        this.cancelActiveClear();
    }

    async onDestroy() {
        // Clean up state
        this.resetState();
    }

    // === Core Line Clear Coordination ===

    /**
     * Initiates line clear sequence
     * @param {number[]} lines - Array of line indices to clear
     * @param {Object} options - Additional options (tspin, combo, etc.)
     */
    async startLineClear(lines, options = {}) {
        if (!this.isReady()) {
            return false;
        }

        if (this.activeClear) {
            return false;
        }
        // Create clear operation
        this.activeClear = {
            id: Date.now(),
            lines: [...lines],
            count: lines.length,
            type: this.getClearTypeName(lines.length),
            options: { ...options },
            startTime: Date.now(),
            phase: 'starting',
            animationId: null
        };

        // Step 1: Emit event for GameBoardCore to mark cells visually (Best Practice)
        this.eventSystem.emit('MARK_LINES_FOR_CLEARING', {
            lines: lines,
            clearId: this.activeClear.id
        });

        // Step 2: Start animation sequence
        try {
            const success = await this.startClearAnimation();
            
            if (!success) {
                this.cancelActiveClear();
                return false;
            }
        } catch (error) {
            this.cancelActiveClear();
            return false;
        }

        return true;
    }

    /**
     * Checks if lines can be cleared and initiates clear if needed
     */
    async checkAndClearLines() {
        if (!this.isReady() || this.activeClear) {
            return false;
        }

        // Get completed lines from GameBoardCore
        const completedLines = this.gameBoardCore.checkForCompletedLines();
        
        if (completedLines.length === 0) {
            return false;
        }
        // Determine clear type and bonus scoring
        const clearOptions = this.analyzeClearType(completedLines);

        // Start the clear sequence
        return await this.startLineClear(completedLines, clearOptions);
    }

    /**
     * Cancels active line clear
     */
    cancelActiveClear() {
        if (!this.activeClear) {
            return;
        }
        // Stop animation
        if (this.activeClear.animationId && this.animationSystem) {
            this.animationSystem.stopAnimation(this.activeClear.animationId);
        }

        // Reset visual state
        this.resetLinesVisualState(this.activeClear.lines);

        // Clear state
        this.activeClear = null;
    }

    // === Animation Coordination ===

    async startClearAnimation() {
        if (!this.activeClear) {
            return false;
        }
        
        if (!this.animationSystem) {
            return false;
        }

        const clear = this.activeClear;
        clear.phase = 'animating';

        try {
            // Start animation with AnimationSystem (Legacy-compatible)
            this.animationSystem.startLineClearAnimation(clear.lines, {
                clearId: clear.id,
                clearType: clear.type,
                coordinator: this
            });
            
            clear.animationId = `line-clear-${clear.id}`;
            return true;

        } catch (error) {
            return false;
        }
    }

    // createAnimationSequence removed - AnimationSystem handles animation internally

    // === Animation Event Handlers ===

    onAnimationProgress(progress) {
        // Update any progress-dependent UI
        // Could emit events for other systems to react
    }


    onAnimationCancelled() {
        this.cancelActiveClear();
    }

    // finalizeClear removed - functionality integrated into onAnimationComplete

    // === Animation Event Handlers ===
    
    onAnimationComplete(data) {
        if (!this.activeClear) {
            console.log('[LineClearCoordinator] onAnimationComplete called but activeClear is null - BUG!');
            return;
        }
        
        console.log('[LineClearCoordinator] onAnimationComplete - processing line clear', {
            lines: this.activeClear.lines,
            count: this.activeClear.count,
            type: this.activeClear.type,
            skipped: data.skipped || false
        });
        // Remove lines from board (Legacy-compatible)
        if (this.gameBoardCore) {
            const removeResult = this.gameBoardCore.removeLines(this.activeClear.lines);
            if (removeResult.success) {
                // Emit completion event for scoring system
                if (this.eventSystem) {
                    this.eventSystem.emit('LINES_CLEARED', {
                        lines: this.activeClear.lines,
                        count: this.activeClear.count,
                        points: this.calculatePoints(this.activeClear),
                        clearType: this.activeClear.type
                    });
                    
                    // Check for Tetris achievement (4 lines cleared)
                    if (this.activeClear.count === 4) {
                        this.eventSystem.emit('TETRIS_ACHIEVED', {
                            lines: this.activeClear.lines,
                            count: this.activeClear.count,
                            type: 'Tetris'
                        });
                        console.log('[LineClearCoordinator] TETRIS_ACHIEVED event emitted');
                    }
                    
                    // Check for Perfect Clear (board completely empty)
                    const filledCells = this.gameBoardCore.countFilledCells();
                    if (filledCells === 0) {
                        this.eventSystem.emit('PERFECT_CLEAR_ACHIEVED', {
                            lines: this.activeClear.lines,
                            count: this.activeClear.count,  
                            type: 'Perfect Clear'
                        });
                        console.log('[LineClearCoordinator] PERFECT_CLEAR_ACHIEVED event emitted');
                    }
                } else {
                }
            } else {
            }
        } else {
        }
        
        // Reset state
        this.activeClear = null;
    }

    // === Helper Methods ===

    setupEventListeners() {
        if (!this.eventSystem) return;
        
        // Listen for completed lines detection from GameBoardCore (Best Practice)
        this.eventSystem.on('COMPLETED_LINES_DETECTED', (data) => {
            this.startLineClear(data.lines, { context: data.context });
        });
        
        // Listen for animation completion events
        this.eventSystem.on('ANIMATION_LINE_CLEAR_COMPLETE', (data) => {
            this.onAnimationComplete(data);
        });
    }

    calculatePoints(clear) {
        // Simple scoring system (Legacy-compatible)
        const basePoints = {
            1: 100,  // Single
            2: 300,  // Double  
            3: 500,  // Triple
            4: 800   // Tetris
        };
        
        return basePoints[clear.count] || 0;
    }


    resetLinesVisualState(lines) {
        if (!this.gameBoardCore) {
            return;
        }

        // Reset visual state of lines
        lines.forEach(lineIndex => {
            this.gameBoardCore.resetLineVisualState(lineIndex);
        });
    }

    analyzeClearType(lines) {
        const count = lines.length;
        const options = {
            clearType: this.getClearTypeName(count),
            isTetris: count === 4,
            isSpecial: false,
            multiplier: 1
        };

        // Additional analysis could go here
        // - T-spin detection
        // - Perfect clear detection
        // - Combo analysis

        return options;
    }

    getClearTypeName(count) {
        switch (count) {
            case 1: return 'Single';
            case 2: return 'Double'; 
            case 3: return 'Triple';
            case 4: return 'Tetris';
            default: return `${count} Lines`;
        }
    }

    // processScoring, showClearNotifications, recordClearHistory, emitClearEvents removed
    // - These were only called by finalizeClear which is no longer used
    // - Scoring is handled by GameManager via LINES_CLEARED event

    resetState() {
        this.cancelActiveClear();
        this.clearHistory = [];
    }

    // === Status and Debug ===

    isClearing() {
        return this.activeClear !== null;
    }

    getCurrentClear() {
        return this.activeClear ? { ...this.activeClear } : null;
    }

    getClearHistory() {
        return [...this.clearHistory];
    }

    getStatus() {
        return {
            ...super.getStatus(),
            isClearing: this.isClearing(),
            activeClearPhase: this.activeClear?.phase || null,
            historicalClears: this.clearHistory.length
        };
    }

    debug() {
    }
}