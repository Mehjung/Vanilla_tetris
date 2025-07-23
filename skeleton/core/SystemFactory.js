/**
 * SystemFactory.js
 * 
 * Dependency Injection Container für das Tetris-System
 * - Automatische Dependency Resolution
 * - Lifecycle Management (init, start, stop, destroy)
 * - Circular Dependency Detection
 * - Lazy Loading von Systemen
 */

class SystemFactory {
    constructor(configManager) {
        this.configManager = configManager;
        this.registeredSystems = new Map(); // name -> { SystemClass, dependencies, config }
        this.systemInstances = new Map();   // name -> instance
        this.systemStates = new Map();      // name -> { status, initialized, started }
        this.dependencyGraph = new Map();   // name -> [dependents]
        this.isShuttingDown = false;
        
    }
    

    /**
     * Registriert ein System im Container
     */
    registerSystem(name, SystemClass, dependencies = []) {
        if (this.registeredSystems.has(name)) {
            console.warn(`SystemFactory: System '${name}' is already registered, skipping duplicate registration`);
            return; // Skip duplicate registration instead of throwing error
        }

        // Validate SystemClass
        if (typeof SystemClass !== 'function') {
            throw new Error(`SystemClass for '${name}' must be a constructor function`);
        }

        const systemConfig = this.configManager.getSystemConfig(name);

        this.registeredSystems.set(name, {
            SystemClass,
            dependencies,
            config: systemConfig
        });

        this.systemStates.set(name, {
            status: 'registered',
            initialized: false,
            started: false
        });

        // Build dependency graph for circular dependency detection
        this.updateDependencyGraph(name, dependencies);

        // SystemFactory log removed
    }

    /**
     * Lazy-loading System mit Dependency Resolution
     */
    async getSystem(name) {
        if (this.isShuttingDown) {
            throw new Error('SystemFactory is shutting down, cannot create systems');
        }


        // Return existing instance if available
        if (this.systemInstances.has(name)) {
            return this.systemInstances.get(name);
        }

        // Check if system is registered
        if (!this.registeredSystems.has(name)) {
            throw new Error(`System '${name}' is not registered`);
        }

        // Detect circular dependencies before creating
        this.detectCircularDependencies(name);

        // Create and initialize system
        return await this.createSystem(name);
    }

    /**
     * Erstellt und initialisiert ein System
     */
    async createSystem(name) {
        const systemInfo = this.registeredSystems.get(name);
        const state = this.systemStates.get(name);

        if (state.status === 'creating') {
            // Wait for concurrent creation to complete with timeout
            let attempts = 0;
            const maxAttempts = 100; // 1 second max wait
            while (state.status === 'creating' && attempts < maxAttempts) {
                await new Promise(resolve => setTimeout(resolve, 10));
                attempts++;
            }
            // If creation succeeded, return the instance
            if (state.status === 'ready' && this.systemInstances.has(name)) {
                return this.systemInstances.get(name);
            }
            // If still creating after timeout, it's likely a circular dependency
            if (state.status === 'creating') {
                throw new Error(`Circular dependency detected while creating system '${name}'`);
            }
        }

        state.status = 'creating';

        try {
            // 1. Resolve dependencies first
            const resolvedDependencies = {};
            for (const depName of systemInfo.dependencies) {
                // ConfigManager is special - it's provided directly, not as a system
                if (depName === 'ConfigManager') {
                    resolvedDependencies[depName] = this.configManager;
                } else {
                    resolvedDependencies[depName] = await this.getSystem(depName);
                }
            }
            
            // Check if all dependencies are present
            for (const depName of systemInfo.dependencies) {
                if (!resolvedDependencies[depName]) {
                    throw new Error(`Required dependency '${depName}' not provided to ${name}`);
                }
            }

            // 2. Create system instance
            const systemInstance = new systemInfo.SystemClass();
            
            // 3. Initialize system with config and dependencies
            if (typeof systemInstance.initialize === 'function') {
                await systemInstance.initialize(systemInfo.config, resolvedDependencies, this);
                state.initialized = true;
            }

            // 4. Store instance
            this.systemInstances.set(name, systemInstance);
            
            // Special case: Store EventSystem as direct property for systemFactory.eventSystem access
            if (name === 'EventSystem') {
                this.eventSystem = systemInstance;
                console.log('SystemFactory: EventSystem stored as direct property');
            }
            
            state.status = 'ready';

            // SystemFactory log removed
            return systemInstance;

        } catch (error) {
            state.status = 'error';
            console.error(`SystemFactory: Failed to create system '${name}':`, error);
            throw new Error(`System creation failed for '${name}': ${error.message}`);
        }
    }

    /**
     * Initialisiert alle registrierten Systeme in korrekter Reihenfolge
     */
    async initializeAllSystems() {
        const initOrder = this.getInitializationOrder();
        // SystemFactory log removed

        for (const systemName of initOrder) {
            await this.getSystem(systemName);
        }

        // SystemFactory log removed
    }

    /**
     * Startet alle Systeme (nach Initialisierung)
     */
    async startAllSystems() {
        const startOrder = this.getInitializationOrder();
        
        for (const systemName of startOrder) {
            const system = this.systemInstances.get(systemName);
            const state = this.systemStates.get(systemName);
            
            if (system && !state.started && typeof system.start === 'function') {
                try {
                    await system.start();
                    state.started = true;
                    // SystemFactory log removed
                } catch (error) {
                    console.error(`SystemFactory: Failed to start system '${systemName}':`, error);
                    throw error;
                }
            }
        }

        // SystemFactory log removed
    }

    /**
     * Stoppt alle Systeme in umgekehrter Reihenfolge
     */
    async stopAllSystems() {
        const stopOrder = this.getInitializationOrder().reverse();
        
        for (const systemName of stopOrder) {
            const system = this.systemInstances.get(systemName);
            const state = this.systemStates.get(systemName);
            
            if (system && state.started && typeof system.stop === 'function') {
                try {
                    await system.stop();
                    state.started = false;
                    // SystemFactory log removed
                } catch (error) {
                    console.error(`SystemFactory: Failed to stop system '${systemName}':`, error);
                }
            }
        }

        // SystemFactory log removed
    }

    /**
     * Ordnungsgemäßes Herunterfahren
     */
    async shutdownSystems() {
        this.isShuttingDown = true;

        // Stop all systems first
        await this.stopAllSystems();

        // Then destroy all systems
        const destroyOrder = this.getInitializationOrder().reverse();
        
        for (const systemName of destroyOrder) {
            const system = this.systemInstances.get(systemName);
            
            if (system && typeof system.destroy === 'function') {
                try {
                    await system.destroy();
                    // SystemFactory log removed
                } catch (error) {
                    console.error(`SystemFactory: Failed to destroy system '${systemName}':`, error);
                }
            }
        }

        // Clear all instances and states
        this.systemInstances.clear();
        this.systemStates.forEach(state => {
            state.initialized = false;
            state.started = false;
            state.status = 'registered';
        });

        // SystemFactory log removed
    }

    /**
     * Verhindert Circular Dependencies
     */
    detectCircularDependencies(startName, visited = new Set(), recursionStack = new Set()) {
        if (recursionStack.has(startName)) {
            const cycle = Array.from(recursionStack).concat(startName);
            throw new Error(`Circular dependency detected: ${cycle.join(' → ')}`);
        }

        if (visited.has(startName)) {
            return;
        }

        visited.add(startName);
        recursionStack.add(startName);

        const systemInfo = this.registeredSystems.get(startName);
        if (systemInfo) {
            for (const dependency of systemInfo.dependencies) {
                this.detectCircularDependencies(dependency, visited, recursionStack);
            }
        }

        recursionStack.delete(startName);
    }

    /**
     * Berechnet die Initialisierungsreihenfolge (Topological Sort)
     */
    getInitializationOrder() {
        const visited = new Set();
        const tempMark = new Set();
        const result = [];

        const visit = (name) => {
            if (tempMark.has(name)) {
                throw new Error(`Circular dependency detected involving: ${name}`);
            }
            
            if (!visited.has(name)) {
                tempMark.add(name);
                
                const systemInfo = this.registeredSystems.get(name);
                if (systemInfo) {
                    for (const dependency of systemInfo.dependencies) {
                        // Skip ConfigManager as it's provided directly, not as a system
                        if (dependency !== 'ConfigManager') {
                            visit(dependency);
                        }
                    }
                }
                
                tempMark.delete(name);
                visited.add(name);
                result.push(name);
            }
        };

        // Visit all registered systems
        for (const systemName of this.registeredSystems.keys()) {
            if (!visited.has(systemName)) {
                visit(systemName);
            }
        }

        return result;
    }

    /**
     * Updates dependency graph for quick lookups
     */
    updateDependencyGraph(systemName, dependencies) {
        // Add system to graph if not exists
        if (!this.dependencyGraph.has(systemName)) {
            this.dependencyGraph.set(systemName, []);
        }

        // For each dependency, add this system as a dependent
        for (const depName of dependencies) {
            if (!this.dependencyGraph.has(depName)) {
                this.dependencyGraph.set(depName, []);
            }
            this.dependencyGraph.get(depName).push(systemName);
        }
    }

    /**
     * Debug: System Status abrufen
     */
    getSystemStatus() {
        const status = {};
        
        for (const [name, state] of this.systemStates.entries()) {
            status[name] = {
                ...state,
                hasInstance: this.systemInstances.has(name),
                dependencies: this.registeredSystems.get(name)?.dependencies || []
            };
        }
        
        return status;
    }

    /**
     * Überprüft ob System registriert ist
     */
    isSystemRegistered(name) {
        return this.registeredSystems.has(name);
    }

    /**
     * Gibt alle registrierten System-Namen zurück
     */
    getRegisteredSystemNames() {
        return Array.from(this.registeredSystems.keys());
    }
}

export default SystemFactory;