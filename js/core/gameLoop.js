/**
 * TETRIS DELUXE - Game Loop
 * High-performance game loop with timing control
 */

import eventSystem, { GAME_EVENTS } from './eventSystem.js';
import gameState, { GAME_STATES } from './gameState.js';

class GameLoop {
    constructor() {
        this.isRunning = false;
        this.isPaused = false;
        this.lastFrameTime = 0;
        this.deltaTime = 0;
        this.targetFPS = 60;
        this.frameInterval = 1000 / this.targetFPS;
        
        // Auto-detect monitor refresh rate
        this.detectedRefreshRate = 60;
        this.refreshRateDetected = false;
        
        // Performance tracking
        this.frameCount = 0;
        this.fpsHistory = [];
        this.lastFPSTime = 0;
        this.currentFPS = 60;
        
        // Game timing
        this.gameTime = 0;
        this.accumulator = 0;
        this.maxDeltaTime = 50; // Cap delta time to prevent spiral of death
        
        // Loop state
        this.animationFrameId = null;
        this.updateCallbacks = new Map();
        this.renderCallbacks = new Map();
        
        this.initializeEventListeners();
    }

    /**
     * Initialize event system listeners
     */
    initializeEventListeners() {
        // REMOVED: TetrisGame now handles this directly
        // REMOVED: TetrisGame now handles this directly
        // REMOVED: TetrisGame now handles this directly
        // REMOVED: TetrisGame now handles this directly
        // REMOVED: TetrisGame now handles restart coordination directly
    }

    /**
     * Start the game loop
     */
    start() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.isPaused = false;
        const now = performance.now();
        this.lastFrameTime = now;
        this.lastFPSTime = now; // CRITICAL: Initialize FPS timing
        this.gameTime = 0;
        this.frameCount = 0;
        
        console.log('🎮 Game loop started at:', now);
        this.loop();
    }

    /**
     * Pause the game loop
     */
    pause() {
        this.isPaused = true;
        console.log('⏸️ Game loop paused - isPaused:', this.isPaused);
    }

    /**
     * Resume the game loop
     */
    resume() {
        if (!this.isRunning) return;
        
        this.isPaused = false;
        const now = performance.now();
        this.lastFrameTime = now;
        this.lastFPSTime = now; // Reset FPS timing after pause
        this.frameCount = 0; // Reset frame count
        console.log('🔄 Game loop resumed - isPaused:', this.isPaused);
    }

    /**
     * Stop the game loop
     */
    stop() {
        this.isRunning = false;
        this.isPaused = false;
        
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        
        console.log('Game loop stopped');
    }

    /**
     * Main game loop
     */
    loop() {
        if (!this.isRunning) return;
        
        const currentTime = performance.now();
        this.deltaTime = Math.min(currentTime - this.lastFrameTime, this.maxDeltaTime);
        this.lastFrameTime = currentTime;
        
        // Update FPS tracking
        this.updateFPS(currentTime);
        
        // Process event queue
        eventSystem.processQueue();
        
        // Only update game logic if not paused
        if (!this.isPaused && gameState.getProperty('currentState') === GAME_STATES.PLAYING) {
            this.gameTime += this.deltaTime;
            this.accumulator += this.deltaTime;
            
            // Fixed timestep updates for game logic
            while (this.accumulator >= this.frameInterval) {
                this.update(this.frameInterval);
                this.accumulator -= this.frameInterval;
            }
        }
        
        // Always render (for animations, UI updates, etc.)
        this.render(this.deltaTime);
        
        // Continue loop
        this.animationFrameId = requestAnimationFrame(() => this.loop());
    }

    /**
     * Update game logic
     * @param {number} deltaTime - Time since last update in milliseconds
     */
    update(deltaTime) {
        // Execute all registered update callbacks
        for (const [id, callback] of this.updateCallbacks) {
            try {
                callback.callback(deltaTime, this.gameTime);
            } catch (error) {
                console.error(`Error in update callback ${id}:`, error);
            }
        }
        
        // Emit update event
        eventSystem.emit('game:update', {
            deltaTime,
            gameTime: this.gameTime,
            fps: this.currentFPS
        });
    }

    /**
     * Render game graphics
     * @param {number} deltaTime - Time since last render in milliseconds
     */
    render(deltaTime) {
        // Execute all registered render callbacks
        for (const [id, callback] of this.renderCallbacks) {
            try {
                callback.callback(deltaTime, this.gameTime);
            } catch (error) {
                console.error(`Error in render callback ${id}:`, error);
            }
        }
        
        // Emit render event
        eventSystem.emit('game:render', {
            deltaTime,
            gameTime: this.gameTime,
            fps: this.currentFPS
        });
    }

    /**
     * Register update callback
     * @param {string} id - Unique identifier for the callback
     * @param {Function} callback - Update function
     * @param {number} priority - Priority (higher = earlier execution)
     */
    onUpdate(id, callback, priority = 0) {
        this.updateCallbacks.set(id, {
            callback,
            priority,
            id
        });
        
        // Sort by priority
        this.updateCallbacks = new Map([...this.updateCallbacks.entries()]
            .sort((a, b) => b[1].priority - a[1].priority));
    }

    /**
     * Register render callback
     * @param {string} id - Unique identifier for the callback
     * @param {Function} callback - Render function
     * @param {number} priority - Priority (higher = earlier execution)
     */
    onRender(id, callback, priority = 0) {
        this.renderCallbacks.set(id, {
            callback,
            priority,
            id
        });
        
        // Sort by priority
        this.renderCallbacks = new Map([...this.renderCallbacks.entries()]
            .sort((a, b) => b[1].priority - a[1].priority));
    }

    /**
     * Unregister update callback
     * @param {string} id - Callback identifier
     */
    offUpdate(id) {
        return this.updateCallbacks.delete(id);
    }

    /**
     * Unregister render callback
     * @param {string} id - Callback identifier
     */
    offRender(id) {
        return this.renderCallbacks.delete(id);
    }

    /**
     * Update FPS tracking
     * @param {number} currentTime - Current timestamp
     */
    updateFPS(currentTime) {
        this.frameCount++;
        
        // Auto-detect refresh rate on first few frames
        if (!this.refreshRateDetected && this.frameCount > 10 && currentTime - this.lastFPSTime >= 1000) {
            const measuredFPS = Math.round((this.frameCount * 1000) / (currentTime - this.lastFPSTime));
            if (measuredFPS > 90) {
                this.detectedRefreshRate = 120;
                console.log('🖥️ High refresh rate detected:', measuredFPS, 'FPS - adjusting for 120Hz');
            } else {
                this.detectedRefreshRate = 60;
                console.log('🖥️ Standard refresh rate detected:', measuredFPS, 'FPS - using 60Hz');
            }
            this.refreshRateDetected = true;
        }
        
        // Calculate FPS every second
        if (currentTime - this.lastFPSTime >= 1000) {
            const timeDiff = currentTime - this.lastFPSTime;
            this.currentFPS = Math.round((this.frameCount * 1000) / timeDiff);
            console.log('📊 FPS Calculation: frames=', this.frameCount, 'time=', timeDiff.toFixed(2), 'ms → FPS=', this.currentFPS);
            this.fpsHistory.push(this.currentFPS);
            
            // Keep FPS history limited
            if (this.fpsHistory.length > 60) {
                this.fpsHistory.shift();
            }
            
            // Update game state performance
            gameState.updatePerformance(this.currentFPS);
            
            // Emit FPS update event
            eventSystem.emit(GAME_EVENTS.FPS_UPDATE, {
                fps: this.currentFPS,
                averageFPS: this.getAverageFPS(),
                frameCount: this.frameCount
            });
            
            this.frameCount = 0;
            this.lastFPSTime = currentTime;
        }
    }

    /**
     * Get average FPS from history
     */
    getAverageFPS() {
        if (this.fpsHistory.length === 0) return 60;
        
        const sum = this.fpsHistory.reduce((a, b) => a + b, 0);
        return Math.round(sum / this.fpsHistory.length);
    }

    /**
     * Set target FPS
     * @param {number} fps - Target FPS
     */
    setTargetFPS(fps) {
        this.targetFPS = Math.max(1, Math.min(144, fps));
        this.frameInterval = 1000 / this.targetFPS;
    }

    /**
     * Get performance statistics
     */
    getPerformanceStats() {
        return {
            isRunning: this.isRunning,
            isPaused: this.isPaused,
            currentFPS: this.currentFPS,
            averageFPS: this.getAverageFPS(),
            targetFPS: this.targetFPS,
            gameTime: this.gameTime,
            frameCount: this.frameCount,
            deltaTime: this.deltaTime,
            updateCallbacks: this.updateCallbacks.size,
            renderCallbacks: this.renderCallbacks.size
        };
    }

    /**
     * Reset game loop statistics
     */
    resetStats() {
        this.frameCount = 0;
        this.fpsHistory = [];
        this.gameTime = 0;
        this.lastFPSTime = performance.now();
    }

    /**
     * Wait for a specific number of frames
     * @param {number} frames - Number of frames to wait
     * @returns {Promise} Promise that resolves after the specified frames
     */
    waitFrames(frames) {
        return new Promise((resolve) => {
            let frameCounter = 0;
            const frameWaiter = () => {
                frameCounter++;
                if (frameCounter >= frames) {
                    this.offRender('frameWaiter_temp');
                    resolve();
                } else {
                    this.onRender('frameWaiter_temp', frameWaiter, 1000);
                }
            };
            
            this.onRender('frameWaiter_temp', frameWaiter, 1000);
        });
    }

    /**
     * Execute a function on the next frame
     * @param {Function} callback - Function to execute
     */
    nextFrame(callback) {
        const executeOnce = () => {
            callback();
            this.offRender('nextFrame_temp');
        };
        
        this.onRender('nextFrame_temp', executeOnce, 1000);
    }

    /**
     * Debug information
     */
    debug() {
        const stats = this.getPerformanceStats();
        console.log('Game Loop Debug:', stats);
        
        console.log('Update Callbacks:');
        for (const [id, callback] of this.updateCallbacks) {
            console.log(`  ${id}: priority ${callback.priority}`);
        }
        
        console.log('Render Callbacks:');
        for (const [id, callback] of this.renderCallbacks) {
            console.log(`  ${id}: priority ${callback.priority}`);
        }
    }
}

// Create global game loop instance
const gameLoop = new GameLoop();

// Export as default and named export
export default gameLoop;
export { GameLoop };

// Make available globally for debugging
if (typeof window !== 'undefined') {
    window.TetrisGameLoop = gameLoop;
}