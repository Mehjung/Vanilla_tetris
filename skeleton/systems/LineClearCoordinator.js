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
        super('LineClearCoordinator', ['AnimationSystem', 'GameBoardCore', 'NotificationManager', 'EventSystem']);
        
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
        console.log('LineClearCoordinator: Initializing line clear coordination');
        
        // Get dependencies
        this.animationSystem = this.getDependency('AnimationSystem');
        this.gameBoardCore = this.getDependency('GameBoardCore');
        this.notificationManager = this.getDependency('NotificationManager');
        // Get EventSystem via dependency injection
        this.eventSystem = this.getDependency('EventSystem');
        
        // Setup event listeners for line clear detection
        this.setupEventListeners();
    }

    async onStart() {
        console.log('LineClearCoordinator: Starting line clear coordination');
        
        // Reset any active clears
        this.resetState();
    }

    async onStop() {
        console.log('LineClearCoordinator: Stopping line clear coordination');
        
        // Cancel any active animations
        this.cancelActiveClear();
    }

    async onDestroy() {
        console.log('LineClearCoordinator: Destroying line clear coordinator');
        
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
            console.warn('LineClearCoordinator: Not ready, cannot start line clear');
            return false;
        }

        if (this.activeClear) {
            console.warn('LineClearCoordinator: Line clear already in progress');
            return false;
        }

        console.log(`LineClearCoordinator: Starting clear for lines:`, lines);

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
                console.error('LineClearCoordinator: Animation start failed');
                this.cancelActiveClear();
                return false;
            }
        } catch (error) {
            console.error('LineClearCoordinator: Animation start error:', error);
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

        console.log(`LineClearCoordinator: Found ${completedLines.length} completed lines`);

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

        console.log('LineClearCoordinator: Cancelling active line clear');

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
        console.log('LineClearCoordinator: Starting clear animation...');
        
        if (!this.activeClear) {
            console.error('LineClearCoordinator: No active clear for animation');
            return false;
        }
        
        if (!this.animationSystem) {
            console.error('LineClearCoordinator: AnimationSystem not available');
            return false;
        }

        const clear = this.activeClear;
        clear.phase = 'animating';

        try {
            console.log('LineClearCoordinator: Calling AnimationSystem.startLineClearAnimation with lines:', clear.lines);
            
            // Start animation with AnimationSystem (Legacy-compatible)
            this.animationSystem.startLineClearAnimation(clear.lines, {
                clearId: clear.id,
                clearType: clear.type,
                coordinator: this
            });
            
            clear.animationId = `line-clear-${clear.id}`;
            console.log('LineClearCoordinator: Animation start successful');
            return true;

        } catch (error) {
            console.error('LineClearCoordinator: Animation start failed:', error);
            return false;
        }
    }

    createAnimationSequence(clear) {
        const { lines, count } = clear;
        
        return [
            // Phase 1: Flash lines (visual feedback)
            {
                type: 'flash',
                target: 'lines',
                lines: lines,
                duration: this.animationConfig.flashInterval * 3,
                interval: this.animationConfig.flashInterval
            },
            
            // Phase 2: Fade out cleared lines
            {
                type: 'fadeOut',
                target: 'lines', 
                lines: lines,
                duration: this.animationConfig.fadeOutDuration
            },
            
            // Phase 3: Collapse remaining lines
            {
                type: 'collapse',
                target: 'board',
                lines: lines,
                duration: this.animationConfig.clearDuration - this.animationConfig.fadeOutDuration
            }
        ];
    }

    // === Animation Event Handlers ===

    onAnimationProgress(progress) {
        // Update any progress-dependent UI
        // Could emit events for other systems to react
    }

    // onAnimationComplete moved to line ~317 with proper data parameter

    onAnimationCancelled() {
        console.log('LineClearCoordinator: Animation was cancelled');
        this.cancelActiveClear();
    }

    // === Clear Finalization ===

    finalizeClear() {
        if (!this.activeClear) {
            return;
        }

        const clear = this.activeClear;
        console.log(`LineClearCoordinator: Finalizing clear of ${clear.count} lines`);

        try {
            // Step 1: Actually remove lines from GameBoardCore
            const success = this.gameBoardCore.removeLines(clear.lines);
            
            if (!success) {
                console.error('LineClearCoordinator: Failed to remove lines from board');
                this.cancelActiveClear();
                return;
            }

            // Step 2: Calculate and emit scoring
            this.processScoring(clear);
            
            // Step 3: Show notifications
            this.showClearNotifications(clear);
            
            // Step 4: Record in history
            this.recordClearHistory(clear);
            
            // Step 5: Emit completion events
            this.emitClearEvents(clear);
            
            // Step 6: Clean up
            this.activeClear = null;
            
            console.log('LineClearCoordinator: Line clear finalized successfully');
            
        } catch (error) {
            console.error('LineClearCoordinator: Error during clear finalization:', error);
            this.cancelActiveClear();
        }
    }

    // === Animation Event Handlers ===
    
    onAnimationComplete(data) {
        if (!this.activeClear) return;
        
        console.log(`LineClearCoordinator: Completing line clear for lines: ${this.activeClear.lines.join(', ')}`);
        
        // Remove lines from board (Legacy-compatible)
        const removeResult = this.gameBoardCore.removeLines(this.activeClear.lines);
        
        if (removeResult.success) {
            // Emit completion event for scoring system
            this.eventSystem?.emit('LINES_CLEARED', {
                lines: this.activeClear.lines,
                count: this.activeClear.count,
                points: this.calculatePoints(this.activeClear),
                clearType: this.activeClear.type
            });
            
            console.log(`LineClearCoordinator: Line clear completed successfully`);
        }
        
        // Reset state
        this.activeClear = null;
    }

    // === Helper Methods ===

    setupEventListeners() {
        if (!this.eventSystem) return;
        
        // Listen for completed lines detection from GameBoardCore (Best Practice)
        this.eventSystem.on('COMPLETED_LINES_DETECTED', (data) => {
            console.log('LineClearCoordinator: Completed lines detected:', data.lines);
            this.startLineClear(data.lines, { context: data.context });
        });
        
        // Listen for animation completion events
        this.eventSystem.on('ANIMATION_LINE_CLEAR_COMPLETE', (data) => {
            console.log('LineClearCoordinator: Animation completed for lines:', data.lines);
            this.onAnimationComplete(data);
        });
        
        console.log('LineClearCoordinator: Event listeners setup complete');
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

    // markLinesForClearing removed - now handled by GameBoardCore via MARK_LINES_FOR_CLEARING event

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

    processScoring(clear) {
        // Calculate base score
        const basePoints = this.calculateBaseScore(clear.count);
        
        // Apply multipliers
        const multiplier = clear.options.multiplier || 1;
        const finalScore = basePoints * multiplier;
        
        // Emit scoring event
        if (this.systemFactory) {
            // Could emit to scoring system here
            console.log(`LineClearCoordinator: Scored ${finalScore} points (${basePoints} × ${multiplier})`);
        }
    }

    calculateBaseScore(lineCount) {
        const baseScores = {
            1: 100,
            2: 300,
            3: 500,
            4: 800
        };
        
        return baseScores[lineCount] || lineCount * 100;
    }

    showClearNotifications(clear) {
        if (!this.notificationManager) {
            return;
        }

        // Show line clear notification
        this.notificationManager.showLinesClear(clear.count);
        
        // Show special notifications for Tetris
        if (clear.options.isTetris) {
            this.notificationManager.showAchievement(
                'TETRIS!',
                '4 lines cleared!',
                '🎯'
            );
        }
    }

    recordClearHistory(clear) {
        this.clearHistory.push({
            timestamp: Date.now(),
            lines: clear.lines,
            count: clear.count,
            type: clear.options.clearType,
            duration: Date.now() - clear.startTime
        });

        // Keep history limited
        if (this.clearHistory.length > 50) {
            this.clearHistory.shift();
        }
    }

    emitClearEvents(clear) {
        // Emit events for other systems
        console.log('LineClearCoordinator: Emitting clear completion events');
        
        // Could emit via event system:
        // - LINE_CLEAR_COMPLETE
        // - SCORE_UPDATE
        // - STATS_UPDATE
    }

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
        console.log('LineClearCoordinator Debug:');
        console.log('Active clear:', this.activeClear);
        console.log('Clear history count:', this.clearHistory.length);
        console.log('Animation config:', this.animationConfig);
    }
}