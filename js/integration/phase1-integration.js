/**
 * phase1-integration.js
 * 
 * Integration script für Phase 1 - verbindet neue Architecture mit Legacy TetrisGame
 * - Initialisiert ConfigManager und SystemFactory
 * - Aktiviert Phase 1 Feature Flags
 * - Setzt Legacy Adapter auf
 * - Bietet Debug Interface für manuelles Testen
 */

import featureFlags from '../../skeleton/config/FeatureFlags.js';
import ConfigManager from '../../skeleton/core/ConfigManager.js';
import SystemFactory from '../../skeleton/core/SystemFactory.js';
import TetrisGameLegacyAdapterSingleton from '../../skeleton/adapters/TetrisGameLegacyAdapter.js';

class Phase1Integration {
    constructor() {
        this.configManager = null;
        this.systemFactory = null;
        this.legacyAdapter = null;
        this.legacyTetrisGame = null;
        this.isInitialized = false;
    }

    /**
     * Initialize Phase 1 integration
     */
    async initialize() {
        try {
            // 1. Enable Phase 1 Feature Flags
            featureFlags.enableDebugMode();
            featureFlags.enablePhase(1);
            
            // 2. Initialize ConfigManager
            this.configManager = new ConfigManager();
            await this.configManager.loadConfig();
            
            // 3. Initialize SystemFactory
            this.systemFactory = new SystemFactory(this.configManager);
            
            // 4. Wait for legacy TetrisGame to be available
            await this.waitForLegacyGame();
            
            // 5. Initialize Legacy Adapter (Singleton)
            this.legacyAdapter = TetrisGameLegacyAdapterSingleton.getInstance();
            if (!this.legacyAdapter.isInitialized) {
                await this.legacyAdapter.initialize(this.legacyTetrisGame, null, this.systemFactory);
            }
            
            this.isInitialized = true;
            this.setupDebugInterface();
            
            console.log('Phase1Integration: ✓ Initialized');
            
        } catch (error) {
            console.error('Phase1Integration: Initialization failed:', error);
            await this.handleInitializationError(error);
        }
    }

    /**
     * Wait for legacy TetrisGame to be available
     */
    async waitForLegacyGame(timeout = 5000) {
        const checkInterval = 100;
        let elapsed = 0;
        
        while (elapsed < timeout) {
            // Check if window.tetrisGame exists (assuming this is how legacy game is exposed)
            if (window.tetrisGame || window.game) {
                this.legacyTetrisGame = window.tetrisGame || window.game;
                return;
            }
            
            // Check if global TetrisGame class exists and try to access instance
            if (window.TetrisGame) {
                // Look for existing instance or create mock for testing
                this.legacyTetrisGame = this.createLegacyGameMock();
                return;
            }
            
            await new Promise(resolve => setTimeout(resolve, checkInterval));
            elapsed += checkInterval;
        }
        
        this.legacyTetrisGame = this.createLegacyGameMock();
    }

    /**
     * Create mock legacy game for testing purposes
     */
    createLegacyGameMock() {
        return {
            start: () => console.log('Mock: Game started'),
            pause: () => console.log('Mock: Game paused'),
            resume: () => console.log('Mock: Game resumed'),
            stop: () => console.log('Mock: Game stopped'),
            restart: () => console.log('Mock: Game restarted'),
            getScore: () => 1000,
            getLevel: () => 5,
            getLines: () => 42,
            getGameState: () => 'playing',
            moveLeft: () => console.log('Mock: Move left'),
            moveRight: () => console.log('Mock: Move right'),
            softDrop: () => console.log('Mock: Soft drop'),
            hardDrop: () => console.log('Mock: Hard drop'),
            rotateCW: () => console.log('Mock: Rotate CW'),
            rotateCCW: () => console.log('Mock: Rotate CCW'),
            hold: () => console.log('Mock: Hold piece'),
            togglePause: () => console.log('Mock: Toggle pause')
        };
    }

    /**
     * Handle initialization errors
     */
    async handleInitializationError(error) {
        console.error('Phase1Integration: Falling back to legacy-only mode due to error:', error);
        
        // Disable all Phase 1 flags
        featureFlags.disablePhase(1);
        
        // Still try to set up basic integration for debugging
        this.legacyTetrisGame = this.createLegacyGameMock();
        this.setupDebugInterface();
        
        console.log('Phase1Integration: Emergency fallback complete');
    }

    /**
     * Setup debug interface for manual testing
     */
    setupDebugInterface() {
        // Expose integration interface globally for testing
        window.phase1Integration = {
            // Status methods
            getStatus: () => this.getMigrationStatus(),
            isInitialized: () => this.isInitialized,
            
            // Feature flag controls
            enablePhase: (phase) => featureFlags.enablePhase(phase),
            disablePhase: (phase) => featureFlags.disablePhase(phase),
            getCurrentPhase: () => featureFlags.getCurrentPhase(),
            
            // System access
            getConfigManager: () => this.configManager,
            getSystemFactory: () => this.systemFactory,
            getLegacyAdapter: () => this.legacyAdapter,
            
            // Testing methods
            testLegacyAdapter: () => this.testLegacyAdapter(),
            testConfigManager: () => this.testConfigManager(),
            testSystemFactory: () => this.testSystemFactory(),
            
            // Debug logging
            logMigrationStatus: () => this.logMigrationStatus()
        };
        
        // Debug interface available at window.phase1Integration
    }

    /**
     * Test legacy adapter functionality
     */
    async testLegacyAdapter() {
        if (!this.legacyAdapter) {
            console.error('Legacy Adapter not available');
            return false;
        }
        
        try {
            console.log('Testing Legacy Adapter...');
            
            // Test basic functionality
            const score = await this.legacyAdapter.getScore();
            const level = await this.legacyAdapter.getLevel();
            console.log(`Score: ${score}, Level: ${level}`);
            
            // Test movement
            await this.legacyAdapter.moveLeft();
            await this.legacyAdapter.moveRight();
            
            console.log('Legacy Adapter test completed successfully');
            return true;
            
        } catch (error) {
            console.error('Legacy Adapter test failed:', error);
            return false;
        }
    }

    /**
     * Test ConfigManager functionality
     */
    testConfigManager() {
        if (!this.configManager) {
            console.error('ConfigManager not available');
            return false;
        }
        
        try {
            console.log('Testing ConfigManager...');
            
            const gameConfig = this.configManager.getSystemConfig('game');
            const storageConfig = this.configManager.getSystemConfig('storage');
            
            console.log('Game Config:', gameConfig);
            console.log('Storage Config:', storageConfig);
            
            console.log('ConfigManager test completed successfully');
            return true;
            
        } catch (error) {
            console.error('ConfigManager test failed:', error);
            return false;
        }
    }

    /**
     * Test SystemFactory functionality
     */
    testSystemFactory() {
        if (!this.systemFactory) {
            console.error('SystemFactory not available');
            return false;
        }
        
        try {
            console.log('Testing SystemFactory...');
            
            const registeredSystems = this.systemFactory.getRegisteredSystemNames();
            const systemStatus = this.systemFactory.getSystemStatus();
            
            console.log('Registered Systems:', registeredSystems);
            console.log('System Status:', systemStatus);
            
            console.log('SystemFactory test completed successfully');
            return true;
            
        } catch (error) {
            console.error('SystemFactory test failed:', error);
            return false;
        }
    }

    /**
     * Get comprehensive migration status
     */
    getMigrationStatus() {
        const baseStatus = {
            isInitialized: this.isInitialized,
            currentPhase: featureFlags.getCurrentPhase(),
            activeFlags: featureFlags.getEnabledFlags(),
            hasConfigManager: !!this.configManager,
            hasSystemFactory: !!this.systemFactory,
            hasLegacyAdapter: !!this.legacyAdapter,
            hasLegacyGame: !!this.legacyTetrisGame
        };
        
        if (this.legacyAdapter) {
            return {
                ...baseStatus,
                ...this.legacyAdapter.getMigrationStatus()
            };
        }
        
        return baseStatus;
    }

    /**
     * Log current migration status (minimal)
     */
    logMigrationStatus() {
        // Only log if debug mode is explicitly enabled
        if (!featureFlags.isActive('DEBUG_MIGRATION')) return;
        
        const status = this.getMigrationStatus();
        console.log(`Phase1: ${status.isInitialized ? '✓' : '✗'} | Phase: ${status.currentPhase} | Systems: ${status.hasConfigManager && status.hasSystemFactory ? '✓' : '✗'}`);
    }
}

// Auto-initialize when loaded
const phase1Integration = new Phase1Integration();

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        phase1Integration.initialize();
    });
} else {
    // DOM is already ready
    phase1Integration.initialize();
}

export default phase1Integration;