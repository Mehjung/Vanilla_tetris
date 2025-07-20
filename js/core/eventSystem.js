/**
 * TETRIS DELUXE - Event System
 * Central event bus for component communication
 */

class EventSystem {
    constructor() {
        this.listeners = new Map();
        this.eventQueue = [];
        this.isProcessing = false;
    }

    /**
     * Subscribe to an event
     * @param {string} eventType - The event type to listen for
     * @param {Function} callback - The callback function
     * @param {Object} options - Options like once, priority
     */
    on(eventType, callback, options = {}) {
        if (!this.listeners.has(eventType)) {
            this.listeners.set(eventType, []);
        }

        const listener = {
            callback,
            once: options.once || false,
            priority: options.priority || 0,
            id: this.generateId()
        };

        const listeners = this.listeners.get(eventType);
        listeners.push(listener);

        // Sort by priority (higher priority first)
        listeners.sort((a, b) => b.priority - a.priority);

        return listener.id;
    }

    /**
     * Subscribe to an event once
     * @param {string} eventType - The event type
     * @param {Function} callback - The callback function
     */
    once(eventType, callback) {
        return this.on(eventType, callback, { once: true });
    }

    /**
     * Unsubscribe from an event
     * @param {string} eventType - The event type
     * @param {string|Function} listenerIdOrCallback - Listener ID or callback
     */
    off(eventType, listenerIdOrCallback) {
        if (!this.listeners.has(eventType)) return false;

        const listeners = this.listeners.get(eventType);
        const index = listeners.findIndex(listener => 
            listener.id === listenerIdOrCallback || 
            listener.callback === listenerIdOrCallback
        );

        if (index !== -1) {
            listeners.splice(index, 1);
            if (listeners.length === 0) {
                this.listeners.delete(eventType);
            }
            return true;
        }
        return false;
    }

    /**
     * Emit an event
     * @param {string} eventType - The event type
     * @param {*} data - Event data
     * @param {Object} options - Emit options
     */
    emit(eventType, data = null, options = {}) {
        const event = {
            type: eventType,
            data,
            timestamp: Date.now(),
            preventDefault: false,
            stopPropagation: false,
            immediate: options.immediate || false
        };

        if (options.immediate || !this.isProcessing) {
            this.processEvent(event);
        } else {
            this.eventQueue.push(event);
        }
    }

    /**
     * Emit an event synchronously and return result
     */
    emitSync(eventType, data = null) {
        const event = {
            type: eventType,
            data,
            timestamp: Date.now(),
            preventDefault: false,
            stopPropagation: false,
            immediate: true
        };

        return this.processEventSync(event);
    }

    /**
     * Process event synchronously and return result
     */
    processEventSync(event) {
        const listeners = this.listeners.get(event.type) || [];
        let result = null;

        for (const listener of listeners) {
            try {
                const listenerResult = listener.callback(event);
                if (listenerResult !== undefined) {
                    result = listenerResult;
                }
                
                if (event.stopPropagation) {
                    break;
                }
            } catch (error) {
                console.error(`Error in sync event listener for ${event.type}:`, error);
            }
        }

        return result;
    }

    /**
     * Process a single event
     * @param {Object} event - The event object
     */
    processEvent(event) {
        if (!this.listeners.has(event.type)) return;

        const listeners = [...this.listeners.get(event.type)];
        
        for (const listener of listeners) {
            if (event.stopPropagation) break;

            try {
                listener.callback(event);
                
                if (listener.once) {
                    this.off(event.type, listener.id);
                }
            } catch (error) {
                console.error(`Error in event listener for ${event.type}:`, error);
            }
        }
    }

    /**
     * Process the event queue
     */
    processQueue() {
        if (this.isProcessing || this.eventQueue.length === 0) return;

        this.isProcessing = true;
        
        while (this.eventQueue.length > 0) {
            const event = this.eventQueue.shift();
            this.processEvent(event);
        }
        
        this.isProcessing = false;
    }

    /**
     * Clear all listeners for an event type
     * @param {string} eventType - The event type to clear
     */
    clear(eventType) {
        if (eventType) {
            this.listeners.delete(eventType);
        } else {
            this.listeners.clear();
        }
    }

    /**
     * Get listener count for an event type
     * @param {string} eventType - The event type
     */
    listenerCount(eventType) {
        return this.listeners.has(eventType) ? this.listeners.get(eventType).length : 0;
    }

    /**
     * Generate unique ID for listeners
     */
    generateId() {
        return `listener_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Debug method to log all listeners
     */
    debug() {
        console.log('Event System Debug:');
        for (const [eventType, listeners] of this.listeners) {
            console.log(`  ${eventType}: ${listeners.length} listeners`);
        }
    }

    
    /**
     * Clear all event listeners (for cleanup)
     */
    clear() {
        const listenerCount = Array.from(this.listeners.values()).reduce((sum, arr) => sum + arr.length, 0);
        console.log(`🧹 Clearing ${listenerCount} event listeners`);
        this.listeners.clear();
        this.queue = [];
    }
}

// Game Event Constants
export const GAME_EVENTS = {
    // Game State Events
    GAME_START: 'game:start',
    FIRST_GAME_START: 'game:first_start',  // Initial piece spawn
    GAME_PAUSE: 'game:pause',
    GAME_RESUME: 'game:resume',
    GAME_OVER: 'game:over',
    GAME_RESTART: 'game:restart',
    
    // Piece Events
    PIECE_SPAWN: 'piece:spawn',
    PIECE_SPAWNED: 'piece:spawned',
    PIECE_MOVE: 'piece:move',
    PIECE_ROTATE: 'piece:rotate',
    // PIECE_ROTATE_FAIL: 'piece:rotate_fail', // REMOVED - unused
    // PIECE_DROP: 'piece:drop', // REMOVED - unused
    PIECE_HARD_DROP: 'piece:hard_drop',
    PIECE_LOCK: 'piece:lock',
    PIECE_LOCKED: 'piece:locked',
    PIECE_HOLD: 'piece:hold',
    PIECE_GENERATED: 'piece:generated',
    
    // Board Events
    LINE_CLEAR: 'board:line_clear',
    LINE_CLEAR_START: 'board:line_clear_start',
    LINE_CLEAR_COMPLETE: 'board:line_clear_complete',
    BOARD_UPDATE: 'board:update',
    BOARD_RESET: 'board:reset',
    CHECK_POSITION: 'board:check_position',
    CHECK_CELL_OCCUPIED: 'board:check_cell_occupied',
    
    // Score Events
    SCORE_UPDATE: 'score:update',
    LEVEL_UP: 'score:level_up',
    // HIGH_SCORE: 'score:high_score', // REMOVED - unused
    
    // UI Events
    THEME_CHANGE: 'ui:theme_change',
    SETTINGS_OPEN: 'ui:settings_open',
    SETTINGS_CLOSE: 'ui:settings_close',
    GHOST_PIECE_TOGGLE: 'ui:ghost_piece_toggle',
    HOLD_PIECE_TOGGLE: 'ui:hold_piece_toggle',
    LOCK_DELAY_CHANGE: 'ui:lock_delay_change',
    NOTIFICATION: 'ui:notification',
    
    // Audio Events (currently unused - reserved for future audio system)
    // AUDIO_PLAY: 'audio:play', // REMOVED - unused  
    // AUDIO_STOP: 'audio:stop', // REMOVED - unused
    // AUDIO_VOLUME_CHANGE: 'audio:volume_change', // REMOVED - unused
    
    // Input Events - Game Actions
    INPUT_MOVE_LEFT: 'input:move_left',
    INPUT_MOVE_RIGHT: 'input:move_right',
    INPUT_SOFT_DROP: 'input:soft_drop',
    INPUT_HARD_DROP: 'input:hard_drop',
    INPUT_ROTATE_CW: 'input:rotate_cw',
    INPUT_ROTATE_CCW: 'input:rotate_ccw',
    INPUT_ROTATE_180: 'input:rotate_180',
    INPUT_HOLD: 'input:hold',
    // INPUT_PAUSE: 'input:pause', // REMOVED - handled directly by TetrisGame
    // INPUT_RESTART: 'input:restart', // REMOVED - handled directly by TetrisGame
    INPUT_TOGGLE_THEME: 'input:toggle_theme',
    INPUT_TOGGLE_SOUND: 'input:toggle_sound',
    
    // Input Events - System
    INPUT_ACTION: 'input:action',
    INPUT_BIND_CHANGE: 'input:bind_change',
    CONTROLS_REMAPPED: 'controls:remapped',
    CONTROLS_RESET: 'controls:reset',
    
    // Performance Events
    FPS_UPDATE: 'perf:fps_update',
    PERFORMANCE_WARNING: 'perf:warning',
    
    // System Events (internal)
    GAME_UPDATE: 'game:update',
    GAME_RENDER: 'game:render', 
    STATE_CHANGE: 'game:state_change',
    THEME_CHANGED: 'ui:theme_changed'
};;

// Create global event system instance
const eventSystem = new EventSystem();

// Export as default and named export
export default eventSystem;
export { EventSystem };

// Make available globally for debugging
if (typeof window !== 'undefined') {
    window.TetrisEvents = eventSystem;
    window.GAME_EVENTS = GAME_EVENTS;
}