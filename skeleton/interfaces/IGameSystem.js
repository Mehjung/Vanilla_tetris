/**
 * IGameSystem.js
 * 
 * Base Interface für alle Tetris Game Systems
 * Definiert den Standard-Lifecycle und die Basis-Funktionalität
 */

class IGameSystem {
    constructor(systemName, dependencies = []) {
        this.systemName = systemName;
        this.dependencies = dependencies;
        this.isInitialized = false;
        this.isStarted = false;
        this.config = null;
        this.dependentSystems = null;
        this.systemFactory = null;
    }

    /**
     * System Initialisierung - wird von SystemFactory aufgerufen
     * @param {Object} config - System-spezifische Konfiguration
     * @param {Object} dependentSystems - Aufgelöste Abhängigkeiten
     * @param {SystemFactory} systemFactory - Factory Referenz für weitere System-Abfragen
     */
    async initialize(config, dependentSystems, systemFactory) {
        if (this.isInitialized) {
            throw new Error(`System ${this.systemName} is already initialized`);
        }

        this.config = config;
        this.dependentSystems = dependentSystems;
        this.systemFactory = systemFactory;

        // Validate dependencies
        for (const depName of this.dependencies) {
            if (!dependentSystems[depName]) {
                throw new Error(`Required dependency '${depName}' not provided to ${this.systemName}`);
            }
        }

        await this.onInitialize();
        this.isInitialized = true;
    }

    /**
     * System Start - wird nach Initialisierung aufgerufen
     */
    async start() {
        if (!this.isInitialized) {
            throw new Error(`System ${this.systemName} must be initialized before starting`);
        }
        
        if (this.isStarted) {
            throw new Error(`System ${this.systemName} is already started`);
        }

        await this.onStart();
        this.isStarted = true;
    }

    /**
     * System Stop - pausiert das System
     */
    async stop() {
        if (!this.isStarted) {
            return; // Already stopped
        }

        await this.onStop();
        this.isStarted = false;
    }

    /**
     * System Destroy - finale Aufräumung
     */
    async destroy() {
        if (this.isStarted) {
            await this.stop();
        }

        if (this.isInitialized) {
            await this.onDestroy();
            this.isInitialized = false;
        }

        // Clear references
        this.config = null;
        this.dependentSystems = null;
        this.systemFactory = null;
    }

    // Abstract methods - müssen von Subclasses implementiert werden

    /**
     * System-spezifische Initialisierung
     * Override in subclasses
     */
    async onInitialize() {
        // Default: do nothing
        console.log(`${this.systemName}: Initialized with dependencies:`, this.dependencies);
    }

    /**
     * System-spezifischer Start
     * Override in subclasses
     */
    async onStart() {
        // Default: do nothing
        console.log(`${this.systemName}: Started`);
    }

    /**
     * System-spezifischer Stop
     * Override in subclasses  
     */
    async onStop() {
        // Default: do nothing
        console.log(`${this.systemName}: Stopped`);
    }

    /**
     * System-spezifische Zerstörung
     * Override in subclasses
     */
    async onDestroy() {
        // Default: do nothing
        console.log(`${this.systemName}: Destroyed`);
    }

    // Utility methods

    /**
     * Überprüft ob System bereit ist (initialized && started)
     */
    isReady() {
        return this.isInitialized && this.isStarted;
    }

    /**
     * Gibt abhängiges System zurück
     */
    getDependency(systemName) {
        if (!this.dependentSystems || !this.dependentSystems[systemName]) {
            throw new Error(`Dependency '${systemName}' not available in ${this.systemName}`);
        }
        return this.dependentSystems[systemName];
    }

    /**
     * Fragt System über Factory ab (für optionale Dependencies)
     */
    async getOptionalSystem(systemName) {
        if (!this.systemFactory) {
            return null;
        }
        
        try {
            return await this.systemFactory.getSystem(systemName);
        } catch (error) {
            console.warn(`${this.systemName}: Could not get optional system '${systemName}':`, error);
            return null;
        }
    }

    /**
     * Überprüft ob Abhängigkeit verfügbar ist
     */
    hasDependency(systemName) {
        return this.dependentSystems && this.dependentSystems[systemName] != null;
    }

    /**
     * System Status für Debug
     */
    getStatus() {
        return {
            systemName: this.systemName,
            isInitialized: this.isInitialized,
            isStarted: this.isStarted,
            isReady: this.isReady(),
            dependencies: this.dependencies,
            config: this.config ? Object.keys(this.config) : null
        };
    }
}

export default IGameSystem;