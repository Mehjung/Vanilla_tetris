/**
 * EventSystem.js
 * 
 * Proper EventSystem implementation following IGameSystem pattern
 * Wraps the legacy EventSystem for clean architecture
 */

import IGameSystem from '../interfaces/IGameSystem.js';

export default class EventSystem extends IGameSystem {
    constructor() {
        super('EventSystem', []); // No dependencies
    }

    async onInitialize() {
        // Create standalone EventSystem (Best Practice: No Legacy Dependency)
        this.listeners = new Map(); // eventType -> Set of callbacks
        this.maxListeners = 100;
    }

    async onStart() {
    }

    async onStop() {
    }

    // Standalone EventSystem methods (Best Practice: No Legacy Dependency)
    on(eventType, callback, options = {}) {
        if (!this.listeners.has(eventType)) {
            this.listeners.set(eventType, new Set());
        }
        
        const listeners = this.listeners.get(eventType);
        if (listeners.size >= this.maxListeners) {
        }
        
        listeners.add(callback);
        return callback; // Return callback as ID for removal
    }

    once(eventType, callback) {
        const onceWrapper = (...args) => {
            this.off(eventType, onceWrapper);
            callback(...args);
        };
        return this.on(eventType, onceWrapper);
    }

    off(eventType, callback) {
        if (!this.listeners.has(eventType)) {
            return false;
        }
        
        const listeners = this.listeners.get(eventType);
        const removed = listeners.delete(callback);
        
        if (listeners.size === 0) {
            this.listeners.delete(eventType);
        }
        
        return removed;
    }

    emit(eventType, data = null) {
        if (!this.listeners.has(eventType)) {
            return true;
        }
        
        const listeners = this.listeners.get(eventType);
        for (const callback of listeners) {
            try {
                callback(data);
            } catch (error) {
            }
        }
        
        return true;
    }

    emitSync(eventType, data = null) {
        // Same as emit for our purposes
        return this.emit(eventType, data);
    }

    // Additional utility methods
    debug() {
        for (const [eventType, listeners] of this.listeners) {
        }
    }

    clear() {
        this.listeners.clear();
    }

    getListenerCount(eventType) {
        return this.listeners.has(eventType) ? this.listeners.get(eventType).size : 0;
    }
}