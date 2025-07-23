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
        super('AnimationSystem', ['EventSystem']);
    }

    async onInitialize() {
        // Get config - AnimationSystem uses 'animation' config section
        const animationConfig = this.config || {};
        this.config = animationConfig.animation || {
            lineClearDuration: 500, // Back to normal speed
            flashDuration: 100,
            particleEffects: true
        };

        this.state = {
            lineClearActive: false,
            currentAnimation: null,
            animationQueue: [],
            timers: new Map()
        };

        // Get EventSystem via dependency injection
        this.eventSystem = this.getDependency('EventSystem');
        this.setupEventListeners();
        
        this.log('AnimationSystem initialized');
    }

    async onStart() {
        this.log('AnimationSystem started');
    }

    async onStop() {
        // Clear all active timers
        this.state.timers.forEach(timer => clearTimeout(timer));
        this.state.timers.clear();
        
        // Reset animation state
        this.state = {
            lineClearActive: false,
            currentAnimation: null,
            animationQueue: [],
            timers: new Map()
        };
        
        this.log('AnimationSystem stopped');
    }

    setupEventListeners() {
        if (!this.eventSystem) return;

        // Listen for line clear requests
        this.eventSystem.on('LINE_CLEAR_REQUEST', (data) => {
            this.startLineClearAnimation(data.lines, data.context);
        });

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
        console.log(`🎬 [NEW ANIMATION SYSTEM] Starting line clear animation for lines: ${lines.join(', ')}`);
        
        if (this.state.lineClearActive) {
            this.log('Line clear animation already active, queuing request');
            this.state.animationQueue.push({ lines, context });
            return;
        }

        this.state.lineClearActive = true;
        this.state.currentAnimation = {
            type: 'lineClear',
            lines: [...lines],
            context: context,
            startTime: Date.now(),
            progress: 0
        };

        console.log(`🎬 [NEW ANIMATION SYSTEM] Animation state set to active`);

        // Emit start event (GameBoard will mark cells for visual feedback)
        this.eventSystem.emit('ANIMATION_LINE_CLEAR_START', {
            lines: lines,
            count: lines.length,
            duration: this.config.lineClearDuration,
            context: context
        });

        // Schedule completion (cycle-free - no callback to GameBoard)
        const timerId = setTimeout(() => {
            this.completeLineClearAnimation();
        }, this.config.lineClearDuration);

        this.state.timers.set('lineClear', timerId);
    }

    /**
     * Complete line clear animation (cycle-free)
     * Emits completion event instead of manipulating board directly
     */
    completeLineClearAnimation() {
        if (!this.state.lineClearActive || !this.state.currentAnimation) {
            return;
        }

        const animation = this.state.currentAnimation;
        console.log(`🎬 [NEW ANIMATION SYSTEM] Completing line clear animation for lines: ${animation.lines.join(', ')}`);

        // Emit completion event (GameBoardCore will handle the actual line removal)
        this.eventSystem.emit('ANIMATION_LINE_CLEAR_COMPLETE', {
            lines: animation.lines,
            count: animation.lines.length,
            context: animation.context,
            duration: Date.now() - animation.startTime
        });

        console.log(`🎬 [NEW ANIMATION SYSTEM] Animation completion event emitted`);

        // Clear animation state
        this.state.lineClearActive = false;
        this.state.currentAnimation = null;
        this.state.timers.delete('lineClear');

        // Process queued animations
        this.processAnimationQueue();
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

        // Clear timers
        this.state.timers.forEach(timer => clearTimeout(timer));
        this.state.timers.clear();

        // If line clear was active, emit cancellation
        if (this.state.lineClearActive && this.state.currentAnimation) {
            this.eventSystem.emit('ANIMATION_LINE_CLEAR_CANCELLED', {
                lines: this.state.currentAnimation.lines,
                context: this.state.currentAnimation.context
            });
        }

        // Reset state
        this.state.lineClearActive = false;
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
            active: this.state.lineClearActive,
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