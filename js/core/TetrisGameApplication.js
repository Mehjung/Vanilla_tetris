/**
 * js/core/TetrisGameApplication.js
 * 🐟 CLEAN ARCHITECTURE: Main Game Application - no Legacy dependencies
 *
 * This is the NEW clean entry point that replaces all Legacy adapters.
 * Direct integration with modern systems only.
 */
class TetrisGameApplication {
  constructor() {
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
      return;
    }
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
      this.isInitialized = true;
    } catch (error) {
      throw error;
    }
  }

  async initializeSystemFactory() {
    // Import ConfigManager and SystemFactory
    const ConfigManager = (await import("./ConfigManager.js")).default;
    const SystemFactory = (await import("./SystemFactory.js")).default;

    // Create ConfigManager first
    this.configManager = new ConfigManager();
    await this.configManager.loadConfig();

    // Create SystemFactory with ConfigManager
    this.systemFactory = new SystemFactory(this.configManager);
  }

  async registerAllSystems() {
    // Import all system classes
    const { default: EventSystem } = await import("../systems/EventSystem.js");
    const { default: InputSystem } = await import("../systems/InputSystem.js");
    const { default: GameManager } = await import("../systems/GameManager.js");
    const { default: StorageSystem } = await import(
      "../systems/StorageSystem.js"
    );
    const { default: AudioSystem } = await import("../systems/AudioSystem.js");
    const { default: AnimationSystem } = await import(
      "../systems/AnimationSystem.js"
    );
    const { default: MetricsSystem } = await import(
      "../systems/MetricsSystem.js"
    );
    const { default: GameBoardCore } = await import(
      "../systems/GameBoardCore.js"
    );
    const { default: PieceSystem } = await import("../systems/PieceSystem.js");
    const { default: ThemeApplier } = await import(
      "../systems/ThemeApplier.js"
    );
    const { default: CoordinatesCalculator } = await import(
      "../systems/CoordinatesCalculator.js"
    );
    const { default: CanvasRenderer } = await import(
      "../systems/CanvasRenderer.js"
    );
    const { default: UIFacade } = await import("../systems/UIFacade.js");
    const { default: NotificationManager } = await import(
      "../systems/NotificationManager.js"
    );
    const { default: LineClearCoordinator } = await import(
      "../systems/LineClearCoordinator.js"
    );
    const { default: UIUpdateCoordinator } = await import(
      "../systems/UIUpdateCoordinator.js"
    );
    const { default: SettingsManager } = await import(
      "../systems/SettingsManager.js"
    );
    const { default: GameOrchestrator } = await import(
      "../systems/GameOrchestrator.js"
    );
    const { default: ParticleSystem } = await import(
      "../systems/ParticleSystem.js"
    );

    // Register all systems with dependencies
    this.systemFactory.registerSystem("EventSystem", EventSystem, []);
    this.systemFactory.registerSystem("StorageSystem", StorageSystem, [
      "ConfigManager",
    ]);
    this.systemFactory.registerSystem("InputSystem", InputSystem, [
      "EventSystem",
      "StorageSystem",
    ]);
    this.systemFactory.registerSystem("AudioSystem", AudioSystem, [
      "ConfigManager",
      "StorageSystem",
    ]);
    this.systemFactory.registerSystem("GameManager", GameManager, [
      "ConfigManager",
      "StorageSystem",
    ]);
    this.systemFactory.registerSystem("AnimationSystem", AnimationSystem, []);
    this.systemFactory.registerSystem("MetricsSystem", MetricsSystem, [
      "StorageSystem",
    ]);
    this.systemFactory.registerSystem("GameBoardCore", GameBoardCore, [
      "AnimationSystem",
      "MetricsSystem",
    ]);
    this.systemFactory.registerSystem("PieceSystem", PieceSystem, [
      "GameBoardCore",
      "AnimationSystem",
    ]);
    this.systemFactory.registerSystem("ThemeApplier", ThemeApplier, []);
    this.systemFactory.registerSystem("ParticleSystem", ParticleSystem, [
      "CanvasRenderer",
      "ThemeApplier"
    ]);
    this.systemFactory.registerSystem(
      "CoordinatesCalculator",
      CoordinatesCalculator,
      []
    );
    this.systemFactory.registerSystem("CanvasRenderer", CanvasRenderer, [
      "ThemeApplier",
      "CoordinatesCalculator",
      "GameBoardCore",
      "PieceSystem",
    ]);
    this.systemFactory.registerSystem("UIFacade", UIFacade, [
      "NotificationManager",
      "ThemeApplier",
    ]);
    this.systemFactory.registerSystem(
      "NotificationManager",
      NotificationManager,
      []
    );
    this.systemFactory.registerSystem(
      "LineClearCoordinator",
      LineClearCoordinator,
      ["AnimationSystem", "GameBoardCore", "NotificationManager"]
    );
    this.systemFactory.registerSystem(
      "UIUpdateCoordinator",
      UIUpdateCoordinator,
      ["UIFacade"]
    );
    this.systemFactory.registerSystem(
      "SettingsManager",
      SettingsManager,
      ["UIFacade", "ConfigManager", "StorageSystem", "UIUpdateCoordinator"]
    );
    this.systemFactory.registerSystem("GameOrchestrator", GameOrchestrator, [
      "GameManager",
      "StorageSystem",
      "AudioSystem",
      "AnimationSystem",
      "MetricsSystem",
      "GameBoardCore",
      "PieceSystem",
      "CanvasRenderer",
      "ThemeApplier",
      "CoordinatesCalculator",
      "UIFacade",
      "NotificationManager",
      "LineClearCoordinator",
      "UIUpdateCoordinator",
      "SettingsManager",
      "InputSystem",
      "ParticleSystem",
    ]);
  }

  async initializeAllSystems() {
    await this.systemFactory.initializeAllSystems();
  }

  async startAllSystems() {
    // Get all registered systems and start them
    const systemNames = [
      "EventSystem",
      "StorageSystem",
      "InputSystem",
      "AudioSystem",
      "GameManager",
      "AnimationSystem",
      "MetricsSystem",
      "GameBoardCore",
      "PieceSystem",
      "ThemeApplier",
      "CoordinatesCalculator",
      "CanvasRenderer",
      "UIFacade",
      "NotificationManager",
      "LineClearCoordinator",
      "UIUpdateCoordinator",
      "SettingsManager",
      "ParticleSystem",
    ];

    for (const systemName of systemNames) {
      try {
        const system = await this.systemFactory.getSystem(systemName);
        if (system && system.isInitialized && !system.isStarted) {
          await system.start();
        }
      } catch (error) {
      }
    }
  }

  async initializeGameOrchestrator() {
    this.gameOrchestrator = await this.systemFactory.getSystem(
      "GameOrchestrator"
    );
  }

  /**
   * Start the game application
   */
  async start() {
    if (!this.isInitialized) {
      throw new Error("TetrisGameApplication: Must initialize before starting");
    }

    if (this.isRunning) {
      return;
    }
    // Start all systems first
    await this.startAllSystems();

    // Start orchestrator last
    await this.gameOrchestrator.onStart();

    this.isRunning = true;
  }

  /**
   * Restart the game (clean restart)
   */
  async restart() {
    if (!this.gameOrchestrator) {
      return;
    }

    // Execute clean restart through orchestrator
    await this.gameOrchestrator.executeCommand("RESTART_GAME");
  }

  /**
   * Stop the game application
   */
  async stop() {
    if (!this.isRunning) return;
    // Stop orchestrator
    if (this.gameOrchestrator) {
      await this.gameOrchestrator.onStop();
    }

    // InputSystem wird durch SystemFactory gestoppt

    this.isRunning = false;
  }

  /**
   * Get application status
   */
  getStatus() {
    return {
      isInitialized: this.isInitialized,
      isRunning: this.isRunning,
      hasOrchestrator: !!this.gameOrchestrator,
      hasSystemFactory: !!this.systemFactory,
    };
  }
}

// 🐟 ES6 Module Exports for Clean Architecture
export default TetrisGameApplication;
