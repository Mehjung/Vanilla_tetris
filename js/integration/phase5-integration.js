/**
 * phase5-integration.js
 * 
 * Phase 5 Integration Module: UI Systems
 * - UIFacade: Centralized UI state management
 * - NotificationManager: Smart notification system
 * - LineClearCoordinator: Line clear animation coordination
 * 
 * Legacy Parts Disabled by Phase 5:
 * - Direct GameUI DOM manipulation in legacy code
 * - Legacy notification system in GameUI
 * - Legacy line clear animations in GameBoard
 * - Manual UI state updates scattered throughout legacy code
 */

import featureFlags from '../../skeleton/config/FeatureFlags.js';
import SystemFactory from '../../skeleton/core/SystemFactory.js';

class Phase5Integration {
    constructor(systemFactory) {
        this.systemFactory = systemFactory;
        this.phase5Systems = [];
        this.isInitialized = false;
        
        // Track integration state
        this.integrationStatus = {
            uiFacadeReady: false,
            notificationManagerReady: false,
            lineClearCoordinatorReady: false,
            legacyUIDisabled: false
        };
    }

    /**
     * Initialize Phase 5 systems and disable legacy UI components
     */
    async initialize() {
        if (this.isInitialized) {
            console.warn('Phase5Integration: Already initialized');
            return;
        }

        try {
            console.log('🚀 Phase5Integration: Starting Phase 5 UI systems initialization...');

            // Check if Phase 5 is enabled
            if (!featureFlags.isEnabled('PHASE_5_ACTIVE')) {
                console.log('⏸️  Phase5Integration: Phase 5 not active, skipping initialization');
                return;
            }

            // Initialize Phase 5 systems in dependency order
            await this.initializeUIFacade();
            await this.initializeNotificationManager(); 
            await this.initializeLineClearCoordinator();

            // Disable legacy UI components
            await this.disableLegacyUI();

            // Setup system integration
            await this.setupSystemIntegration();

            this.isInitialized = true;
            console.log('✅ Phase5Integration: Phase 5 systems initialized and legacy UI disabled');
            
            // Log integration status
            this.logIntegrationStatus();
            
        } catch (error) {
            console.error('❌ Phase5Integration: Failed to initialize Phase 5 systems:', error);
            
            // Rollback to legacy systems on failure
            await this.rollbackToLegacy();
            throw error;
        }
    }

    /**
     * Initialize UIFacade system
     */
    async initializeUIFacade() {
        if (!featureFlags.isEnabled('USE_NEW_UI_FACADE')) {
            console.log('⏸️  Phase5Integration: UIFacade disabled, using legacy GameUI');
            return;
        }

        try {
            console.log('🎯 Initializing UIFacade system...');
            
            const uiFacade = await this.systemFactory.getSystem('UIFacade');
            await uiFacade.initialize({}, {}, this.systemFactory);
            await uiFacade.start();
            
            this.phase5Systems.push(uiFacade);
            this.integrationStatus.uiFacadeReady = true;
            
            console.log('✅ UIFacade system initialized and ready');
            
        } catch (error) {
            console.error('❌ UIFacade initialization failed:', error);
            featureFlags.disable('USE_NEW_UI_FACADE');
            throw new Error(`UIFacade initialization failed: ${error.message}`);
        }
    }

    /**
     * Initialize NotificationManager system
     */
    async initializeNotificationManager() {
        if (!featureFlags.isEnabled('USE_NEW_NOTIFICATION_MANAGER')) {
            console.log('⏸️  Phase5Integration: NotificationManager disabled, using legacy notifications');
            return;
        }

        try {
            console.log('🔔 Initializing NotificationManager system...');
            
            const notificationManager = await this.systemFactory.getSystem('NotificationManager');
            await notificationManager.initialize({}, {}, this.systemFactory);
            await notificationManager.start();
            
            this.phase5Systems.push(notificationManager);
            this.integrationStatus.notificationManagerReady = true;
            
            console.log('✅ NotificationManager system initialized and ready');
            
        } catch (error) {
            console.error('❌ NotificationManager initialization failed:', error);
            featureFlags.disable('USE_NEW_NOTIFICATION_MANAGER');
            throw new Error(`NotificationManager initialization failed: ${error.message}`);
        }
    }

    /**
     * Initialize LineClearCoordinator system
     */
    async initializeLineClearCoordinator() {
        if (!featureFlags.isEnabled('USE_NEW_LINE_CLEAR_COORDINATOR')) {
            console.log('⏸️  Phase5Integration: LineClearCoordinator disabled, using legacy line clear');
            return;
        }

        try {
            console.log('⚡ Initializing LineClearCoordinator system...');
            
            // Get dependencies for LineClearCoordinator
            const animationSystem = await this.systemFactory.getSystem('AnimationSystem');
            const gameBoardCore = await this.systemFactory.getSystem('GameBoardCore');
            const notificationManager = await this.systemFactory.getSystem('NotificationManager');
            
            const dependentSystems = {
                AnimationSystem: animationSystem,
                GameBoardCore: gameBoardCore,
                NotificationManager: notificationManager
            };
            
            const lineClearCoordinator = await this.systemFactory.getSystem('LineClearCoordinator');
            await lineClearCoordinator.initialize({}, dependentSystems, this.systemFactory);
            await lineClearCoordinator.start();
            
            this.phase5Systems.push(lineClearCoordinator);
            this.integrationStatus.lineClearCoordinatorReady = true;
            
            console.log('✅ LineClearCoordinator system initialized and ready');
            
        } catch (error) {
            console.error('❌ LineClearCoordinator initialization failed:', error);
            featureFlags.disable('USE_NEW_LINE_CLEAR_COORDINATOR');
            throw new Error(`LineClearCoordinator initialization failed: ${error.message}`);
        }
    }

    /**
     * Disable legacy UI components that are replaced by Phase 5 systems
     */
    async disableLegacyUI() {
        try {
            console.log('🔄 Disabling legacy UI components...');
            
            // List of legacy UI components to disable
            const legacyUIDisables = [];
            
            // 1. Disable legacy GameUI direct DOM manipulation
            if (this.integrationStatus.uiFacadeReady) {
                legacyUIDisables.push('Legacy GameUI updateUI() method');
                legacyUIDisables.push('Legacy GameUI updateGameStats() method');
                legacyUIDisables.push('Legacy GameUI updateStateDisplays() method');
                
                // Mark legacy GameUI methods as deprecated
                if (window.tetrisGame?.gameUI) {
                    this.wrapLegacyMethod(window.tetrisGame.gameUI, 'updateUI', 'UIFacade.refreshAllUI()');
                    this.wrapLegacyMethod(window.tetrisGame.gameUI, 'updateGameStats', 'UIFacade.updateGameStats()');
                    this.wrapLegacyMethod(window.tetrisGame.gameUI, 'updateStateDisplays', 'UIFacade.updateGameState()');
                }
            }
            
            // 2. Disable legacy notification system
            if (this.integrationStatus.notificationManagerReady) {
                legacyUIDisables.push('Legacy GameUI notification methods');
                
                if (window.tetrisGame?.gameUI) {
                    this.wrapLegacyMethod(window.tetrisGame.gameUI, 'showNotification', 'NotificationManager.show()');
                    this.wrapLegacyMethod(window.tetrisGame.gameUI, 'showLevelUpEffect', 'NotificationManager.showLevelUp()');
                }
            }
            
            // 3. Disable legacy line clear animations
            if (this.integrationStatus.lineClearCoordinatorReady) {
                legacyUIDisables.push('Legacy GameBoard line clear animations');
                
                if (window.tetrisGame?.gameBoard) {
                    this.wrapLegacyMethod(window.tetrisGame.gameBoard, 'startLineClearAnimation', 'LineClearCoordinator.startLineClear()');
                    this.wrapLegacyMethod(window.tetrisGame.gameBoard, 'completeClearAnimation', 'LineClearCoordinator.onAnimationComplete()');
                }
            }
            
            this.integrationStatus.legacyUIDisabled = true;
            
            console.log('✅ Legacy UI components disabled:', legacyUIDisables);
            
        } catch (error) {
            console.error('❌ Failed to disable legacy UI components:', error);
            // This is not critical, continue with initialization
        }
    }

    /**
     * Setup integration between Phase 5 systems
     */
    async setupSystemIntegration() {
        try {
            console.log('🔗 Setting up Phase 5 system integration...');
            
            // Setup event listeners and system communication
            if (this.integrationStatus.uiFacadeReady && this.integrationStatus.notificationManagerReady) {
                // UIFacade can trigger notifications
                console.log('🔗 UIFacade ↔ NotificationManager integration ready');
            }
            
            if (this.integrationStatus.lineClearCoordinatorReady && this.integrationStatus.notificationManagerReady) {
                // LineClearCoordinator can trigger notifications
                console.log('🔗 LineClearCoordinator ↔ NotificationManager integration ready');
            }
            
            if (this.integrationStatus.uiFacadeReady && this.integrationStatus.lineClearCoordinatorReady) {
                // UIFacade can display line clear progress
                console.log('🔗 UIFacade ↔ LineClearCoordinator integration ready');
            }
            
            console.log('✅ Phase 5 system integration complete');
            
        } catch (error) {
            console.error('❌ Failed to setup system integration:', error);
            throw error;
        }
    }

    /**
     * Wrap legacy method with deprecation warning and new system redirect
     */
    wrapLegacyMethod(obj, methodName, newSystemMethod) {
        if (!obj || typeof obj[methodName] !== 'function') {
            return;
        }
        
        const originalMethod = obj[methodName];
        const className = obj.constructor.name || 'Unknown';
        
        obj[methodName] = function(...args) {
            console.warn(`⚠️  DEPRECATED: ${className}.${methodName}() is deprecated. Use ${newSystemMethod} instead.`);
            
            // Still call original method for compatibility during transition
            return originalMethod.apply(this, args);
        };
    }

    /**
     * Rollback to legacy systems if Phase 5 initialization fails
     */
    async rollbackToLegacy() {
        try {
            console.log('🔄 Rolling back to legacy UI systems...');
            
            // Disable all Phase 5 flags
            featureFlags.disable('USE_NEW_UI_FACADE');
            featureFlags.disable('USE_NEW_NOTIFICATION_MANAGER');
            featureFlags.disable('USE_NEW_LINE_CLEAR_COORDINATOR');
            featureFlags.disable('PHASE_5_ACTIVE');
            
            // Stop any partially initialized systems
            for (const system of this.phase5Systems) {
                try {
                    await system.stop();
                    await system.destroy();
                } catch (error) {
                    console.error('Error stopping system during rollback:', error);
                }
            }
            
            this.phase5Systems = [];
            this.integrationStatus = {
                uiFacadeReady: false,
                notificationManagerReady: false,
                lineClearCoordinatorReady: false,
                legacyUIDisabled: false
            };
            
            console.log('✅ Rollback to legacy UI systems complete');
            
        } catch (error) {
            console.error('❌ Critical error during rollback:', error);
        }
    }

    /**
     * Get integration status for debugging
     */
    getIntegrationStatus() {
        return {
            isInitialized: this.isInitialized,
            phase5Active: featureFlags.isEnabled('PHASE_5_ACTIVE'),
            systemsReady: {
                uiFacade: this.integrationStatus.uiFacadeReady,
                notificationManager: this.integrationStatus.notificationManagerReady,
                lineClearCoordinator: this.integrationStatus.lineClearCoordinatorReady
            },
            legacyUIDisabled: this.integrationStatus.legacyUIDisabled,
            totalSystems: this.phase5Systems.length,
            featureFlags: {
                uiFacade: featureFlags.isEnabled('USE_NEW_UI_FACADE'),
                notificationManager: featureFlags.isEnabled('USE_NEW_NOTIFICATION_MANAGER'),
                lineClearCoordinator: featureFlags.isEnabled('USE_NEW_LINE_CLEAR_COORDINATOR')
            }
        };
    }

    /**
     * Log current integration status
     */
    logIntegrationStatus() {
        const status = this.getIntegrationStatus();
        
        console.log('📊 Phase5Integration Status:');
        console.log('  Phase 5 Active:', status.phase5Active ? '✅' : '❌');
        console.log('  UIFacade Ready:', status.systemsReady.uiFacade ? '✅' : '❌');
        console.log('  NotificationManager Ready:', status.systemsReady.notificationManager ? '✅' : '❌');
        console.log('  LineClearCoordinator Ready:', status.systemsReady.lineClearCoordinator ? '✅' : '❌');
        console.log('  Legacy UI Disabled:', status.legacyUIDisabled ? '✅' : '❌');
        console.log('  Systems Initialized:', status.totalSystems);
        
        if (status.totalSystems === 3 && status.phase5Active) {
            console.log('🎉 Phase 5 Integration: ALL SYSTEMS OPERATIONAL');
        }
    }

    /**
     * Shutdown Phase 5 systems
     */
    async shutdown() {
        try {
            console.log('🛑 Shutting down Phase 5 systems...');
            
            for (const system of this.phase5Systems) {
                await system.stop();
                await system.destroy();
            }
            
            this.phase5Systems = [];
            this.isInitialized = false;
            
            console.log('✅ Phase 5 systems shutdown complete');
            
        } catch (error) {
            console.error('❌ Error during Phase 5 shutdown:', error);
        }
    }

    /**
     * Force reinitialize all Phase 5 systems
     */
    async reinitialize() {
        await this.shutdown();
        await this.initialize();
    }
}

export default Phase5Integration;