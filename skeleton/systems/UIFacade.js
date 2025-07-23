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
        
        // Get dependencies
        this.notificationManager = this.getDependency('NotificationManager');
        this.eventSystem = this.systemFactory.eventSystem;
        
        // Cache UI elements
        this.cacheUIElements();
        
        // Initialize UI state
        this.initializeUIState();
        
        // Setup event listeners
        this.setupEventListeners();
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
        if (!this.isReady()) {
            console.debug('UIFacade: Not ready, skipping stats update');
            return;
        }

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
    }

    /**
     * Updates game state indicators (playing, paused, game over)
     */
    updateGameState(state) {
        if (!this.isReady()) {
            console.warn('UIFacade: Not ready, skipping state update');
            return;
        }

        // Update game state display
        if (this.uiElements.gameState) {
            this.uiElements.gameState.textContent = this.formatGameState(state);
            this.uiElements.gameState.className = `game-state ${state.toLowerCase()}`;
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
     * Updates next piece preview
     */
    updateNextPiece(pieceData) {
        if (!this.isReady() || !this.uiElements.nextPiece) {
            return;
        }

        // This would coordinate with renderer for piece preview
        // For now, just update any text representation
        if (pieceData && pieceData.type) {
            this.uiElements.nextPiece.textContent = pieceData.type;
            this.uiElements.nextPiece.className = `next-piece ${pieceData.type}`;
        }
    }

    /**
     * Updates hold piece display
     */
    updateHoldPiece(pieceData) {
        if (!this.isReady() || !this.uiElements.holdPiece) {
            return;
        }

        if (pieceData && pieceData.type) {
            this.uiElements.holdPiece.textContent = pieceData.type;
            this.uiElements.holdPiece.className = `hold-piece ${pieceData.type}`;
        } else {
            this.uiElements.holdPiece.textContent = '';
            this.uiElements.holdPiece.className = 'hold-piece empty';
        }
    }

    /**
     * Refreshes all UI elements to current state
     */
    refreshAllUI() {
        if (!this.isReady()) {
            return;
        }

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
        if (!this.isReady()) {
            return;
        }

        // Apply theme changes
        if (settings.theme) {
            document.body.className = `theme-${settings.theme}`;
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
            time: document.getElementById('time'),
            efficiency: document.getElementById('efficiency'),
            metrics: document.getElementById('metrics-panel')
        };

        // Log missing elements for debugging
        const missing = Object.entries(this.uiElements)
            .filter(([key, element]) => !element)
            .map(([key]) => key);
            
        if (missing.length > 0) {
            console.warn('UIFacade: Missing UI elements:', missing);
        }
    }

    initializeUIState() {
        this.currentGameData = {
            score: 0,
            level: 1,
            lines: 0
        };
    }

    setupEventListeners() {
        // Listen for game state updates from GameManager
        if (this.eventSystem) {
            this.eventSystem.on('GAME_STATE_UPDATE', (gameData) => {
                this.updateGameStats(gameData);
            });
            console.log('UIFacade: Listening for GAME_STATE_UPDATE events');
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
        // Add state-specific CSS classes or updates
        const gameBoard = this.uiElements.gameBoard;
        if (gameBoard) {
            gameBoard.className = `game-board state-${state.toLowerCase()}`;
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