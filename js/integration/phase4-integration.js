/**
 * Phase4Integration.js
 * 
 * Phase 4: Pure Rendering Architecture Integration
 * - Replaces mixed renderer concerns with separated systems
 * - Canvas rendering queue system
 * - Theme management separated from rendering
 * - Coordinate calculation decoupled
 */

import featureFlags from '../../skeleton/config/FeatureFlags.js';
import TetrisGameLegacyAdapterSingleton from '../../skeleton/adapters/TetrisGameLegacyAdapter.js';

class Phase4Integration {
    constructor() {
        this.isInitialized = false;
        this.legacyAdapter = null;
        this.phase4SystemsActive = false;
        this.originalRenderer = null;
        this.renderingMigrated = false;
    }

    async initialize(tetrisGame) {
        try {
            if (this.isInitialized) return;

            // Enable Phase 4 (implemented and should be permanent)
            featureFlags.enablePhase(4);
            
            // Phase 4 is implemented, so it should always be active
            if (!featureFlags.isEnabled('PHASE_4_ACTIVE')) {
                console.error('Phase4Integration: PHASE_4_ACTIVE still not enabled after enablePhase(4)!');
                return;
            }

            // Get Legacy Adapter Singleton with Phase 4 support
            this.legacyAdapter = TetrisGameLegacyAdapterSingleton.getInstance();
            if (!this.legacyAdapter.isInitialized) {
                const gameForAdapter = tetrisGame === 'mock_game' ? this.createMockGame() : tetrisGame;
                await this.legacyAdapter.initialize(gameForAdapter);
            }

            // Verify Phase 4 systems are registered
            if (this.legacyAdapter.systemFactory) {
                const registeredSystems = this.legacyAdapter.systemFactory.getRegisteredSystemNames();
                const phase4Systems = ['CanvasRenderer', 'ThemeApplier', 'CoordinatesCalculator'];
                this.phase4SystemsActive = phase4Systems.every(system => registeredSystems.includes(system));
                
                if (this.phase4SystemsActive) {
                    console.log('Phase4Integration: ✓ Systems active:', phase4Systems.join(', '));
                }
            }

            this.setupPhase4Integration();
            this.isInitialized = true;

        } catch (error) {
            console.error('❌ Phase4Integration: Initialization failed:', error);
            throw error;
        }
    }

    setupPhase4Integration() {
        // Hook into rendering events
        if (window.eventSystem) {
            // Theme change events
            window.eventSystem.on('THEME_CHANGED', (data) => {
                if (this.phase4SystemsActive && this.legacyAdapter?.systemFactory) {
                    this.handleThemeChange(data.theme);
                }
            });

            // Viewport resize events
            window.eventSystem.on('VIEWPORT_RESIZE', (data) => {
                if (this.phase4SystemsActive && this.legacyAdapter?.systemFactory) {
                    this.handleViewportResize(data.width, data.height);
                }
            });

            // Render performance monitoring
            window.eventSystem.on('RENDER_FRAME_COMPLETE', (data) => {
                if (this.phase4SystemsActive) {
                    this.monitorRenderPerformance(data);
                }
            });
        }

        this.migrateLegacyRendering();
    }

    async handleThemeChange(themeName) {
        try {
            const themeApplier = await this.legacyAdapter.systemFactory.getSystem('ThemeApplier');
            const success = themeApplier.setTheme(themeName);
            
            if (success) {
                // Trigger render refresh
                const canvasRenderer = await this.legacyAdapter.systemFactory.getSystem('CanvasRenderer');
                canvasRenderer.clearRenderQueue();
            }
        } catch (error) {
            console.warn('Phase4Integration: Theme change failed:', error);
        }
    }

    async handleViewportResize(width, height) {
        try {
            const coordsCalc = await this.legacyAdapter.systemFactory.getSystem('CoordinatesCalculator');
            coordsCalc.updateCanvasConfig({ width, height });
            coordsCalc.recalculate();
            
            // Trigger canvas resize
            const canvasRenderer = await this.legacyAdapter.systemFactory.getSystem('CanvasRenderer');
            canvasRenderer.setupCanvas();
        } catch (error) {
            console.warn('Phase4Integration: Viewport resize failed:', error);
        }
    }

    monitorRenderPerformance(data) {
        // Log performance issues
        if (data.frameTime > 16.67) { // More than 60 FPS
            console.warn('Phase4Integration: Slow frame detected:', data.frameTime + 'ms');
        }
        
        // Update performance metrics if available
        if (window.gameLoop && window.gameLoop.updateFPS) {
            window.gameLoop.updateFPS(1000 / data.frameTime);
        }
    }

    migrateLegacyRendering() {
        // Store reference to original renderer for fallback
        if (window.renderer) {
            this.originalRenderer = window.renderer;
        }

        // Hook into existing renderer methods to route to new systems
        if (window.renderer && this.phase4SystemsActive) {
            this.createRenderingBridge();
        }
    }

    async createRenderingBridge() {
        try {
            const canvasRenderer = await this.legacyAdapter.systemFactory.getSystem('CanvasRenderer');
            const themeApplier = await this.legacyAdapter.systemFactory.getSystem('ThemeApplier');
            const coordsCalc = await this.legacyAdapter.systemFactory.getSystem('CoordinatesCalculator');

            // Bridge setTheme method
            if (window.renderer.setTheme) {
                const originalSetTheme = window.renderer.setTheme.bind(window.renderer);
                window.renderer.setTheme = (themeName) => {
                    // Use new ThemeApplier
                    const success = themeApplier.setTheme(themeName);
                    if (!success) {
                        // Fallback to original
                        return originalSetTheme(themeName);
                    }
                    return success;
                };
            }

            // Bridge render method for board rendering
            if (window.renderer.renderBoard) {
                const originalRenderBoard = window.renderer.renderBoard.bind(window.renderer);
                window.renderer.renderBoard = async (boardData) => {
                    try {
                        // Use new CanvasRenderer with separated concerns
                        await canvasRenderer.renderGameBoard(boardData);
                    } catch (error) {
                        console.warn('Phase4Integration: New render failed, falling back:', error);
                        return originalRenderBoard(boardData);
                    }
                };
            }

            // Bridge piece rendering
            if (window.renderer.renderCurrentPiece) {
                const originalRenderPiece = window.renderer.renderCurrentPiece.bind(window.renderer);
                window.renderer.renderCurrentPiece = async (piece, position) => {
                    try {
                        await canvasRenderer.renderPiece(piece, position);
                    } catch (error) {
                        console.warn('Phase4Integration: New piece render failed, falling back:', error);
                        return originalRenderPiece(piece, position);
                    }
                };
            }

            // Bridge ghost piece rendering
            if (window.renderer.renderGhostPiece) {
                const originalRenderGhost = window.renderer.renderGhostPiece.bind(window.renderer);
                window.renderer.renderGhostPiece = async (piece, position) => {
                    try {
                        const ghostSettings = themeApplier.getGhostPieceSettings();
                        await canvasRenderer.renderPiece(piece, position, ghostSettings.alpha);
                    } catch (error) {
                        console.warn('Phase4Integration: New ghost render failed, falling back:', error);
                        return originalRenderGhost(piece, position);
                    }
                };
            }

            this.renderingMigrated = true;
            console.log('Phase4Integration: ✓ Rendering bridge established');

        } catch (error) {
            console.error('Phase4Integration: Failed to create rendering bridge:', error);
        }
    }

    createMockGame() {
        return {
            start: () => {},
            pause: () => {},
            resume: () => {},
            restart: () => {},
            stop: () => {},
            getScore: () => 0,
            getLevel: () => 1,
            getLines: () => 0,
            moveLeft: () => {},
            moveRight: () => {},
            softDrop: () => {},
            hardDrop: () => {},
            rotateCW: () => {},
            rotateCCW: () => {},
            hold: () => {},
            togglePause: () => {},
            getGameState: () => 'playing',
            
            // Phase 4 mock methods
            setTheme: (theme) => true,
            getAvailableThemes: () => ['classic', 'dark', 'neon'],
            getCurrentTheme: () => 'dark',
            updateViewport: (w, h) => ({ width: w, height: h, success: true }),
            getRenderStats: () => ({ framesRendered: 0, averageFrameTime: 16.67 }),
            refreshRender: () => true,
            
            // Mock for routing detection
            config: { test: true },
            gameState: { getProperty: () => null }
        };
    }

    // Theme management API
    async setTheme(themeName) {
        if (!this.phase4SystemsActive) return false;
        
        try {
            return await this.legacyAdapter.setTheme(themeName);
        } catch (error) {
            console.error('Phase4Integration: Set theme failed:', error);
            return false;
        }
    }

    async getAvailableThemes() {
        if (!this.phase4SystemsActive) return [];
        
        try {
            return await this.legacyAdapter.getAvailableThemes();
        } catch (error) {
            console.error('Phase4Integration: Get themes failed:', error);
            return [];
        }
    }

    async getCurrentTheme() {
        if (!this.phase4SystemsActive) return 'classic';
        
        try {
            return await this.legacyAdapter.getCurrentTheme();
        } catch (error) {
            console.error('Phase4Integration: Get current theme failed:', error);
            return 'classic';
        }
    }

    // Performance monitoring
    async getRenderPerformance() {
        if (!this.phase4SystemsActive) return null;
        
        try {
            return await this.legacyAdapter.getRenderStats();
        } catch (error) {
            console.error('Phase4Integration: Get render stats failed:', error);
            return null;
        }
    }

    // Debug and status methods
    logMigrationStatus() {
        if (!featureFlags.isEnabled('DEBUG_MIGRATION')) return;
        
        console.log(`Phase4: ${this.isInitialized ? '✓' : '✗'} | Systems: ${this.phase4SystemsActive ? '✓' : '✗'} | Rendering: ${this.renderingMigrated ? '✓' : '✗'}`);
    }

    getStatus() {
        return {
            initialized: this.isInitialized,
            phase4Active: this.phase4SystemsActive,
            renderingMigrated: this.renderingMigrated,
            legacyAdapter: !!this.legacyAdapter,
            enabledFlags: featureFlags.getEnabledFlags(),
            registeredSystems: this.legacyAdapter?.systemFactory?.getRegisteredSystemNames() || [],
            renderPerformance: this.phase4SystemsActive ? this.getRenderPerformance() : null
        };
    }

    // Cleanup methods
    async cleanup() {
        if (this.originalRenderer && window.renderer) {
            // Restore original renderer methods
            window.renderer = this.originalRenderer;
        }
        
        this.isInitialized = false;
        this.phase4SystemsActive = false;
        this.renderingMigrated = false;
        this.legacyAdapter = null;
        this.originalRenderer = null;
    }
}

// Auto-initialize when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    // Phase 4 is implemented and should always run
    const phase4Integration = new Phase4Integration();
    
    try {
        await phase4Integration.initialize();
        window.phase4Integration = phase4Integration;
        console.log('Phase4Integration: ✓ Initialized successfully');
    } catch (error) {
        console.error('Phase4Integration: ✗ Failed to initialize:', error);
    }
});

export default Phase4Integration;