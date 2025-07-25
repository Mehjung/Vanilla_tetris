/**
 * TETRIS DELUXE - Main Game Orchestrator
 * Coordinates all game systems and manages initialization
 */

import eventSystem, { GAME_EVENTS } from './eventSystem.js';
import gameState, { GAME_STATES } from './gameState.js';
import gameLoop from './gameLoop.js';
import storage from '../utils/storage.js';

class TetrisGame {
    constructor(dependencies = {}) {
        // Clean dependency injection
        this.settingsPanel = dependencies.settingsPanel || null;
        this.inputSystem = dependencies.inputSystem || null;
        
        this.isInitialized = false;
        this.loadingProgress = 0;
        this.loadingSteps = [
            'Initializing core systems...',
            'Loading game assets...',
            'Setting up graphics...',
            'Preparing audio system...',
            'Finalizing setup...'
        ];
        this.currentLoadingStep = 0;
        this.lastStateDebug = 0; // For debug logging
        
        // Simple state tracking for settings
        this.lastActionTime = 0;
        
        // Store previous game state for settings menu
        this.previousGameState = null;
        
        // Loop prevention for settings
        this.settingsClosing = false;
        
        // Debounced notification timers
        this.notificationTimeouts = {
            lockDelay: null,
            volume: null,
            // Add more as needed
        };
        
        // DOM elements
        this.elements = {
            loadingScreen: null,
            gameContainer: null,
            gameCanvas: null,
            // Will be populated during initialization
        };
        
        // System modules (will be loaded dynamically)
        this.systems = {
            renderer: null,
            input: null,
            audio: null,
            ui: null,
            themes: null
        };
        
        this.initializeEventListeners();
    }

    /**
     * Initialize event system listeners
     */
    initializeEventListeners() {
        // Game state events
        eventSystem.on(GAME_EVENTS.GAME_START, () => this.startGame());
        eventSystem.on(GAME_EVENTS.FIRST_GAME_START, () => this.firstGameStart());
        eventSystem.on(GAME_EVENTS.GAME_PAUSE, () => this.pauseGame());
        eventSystem.on(GAME_EVENTS.GAME_RESUME, () => this.resumeGame());
        eventSystem.on(GAME_EVENTS.GAME_OVER, () => this.gameOver());
        eventSystem.on(GAME_EVENTS.GAME_RESTART, () => this.restartGame());
        
        // UI events
        eventSystem.on(GAME_EVENTS.SETTINGS_OPEN, () => this.openSettings());
        eventSystem.on(GAME_EVENTS.SETTINGS_CLOSE, () => this.closeSettings());
        eventSystem.on(GAME_EVENTS.GHOST_PIECE_TOGGLE, (event) => {
            this.toggleGhostPiece(event.data?.enabled);
        });
        eventSystem.on(GAME_EVENTS.HOLD_PIECE_TOGGLE, (event) => {
            this.toggleHoldPiece(event.data);
        });
        eventSystem.on(GAME_EVENTS.LOCK_DELAY_CHANGE, (event) => {
            this.changeLockDelay(event.data);
        });
        
        eventSystem.on(GAME_EVENTS.NEXT_PIECES_CHANGE, (event) => {
            this.changeNextPiecesCount(event.data);
        });
        
        eventSystem.on(GAME_EVENTS.THEME_CHANGE, (event) => this.changeTheme(event.data));
        
        // Control binding changes
        eventSystem.on(GAME_EVENTS.INPUT_BIND_CHANGE, (event) => this.updateControlsDisplay(event.data));
        
        // Performance monitoring
        eventSystem.on(GAME_EVENTS.FPS_UPDATE, (event) => this.updateFPSDisplay(event.data));
        eventSystem.on(GAME_EVENTS.PERFORMANCE_WARNING, (event) => this.handlePerformanceWarning(event.data));
        
    }

    /**
     * Handle Space key pressed from UnifiedInputSystem
     */
    handleSpaceKeyPressed() {
        const currentState = gameState.getProperty('currentState');
        
        if (currentState === GAME_STATES.MENU) {
            eventSystem.emit(GAME_EVENTS.GAME_START);
        } else if (currentState === GAME_STATES.READY_TO_START) {
            eventSystem.emit(GAME_EVENTS.FIRST_GAME_START);
        } else if (currentState === GAME_STATES.GAME_OVER) {
            // FORCE hide modal first
            const gameOverModal = document.getElementById('game-over');
            if (gameOverModal) gameOverModal.style.display = 'none';
            const backdrop = document.getElementById('game-over-backdrop');
            if (backdrop) backdrop.style.display = 'none';
            
            // Direct call instead of event to prevent circular dependencies
            this.restartGame();
        }
    }

    /**
     * Initialize the game
     */
    async initialize() {
        if (this.isInitialized) {
            console.warn('Game already initialized');
            return;
        }

        try {
            // Step 1: Initialize DOM elements
            await this.initializeDOMElements();
            this.updateLoadingProgress(0, this.loadingSteps[0]);
            
            // Step 2: Load and initialize core systems
            await this.initializeSystems();
            this.updateLoadingProgress(1, this.loadingSteps[1]);
            
            // Step 3: Setup graphics system
            await this.initializeGraphics();
            this.updateLoadingProgress(2, this.loadingSteps[2]);
            
            // Step 4: Initialize audio system
            await this.initializeAudio();
            this.updateLoadingProgress(3, this.loadingSteps[3]);
            
            // Step 5: Final setup
            await this.finalizeInitialization();
            this.updateLoadingProgress(4, this.loadingSteps[4]);
            
            // Complete initialization
            this.isInitialized = true;
            await this.completeInitialization();
            
        } catch (error) {
            console.error('❌ Failed to initialize Tetris Deluxe:', error);
            this.showError('Failed to initialize game. Please refresh and try again.');
        }
    }

    /**
     * Initialize DOM elements
     */
    async initializeDOMElements() {
        // Get main DOM elements
        this.elements.loadingScreen = document.getElementById('loading-screen');
        this.elements.gameContainer = document.getElementById('game-container');
        this.elements.gameCanvas = document.getElementById('game-canvas');
        
        // Force game container to be visible immediately
        if (this.elements.gameContainer) {
            this.elements.gameContainer.style.display = 'flex';
            this.elements.gameContainer.style.visibility = 'visible';
            this.elements.gameContainer.style.opacity = '1';
        }
        
        // Verify essential elements exist
        if (!this.elements.gameCanvas) {
            throw new Error('Game canvas not found');
        }
        
        // Force canvas size and visibility
        this.elements.gameCanvas.width = 400;
        this.elements.gameCanvas.height = 800;
        this.elements.gameCanvas.style.width = '400px';
        this.elements.gameCanvas.style.height = '800px';
        this.elements.gameCanvas.style.display = 'block';
        this.elements.gameCanvas.style.visibility = 'visible';
// Setup canvas context
        this.elements.canvasContext = this.elements.gameCanvas.getContext('2d');
        if (!this.elements.canvasContext) {
            throw new Error('Could not get canvas 2D context');
        }
        
        // Setup canvas dimensions
        this.elements.gameCanvas.setAttribute('width', '400');
        this.elements.gameCanvas.setAttribute('height', '800');
        
        // Get UI elements (with validation)
        this.elements.scoreElement = this.findElement('score', true);
        this.elements.levelElement = this.findElement('level', true);
        this.elements.linesElement = this.findElement('lines', true);
        this.elements.timeElement = this.findElement('time', true);
        this.elements.ppsElement = this.findElement('pps', true);
        this.elements.apmElement = this.findElement('apm', true);
        
        // Get control elements (optional)
        this.elements.settingsBtn = this.findElement('settings-btn');
        this.elements.themeBtn = this.findElement('theme-btn');
        this.elements.soundBtn = this.findElement('sound-btn');
        this.elements.fullscreenBtn = this.findElement('fullscreen-btn');
        
        // Setup basic event listeners
        this.setupBasicEventListeners();
    }

    /**
     * Setup basic DOM event listeners
     */
    setupBasicEventListeners() {
        // Settings button
        if (this.elements.settingsBtn) {
            this.elements.settingsBtn.addEventListener('click', () => {
                eventSystem.emit(GAME_EVENTS.SETTINGS_OPEN);
            });
        }
        
        // Theme button
        if (this.elements.themeBtn) {
            this.elements.themeBtn.addEventListener('click', () => {
                this.cycleTheme();
            });
        }
        
        // Sound button
        if (this.elements.soundBtn) {
            this.elements.soundBtn.addEventListener('click', () => {
                this.toggleSound();
            });
        }
        
        // Fullscreen button
        if (this.elements.fullscreenBtn) {
            this.elements.fullscreenBtn.addEventListener('click', () => {
                this.toggleFullscreen();
            });
        }
        
        // Keyboard events for basic game control (only non-game keys)
        document.addEventListener('keydown', (event) => {
            const currentState = gameState.getProperty('currentState');
            
            // PREVENT MULTIPLE EVENT PROCESSING
            if (event.defaultPrevented) return;
            
            switch (event.code) {
                // Removed hardcoded Space case - now handled dynamically in default case
                case 'Escape':
                    event.preventDefault();
                    event.stopPropagation();
                    
                    if (currentState === GAME_STATES.SETTINGS) {
                        eventSystem.emit(GAME_EVENTS.SETTINGS_CLOSE);
                    } else if (currentState === GAME_STATES.PLAYING || currentState === GAME_STATES.MENU || currentState === GAME_STATES.PAUSED || currentState === GAME_STATES.READY_TO_START) {
                        eventSystem.emit(GAME_EVENTS.SETTINGS_OPEN);
                    }
                    return false; // Prevent further processing
                    break;
                // DON'T handle arrow keys here - let input system handle them
                default:
                    // Check for dynamic pause key (for ALL pause keys including Space)
                    const currentSettings = storage.loadSettings();
                    const dynamicPauseKey = currentSettings.controls?.pause || 'Space';
                    
                    if (event.code === dynamicPauseKey && (currentState === GAME_STATES.PLAYING || currentState === GAME_STATES.PAUSED)) {
                        // Pause/Resume functionality with dynamic key
                        event.preventDefault();
                        event.stopPropagation();
                        
                        if (currentState === GAME_STATES.PLAYING) {
                            this.pauseGame();
                        } else if (currentState === GAME_STATES.PAUSED) {
                            this.resumeGame();
                        }
                        return false; // Prevent further processing
                    }
                    
                    // Space key ALWAYS handles start/restart (regardless of pause key setting)
                    if (event.code === 'Space') {
                        event.preventDefault();
                        event.stopPropagation();
                        
                        if (currentState === GAME_STATES.MENU) {
                            eventSystem.emit(GAME_EVENTS.GAME_START);
                        } else if (currentState === GAME_STATES.READY_TO_START) {
                            eventSystem.emit(GAME_EVENTS.FIRST_GAME_START);
                        } else if (currentState === GAME_STATES.GAME_OVER) {
                            // FORCE hide modal first
                            const gameOverModal = document.getElementById('game-over');
                            if (gameOverModal) gameOverModal.style.display = 'none';
                            const backdrop = document.getElementById('game-over-backdrop');
                            if (backdrop) backdrop.style.display = 'none';
                            
                            // Direct call instead of event to prevent circular dependencies
                            this.restartGame();
                        }
                        return false; // Prevent further processing
                    }
                    break;
            }
        });
    }

    /**
     * Initialize core systems
     */
    async initializeSystems() {
        try {
            // Log removed
            
            // Import all core modules
            const boardModule = await import('../gameplay/board.js');
            const piecesModule = await import('../gameplay/pieces.js');
            const scoringModule = await import('../gameplay/scoring.js');
            const inputModule = await import('../input/keyboard.js');
            
            const rendererModule = await import('../graphics/renderer.js');
            const gameUIModule = await import('../ui/gameUI.js');
            
            // Store system references
            this.systems.board = boardModule.gameBoard;
            this.systems.pieces = piecesModule.pieceSystem;
            this.systems.scoring = scoringModule.scoringSystem;
            this.systems.input = inputModule.inputController;
            this.systems.renderer = rendererModule.renderer;
            this.systems.gameUI = gameUIModule.gameUI;
            
            // Initialize all systems
            // Piece system log removed
            await this.systems.pieces.initialize();
            
            // Connect systems together
            if (this.systems.pieces && this.systems.board) {
                this.systems.pieces.boardRef = this.systems.board;
                // Connection log removed
            }
            
            // Renderer log removed
            this.systems.renderer.initialize();
            
            // Input system log removed
            // Input system auto-initializes in constructor, just verify it exists
            if (!this.systems.input) {
                throw new Error('Input controller not loaded');
            }
            
            // UI initialization log removed
            if (this.systems.gameUI) {
                this.systems.gameUI.initialize();
            }
            
            // Force canvas size again after renderer init
            // Canvas size already set in initializeDOMElements - no need to repeat
            // Debug log removed
            
            // Systems initialization complete log removed
            
        } catch (error) {
            console.error('❌ Failed to initialize core systems:', error);
            throw error;
        }
    }

    /**
     * Initialize graphics system
     */
    async initializeGraphics() {
        // Setup canvas properties
        const canvas = this.elements.gameCanvas;
        const dpr = window.devicePixelRatio || 1;
        
        // FORCE canvas size - ignore CSS
        canvas.width = 400 * dpr;
        canvas.height = 800 * dpr;
        canvas.style.width = '400px';
        canvas.style.height = '800px';
        
        const ctx = this.elements.canvasContext;
        ctx.scale(dpr, dpr);
        
        // Set canvas style for proper rendering
        ctx.imageSmoothingEnabled = false;
        ctx.textBaseline = 'top';
        
        // Log removed
    }

    /**
     * Initialize audio system
     */
    async initializeAudio() {
        // Audio system will be implemented later
        // Log removed
    }

    /**
     * Finalize initialization
     */
    async finalizeInitialization() {
        // Setup game state
        gameState.setState({
            currentState: GAME_STATES.READY_TO_START
        });
        
        // Register with game loop
        gameLoop.onUpdate('tetris-core', (deltaTime) => {
            this.update(deltaTime);
        }, 100);
        
        gameLoop.onRender('tetris-core', (deltaTime) => {
            this.render(deltaTime);
        }, 100);
        
        // Log removed
    }

    /**
     * Complete initialization and show game
     */
    async completeInitialization() {
        // Show game container immediately
        if (this.elements.gameContainer) {
            this.elements.gameContainer.style.display = 'flex';
            this.elements.gameContainer.style.visibility = 'visible';
            this.elements.gameContainer.style.opacity = '1';
        }
        
        // Hide loading screen
        if (this.elements.loadingScreen) {
            this.elements.loadingScreen.style.opacity = '0';
            setTimeout(() => {
                this.elements.loadingScreen.style.display = 'none';
            }, 500);
        }
        
        // Load initial controls display
        this.loadInitialControls();
        
        // Start the game loop
        gameLoop.start();
        
        // Show welcome message
        this.showNotification('Welcome to Tetris Deluxe!', 'Press SPACE to start playing');
    }

    /**
     * Update loading progress
     */
    updateLoadingProgress(step, message) {
        this.currentLoadingStep = step;
        this.loadingProgress = (step / (this.loadingSteps.length - 1)) * 100;
        
        const loadingText = document.querySelector('.loading-text');
        if (loadingText) {
            loadingText.textContent = message;
        }
        
        // Loading progress log removed
    }

    /**
     * Game control methods
     */
    startGame() {
        // Game start log removed
        
        // Coordinate all systems for game start
        // System coordination log removed
        
        // DIRECT coordination - no events to prevent loops
        // Direct coordination log removed
        
        // Use GameState's startGame method to ensure consistency
        gameState.startGame();
        
        // Start game loop directly
        if (!gameLoop.isRunning) {
            gameLoop.start();
        }
        
        // Enable input directly (no events)
        if (this.systems.input && typeof this.systems.input.setEnabled === 'function') {
            this.systems.input.setEnabled(true);
        }
        
        // Initialize scoring system
        if (this.systems.scoring) {
            this.systems.scoring.startGame();
        }
        
        // DON'T spawn piece immediately - wait for user input like restart does
        // This ensures clean start like game over → restart
        if (this.systems.pieces) {
            // Generate next pieces but don't spawn current piece yet
            this.systems.pieces.generator.generateNextPieces();
            
            // Clear all visual displays - no pieces shown at start
            if (this.systems.renderer) {
                this.systems.renderer.updateNextPieces([]);  // Empty next pieces
                this.systems.renderer.updateCurrentPiece(null);  // No current piece
                this.systems.renderer.updateHoldPiece(null);     // No hold piece
            }
        }
        
        this.showNotification('Game Started!', 'Press SPACE to spawn first piece!');
    }

    
    firstGameStart() {
        // Input system log removed
        
        // Change state to PLAYING
        gameState.setState({ currentState: GAME_STATES.PLAYING });
        
        // Enable input
        if (this.systems.input && typeof this.systems.input.setEnabled === 'function') {
            this.systems.input.setEnabled(true);
        }
        
        // Spawn the first piece and show next pieces
        if (this.systems.pieces && this.systems.renderer) {
            // Spawn first piece
            const firstPiece = this.systems.pieces.spawnNextPiece();
            if (firstPiece) {
                this.systems.renderer.updateCurrentPiece(firstPiece.getRenderData());
                
                // Update ghost piece
                const ghostPiece = this.systems.pieces.getGhostPiece();
                if (ghostPiece) {
                    this.systems.renderer.updateGhostPiece(ghostPiece);
                }
            }
            
            // Show next pieces
            const nextPieces = this.systems.pieces.getPreviewPieces();
            this.systems.renderer.updateNextPieces(nextPieces);
            
            // Input system log removed
        }
        
        this.showNotification('Game Started!', 'Good luck!');
    }

    pauseGame() {
        // Log removed
        
        // DIRECT coordination - no events to prevent loops
        gameState.pauseGame();
        gameLoop.pause();
        
        // Disable input directly (no events)
        if (this.systems.input && typeof this.systems.input.setEnabled === 'function') {
            this.systems.input.setEnabled(false);
        }
        const currentSettings = storage.loadSettings();
        const pauseKey = currentSettings.controls?.pause || 'Space';
        const pauseKeyName = this.formatKeyName(pauseKey);
        this.showNotification('Game Paused', `Press ${pauseKeyName} to resume`);
    }

    resumeGame() {
        // Log removed
        
        // DIRECT coordination - no events to prevent loops
        gameState.resumeGame();
        gameLoop.resume();
        
        // Enable input directly (no events)
        if (this.systems.input && typeof this.systems.input.setEnabled === 'function') {
            this.systems.input.setEnabled(true);
        }
        
        // If no current piece exists (e.g., after restart), spawn the first piece
        if (this.systems.pieces && !this.systems.pieces.getCurrentPiece()) {
            // Log removed
            const firstPiece = this.systems.pieces.spawnNextPiece();
            if (firstPiece && this.systems.renderer) {
                this.systems.renderer.updateCurrentPiece(firstPiece.getRenderData());
            }
        }
        this.showNotification('Game Resumed!');
    }

    gameOver() {
        // Log removed
        
        // DIRECT coordination - no events to prevent loops
        // Pause the game loop first
        gameLoop.pause();
        
        // Use GameState's gameOver method to ensure consistency
        gameState.gameOver();
        
        // Clear input directly (no events)
        if (this.systems.input && typeof this.systems.input.clearAllInputs === 'function') {
            this.systems.input.clearAllInputs();
        }
        
        // PREVENT DUPLICATE NOTIFICATIONS - Track if notification was sent
        let notificationSent = false;
        
        // Show game over notification - ONLY if gameUI is available
        if (this.systems.gameUI) {
            this.showNotification('Game Over!', `Final Score: ${gameState.getProperty('score')}`);
            notificationSent = true;
        }
        
        // Show game over popup via GameUI - Force direct call
        if (this.systems.gameUI) {
            // Log removed
            this.systems.gameUI.showGameOver();
        } else {
            console.error('💀 GameUI system not available!');
        }
        
        // BACKUP: Force modal display even if gameUI fails
        setTimeout(() => {
            const gameOverModal = document.getElementById('game-over');
            if (gameOverModal && (gameOverModal.style.display === 'none' || gameOverModal.style.display === '')) {
                // Log removed
                gameOverModal.style.display = 'flex';
                gameOverModal.style.position = 'fixed';
                gameOverModal.style.top = '50%';
                gameOverModal.style.left = '50%';
                gameOverModal.style.transform = 'translate(-50%, -50%)';
                gameOverModal.style.zIndex = '9999999'; // Even higher z-index
                
                // Ensure modal is moved to body to escape canvas stacking context
                if (gameOverModal.parentElement !== document.body) {
                    document.body.appendChild(gameOverModal);
                    // Log removed
                }
                gameOverModal.style.width = '480px';
                gameOverModal.style.maxWidth = '90vw';
                gameOverModal.style.background = 'rgba(30, 30, 50, 0.95)';
                gameOverModal.style.border = '2px solid #00d4ff';
                gameOverModal.style.borderRadius = '16px';
                gameOverModal.style.padding = '20px';
                gameOverModal.style.color = 'white';
                gameOverModal.style.textAlign = 'center';
                gameOverModal.style.flexDirection = 'column';
                gameOverModal.style.justifyContent = 'center';
                gameOverModal.style.alignItems = 'center';
                
                // Add restart functionality to buttons if they exist
                const restartBtn = gameOverModal.querySelector('#restart-btn');
                if (restartBtn) {
                    restartBtn.onclick = () => {
                        // Log removed
                        
                        // PROPERLY close modal (not just hide)
                        gameOverModal.style.display = 'none';
                        gameOverModal.style.position = '';
                        gameOverModal.style.top = '';
                        gameOverModal.style.left = '';
                        gameOverModal.style.transform = '';
                        gameOverModal.style.zIndex = '';
                        
                        // Remove backdrop completely
                        const backdrop = document.getElementById('game-over-backdrop');
                        if (backdrop) {
                            backdrop.remove();
                        }
                        
                        // Move modal back to original container
                        const gameOverlay = document.getElementById('game-overlay');
                        if (gameOverlay && gameOverModal.parentElement !== gameOverlay) {
                            gameOverlay.appendChild(gameOverModal);
                        }
                        
                        // Direct self-call (within same class)
                        this.restartGame();
                    };
                }
                
                // Menu functionality removed for simplified UX
            }
        }, 100);
    }

    async restartGame() {
        // PREVENT MULTIPLE RESTARTS
        if (this.isRestarting) {
            // Log removed
            return;
        }
        this.isRestarting = true;
        
        // Log removed
        
        // Hide all overlays first
        if (this.systems.gameUI) {
            this.systems.gameUI.hideAllOverlays();
        }
        
        // BACKUP: Also hide any modal manually displayed
        const gameOverModal = document.getElementById('game-over');
        if (gameOverModal) {
            gameOverModal.style.display = 'none';
        }
        
        // Reset all systems in correct order BEFORE setting game state
        // Log removed
        
        // Reset in specific order to avoid conflicts
        if (this.systems.scoring) {
            // Log removed
            this.systems.scoring.reset();
        }
        
        if (this.systems.board) {
            // Log removed
            this.systems.board.reset();
        }
        
        if (this.systems.pieces) {
            // Log removed
            this.systems.pieces.reset();
        }
        
        if (this.systems.renderer && typeof this.systems.renderer.reset === 'function') {
            // Log removed
            this.systems.renderer.reset();
        } else {
            // Log removed
        }
        
        if (this.systems.gameUI && typeof this.systems.gameUI.resetUI === 'function') {
            // Log removed
            this.systems.gameUI.resetUI();
        } else {
            // Log removed
            if (this.systems.gameUI && typeof this.systems.gameUI.updateUI === 'function') {
                this.systems.gameUI.updateUI();
            }
        }
        
        // Reset game loop stats
        // Log removed
        gameLoop.resetStats();
        
        // Wait a frame to ensure all resets are complete
        await new Promise(resolve => requestAnimationFrame(resolve));
        
        // Set game state to PAUSED first, so user can start with Space
        // Log removed
        gameState.setState({
            currentState: GAME_STATES.PAUSED,
            score: 0,
            level: 1,
            lines: 0,
            totalPieces: 0,
            gameStartTime: Date.now(),
            board: gameState.createEmptyBoard(),
            statistics: {
                piecesPerSecond: 0,
                attacksPerMinute: 0,
                efficiency: 0,
                tSpins: 0,
                tetrises: 0,
                perfectClears: 0,
                maxCombo: 0,
                currentCombo: 0
            }
        });
        
        // Resume game loop if it was paused
        if (gameLoop.isPaused) {
            gameLoop.resume();
        }
        
        // Initialize scoring system for new game
        if (this.systems.scoring) {
            // Log removed
            this.systems.scoring.startGame();
        }
        
        // Initialize piece system for new game (but don't show pieces yet)
        if (this.systems.pieces) {
            // Log removed
            
            // Generate next pieces but don't show them until first spawn
            this.systems.pieces.generator.generateNextPieces();
            
            // 🐟 FIX: CLEAR all visual displays - no pieces shown at start
            if (this.systems.renderer) {
                this.systems.renderer.updateNextPieces([]);      // Empty next pieces
                this.systems.renderer.updateCurrentPiece(null);  // No current piece
                this.systems.renderer.updateHoldPiece(null);     // No hold piece
            }
            
            // 🐟 FIX: Force UI update for metrics (PPS, Time, APM) - clear displays
            if (this.systems.gameUI && this.systems.gameUI.updateUI) {
                this.systems.gameUI.updateUI();
                console.log('🐟 Legacy TetrisGame: Force UI metrics refresh on restart');
            }
        }
        
        // Event emission removed to prevent circular dependency
        
        // DON'T auto-start - let user start manually with Space
        // Note: startGame() will show the correct notification when triggered by user input
        
        // Reset restart guard
        this.isRestarting = false;
    }

    /**
     * UI control methods
     */
    openSettings() {
        // Log removed
        
        // PREVENT SETTINGS LOOP - Don't open if already in settings
        const currentState = gameState.getProperty('currentState');
        if (currentState === GAME_STATES.SETTINGS) {
            // Log removed
            return;
        }
        
        // Remember the current state before opening settings
        this.previousGameState = currentState;
        // If game is playing, pause it DIRECTLY (no events to prevent conflicts)
        if (this.previousGameState === GAME_STATES.PLAYING) {
            gameLoop.pause();
        }
        
        // Clean dependency injection - use injected settings panel
        if (this.settingsPanel && typeof this.settingsPanel.open === 'function') {
            // Debug log removed
            this.settingsPanel.open();
        } else {
            console.error('🚨 Settings panel dependency not properly injected');
            // Fallback to global (but this shouldn't happen with proper DI)
            if (window.settingsPanel) {
                // Log removed
                window.settingsPanel.open();
            }
        }
        
        // Set settings state but keep game canvas visible
        gameState.setState({ currentState: GAME_STATES.SETTINGS });
    }

    closeSettings() {
        // PREVENT INFINITE LOOP - Check if already closing
        if (this.settingsClosing) {
            return;
        }
        this.settingsClosing = true;
        
        // Clean dependency injection - use injected settings panel
        if (this.settingsPanel && typeof this.settingsPanel.close === 'function') {
            // Debug log removed
            this.settingsPanel.close(true); // skipEvent = true
        } else {
            console.error('🚨 Settings panel dependency not properly injected for closing');
            // Fallback to global
            if (window.settingsPanel) {
                // Log removed
                window.settingsPanel.close(true);
            }
        }
        
        // Restore the previous game state - SINGLE EVENT ONLY
        if (this.previousGameState === GAME_STATES.PLAYING) {
            // DIRECT state change - no events to prevent cascades
            gameState.setState({ currentState: GAME_STATES.PLAYING });
            // SINGLE resume call
            if (gameLoop.isPaused) {
                gameLoop.resume();
            }
        } else if (this.previousGameState === GAME_STATES.PAUSED) {
            gameState.setState({ currentState: GAME_STATES.PAUSED });
            // Keep game loop paused
        } else {
            gameState.setState({ currentState: this.previousGameState || GAME_STATES.MENU });
        }
        
        // Clear the stored state and reset loop guard
        this.previousGameState = null;
        
        // Reset loop guard after short delay
        setTimeout(() => {
            this.settingsClosing = false;
        }, 100);
    }

    cycleTheme() {
        const themes = ['classic', 'dark', 'neon', 'retro', 'ice'];
        const currentTheme = gameState.getProperty('settings.theme');
        const currentIndex = themes.indexOf(currentTheme);
        const nextIndex = (currentIndex + 1) % themes.length;
        const nextTheme = themes[nextIndex];
        
        eventSystem.emit(GAME_EVENTS.THEME_CHANGE, { theme: nextTheme });
    }

    changeTheme(themeData) {
        const { theme } = themeData;
        
        // Update theme CSS
        const themeLink = document.getElementById('theme-css');
        if (themeLink) {
            themeLink.href = `css/themes/${theme}.css`;
        }
        
        // Update game state
        gameState.updateSettings({ theme });
        
        this.showNotification('Theme Changed!', `Switched to ${theme} theme`);
    }

    /**
     * Update controls display in UI when controls change
     */
    updateControlsDisplay(data) {
        // Input system log removed
        
        if (!data?.settings) return;
        
        const controls = data.settings;
        
        // Update control display elements
        this.updateControlElement('control-move', `${this.formatKeyName(controls.moveLeft)} ${this.formatKeyName(controls.moveRight)}`);
        this.updateControlElement('control-soft-drop', this.formatKeyName(controls.softDrop));
        this.updateControlElement('control-rotate', this.formatKeyName(controls.rotateClockwise));
        this.updateControlElement('control-hard-drop', this.formatKeyName(controls.hardDrop));
        this.updateControlElement('control-hold', this.formatKeyName(controls.hold));
        
        // Show/hide and update CCW rotate if it exists
        const ccwGroup = document.getElementById('control-rotate-ccw-group');
        if (controls.rotateCounterClockwise && controls.rotateCounterClockwise !== 'undefined') {
            this.updateControlElement('control-rotate-ccw', this.formatKeyName(controls.rotateCounterClockwise));
            if (ccwGroup) ccwGroup.style.display = 'flex'; // Use flex to match other control-groups
        } else {
            if (ccwGroup) ccwGroup.style.display = 'none';
        }
    }
    
    /**
     * Update individual control element
     */
    updateControlElement(elementId, keyText) {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = keyText;
        }
    }
    
    /**
     * Format key name for display (same as SettingsPanel)
     */
    formatKeyName(keyCode) {
        if (!keyCode) return 'N/A';
        
        const keyNames = {
            'ArrowUp': '↑',
            'ArrowDown': '↓',
            'ArrowLeft': '←',
            'ArrowRight': '→',
            'Space': 'Space',
            'KeyA': 'A',
            'KeyD': 'D',
            'KeyS': 'S',
            'KeyW': 'W',
            'KeyZ': 'Z',
            'KeyC': 'C',
            'KeyP': 'P',
            'Enter': 'Enter',
            'Escape': 'Esc',
            'ShiftLeft': 'L Shift',
            'ShiftRight': 'R Shift',
            'ControlLeft': 'L Ctrl',
            'ControlRight': 'R Ctrl'
        };
        
        return keyNames[keyCode] || keyCode.replace(/^Key/, '').replace(/^Digit/, '');
    }

    /**
     * Load and display initial controls
     */
    loadInitialControls() {
        // Input system log removed
        
        // Get controls from storage or use defaults
        const settings = storage.loadSettings();
        const controls = settings.controls || {
            moveLeft: 'ArrowLeft',
            moveRight: 'ArrowRight',
            softDrop: 'ArrowDown',
            hardDrop: 'KeyW',
            rotateClockwise: 'ArrowUp',
            rotateCounterClockwise: 'KeyS',
            hold: 'KeyC',
            pause: 'Space'
        };
        
        // Input system log removed
        
        // Update display
        this.updateControlsDisplay({ settings: controls });
    }

    toggleGhostPiece(data) {
        const { enabled } = data;
        // Log removed
        
        // BYPASS STORAGE COMPLETELY - Just update gameState
        // Log removed
        gameState.updateSettings({ ghostPiece: enabled });
        // Log removed
        
        // Update renderer immediately
        // Log removed
        if (enabled) {
            // Re-enable ghost piece: calculate and show current ghost piece
            if (this.systems.pieces && this.systems.renderer) {
                const currentPiece = this.systems.pieces.getCurrentPiece();
                if (currentPiece) {
                    const ghostPiece = this.systems.pieces.getGhostPiece();
                    if (ghostPiece) {
                        this.systems.renderer.updateGhostPiece(ghostPiece);
                    }
                }
            }
        } else {
            // Disable ghost piece: clear from renderer
            if (this.systems.renderer) {
                this.systems.renderer.updateGhostPiece(null);
            }
        }
        
        // Log removed
        this.showNotification(
            enabled ? 'Ghost Piece On' : 'Ghost Piece Off', 
            enabled ? 'Ghost piece will help guide placement' : 'Ghost piece hidden'
        );
        
        // Log removed
    }

    toggleHoldPiece(data) {
        const { enabled } = data;
        // Log removed
        
        // Update game state
        gameState.updateSettings({ holdEnabled: enabled });
        // Log removed
        
        if (!enabled) {
            // Disable hold functionality and gray out held piece
            if (this.systems.renderer) {
                this.systems.renderer.setHoldPieceEnabled(false);
                
                // Force immediate re-render of hold piece to show grayed out state
                const holdPiece = this.systems.pieces?.getHeldPiece();
                this.systems.renderer.updateHoldPiece(holdPiece);
            }
            
            // Prevent hold action
            if (this.systems.input) {
                this.systems.input.setHoldEnabled(false);
            }
        } else {
            // Re-enable hold functionality
            if (this.systems.renderer) {
                this.systems.renderer.setHoldPieceEnabled(true);
                
                // Force immediate re-render of hold piece to show normal state
                const holdPiece = this.systems.pieces?.getHeldPiece();
                this.systems.renderer.updateHoldPiece(holdPiece);
            }
            
            if (this.systems.input) {
                this.systems.input.setHoldEnabled(true);
            }
        }
        
        this.showNotification(
            enabled ? 'Hold Piece On' : 'Hold Piece Off', 
            enabled ? 'Hold functionality enabled' : 'Hold functionality disabled'
        );
        // Log removed
    }

    changeLockDelay(data) {
        const { lockDelay } = data;
        // Log removed
        
        // Update game state immediately (for responsive gameplay)
        gameState.updateSettings({ lockDelay });
        // Log removed
        
        // Update pieces system immediately (for responsive gameplay)
        if (this.systems.pieces && typeof this.systems.pieces.setLockDelay === 'function') {
            this.systems.pieces.setLockDelay(lockDelay);
            // Log removed
        }
        
        // Debounce the notification to prevent spam
        if (this.notificationTimeouts.lockDelay) {
            clearTimeout(this.notificationTimeouts.lockDelay);
        }
        
        this.notificationTimeouts.lockDelay = setTimeout(() => {
            this.showNotification(
                'Lock Delay Changed', 
                `Lock delay set to ${lockDelay}ms`
            );
            // Log removed
        }, 500); // Show notification 500ms after last change
        
        // Log removed
    }

    changeNextPiecesCount(data) {
        const { count } = data;
        // Debug log removed
        
        // Update game state immediately
        gameState.updateSettings({ nextPiecesCount: count });
        // Debug log removed
        
        // Update pieces system immediately if needed
        if (this.systems.pieces && typeof this.systems.pieces.setNextPiecesCount === 'function') {
            this.systems.pieces.setNextPiecesCount(count);
            // Debug log removed
        }
        
        // Update renderer to show/hide containers based on count
        if (this.systems.renderer && typeof this.systems.renderer.setNextPiecesCount === 'function') {
            this.systems.renderer.setNextPiecesCount(count);
            // Debug log removed
        }
        
        // Immediately update next pieces display
        if (this.systems.pieces && this.systems.renderer) {
            const nextPieces = this.systems.pieces.getPreviewPieces();
            this.systems.renderer.updateNextPieces(nextPieces);
        }
        
        this.showNotification(
            'Next Pieces Changed', 
            count === 0 ? 'Next pieces hidden' : `Showing ${count} next piece${count > 1 ? 's' : ''}`
        );
        
        // Debug log removed
    }

    toggleSound() {
        const currentVolume = gameState.getProperty('settings.masterVolume');
        const newVolume = currentVolume > 0 ? 0 : 0.7;
        
        gameState.updateSettings({ masterVolume: newVolume });
        
        const soundBtn = this.elements.soundBtn;
        if (soundBtn) {
            soundBtn.textContent = newVolume > 0 ? '🔊' : '🔇';
        }
        
        this.showNotification(newVolume > 0 ? 'Sound On' : 'Sound Off');
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    }

    /**
     * Core game loop methods
     */
    update(deltaTime) {
        // Only update systems when game is playing
        const currentState = gameState.getProperty('currentState');
        
        // Debug game state every 3 seconds
        if (Math.floor(Date.now() / 10000) !== this.lastStateDebug) {
            this.lastStateDebug = Math.floor(Date.now() / 10000);
            // Input system log removed
        }
        
        if (currentState === GAME_STATES.PLAYING) {
            // Update core systems
            if (this.systems.pieces) {
                this.systems.pieces.update(deltaTime);
            }
            
            if (this.systems.board) {
                this.systems.board.update(deltaTime);
            }
            
            if (this.systems.input) {
                this.systems.input.update(deltaTime);
            }
        } else if (currentState === GAME_STATES.GAME_OVER) {
            // Game Over: Stop all game updates but keep UI running
            // Log removed
            return; // Skip all game updates
        }
        
        // Always update UI
        this.updateUI();
        
        // Update scoring system timing statistics
        if (this.systems.scoring && currentState === GAME_STATES.PLAYING) {
            this.systems.scoring.updateTimingStatistics();
        }
    }

    render(deltaTime) {
        // Check if game is over
        const currentState = gameState.getProperty('currentState');
        if (currentState === GAME_STATES.GAME_OVER) {
            // Still render current board state but don't update pieces
            if (this.systems.renderer && this.systems.board) {
                const boardData = this.systems.board.getRenderData();
                this.systems.renderer.updateBoardData(boardData);
                this.systems.renderer.render(deltaTime);
            }
            return; // Skip piece updates
        }
        
        // Use the advanced renderer system instead of placeholder
        if (this.systems.renderer) {
            // Update render data
            if (this.systems.board) {
                const boardData = this.systems.board.getRenderData();
                if (!boardData || !boardData.grid) {
                    console.warn('⚠️ Board data is invalid:', boardData);
                }
                this.systems.renderer.updateBoardData(boardData);
            }
            
            if (this.systems.pieces) {
                const currentPiece = this.systems.pieces.getCurrentPiece();
                if (currentPiece) {
                    this.systems.renderer.updateCurrentPiece(currentPiece.getRenderData());
                    
                    // Update ghost piece
                    const ghostPiece = this.systems.pieces.getGhostPiece();
                    if (ghostPiece) {
                        this.systems.renderer.updateGhostPiece(ghostPiece);
                    }
                }
                
                // Update hold piece display
                const holdPiece = this.systems.pieces.getHeldPiece();
                this.systems.renderer.updateHoldPiece(holdPiece);
                
                // Update next pieces display
                const nextPieces = this.systems.pieces.getPreviewPieces();
                this.systems.renderer.updateNextPieces(nextPieces);
            }
            
            // Render everything
            this.systems.renderer.render(deltaTime);
        } else {
            // Fallback rendering if renderer not loaded
            const ctx = this.elements.canvasContext;
            const canvas = this.elements.gameCanvas;
            
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // Show loading message
            ctx.fillStyle = '#ffffff';
            ctx.font = '20px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('Loading Game Systems...', canvas.width / 2, canvas.height / 2);
        }
    }

    /**
     * Update UI elements
     */
    updateUI() {
        // Delegate to the advanced GameUI system
        if (this.systems.gameUI) {
            this.systems.gameUI.updateUI();
        }
    }

    /**
     * Update FPS display
     */
    updateFPSDisplay(fpsData) {
        if (gameState.getProperty('settings.showFPS')) {
            let fpsCounter = document.querySelector('.fps-counter');
            if (!fpsCounter) {
                fpsCounter = document.createElement('div');
                fpsCounter.className = 'fps-counter';
                document.body.appendChild(fpsCounter);
            }
            fpsCounter.textContent = `FPS: ${fpsData.fps}`;
        } else {
            const fpsCounter = document.querySelector('.fps-counter');
            if (fpsCounter) {
                fpsCounter.remove();
            }
        }
    }

    /**
     * Handle performance warnings
     */
    handlePerformanceWarning(warningData) {
        console.warn('⚠️ Performance warning:', warningData);
        // Only show warning for consistently low FPS, not invalid readings
        if (warningData.fps < 20 && warningData.fps > 5) {
            this.showNotification('Performance Warning', 'Low FPS detected. Consider reducing graphics settings.', 'warning');
        }
    }

    /**
     * Show notification
     */
    showNotification(title, message = '', type = 'info') {
        eventSystem.emit(GAME_EVENTS.NOTIFICATION, {
            title,
            message,
            type,
            duration: 3000
        });
    }

    /**
     * Show error message
     */
    showError(message) {
        console.error(message);
        alert(message); // Temporary - will be replaced with proper error UI
    }

    /**
     * Debug information
     */
    debug() {
        // Input system log removed
        // Log removed
        // Log removed
        // Log removed
        
        gameState.debug();
        gameLoop.debug();
        eventSystem.debug();
    }

    /**
     * Helper function to find DOM elements with validation
     */
    findElement(id, required = false) {
        const element = document.getElementById(id);
        if (!element && required) {
            console.warn(`Required element not found: ${id}`);
        } else if (!element) {
            console.info(`Optional element not found: ${id}`);
        }
        return element;
    }

    /**
     * Cleanup method to prevent memory leaks
     */
    cleanup() {
        // Log removed
        
        // Stop game loop
        if (gameLoop.isRunning) {
            gameLoop.stop();
        }
        
        // Unregister from game loop
        gameLoop.offUpdate('tetris-core');
        gameLoop.offRender('tetris-core');
        
        // Clear all system references
        this.systems = {
            renderer: null,
            input: null,
            audio: null,
            ui: null,
            themes: null,
            board: null,
            pieces: null,
            scoring: null
        };
        
        // Clear DOM element references
        this.elements = {};
        
        // Clear global reference
        if (window.TetrisGame === this) {
            window.TetrisGame = null;
        }
        
        // Systems initialization complete log removed
    }
}

// Initialize game when DOM is ready with clean dependency injection
document.addEventListener('DOMContentLoaded', async () => {
    // Wait for all UI modules to load first
    const settingsPanelModule = await import('../ui/settingsPanel.js');
    
    // Clean dependency injection - inject all UI dependencies
    const tetrisGame = new TetrisGame({
        settingsPanel: window.settingsPanel || settingsPanelModule.default,
        inputSystem: window.inputController || null // Future: inject input system too
    });
    
    // Debug log removed
    // Debug log removed
    
    // Make available globally for debugging
    window.TetrisGame = tetrisGame;
    
    // Start initialization
    await tetrisGame.initialize();
});

// Export for module use
export default TetrisGame;