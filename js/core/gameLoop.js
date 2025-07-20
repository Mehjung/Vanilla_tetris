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
        
        // State logging
        this.lastStateLogTime = 0;
        this.stateLogInterval = 5000; // 5 seconds
        this.renderingActive = false;
        
        this.initializeEventListeners();
    }

    /**
     * Initialize event system listeners (delegation to TetrisGame)
     */
    initializeEventListeners() {
        // All event coordination now handled by TetrisGame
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
        
        // Log system state every 5 seconds
        this.logSystemState(currentTime);
        
        // Process event queue
        eventSystem.processQueue();
        
        const currentState = gameState.getProperty('currentState');
        
        // Only update game logic if not paused
        if (!this.isPaused && currentState === GAME_STATES.PLAYING) {
            this.gameTime += this.deltaTime;
            this.accumulator += this.deltaTime;
            
            // Fixed timestep updates for game logic
            while (this.accumulator >= this.frameInterval) {
                this.update(this.frameInterval);
                this.accumulator -= this.frameInterval;
            }
        }
        
        // PERFORMANCE FIX: Only render when necessary
        // Don't render during pause or settings to save CPU/GPU
        if (currentState === GAME_STATES.PLAYING || 
            currentState === GAME_STATES.GAME_OVER ||
            currentState === GAME_STATES.MENU) {
            this.renderingActive = true;
            this.render(this.deltaTime);
        } else {
            this.renderingActive = false;
        }
        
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
        eventSystem.emit(GAME_EVENTS.GAME_UPDATE, {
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
        eventSystem.emit(GAME_EVENTS.GAME_RENDER, {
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
            // FPS logging reduced for performance - only log when low FPS or occasionally
            if (this.currentFPS < 30 || this.frameCount % 120 === 0) {
                console.log('📊 FPS:', this.currentFPS, 'avg:', this.getAverageFPS());
            }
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

    /**
     * Log system state every 5 seconds for monitoring
     */
    /**
     * Log system state every 5 seconds for monitoring
     */
    logSystemState(currentTime) {
        if (currentTime - this.lastStateLogTime >= this.stateLogInterval) {
            const currentState = gameState.getProperty('currentState');
            const stats = this.getPerformanceStats();
            
            // Safe access to performance stats with fallbacks
            const avgFPS = stats?.averageFPS || this.currentFPS || 0;
            const avgFrameTime = stats?.averageFrameTime || (1000 / this.currentFPS) || 16.7;
            
            console.log('🔍 SYSTEM STATE CHECK:', {
                time: new Date().toLocaleTimeString(),
                gameState: currentState,
                gameLoop: {
                    running: this.isRunning,
                    paused: this.isPaused,
                    rendering: this.renderingActive
                },
                performance: {
                    fps: Math.round(this.currentFPS || 0),
                    avgFPS: Math.round(avgFPS),
                    frameTime: `${avgFrameTime.toFixed(1)}ms`
                },
                game: {
                    time: `${(this.gameTime / 1000).toFixed(1)}s`,
                    piece: window.pieceSystem?.currentPiece?.type || 'none',
                    score: gameState.getProperty('score') || 0
                }
            });
            
            this.lastStateLogTime = currentTime;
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