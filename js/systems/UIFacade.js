import IGameSystem from '../interfaces/IGameSystem.js';

/**
 * UIFacade - Zentrale Schnittstelle für alle UI-Operationen
 * 
 * Phase 5: UI Systems
 * 
 * Eliminiert:
 * - TetrisGame.ui_management mixed concerns
 * - Direkte UI-Zugriffe von verschiedenen Systemen
 * - Scattered UI update calls
 * 
 * Koordiniert:
 * - Game UI updates (score, level, lines)
 * - Settings panel interactions
 * - Notification display
 * - UI state synchronization
 */
export default class UIFacade extends IGameSystem {
    constructor() {
        super('UIFacade', ['NotificationManager']);
        
        // UI State
        this.currentGameData = null;
        this.uiElements = null;
        this.notificationManager = null;
        
        // Event listeners tracking
        this.eventListeners = [];
    }

    async onInitialize() {
        console.log('UIFacade: Initializing UI coordination system');
        
        // Get dependencies (following existing architecture pattern)
        this.notificationManager = this.getDependency('NotificationManager');
        this.themeApplier = this.getDependency('ThemeApplier');
        this.eventSystem = this.systemFactory.eventSystem;
        
        // Cache UI elements
        this.cacheUIElements();
        
        // Initialize UI state
        this.initializeUIState();
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Setup theme button handler (following Settings Button pattern)
        this.setupThemeButtonHandler();
        
        // Setup sound button handler (following Theme Button pattern)
        this.setupSoundButtonHandler();
        
        // Setup fullscreen button handler (following Sound Button pattern)
        this.setupFullscreenButtonHandler();
    }

    async onStart() {
        console.log('UIFacade: Starting UI coordination');
        
        // Ensure UI is in correct initial state
        this.refreshAllUI();
    }

    async onStop() {
        console.log('UIFacade: Stopping UI coordination');
        
        // Cleanup any active UI updates
        this.clearActiveUpdates();
    }

    async onDestroy() {
        console.log('UIFacade: Destroying UI facade');
        
        // Remove all event listeners
        this.removeAllEventListeners();
        
        // Clear UI references
        this.uiElements = null;
        this.currentGameData = null;
    }

    // === Core UI Coordination Methods ===

    /**
     * Updates game statistics display (score, level, lines)
     */
    updateGameStats(gameData) {
        // 🔧 CLEAN ARCHITECTURE: Change Detection für Performance
        if (this.hasGameDataChanged(gameData)) {
            console.log('🎯 UIFacade: Game data changed, updating UI:', gameData);
            
            // Trigger notification for significant changes BEFORE updating stored data
            this.checkForNotifications(gameData);

            // Store current game data
            this.currentGameData = { ...gameData };

            // Update individual UI elements
            if (this.uiElements.score) {
                this.uiElements.score.textContent = String(gameData.score || 0);
            }
            
            if (this.uiElements.level) {
                this.uiElements.level.textContent = String(gameData.level || 1);
            }
            
            if (this.uiElements.lines) {
                this.uiElements.lines.textContent = String(gameData.lines || 0);
            }
            
            // Update metrics if available
            if (gameData.metrics) {
                this.updateMetricsDisplay(gameData.metrics);
            }
        } else {
            console.log('🎯 UIFacade: No changes detected, skipping UI update');
        }
    }

    /**
     * 🔧 CLEAN ARCHITECTURE: Change Detection für Performance
     * Vergleicht aktuelle mit neuen Game Data
     */
    hasGameDataChanged(newGameData) {
        // First time or no previous data
        if (!this.currentGameData) {
            return true;
        }
        
        // Check core game stats
        const coreStatsChanged = 
            this.currentGameData.score !== newGameData.score ||
            this.currentGameData.level !== newGameData.level ||
            this.currentGameData.lines !== newGameData.lines ||
            this.currentGameData.status !== newGameData.status;
            
        // Check metrics if available
        const metricsChanged = this.hasMetricsChanged(
            this.currentGameData.metrics, 
            newGameData.metrics
        );
        
        const hasChanged = coreStatsChanged || metricsChanged;
        
        if (hasChanged) {
            console.log('🔄 UIFacade: Changes detected -', 
                'Score:', this.currentGameData.score, '→', newGameData.score,
                'Level:', this.currentGameData.level, '→', newGameData.level,
                'Lines:', this.currentGameData.lines, '→', newGameData.lines
            );
        }
        
        return hasChanged;
    }

    /**
     * 🔧 Helper: Check if metrics have changed
     */
    hasMetricsChanged(oldMetrics, newMetrics) {
        // If one is null/undefined and other isn't
        if (!oldMetrics !== !newMetrics) {
            return true;
        }
        
        // Both null/undefined
        if (!oldMetrics && !newMetrics) {
            return false;
        }
        
        // Compare gameTime (most frequently changing metric)
        return oldMetrics.gameTime !== newMetrics.gameTime ||
               oldMetrics.performance?.pps !== newMetrics.performance?.pps ||
               oldMetrics.performance?.apm !== newMetrics.performance?.apm;
    }

    /**
     * Updates game state indicators (playing, paused, game over)
     */
    updateGameState(state) {
        // CRITICAL FIX: Do NOT set textContent on game-container - it would delete all HTML content including canvas!
        // The game-container should NOT display text, it's a container element
        if (this.uiElements.gameState) {
            // Only update CSS classes for styling, NO textContent manipulation
            this.uiElements.gameState.classList.remove('state-idle', 'state-playing', 'state-paused', 'state-game_over');
            this.uiElements.gameState.classList.add('game-state', `state-${state.toLowerCase()}`);
        }

        // Handle state-specific UI updates
        this.handleStateSpecificUpdates(state);
    }

    /**
     * Shows notification via NotificationManager
     */
    showNotification(type, title, message = '', duration = 3000) {
        if (!this.notificationManager) {
            console.warn('UIFacade: NotificationManager not available');
            return;
        }

        this.notificationManager.show(type, title, message, duration);
    }

    /**
     * Updates next piece preview (legacy single piece method)
     */
    updateNextPiece(pieceData) {
        if (!this.uiElements.nextPiece) {
            return;
        }

        // This would coordinate with renderer for piece preview
        // For now, just update any text representation
        if (pieceData && pieceData.type) {
            this.uiElements.nextPiece.textContent = pieceData.type;
            // CRITICAL FIX: Preserve existing classes
            this.uiElements.nextPiece.classList.remove('I', 'O', 'T', 'S', 'Z', 'J', 'L');
            this.uiElements.nextPiece.classList.add('next-piece', pieceData.type);
        }
    }

    /**
     * Updates next pieces preview (modern multi-piece method)
     */
    updateNextPieces(nextPieces) {
        if (!nextPieces) {
            console.debug('UIFacade: Cannot update next pieces - not ready or no data');
            return;
        }

        console.log('🎮 [UI FACADE] Updating next pieces via CanvasRenderer delegation:', nextPieces);

        // BEST PRACTICE: Delegate rendering to CanvasRenderer (proper separation of concerns)
        try {
            const canvasRenderer = this.systemFactory?.getSystem('CanvasRenderer');
            if (canvasRenderer && canvasRenderer.updateNextPiecePreviews) {
                canvasRenderer.updateNextPiecePreviews(nextPieces);
                console.log('🎮 [UI FACADE] Successfully delegated next pieces rendering to CanvasRenderer');
            } else {
                console.warn('🎮 [UI FACADE] CanvasRenderer not available or missing updateNextPiecePreviews method');
                // FALLBACK: Update text representation only
                this.updateNextPiecesText(nextPieces);
            }
        } catch (error) {
            console.error('🎮 [UI FACADE] Error delegating to CanvasRenderer:', error);
            // FALLBACK: Update text representation only
            this.updateNextPiecesText(nextPieces);
        }
    }

    /**
     * FALLBACK: Update next pieces as text (safe, no Canvas conflicts)
     */
    updateNextPiecesText(nextPieces) {
        for (let i = 0; i < Math.min(nextPieces.length, 3); i++) {
            const elementId = `next-${i + 1}`;
            const element = document.getElementById(elementId);
            
            if (element && nextPieces[i]) {
                // SAFE: Set data attribute for CanvasRenderer to pick up later
                element.setAttribute('data-piece-type', nextPieces[i]);
                console.log(`🎮 [UI FACADE] Set ${elementId} data-piece-type: ${nextPieces[i]}`);
            }
        }
    }

    /**
     * Updates hold piece display
     */
    updateHoldPiece(pieceData) {
        if (!this.uiElements.holdPiece) {
            return;
        }

        if (pieceData && pieceData.type) {
            this.uiElements.holdPiece.textContent = pieceData.type;
            // CRITICAL FIX: Preserve existing classes
            this.uiElements.holdPiece.classList.remove('I', 'O', 'T', 'S', 'Z', 'J', 'L', 'empty');
            this.uiElements.holdPiece.classList.add('hold-piece', pieceData.type);
        } else {
            this.uiElements.holdPiece.textContent = '';
            // CRITICAL FIX: Preserve existing classes
            this.uiElements.holdPiece.classList.remove('I', 'O', 'T', 'S', 'Z', 'J', 'L');
            this.uiElements.holdPiece.classList.add('hold-piece', 'empty');
        }
    }

    /**
     * Refreshes all UI elements to current state
     */
    refreshAllUI() {
        

        // Refresh game stats if we have current data
        if (this.currentGameData) {
            this.updateGameStats(this.currentGameData);
        }

        // Refresh other UI elements as needed
        this.refreshSettingsPanel();
    }

    // === Settings Panel Coordination ===

    /**
     * Updates settings panel visibility
     */
    toggleSettingsPanel(show = null) {
        if (!this.uiElements.settingsPanel) {
            return;
        }

        const shouldShow = show !== null ? show : 
            !this.uiElements.settingsPanel.classList.contains('visible');

        if (shouldShow) {
            this.uiElements.settingsPanel.classList.add('visible');
        } else {
            this.uiElements.settingsPanel.classList.remove('visible');
        }
    }

    /**
     * Applies settings changes to UI
     */
    applySettings(settings) {
        

        // Apply theme changes
        if (settings.theme) {
            // CRITICAL FIX: Preserve existing body classes
            document.body.classList.remove('theme-classic', 'theme-dark', 'theme-neon', 'theme-retro', 'theme-ice');
            document.body.classList.add(`theme-${settings.theme}`);
        }

        // Apply other UI settings
        if (settings.showGrid !== undefined) {
            this.toggleGridDisplay(settings.showGrid);
        }

        // Notify about settings change
        this.showNotification('info', 'Settings applied', '', 2000);
    }

    /**
     * Updates metrics display (PPS, APM, Zeit)
     */
    updateMetricsDisplay(metrics) {
        if (!metrics) return;
        
        // Update PPS (Pieces Per Second)
        if (this.uiElements.pps && metrics.performance) {
            const pps = Math.round((metrics.performance.pps || 0) * 100) / 100; // 2 decimal places
            this.uiElements.pps.textContent = String(pps);
        }
        
        // Update APM (Actions Per Minute)
        if (this.uiElements.apm && metrics.performance) {
            const apm = Math.round(metrics.performance.apm || 0);
            this.uiElements.apm.textContent = String(apm);
        }
        
        // Update Zeit (Game Time)
        if (this.uiElements.time && metrics.gameTime !== undefined) {
            const timeSeconds = Math.floor(metrics.gameTime / 1000);
            const minutes = Math.floor(timeSeconds / 60);
            const seconds = timeSeconds % 60;
            const timeString = `${minutes}:${seconds.toString().padStart(2, '0')}`;
            this.uiElements.time.textContent = timeString;
            console.log(`🕒 [UI TIME DEBUG] GameTime: ${metrics.gameTime}ms → Display: ${timeString}`);
        }
        
        // Update efficiency if available
        if (this.uiElements.efficiency && metrics.performance) {
            const efficiency = Math.round((metrics.performance.efficiency || 0) * 100);
            this.uiElements.efficiency.textContent = efficiency + '%';
        }
        
        console.log('🎯 [UI FACADE] Updated metrics display - PPS:', metrics.performance?.pps, 'APM:', metrics.performance?.apm, 'Time:', metrics.gameTime);
    }

    // === Private Helper Methods ===

    cacheUIElements() {
        this.uiElements = {
            score: document.getElementById('score'),
            level: document.getElementById('level'),  
            lines: document.getElementById('lines'),
            gameState: document.getElementById('game-container'), // Game container instead of game-state
            nextPiece: document.getElementById('next-1'), // First next piece canvas
            holdPiece: document.getElementById('hold-canvas'), // Hold canvas
            settingsPanel: document.getElementById('settings-panel'),
            gameBoard: document.getElementById('game-canvas'), // Main game canvas
            
            // Metrics elements (optional)
            pps: document.getElementById('pps'),
            apm: document.getElementById('apm'), 
            time: document.getElementById('time')
        };

        // Log missing elements for debugging (exclude optional elements)
        const requiredElements = ['score', 'level', 'lines', 'gameState', 'nextPiece', 'holdPiece', 'settingsPanel', 'gameBoard'];
        const missing = Object.entries(this.uiElements)
            .filter(([key, element]) => !element && requiredElements.includes(key))
            .map(([key]) => key);
            
        if (missing.length > 0) {
            console.warn('UIFacade: Missing required UI elements:', missing);
        }
    }

    initializeUIState() {
        // 🔧 CLEAN ARCHITECTURE: No hard-coded values, wait for actual game state
        this.currentGameData = null; // Will be set by first UI_UPDATE event
        console.log('🎯 UIFacade: UI state initialized, waiting for game state updates');
    }

    setupEventListeners() {
        // Listen for UI updates from GameOrchestrator (COORDINATED architecture)
        if (this.eventSystem) {
            this.eventSystem.on('UI_UPDATE', (gameData) => {
                console.log('🎮 [UI FACADE] UI_UPDATE received:', gameData);
                this.updateGameStats(gameData);
            });

            // LEGACY: Also listen to old GAME_STATE_UPDATE for compatibility
            this.eventSystem.on('GAME_STATE_UPDATE', (gameData) => {
                console.log('🎮 [UI FACADE] GAME_STATE_UPDATE received:', gameData);
                this.updateGameStats(gameData);
            });
            
            // REMOVED: Direct PIECE_SPAWNED listener to eliminate Canvas conflicts
            // UIFacade will receive updates through GameOrchestrator coordination instead

            // REMOVED: Game state events to eliminate race conditions
            // UIFacade should NOT listen to game state events directly
            // GameOrchestrator will coordinate UI updates sequentially
            
            console.log('UIFacade: Direct event listeners registered (Clean Architecture)');
        }

        // Settings button click
        const settingsBtn = document.getElementById('settings-button');
        if (settingsBtn) {
            const settingsClickHandler = () => this.toggleSettingsPanel();
            settingsBtn.addEventListener('click', settingsClickHandler);
            this.eventListeners.push({
                element: settingsBtn,
                event: 'click',
                handler: settingsClickHandler
            });
        }

        // Window resize handling
        const resizeHandler = () => this.handleWindowResize();
        window.addEventListener('resize', resizeHandler);
        this.eventListeners.push({
            element: window,
            event: 'resize', 
            handler: resizeHandler
        });
    }

    /**
     * Setup theme button click handler
     * Theme-Button Handler für dynamisches CSS-Loading
     */
    setupThemeButtonHandler() {
        const themeBtn = document.getElementById('theme-btn');
        if (!themeBtn) {
            console.warn('UIFacade: Theme button not found (#theme-btn)');
            return;
        }

        // Verfügbare Themes in Cycle-Reihenfolge
        const availableThemes = ['classic', 'dark', 'neon', 'retro', 'ice'];
        
        // Index als Instanz-Variable speichern (nicht lokal)
        if (this.currentThemeIndex === undefined) {
            this.currentThemeIndex = 0; // Startet mit classic
        }

        // LOKALER HANDLER (folgt Settings Button Pattern)
        const themeClickHandler = async () => {
            console.log('🎨 UIFacade: Theme button clicked');
            
            try {
                // Nächstes Theme ermitteln (persistenter Index)
                this.currentThemeIndex = (this.currentThemeIndex + 1) % availableThemes.length;
                const nextTheme = availableThemes[this.currentThemeIndex];
                
                console.log(`🎨 UIFacade: Switching to theme: ${nextTheme}`);
                
                // SAUBERE ARCHITEKTUR: Event-basierte Kommunikation (keine zirkuläre Dependencies)
                if (this.eventSystem) {
                    console.log(`🎨 UIFacade: Emitting THEME_CHANGE_REQUESTED event for: ${nextTheme}`);
                    this.eventSystem.emit('THEME_CHANGE_REQUESTED', { theme: nextTheme });
                } else {
                    console.error('🎨 UIFacade: EventSystem not available for theme change request');
                }
                
            } catch (error) {
                console.error('🎨 UIFacade: Error in theme button handler:', error);
            }
        };

        // Button Event Listener
        themeBtn.addEventListener('click', themeClickHandler);
        this.eventListeners.push({
            element: themeBtn,
            event: 'click',
            handler: themeClickHandler
        });

        console.log('🎨 UIFacade: Theme button handler setup completed');
    }

    /**
     * Setup sound button click handler
     * Sound-Button Handler für Sound Toggle mit Icon Change
     */
    setupSoundButtonHandler() {
        const soundBtn = document.getElementById('sound-btn');
        if (!soundBtn) {
            console.warn('UIFacade: Sound button not found (#sound-btn)');
            return;
        }

        // LOKALER HANDLER (folgt Theme Button Pattern)
        const soundClickHandler = async () => {
            console.log('🔊 UIFacade: Sound button clicked');
            
            try {
                // SAUBERE ARCHITEKTUR: Event-basierte Kommunikation
                if (this.eventSystem) {
                    console.log('🔊 UIFacade: Emitting SOUND_TOGGLE_REQUESTED event');
                    this.eventSystem.emit('SOUND_TOGGLE_REQUESTED', {});
                } else {
                    console.error('🔊 UIFacade: EventSystem not available for sound toggle request');
                }
                
            } catch (error) {
                console.error('🔊 UIFacade: Error in sound button handler:', error);
            }
        };

        // Button Event Listener
        soundBtn.addEventListener('click', soundClickHandler);
        this.eventListeners.push({
            element: soundBtn,
            event: 'click',
            handler: soundClickHandler
        });

        console.log('🔊 UIFacade: Sound button handler setup completed');
    }

    /**
     * Setup fullscreen button click handler
     * Fullscreen-Button Handler mit modern Browser API und graceful degradation
     */
    setupFullscreenButtonHandler() {
        const fullscreenBtn = document.getElementById('fullscreen-btn');
        if (!fullscreenBtn) {
            console.warn('UIFacade: Fullscreen button not found (#fullscreen-btn)');
            return;
        }

        // Feature Detection: Modern Fullscreen API verfügbar?
        const isFullscreenSupported = !!(document.documentElement.requestFullscreen && document.exitFullscreen);

        if (!isFullscreenSupported) {
            // Graceful Degradation: Button ausgrauen
            fullscreenBtn.disabled = true;
            fullscreenBtn.style.opacity = '0.5';
            fullscreenBtn.style.cursor = 'not-allowed';
            fullscreenBtn.title = 'Fullscreen not supported in this browser';
            console.warn('UIFacade: Fullscreen API not supported, button disabled');
            return;
        }

        // Setup fullscreenchange listener für ESC-Key handling
        document.addEventListener('fullscreenchange', () => {
            this.handleFullscreenChange();
        });

        // LOKALER HANDLER (folgt Theme/Sound Button Pattern)
        const fullscreenClickHandler = async () => {
            console.log('⛶ UIFacade: Fullscreen button clicked');
            
            try {
                // SAUBERE ARCHITEKTUR: Event-basierte Kommunikation
                if (this.eventSystem) {
                    console.log('⛶ UIFacade: Emitting FULLSCREEN_TOGGLE_REQUESTED event');
                    this.eventSystem.emit('FULLSCREEN_TOGGLE_REQUESTED', {});
                } else {
                    console.error('⛶ UIFacade: EventSystem not available for fullscreen toggle request');
                }
                
            } catch (error) {
                console.error('⛶ UIFacade: Error in fullscreen button handler:', error);
            }
        };

        // Button Event Listener
        fullscreenBtn.addEventListener('click', fullscreenClickHandler);
        this.eventListeners.push({
            element: fullscreenBtn,
            event: 'click',
            handler: fullscreenClickHandler
        });

        console.log('⛶ UIFacade: Fullscreen button handler setup completed');
    }

    /**
     * Handles fullscreen state changes (ESC key, external changes)
     */
    /**
     * Handles fullscreen state changes (ESC key, external changes)
     */
    handleFullscreenChange() {
        const isCurrentlyFullscreen = !!document.fullscreenElement;
        console.log('⛶ UIFacade: Fullscreen state changed to:', isCurrentlyFullscreen);
        
        // Toggle CSS class for fullscreen UI enhancements
        if (isCurrentlyFullscreen) {
            document.body.classList.add('fullscreen-mode');
            console.log('⛶ UIFacade: Added fullscreen-mode CSS class');
        } else {
            document.body.classList.remove('fullscreen-mode');
            console.log('⛶ UIFacade: Removed fullscreen-mode CSS class');
        }
        
        // Update button icon to reflect current state
        if (this.eventSystem) {
            this.eventSystem.emit('FULLSCREEN_STATE_CHANGED', { isFullscreen: isCurrentlyFullscreen });
        }
    }

    removeAllEventListeners() {
        this.eventListeners.forEach(({ element, event, handler }) => {
            element.removeEventListener(event, handler);
        });
        this.eventListeners = [];
    }

    checkForNotifications(gameData) {
        if (!this.currentGameData) {
            return;
        }

        // Level up notification
        if (gameData.level > this.currentGameData.level) {
            this.showNotification('success', `Level ${gameData.level}!`, '', 3000);
        }

        // Lines cleared notification
        const newLines = gameData.lines - this.currentGameData.lines;
        if (newLines > 0) {
            this.showNotification('info', this.getLinesClearedMessage(newLines), '', 2000);
        }
    }

    getLinesClearedMessage(lines) {
        switch (lines) {
            case 1: return 'Single!';
            case 2: return 'Double!';
            case 3: return 'Triple!';
            case 4: return 'Tetris!';
            default: return `${lines} lines!`;
        }
    }

    formatGameState(state) {
        switch (state) {
            case 'PLAYING': return 'Playing';
            case 'PAUSED': return 'Paused';
            case 'GAME_OVER': return 'Game Over';
            case 'WAITING': return 'Ready';
            default: return state;
        }
    }

    handleStateSpecificUpdates(state) {
        // Add state-specific CSS classes or updates (SAFE: preserve existing classes)
        const gameBoard = this.uiElements.gameBoard;
        if (gameBoard) {
            // SAFE: Remove old state classes, preserve other classes
            gameBoard.classList.remove('state-playing', 'state-paused', 'state-game_over', 'state-idle');
            gameBoard.classList.add(`state-${state.toLowerCase()}`);
            
            // Ensure base game-board class is always present
            if (!gameBoard.classList.contains('game-board')) {
                gameBoard.classList.add('game-board');
            }
        }
    }

    refreshSettingsPanel() {
        // Refresh settings panel state if needed
        // This would coordinate with settings system
    }

    toggleGridDisplay(show) {
        const gameBoard = this.uiElements.gameBoard;
        if (gameBoard) {
            if (show) {
                gameBoard.classList.add('show-grid');
            } else {
                gameBoard.classList.remove('show-grid');
            }
        }
    }

    handleWindowResize() {
        // Handle window resize events
        // This might coordinate with renderer for canvas sizing
        console.log('UIFacade: Handling window resize');
    }

    clearActiveUpdates() {
        // Clear any pending UI updates or animations
        // Implementation depends on specific update mechanisms used
    }
}