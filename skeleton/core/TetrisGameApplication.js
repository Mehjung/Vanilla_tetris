/**
 * skeleton/core/TetrisGameApplication.js
 * 🐟 CLEAN ARCHITECTURE: Main Game Application - no Legacy dependencies
 * 
 * This is the NEW clean entry point that replaces all Legacy adapters.
 * Direct integration with modern systems only.
 */
class TetrisGameApplication {
    constructor() {
        console.log('🎮 TetrisGameApplication: Initializing clean architecture...');
        
        // Core systems
        this.systemFactory = null;
        this.gameOrchestrator = null;
        // InputSystem wird von SystemFactory verwaltet
        
        // Application state
        this.isInitialized = false;
        this.isRunning = false;
    }
    
    /**
     * Initialize the complete game application
     */
    async initialize() {
        if (this.isInitialized) {
            console.warn('TetrisGameApplication: Already initialized');
            return;
        }
        
        console.log('🎮 TetrisGameApplication: Starting clean initialization...');
        
        try {
            // Initialize system factory
            await this.initializeSystemFactory();
            
            // Register all systems
            await this.registerAllSystems();
            
            // Initialize all systems
            await this.initializeAllSystems();
            
            // Initialize game orchestrator
            await this.initializeGameOrchestrator();
            
            // InputSystem wird durch SystemFactory verwaltet (Clean Architecture)
            console.log('🎹 InputSystem: Handled by SystemFactory - no direct initialization needed');
            
            this.isInitialized = true;
            console.log('✅ TetrisGameApplication: Clean initialization complete');
            
        } catch (error) {
            console.error('❌ TetrisGameApplication: Initialization failed:', error);
            throw error;
        }
    }
    
    async initializeSystemFactory() {
        // Import ConfigManager and SystemFactory
        const ConfigManager = (await import('./ConfigManager.js')).default;
        const SystemFactory = (await import('./SystemFactory.js')).default;
        
        // Create ConfigManager first
        this.configManager = new ConfigManager();
        await this.configManager.loadConfig();
        
        // Create SystemFactory with ConfigManager
        this.systemFactory = new SystemFactory(this.configManager);
        console.log('✅ SystemFactory and ConfigManager created');
    }
    
    async registerAllSystems() {
        console.log('📋 Registering all systems...');
        
        // Import all system classes
        const { default: EventSystem } = await import('../systems/EventSystem.js');
        const { default: InputSystem } = await import('../systems/InputSystem.js');
        const { default: GameManager } = await import('../systems/GameManager.js');
        const { default: StorageSystem } = await import('../systems/StorageSystem.js');
        const { default: AudioSystem } = await import('../systems/AudioSystem.js');
        const { default: AnimationSystem } = await import('../systems/AnimationSystem.js');
        const { default: MetricsSystem } = await import('../systems/MetricsSystem.js');
        const { default: GameBoardCore } = await import('../systems/GameBoardCore.js');
        const { default: PieceSystem } = await import('../systems/PieceSystem.js');
        const { default: ThemeApplier } = await import('../systems/ThemeApplier.js');
        const { default: CoordinatesCalculator } = await import('../systems/CoordinatesCalculator.js');
        const { default: CanvasRenderer } = await import('../systems/CanvasRenderer.js');
        const { default: UIFacade } = await import('../systems/UIFacade.js');
        const { default: NotificationManager } = await import('../systems/NotificationManager.js');
        const { default: LineClearCoordinator } = await import('../systems/LineClearCoordinator.js');
        const { default: GameOrchestrator } = await import('../systems/GameOrchestrator.js');
        
        // Register all systems with dependencies
        this.systemFactory.registerSystem('EventSystem', EventSystem, []);
        this.systemFactory.registerSystem('StorageSystem', StorageSystem, ['ConfigManager']);
        this.systemFactory.registerSystem('InputSystem', InputSystem, ['EventSystem', 'StorageSystem']);
        this.systemFactory.registerSystem('AudioSystem', AudioSystem, ['ConfigManager', 'StorageSystem']);
        this.systemFactory.registerSystem('GameManager', GameManager, ['ConfigManager', 'StorageSystem']);
        this.systemFactory.registerSystem('AnimationSystem', AnimationSystem, []);
        this.systemFactory.registerSystem('MetricsSystem', MetricsSystem, ['StorageSystem']);
        this.systemFactory.registerSystem('GameBoardCore', GameBoardCore, ['AnimationSystem', 'MetricsSystem']);
        this.systemFactory.registerSystem('PieceSystem', PieceSystem, ['GameBoardCore', 'AnimationSystem']);
        this.systemFactory.registerSystem('ThemeApplier', ThemeApplier, []);
        this.systemFactory.registerSystem('CoordinatesCalculator', CoordinatesCalculator, []);
        this.systemFactory.registerSystem('CanvasRenderer', CanvasRenderer, ['ThemeApplier', 'CoordinatesCalculator', 'GameBoardCore', 'PieceSystem']);
        this.systemFactory.registerSystem('UIFacade', UIFacade, ['NotificationManager']);
        this.systemFactory.registerSystem('NotificationManager', NotificationManager, []);
        this.systemFactory.registerSystem('LineClearCoordinator', LineClearCoordinator, ['AnimationSystem', 'GameBoardCore', 'NotificationManager']);
        this.systemFactory.registerSystem('GameOrchestrator', GameOrchestrator, [
            'GameManager', 'StorageSystem', 'AudioSystem', 'AnimationSystem', 'MetricsSystem',
            'GameBoardCore', 'PieceSystem', 'CanvasRenderer', 'ThemeApplier', 'CoordinatesCalculator',
            'UIFacade', 'NotificationManager', 'LineClearCoordinator', 'InputSystem'
        ]);
        
        console.log('✅ All systems registered');
    }
    
    async initializeAllSystems() {
        console.log('🚀 Initializing all systems...');
        await this.systemFactory.initializeAllSystems();
        console.log('✅ All systems initialized');
    }

    
    async startAllSystems() {
        console.log('🚀 Starting all systems...');
        
        // Get all registered systems and start them
        const systemNames = [
            'EventSystem', 'StorageSystem', 'InputSystem', 'AudioSystem', 'GameManager',
            'AnimationSystem', 'MetricsSystem', 'GameBoardCore', 'PieceSystem',
            'ThemeApplier', 'CoordinatesCalculator', 'CanvasRenderer',
            'UIFacade', 'NotificationManager', 'LineClearCoordinator'
        ];
        
        for (const systemName of systemNames) {
            try {
                const system = await this.systemFactory.getSystem(systemName);
                if (system && system.isInitialized && !system.isStarted) {
                    console.log(`🚀 Starting ${systemName}...`);
                    await system.start();
                }
            } catch (error) {
                console.error(`❌ Failed to start ${systemName}:`, error);
            }
        }
        
        console.log('✅ All systems started');
    }
    
    async initializeGameOrchestrator() {
        this.gameOrchestrator = await this.systemFactory.getSystem('GameOrchestrator');
        console.log('✅ GameOrchestrator initialized');
    }
    
    /**
     * Start the game application
     */
    async start() {
        if (!this.isInitialized) {
            throw new Error('TetrisGameApplication: Must initialize before starting');
        }
        
        if (this.isRunning) {
            console.warn('TetrisGameApplication: Already running');
            return;
        }
        
        console.log('🎮 TetrisGameApplication: Starting game...');
        
        // Start all systems first
        await this.startAllSystems();
        
        // Start orchestrator last
        await this.gameOrchestrator.onStart();
        
        this.isRunning = true;
        console.log('✅ TetrisGameApplication: Game started successfully');
    }
    
    /**
     * Restart the game (clean restart)
     */
    async restart() {
        console.log('🎮 TetrisGameApplication: Clean restart requested...');
        
        if (!this.gameOrchestrator) {
            console.error('TetrisGameApplication: GameOrchestrator not available for restart');
            return;
        }
        
        // Execute clean restart through orchestrator
        await this.gameOrchestrator.executeCommand('RESTART_GAME');
        console.log('✅ TetrisGameApplication: Clean restart completed');
    }
    
    /**
     * Stop the game application
     */
    async stop() {
        if (!this.isRunning) return;
        
        console.log('🎮 TetrisGameApplication: Stopping game...');
        
        // Stop orchestrator
        if (this.gameOrchestrator) {
            await this.gameOrchestrator.onStop();
        }
        
        // InputSystem wird durch SystemFactory gestoppt
        
        this.isRunning = false;
        console.log('✅ TetrisGameApplication: Game stopped');
    }
    
    /**
     * Get application status
     */
    getStatus() {
        return {
            isInitialized: this.isInitialized,
            isRunning: this.isRunning,
            hasOrchestrator: !!this.gameOrchestrator,
            hasSystemFactory: !!this.systemFactory
        };
    }
}

// 🐟 ES6 Module Exports for Clean Architecture
export default TetrisGameApplication;