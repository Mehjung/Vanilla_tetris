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
        // Get legacy EventSystem from window
        if (typeof window !== 'undefined' && window.TetrisEvents) {
            this.legacyEventSystem = window.TetrisEvents;
            console.log('EventSystem: Wrapped legacy EventSystem successfully');
        } else {
            throw new Error('EventSystem: Legacy EventSystem (window.TetrisEvents) not available');
        }
    }

    async onStart() {
        console.log('EventSystem: Started');
    }

    async onStop() {
        console.log('EventSystem: Stopped');
    }

    // Proxy methods to legacy EventSystem
    on(eventType, callback, options = {}) {
        if (!this.legacyEventSystem) {
            throw new Error('EventSystem: Legacy EventSystem not initialized');
        }
        return this.legacyEventSystem.on(eventType, callback, options);
    }

    once(eventType, callback) {
        if (!this.legacyEventSystem) {
            throw new Error('EventSystem: Legacy EventSystem not initialized');
        }
        return this.legacyEventSystem.once(eventType, callback);
    }

    off(eventType, listenerIdOrCallback) {
        if (!this.legacyEventSystem) {
            throw new Error('EventSystem: Legacy EventSystem not initialized');
        }
        return this.legacyEventSystem.off(eventType, listenerIdOrCallback);
    }

    emit(eventType, data = null) {
        if (!this.legacyEventSystem) {
            throw new Error('EventSystem: Legacy EventSystem not initialized');
        }
        return this.legacyEventSystem.emit(eventType, data);
    }

    emitSync(eventType, data = null) {
        if (!this.legacyEventSystem) {
            throw new Error('EventSystem: Legacy EventSystem not initialized');
        }
        return this.legacyEventSystem.emitSync(eventType, data);
    }

    // Additional utility methods
    debug() {
        if (this.legacyEventSystem && this.legacyEventSystem.debug) {
            return this.legacyEventSystem.debug();
        }
    }

    clear() {
        if (this.legacyEventSystem && this.legacyEventSystem.clear) {
            return this.legacyEventSystem.clear();
        }
    }
}