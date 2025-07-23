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
        
        this.legacyEventSystem = null;
    }

    async onInitialize() {
        // Create standalone EventSystem (Best Practice: No Legacy Dependency)
        this.listeners = new Map(); // eventType -> Set of callbacks
        this.maxListeners = 100;
        console.log('EventSystem: Standalone EventSystem initialized');
    }

    async onStart() {
        console.log('EventSystem: Started');
    }

    async onStop() {
        console.log('EventSystem: Stopped');
    }

    // Standalone EventSystem methods (Best Practice: No Legacy Dependency)
    on(eventType, callback, options = {}) {
        if (!this.listeners.has(eventType)) {
            this.listeners.set(eventType, new Set());
        }
        
        const listeners = this.listeners.get(eventType);
        if (listeners.size >= this.maxListeners) {
            console.warn(`EventSystem: Max listeners (${this.maxListeners}) reached for event: ${eventType}`);
        }
        
        listeners.add(callback);
        console.log(`EventSystem: Added listener for ${eventType} (total: ${listeners.size})`);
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
        console.log(`EventSystem: Emitting ${eventType} with data:`, data);
        
        if (!this.listeners.has(eventType)) {
            console.log(`EventSystem: No listeners for ${eventType}`);
            return true;
        }
        
        const listeners = this.listeners.get(eventType);
        console.log(`EventSystem: Calling ${listeners.size} listeners for ${eventType}`);
        
        for (const callback of listeners) {
            try {
                callback(data);
            } catch (error) {
                console.error(`EventSystem: Error in listener for ${eventType}:`, error);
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
        console.log('EventSystem Debug:');
        console.log('Registered events:', Array.from(this.listeners.keys()));
        for (const [eventType, listeners] of this.listeners) {
            console.log(`  ${eventType}: ${listeners.size} listeners`);
        }
    }

    clear() {
        this.listeners.clear();
        console.log('EventSystem: All listeners cleared');
    }

    getListenerCount(eventType) {
        return this.listeners.has(eventType) ? this.listeners.get(eventType).size : 0;
    }
}