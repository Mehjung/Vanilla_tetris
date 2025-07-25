import IGameSystem from '../interfaces/IGameSystem.js';

/**
 * AnimationSystem - Pure Animation Management
 * 
 * Extracted from GameBoard to eliminate cycles:
 * - startLineClearAnimation → completeClearAnimation
 * - Animation state management separated from board logic
 * 
 * Responsibilities:
 * - Line clear animation coordination
 * - Animation timing and state management  
 * - Event-driven animation lifecycle
 * - No direct board manipulation (events only)
 */
export default class AnimationSystem extends IGameSystem {
    constructor() {
        super('AnimationSystem', []);
    }

    async onInitialize() {
        // Get config - AnimationSystem uses 'animation' config section
        const animationConfig = this.config || {};
        this.config = animationConfig.animation || {
            lineClearDuration: 250, // Faster line clear animation
            flashDuration: 100,
            particleEffects: true,
            hardDropDuration: 250 // Back to original duration
        };

        this.state = {
            lineClearActive: false,
            lineClearLines: null,        // FIXED: Separate line clear state
            lineClearContext: null,      // FIXED: Separate line clear context
            lineClearStartTime: null,    // FIXED: Separate line clear timing
            hardDropActive: false,
            currentAnimation: null,      // Used only for hard drop animations now
            animationQueue: [],
            timers: new Map(),
            animationFrameId: null
        };

        // Get EventSystem via systemFactory
        this.eventSystem = this.systemFactory.eventSystem;
        this.setupEventListeners();
        
        this.log('AnimationSystem initialized');
    }

    async onStart() {
        this.log('AnimationSystem started');
    }

    async onStop() {
        // Cancel animation frame if active
        if (this.state.animationFrameId) {
            cancelAnimationFrame(this.state.animationFrameId);
            this.state.animationFrameId = null;
        }
        
        // Clear all active timers
        this.state.timers.forEach(timer => clearTimeout(timer));
        this.state.timers.clear();
        
        // Reset animation state
        this.state = {
            lineClearActive: false,
            lineClearLines: null,        // FIXED: Reset line clear state
            lineClearContext: null,      // FIXED: Reset line clear context
            lineClearStartTime: null,    // FIXED: Reset line clear timing
            hardDropActive: false,
            currentAnimation: null,
            animationQueue: [],
            timers: new Map(),
            animationFrameId: null
        };
        
        this.log('AnimationSystem stopped');
    }

    setupEventListeners() {
        if (!this.eventSystem) return;

        // Note: LineClearCoordinator calls startLineClearAnimation directly

        // Listen for animation cancel requests  
        this.eventSystem.on('GAME_STATE_CHANGE', (data) => {
            if (data.newState === 'paused' || data.newState === 'gameOver') {
                this.cancelAllAnimations();
            }
        });
    }

    /**
     * Start line clear animation (cycle-free)
     * Emits events instead of calling back into GameBoard
     */
    startLineClearAnimation(lines, context = {}) {
        console.log(`🎬 [LINE CLEAR DEBUG] Starting line clear animation for lines: ${lines.join(', ')}`);
        
        if (this.state.lineClearActive) {
            console.log('🎬 [LINE CLEAR DEBUG] Line clear animation already active, queuing request');
            this.log('Line clear animation already active, queuing request');
            this.state.animationQueue.push({ lines, context });
            return;
        }

        console.log(`🎬 [LINE CLEAR DEBUG] Setting lineClearActive to true`);
        this.state.lineClearActive = true;
        
        // FIXED: Store line clear data in separate state fields, not shared currentAnimation
        this.state.lineClearLines = [...lines];
        this.state.lineClearContext = { ...context };
        this.state.lineClearStartTime = Date.now();

        console.log(`🎬 [LINE CLEAR DEBUG] Line clear state set - lines:`, this.state.lineClearLines);

        // Emit start event (GameBoard will mark cells for visual feedback)
        console.log(`🎬 [LINE CLEAR DEBUG] Emitting ANIMATION_LINE_CLEAR_START event`);
        this.eventSystem.emit('ANIMATION_LINE_CLEAR_START', {
            lines: lines,
            count: lines.length,
            duration: this.config.lineClearDuration,
            context: context
        });

        // Schedule completion (cycle-free - no callback to GameBoard)
        console.log(`🎬 [LINE CLEAR DEBUG] Scheduling completion in ${this.config.lineClearDuration}ms`);
        const timerId = setTimeout(() => {
            console.log(`🎬 [LINE CLEAR DEBUG] Timer fired, calling completeLineClearAnimation`);
            this.completeLineClearAnimation();
        }, this.config.lineClearDuration);

        this.state.timers.set('lineClear', timerId);
        console.log(`🎬 [LINE CLEAR DEBUG] Timer set with ID:`, timerId);
    }

    /**
     * Complete line clear animation (cycle-free)
     * Emits completion event instead of manipulating board directly
     */
    completeLineClearAnimation() {
        console.log(`🎬 [LINE CLEAR DEBUG] completeLineClearAnimation called - lineClearActive:${this.state.lineClearActive}`);
        
        // FIXED: Only check lineClearActive, not shared currentAnimation state
        if (!this.state.lineClearActive) {
            console.log(`🎬 [LINE CLEAR DEBUG] Skipping completion - line clear not active`);
            return;
        }

        // Get line clear data from lineClearActive state, not shared currentAnimation
        const lines = this.state.lineClearLines || [];
        console.log(`🎬 [LINE CLEAR DEBUG] Completing line clear animation for lines: ${lines.join(', ')}`);

        // Emit completion event (GameBoardCore will handle the actual line removal)
        console.log(`🎬 [LINE CLEAR DEBUG] Emitting ANIMATION_LINE_CLEAR_COMPLETE event`);
        this.eventSystem.emit('ANIMATION_LINE_CLEAR_COMPLETE', {
            lines: lines,
            count: lines.length,
            context: this.state.lineClearContext || {},
            duration: this.config.lineClearDuration
        });

        console.log(`🎬 [LINE CLEAR DEBUG] Animation completion event emitted`);

        // Clear animation state
        console.log(`🎬 [LINE CLEAR DEBUG] Clearing animation state`);
        this.state.lineClearActive = false;
        this.state.lineClearLines = null;
        this.state.lineClearContext = null;
        this.state.timers.delete('lineClear');
        console.log(`🎬 [LINE CLEAR DEBUG] Animation state cleared - lineClearActive:${this.state.lineClearActive}`);

        // Process queued animations
        this.processAnimationQueue();
    }

    /**
     * Start hard drop animation (backwards implementation approach)
     * @param {Object} piece - The piece object with current position
     * @param {number} startY - Starting Y position
     * @param {number} targetY - Target Y position after drop
     * @param {Object} context - Additional context data
     */
    startHardDropAnimation(piece, startY, targetY, context = {}) {
        console.log(`🎬 [HARD DROP DEBUG] startHardDropAnimation called with piece:${piece?.type}, startY:${startY}, targetY:${targetY}`);
        
        if (!piece || targetY <= startY) {
            console.log('🎬 [HARD DROP DEBUG] Invalid parameters - animation cancelled');
            this.log('Invalid hard drop animation parameters');
            return false;
        }

        console.log(`🎬 [HARD DROP ANIMATION] Starting animation: ${startY} → ${targetY}`);
        
        // Block other animations during hard drop
        if (this.state.hardDropActive) {
            console.log('🎬 [HARD DROP DEBUG] Animation already active - ignoring request');
            this.log('Hard drop animation already active, ignoring request');
            return false;
        }

        console.log(`🎬 [HARD DROP DEBUG] Setting animation state to active`);
        this.state.hardDropActive = true;
        this.state.currentAnimation = {
            type: 'hardDrop',
            piece: { ...piece }, // Clone piece data
            startY: startY,
            targetY: targetY,
            currentY: startY,
            dropDistance: targetY - startY,
            startTime: performance.now(),
            duration: this.config.hardDropDuration,
            progress: 0,
            context: context
        };

        console.log(`🎬 [HARD DROP DEBUG] Animation state configured:`, this.state.currentAnimation);

        // Emit start event for rendering system
        console.log(`🎬 [HARD DROP DEBUG] Emitting HARD_DROP_ANIMATION_START event`);
        this.eventSystem.emit('HARD_DROP_ANIMATION_START', {
            piece: piece,
            startY: startY,
            targetY: targetY,
            dropDistance: targetY - startY,
            duration: this.config.hardDropDuration,
            context: context
        });

        // Start animation frame updates
        console.log(`🎬 [HARD DROP DEBUG] Starting animation loop`);
        this.startHardDropAnimationLoop();
        
        console.log(`🎬 [HARD DROP ANIMATION] Animation started with duration ${this.config.hardDropDuration}ms`);
        return true;
    }

    /**
     * Animation loop for hard drop - updates piece position frame by frame
     */
    startHardDropAnimationLoop() {
        console.log(`🎬 [HARD DROP DEBUG] Animation loop starting`);
        let frameCount = 0;
        
        const updateAnimation = (timestamp) => {
            frameCount++;
            
            if (!this.state.hardDropActive || !this.state.currentAnimation) {
                console.log(`🎬 [HARD DROP DEBUG] Animation loop stopped - hardDropActive:${this.state.hardDropActive}, currentAnimation:${!!this.state.currentAnimation}`);
                return;
            }

            const animation = this.state.currentAnimation;
            const elapsed = timestamp - animation.startTime;
            const progress = Math.min(elapsed / animation.duration, 1.0);

            // Easing function for smooth drop (ease-in for gravity feel)
            const easedProgress = progress * progress;
            
            // Calculate current Y position
            const currentY = animation.startY + (animation.dropDistance * easedProgress);
            
            // Update animation state
            animation.progress = progress;
            animation.currentY = currentY;

            // Debug log every 10 frames or at key progress points
            if (frameCount % 10 === 0 || progress >= 1.0 || progress === 0) {
                console.log(`🎬 [HARD DROP DEBUG] Frame ${frameCount}: progress=${progress.toFixed(2)}, currentY=${currentY.toFixed(2)}, elapsed=${elapsed}ms`);
            }

            // Emit update event for renderer
            this.eventSystem.emit('HARD_DROP_ANIMATION_UPDATE', {
                piece: animation.piece,
                currentY: currentY,
                progress: progress,
                startY: animation.startY,
                targetY: animation.targetY,
                context: animation.context
            });

            // Check if animation complete
            if (progress >= 1.0) {
                console.log(`🎬 [HARD DROP DEBUG] Animation complete after ${frameCount} frames`);
                this.completeHardDropAnimation();
            } else {
                // Schedule next frame
                this.state.animationFrameId = requestAnimationFrame(updateAnimation);
            }
        };

        // Start the animation loop
        console.log(`🎬 [HARD DROP DEBUG] Requesting first animation frame`);
        this.state.animationFrameId = requestAnimationFrame(updateAnimation);
    }

    /**
     * Complete hard drop animation and trigger piece locking
     */
    completeHardDropAnimation() {
        console.log(`🎬 [HARD DROP DEBUG] completeHardDropAnimation called - hardDropActive:${this.state.hardDropActive}, currentAnimation:${!!this.state.currentAnimation}`);
        
        if (!this.state.hardDropActive || !this.state.currentAnimation) {
            console.log(`🎬 [HARD DROP DEBUG] Animation completion skipped - invalid state`);
            return;
        }

        const animation = this.state.currentAnimation;
        console.log(`🎬 [HARD DROP ANIMATION] Completing animation for piece at Y: ${animation.targetY}`);

        // Cancel animation frame if active
        if (this.state.animationFrameId) {
            console.log(`🎬 [HARD DROP DEBUG] Cancelling animation frame ID: ${this.state.animationFrameId}`);
            cancelAnimationFrame(this.state.animationFrameId);
            this.state.animationFrameId = null;
        }

        // Emit completion event (PieceSystem will handle actual piece locking)
        console.log(`🎬 [HARD DROP DEBUG] Emitting HARD_DROP_ANIMATION_COMPLETE event`);
        this.eventSystem.emit('HARD_DROP_ANIMATION_COMPLETE', {
            piece: animation.piece,
            finalY: animation.targetY,
            dropDistance: animation.dropDistance,
            duration: performance.now() - animation.startTime,
            context: animation.context
        });

        console.log(`🎬 [HARD DROP ANIMATION] Animation completed, piece ready for locking`);

        // Clear animation state
        console.log(`🎬 [HARD DROP DEBUG] Clearing animation state`);
        this.state.hardDropActive = false;
        this.state.currentAnimation = null;
        console.log(`🎬 [HARD DROP DEBUG] Animation state cleared - hardDropActive:${this.state.hardDropActive}`);

        // Process any queued animations
        this.processAnimationQueue();
    }

    /**
     * Check if hard drop animation is active
     */
    isHardDropActive() {
        return this.state.hardDropActive;
    }

    /**
     * Check if any animation is active (line clear OR hard drop)
     */
    isAnyAnimationActive() {
        // FIXED: Only hard drop should block input, not line clear
        return this.state.hardDropActive;
    }

    /**
     * Process queued animations
     */
    processAnimationQueue() {
        if (this.state.animationQueue.length > 0 && !this.state.lineClearActive) {
            const next = this.state.animationQueue.shift();
            this.startLineClearAnimation(next.lines, next.context);
        }
    }

    /**
     * Cancel all animations (for pause/game over)
     */
    cancelAllAnimations() {
        this.log('Cancelling all animations');

        // Cancel animation frame if active
        if (this.state.animationFrameId) {
            cancelAnimationFrame(this.state.animationFrameId);
            this.state.animationFrameId = null;
        }

        // Clear timers
        this.state.timers.forEach(timer => clearTimeout(timer));
        this.state.timers.clear();

        // If line clear was active, emit cancellation
        if (this.state.lineClearActive && this.state.lineClearLines) {
            this.eventSystem.emit('ANIMATION_LINE_CLEAR_CANCELLED', {
                lines: this.state.lineClearLines,
                context: this.state.lineClearContext || {}
            });
        }

        // If hard drop was active, emit cancellation
        if (this.state.hardDropActive && this.state.currentAnimation?.type === 'hardDrop') {
            this.eventSystem.emit('HARD_DROP_ANIMATION_CANCELLED', {
                piece: this.state.currentAnimation.piece,
                currentY: this.state.currentAnimation.currentY,
                targetY: this.state.currentAnimation.targetY,
                context: this.state.currentAnimation.context
            });
        }

        // Reset state
        this.state.lineClearActive = false;
        this.state.lineClearLines = null;     // FIXED: Reset line clear state
        this.state.lineClearContext = null;   // FIXED: Reset line clear context
        this.state.lineClearStartTime = null; // FIXED: Reset line clear timing
        this.state.hardDropActive = false;
        this.state.currentAnimation = null;
        this.state.animationQueue = [];
    }

    /**
     * Check if line clear animation is active
     */
    isLineClearActive() {
        return this.state.lineClearActive;
    }

    /**
     * Get current animation info
     */
    getCurrentAnimation() {
        return this.state.currentAnimation ? { ...this.state.currentAnimation } : null;
    }

    /**
     * Get animation queue status
     */
    getQueueStatus() {
        return {
            lineClearActive: this.state.lineClearActive,
            hardDropActive: this.state.hardDropActive,
            anyActive: this.state.lineClearActive || this.state.hardDropActive,
            queued: this.state.animationQueue.length,
            currentAnimation: this.state.currentAnimation?.type || null
        };
    }

    /**
     * Update animation config at runtime
     */
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        this.log('Animation config updated', this.config);
    }

    log(message, data = null) {
        if (data) {
            console.log(`[AnimationSystem] ${message}`, data);
        } else {
            console.log(`[AnimationSystem] ${message}`);
        }
    }
}