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
        
        // Settings API integration
        this.screenShakeEnabled = true; // Default enabled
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
                this.stopScreenShake(); // Stop screen shake on pause/game over
            }
        });

        // Listen for graphics settings changes (Clean Architecture)
        this.eventSystem.on('SETTING_CHANGED', (data) => {
            if (data.category === 'graphics') {
                this.handleGraphicsSettingChanged(data);
            }
        });

        // Listen for game events that trigger screen shake
        this.eventSystem.on('ANIMATION_LINE_CLEAR_START', (data) => {
            if (this.screenShakeEnabled) {
                // Screen shake intensity based on lines cleared
                const intensity = Math.min(2.0, data.count * 0.5);
                this.triggerScreenShake(intensity, 150);
            }
        });

        this.eventSystem.on('PIECE_LOCKED', (data) => {
            if (this.screenShakeEnabled && data.isHardDrop) {
                // Light shake for hard drops
                this.triggerScreenShake(0.3, 100);
            }
        });

        this.eventSystem.on('TETRIS_ACHIEVED', (data) => {
            if (this.screenShakeEnabled) {
                // Strong shake for tetris
                this.triggerScreenShake(2.0, 300);
            }
        });

        this.eventSystem.on('PERFECT_CLEAR_ACHIEVED', (data) => {
            if (this.screenShakeEnabled) {
                // Very strong shake for perfect clear
                this.triggerScreenShake(2.5, 400);
            }
        });
    }

    /**
     * Handle graphics setting changes (Clean Architecture - Business Logic Owner)
     */
    handleGraphicsSettingChanged(data) {
        try {
            const { setting, value } = data;
            console.log(`[AnimationSystem] Graphics setting changed: ${setting} = ${value}`);
            
            // Validate input data (P2: VALIDATE_ALL)
            if (!setting || typeof setting !== 'string') {
                console.error('[AnimationSystem] Invalid setting name:', setting);
                return;
            }
            
            // Handle specific animation settings (Clean Architecture: Each system handles its own)
            switch (setting) {
                case 'animations':
                    this.setAnimationsEnabled(Boolean(value));
                    break;
                case 'screenShake':
                    this.setScreenShakeEnabled(Boolean(value));
                    break;
                default:
                    // Other graphics settings handled by other systems
                    // particleEffects -> ParticleSystem, theme -> ThemeApplier, etc.
                    console.log(`[AnimationSystem] Graphics setting '${setting}' not handled by AnimationSystem`);
            }
            
        } catch (error) {
            console.error('[AnimationSystem] Error handling graphics setting change:', error);
        }
    }

    // === Settings API Methods (Clean Architecture) ===

    /**
     * Enable/disable all animations
     */
    setAnimationsEnabled(enabled) {
        this.config.animations = Boolean(enabled);
        
        // If disabling, cancel all current animations
        if (!enabled) {
            this.cancelAllAnimations();
        }
        
        console.log(`[AnimationSystem] Animations ${enabled ? 'enabled' : 'disabled'} - affects: Line Clear, Hard Drop animations`);
        this.log(`Animations ${enabled ? 'enabled' : 'disabled'} - Line Clear & Hard Drop animations will ${enabled ? 'play' : 'be skipped'}`);
        
        // Emit event for UI update
        if (this.eventSystem) {
            this.eventSystem.emit('ANIMATIONS_UPDATED', {
                enabled: enabled
            });
        }
    }

    // REMOVED: setParticleEffectsEnabled() - ParticleSystem handles its own settings (Clean Architecture)

    /**
     * Enable/disable screen shake effects
     */
    setScreenShakeEnabled(enabled) {
        this.screenShakeEnabled = Boolean(enabled);
        
        // If disabling, stop any active screen shake
        if (!enabled) {
            this.stopScreenShake();
        }
        
        console.log(`[AnimationSystem] Screen shake ${enabled ? 'enabled' : 'disabled'}`);
        
        // Emit event for UI update
        if (this.eventSystem) {
            this.eventSystem.emit('SCREEN_SHAKE_UPDATED', {
                enabled: enabled
            });
        }
    }

    /**
     * Trigger screen shake effect
     */
    triggerScreenShake(intensity = 1.0, duration = 200) {
        if (!this.screenShakeEnabled) return;

        const gameCanvas = document.getElementById('game-canvas');
        if (!gameCanvas) return;

        // Calculate shake parameters
        const maxOffset = Math.min(10, intensity * 8);
        const startTime = performance.now();
        
        // Store original transform to restore later
        const originalTransform = gameCanvas.style.transform || '';
        
        const shakeAnimation = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = elapsed / duration;
            
            if (progress >= 1.0) {
                // Shake complete - restore original position
                gameCanvas.style.transform = originalTransform;
                return;
            }
            
            // Calculate shake offset with decay
            const decay = 1 - progress;
            const offsetX = (Math.random() - 0.5) * maxOffset * decay;
            const offsetY = (Math.random() - 0.5) * maxOffset * decay;
            
            // Apply shake transform
            gameCanvas.style.transform = `${originalTransform} translate(${offsetX}px, ${offsetY}px)`;
            
            // Continue animation
            requestAnimationFrame(shakeAnimation);
        };
        
        // Start shake animation
        requestAnimationFrame(shakeAnimation);
        
        console.log(`[AnimationSystem] Screen shake triggered (intensity: ${intensity}, duration: ${duration}ms)`);
    }

    /**
     * Stop any active screen shake
     */
    stopScreenShake() {
        const gameCanvas = document.getElementById('game-canvas');
        if (gameCanvas) {
            gameCanvas.style.transform = '';
        }
    }

    /**
     * Start line clear animation (cycle-free)
     * Emits events instead of calling back into GameBoard
     */
    startLineClearAnimation(lines, context = {}) {
        // ANIMATION GUARD: Check if animations are enabled
        if (!this.config.animations) {
            this.log('Animations disabled, skipping line clear animation');
            // Still emit completion event for game flow continuity (CRITICAL: Match normal event structure)
            if (this.eventSystem) {
                this.eventSystem.emit('ANIMATION_LINE_CLEAR_COMPLETE', {
                    lines: lines,
                    count: lines.length, // CRITICAL FIX: Include count for LineClearCoordinator
                    context: context,
                    duration: 0, // CRITICAL FIX: Duration = 0 for skipped
                    skipped: true
                });
            }
            return true; // CRITICAL FIX: Return true for successful skip (not false = failed)
        }

        if (this.state.lineClearActive) {
            this.log('Line clear animation already active, queuing request');
            this.state.animationQueue.push({ lines, context });
            return;
        }
        this.state.lineClearActive = true;
        
        // FIXED: Store line clear data in separate state fields, not shared currentAnimation
        this.state.lineClearLines = [...lines];
        this.state.lineClearContext = { ...context };
        this.state.lineClearStartTime = Date.now();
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
        // FIXED: Only check lineClearActive, not shared currentAnimation state
        if (!this.state.lineClearActive) {
            return;
        }

        // Get line clear data from lineClearActive state, not shared currentAnimation
        const lines = this.state.lineClearLines || [];
        // Emit completion event (GameBoardCore will handle the actual line removal)
        this.eventSystem.emit('ANIMATION_LINE_CLEAR_COMPLETE', {
            lines: lines,
            count: lines.length,
            context: this.state.lineClearContext || {},
            duration: this.config.lineClearDuration
        });
        // Clear animation state
        this.state.lineClearActive = false;
        this.state.lineClearLines = null;
        this.state.lineClearContext = null;
        this.state.timers.delete('lineClear');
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
        // ANIMATION GUARD: Check if animations are enabled
        if (!this.config.animations) {
            this.log('Animations disabled, skipping hard drop animation');
            // Immediately emit completion event for game flow continuity
            if (this.eventSystem) {
                this.eventSystem.emit('HARD_DROP_ANIMATION_COMPLETE', {
                    piece: piece,
                    finalY: targetY, // CRITICAL FIX: Use correct event structure
                    dropDistance: targetY - startY, // CRITICAL FIX: Calculate drop distance
                    duration: 0, // CRITICAL FIX: Duration = 0 for skipped
                    context: context,
                    skipped: true
                });
            }
            return true; // CRITICAL FIX: Return true for successful skip (not false = failed)
        }

        if (!piece || targetY <= startY) {
            console.log('AnimationSystem: Invalid hard drop animation parameters');
            this.log('Invalid hard drop animation parameters');
            return false;
        }
        
        // CRITICAL FIX: Prevent race condition - Block other animations during hard drop
        if (this.state.hardDropActive) {
            console.log('AnimationSystem: Hard drop animation already active, ignoring request');
            this.log('Hard drop animation already active, ignoring request');
            return false;
        }
        
        // ADDITIONAL VALIDATION: Ensure piece exists and is valid
        if (!piece.type || !piece.getCurrentShape) {
            console.log('AnimationSystem: Invalid piece object for hard drop animation');
            this.log('Invalid piece object for hard drop animation');
            return false;
        }
        
        console.log(`AnimationSystem: Starting hard drop animation for ${piece.type} (Y${startY} → Y${targetY})`);
        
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
        
        // Emit start event for rendering system
        this.eventSystem.emit('HARD_DROP_ANIMATION_START', {
            piece: piece,
            startY: startY,
            targetY: targetY,
            dropDistance: targetY - startY,
            duration: this.config.hardDropDuration,
            context: context
        });

        // Start animation frame updates
        this.startHardDropAnimationLoop();
        return true;
    }

    /**
     * Animation loop for hard drop - updates piece position frame by frame
     */
    startHardDropAnimationLoop() {
        let frameCount = 0;
        
        const updateAnimation = (timestamp) => {
            frameCount++;
            
            if (!this.state.hardDropActive || !this.state.currentAnimation) {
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
                this.completeHardDropAnimation();
            } else {
                // Schedule next frame
                this.state.animationFrameId = requestAnimationFrame(updateAnimation);
            }
        };

        // Start the animation loop
        this.state.animationFrameId = requestAnimationFrame(updateAnimation);
    }

    /**
     * Complete hard drop animation and trigger piece locking
     */
    completeHardDropAnimation() {
        if (!this.state.hardDropActive || !this.state.currentAnimation) {
            return;
        }

        const animation = this.state.currentAnimation;
        const duration = performance.now() - animation.startTime;
        
        console.log(`AnimationSystem: Completing hard drop animation for ${animation.piece.type} (duration: ${duration.toFixed(1)}ms)`);
        
        // Cancel animation frame if active
        if (this.state.animationFrameId) {
            cancelAnimationFrame(this.state.animationFrameId);
            this.state.animationFrameId = null;
        }

        // Emit completion event (PieceSystem will handle actual piece locking)
        this.eventSystem.emit('HARD_DROP_ANIMATION_COMPLETE', {
            piece: animation.piece,
            finalY: animation.targetY,
            dropDistance: animation.dropDistance,
            duration: duration,
            context: animation.context
        });
        
        // CRITICAL FIX: Ensure proper state cleanup to prevent race conditions
        this.state.hardDropActive = false;
        this.state.currentAnimation = null;
        
        console.log('AnimationSystem: Hard drop animation state cleared');
        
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
        } else {
        }
    }
}