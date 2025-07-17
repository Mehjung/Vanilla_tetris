/**
 * TETRIS DELUXE - Game UI Management
 * Handles notifications, overlays, and UI interactions
 */

import eventSystem, { GAME_EVENTS } from '../core/eventSystem.js';
import gameState, { GAME_STATES } from '../core/gameState.js';

class GameUI {
    constructor() {
        this.notifications = [];
        this.notificationContainer = null;
        this.isInitialized = false;
        
        this.initializeEventListeners();
    }

    /**
     * Initialize event system listeners
     */
    initializeEventListeners() {
        eventSystem.on(GAME_EVENTS.NOTIFICATION, (event) => {
            this.showNotification(event.data);
        });
        
        eventSystem.on(GAME_EVENTS.SCORE_UPDATE, (event) => {
            this.animateScoreUpdate(event.data);
        });
        
        eventSystem.on(GAME_EVENTS.LEVEL_UP, () => {
            this.showLevelUpEffect();
        });
        
        // Listen for piece events to update hold/next displays
        eventSystem.on(GAME_EVENTS.PIECE_SPAWNED, () => {
            this.updateUI();
        });
        
        eventSystem.on(GAME_EVENTS.PIECE_HOLD, () => {
            this.updateUI();
        });
        
        // Listen for state updates
        // Listen for score updates to refresh UI immediately
        eventSystem.on(GAME_EVENTS.SCORE_UPDATE, () => {
            this.updateUI();
        });
        
        // REMOVED: TetrisGame now handles restart coordination directly
    }

    /**
     * Initialize game UI
     */
    initialize() {
        if (this.isInitialized) return;

        // Set flag immediately to prevent re-initialization
        this.isInitialized = true;

        try {
            this.createNotificationContainer();
            this.setupGameButtons();
            this.setupMobileControls();
            this.setupKeyboardSupport();
            
            console.log('Game UI initialized');
            
        } catch (error) {
            console.error('Failed to initialize game UI:', error);
            // Don't reset flag - just log error and continue
        }
    }

    /**
     * Create notification container
     */
    createNotificationContainer() {
        this.notificationContainer = document.createElement('div');
        this.notificationContainer.className = 'notification-container';
        document.body.appendChild(this.notificationContainer);
    }

    /**
     * Setup game control buttons
     */
    setupGameButtons() {
        // Restart button (Game Over screen)
        const restartBtn = document.getElementById('restart-btn');
        if (restartBtn) {
            restartBtn.addEventListener('click', () => {
                console.log('🔄 Restart button clicked');
                this.hideAllOverlays();
                eventSystem.emit(GAME_EVENTS.GAME_RESTART);
            });
        }

        // Resume button (Pause screen)
        const resumeBtn = document.getElementById('resume-btn');
        if (resumeBtn) {
            resumeBtn.addEventListener('click', () => {
                console.log('▶️ Resume button clicked');
                eventSystem.emit(GAME_EVENTS.GAME_RESUME);
            });
        }

        // Menu button
        const menuBtn = document.getElementById('menu-btn');
        if (menuBtn) {
            menuBtn.addEventListener('click', () => {
                console.log('🏠 Menu button clicked');
                this.showMainMenu();
            });
        }
        
        // Also handle restart from pause screen
        const restartPauseBtn = document.getElementById('restart-pause-btn');
        if (restartPauseBtn) {
            restartPauseBtn.addEventListener('click', () => {
                console.log('🔄 Restart from pause clicked');
                this.hideAllOverlays();
                eventSystem.emit(GAME_EVENTS.GAME_RESTART);
            });
        }
    }

    /**
     * Setup mobile control buttons
     */
    setupMobileControls() {
        const mobileButtons = {
            'mobile-left': () => this.handleMobileInput('moveLeft'),
            'mobile-right': () => this.handleMobileInput('moveRight'),
            'mobile-down': () => this.handleMobileInput('softDrop'),
            'mobile-drop': () => this.handleMobileInput('hardDrop'),
            'mobile-rotate-cw': () => this.handleMobileInput('rotateCW'),
            'mobile-rotate-ccw': () => this.handleMobileInput('rotateCCW'),
            'mobile-hold': () => this.handleMobileInput('hold')
        };

        for (const [id, handler] of Object.entries(mobileButtons)) {
            const button = document.getElementById(id);
            if (button) {
                button.addEventListener('touchstart', (e) => {
                    e.preventDefault();
                    handler();
                    button.classList.add('active');
                }, { passive: false });
                
                button.addEventListener('touchend', (e) => {
                    e.preventDefault();
                    button.classList.remove('active');
                }, { passive: false });
                
                // Also handle mouse events for testing
                button.addEventListener('mousedown', handler);
            }
        }
    }

    /**
     * Setup keyboard support for modals
     */
    setupKeyboardSupport() {
        document.addEventListener('keydown', (event) => {
            // ESC key to close Game Over modal
            if (event.code === 'Escape') {
                const gameOverModal = document.querySelector('.game-over-modal');
                if (gameOverModal && gameOverModal.style.display !== 'none') {
                    console.log('🔑 ESC pressed - closing Game Over modal');
                    this.hideAllOverlays();
                    // Don't prevent default - let other ESC handlers work
                }
            }
            
            // ENTER key to restart from Game Over modal
            if (event.code === 'Enter') {
                const gameOverModal = document.querySelector('.game-over-modal');
                if (gameOverModal && gameOverModal.style.display !== 'none') {
                    console.log('🔑 ENTER pressed - restarting game');
                    event.preventDefault();
                    this.hideAllOverlays();
                    eventSystem.emit(GAME_EVENTS.GAME_RESTART);
                }
            }
        });
    }

    /**
     * Handle mobile input
     */
    handleMobileInput(action) {
        eventSystem.emit(GAME_EVENTS.INPUT_ACTION, { action });
    }

    /**
     * Show notification
     */
    showNotification(data) {
        // Auto-initialize if not already done
        if (!this.isInitialized) {
            this.initialize();
        }
        
        const { title, message = '', type = 'info', duration = 3000 } = data;
        
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const titleElement = document.createElement('div');
        titleElement.className = 'notification-title';
        titleElement.textContent = title;
        notification.appendChild(titleElement);
        
        if (message) {
            const messageElement = document.createElement('div');
            messageElement.className = 'notification-message';
            messageElement.textContent = message;
            notification.appendChild(messageElement);
        }
        
        if (this.notificationContainer) {
            this.notificationContainer.appendChild(notification);
        }
        
        // Show animation
        setTimeout(() => notification.classList.add('show'), 10);
        
        // Auto-remove
        setTimeout(() => {
            this.removeNotification(notification);
        }, duration);
        
        this.notifications.push(notification);
    }

    /**
     * Remove notification
     */
    removeNotification(notification) {
        notification.classList.remove('show');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
            
            const index = this.notifications.indexOf(notification);
            if (index > -1) {
                this.notifications.splice(index, 1);
            }
        }, 300);
    }

    /**
     * Animate score update
     */
    animateScoreUpdate(scoreData) {
        const scoreElement = document.getElementById('score');
        if (scoreElement) {
            scoreElement.classList.add('score-increase');
            setTimeout(() => {
                scoreElement.classList.remove('score-increase');
            }, 800);
        }
    }

    /**
     * Show level up effect
     */
    showLevelUpEffect() {
        const levelElement = document.getElementById('level');
        if (levelElement) {
            levelElement.classList.add('level-up');
            setTimeout(() => {
                levelElement.classList.remove('level-up');
            }, 1000);
        }
        
        eventSystem.emit(GAME_EVENTS.NOTIFICATION, {
            title: 'Level Up!',
            message: `Level ${gameState.getProperty('level')} reached`,
            type: 'success',
            duration: 2000
        });
    }

    /**
     * Show main menu
     */
    showMainMenu() {
        gameState.setState({ currentState: GAME_STATES.MENU });
        this.hideAllOverlays();
    }

    /**
     * Show game over screen
     */
    showGameOver() {
        console.log('💀 Showing Game Over screen - START');
        
        const gameOverScreen = document.getElementById('game-over');
        console.log('💀 Game Over Element found:', !!gameOverScreen);
        
        if (gameOverScreen) {
            // Update final stats
            const state = gameState.get();
            console.log('💀 Game state:', state.currentState, 'Score:', state.score);
            
            const finalScore = document.getElementById('final-score');
            if (finalScore) finalScore.textContent = state.score.toLocaleString();
            
            const finalLevel = document.getElementById('final-level');
            if (finalLevel) finalLevel.textContent = state.level;
            
            const finalLines = document.getElementById('final-lines');
            if (finalLines) finalLines.textContent = state.lines || 0;
            
            // Clear any existing extra stats
            const existingStats = gameOverScreen.querySelectorAll('.extra-final-stat');
            existingStats.forEach(stat => stat.remove());
            
            // Add APM and PPS stats
            if (state.statistics) {
                const finalStatsContainer = gameOverScreen.querySelector('.final-stats');
                if (finalStatsContainer) {
                    const apmStat = document.createElement('p');
                    apmStat.className = 'extra-final-stat';
                    apmStat.innerHTML = `APM: <span>${Math.round(state.statistics.attacksPerMinute || 0)}</span>`;
                    finalStatsContainer.appendChild(apmStat);
                    
                    const ppsStat = document.createElement('p');
                    ppsStat.className = 'extra-final-stat';
                    ppsStat.innerHTML = `PPS: <span>${(state.statistics.piecesPerSecond || 0).toFixed(1)}</span>`;
                    finalStatsContainer.appendChild(ppsStat);
                }
            }
            
            // Show modal with inline styles (like before) but better positioned
            gameOverScreen.style.display = 'flex';
            gameOverScreen.style.position = 'fixed';
            gameOverScreen.style.top = '50%';
            gameOverScreen.style.left = '50%';
            gameOverScreen.style.transform = 'translate(-50%, -50%)';
            gameOverScreen.style.width = '480px';
            gameOverScreen.style.maxWidth = '90vw';
            gameOverScreen.style.height = 'auto';
            gameOverScreen.style.maxHeight = '80vh';
            gameOverScreen.style.zIndex = '999999';
            gameOverScreen.style.backgroundColor = 'rgba(30, 30, 50, 0.95)';
            gameOverScreen.style.border = '2px solid var(--color-primary)';
            gameOverScreen.style.borderRadius = '16px';
            gameOverScreen.style.boxShadow = '0 0 40px rgba(0, 0, 0, 0.8), 0 0 80px rgba(0, 212, 255, 0.3)';
            gameOverScreen.style.backdropFilter = 'blur(15px)';
            gameOverScreen.style.justifyContent = 'flex-start';
            gameOverScreen.style.alignItems = 'stretch';
            gameOverScreen.style.flexDirection = 'column';
            gameOverScreen.style.padding = '0';
            gameOverScreen.style.color = 'white';
            gameOverScreen.style.textAlign = 'center';
            
            // Create modal backdrop
            let backdrop = document.getElementById('game-over-backdrop');
            if (!backdrop) {
                console.log('💀 Creating new backdrop');
                backdrop = document.createElement('div');
                backdrop.id = 'game-over-backdrop';
                backdrop.style.position = 'fixed';
                backdrop.style.top = '0';
                backdrop.style.left = '0';
                backdrop.style.width = '100vw';
                backdrop.style.height = '100vh';
                backdrop.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
                backdrop.style.zIndex = '999998';
                backdrop.style.backdropFilter = 'blur(3px)';
                document.body.appendChild(backdrop);
            }
            backdrop.style.display = 'block';
            
            // Add click to close functionality
            backdrop.addEventListener('click', (e) => {
                if (e.target === backdrop) {
                    console.log('🖱️ Backdrop clicked - closing Game Over modal');
                    this.hideAllOverlays();
                }
            });
            
            // Add modal header if not exists
            if (!gameOverScreen.querySelector('.modal-header')) {
                console.log('💀 Creating modal structure');
                const modalHeader = document.createElement('div');
                modalHeader.style.background = 'linear-gradient(90deg, var(--color-primary), var(--color-accent))';
                modalHeader.style.color = 'white';
                modalHeader.style.padding = '16px';
                modalHeader.style.borderRadius = '16px 16px 0 0';
                modalHeader.style.fontFamily = 'var(--font-primary)';
                modalHeader.style.fontWeight = '900';
                modalHeader.style.fontSize = '1.5rem';
                modalHeader.style.textAlign = 'center';
                modalHeader.style.borderBottom = '1px solid rgba(255, 255, 255, 0.2)';
                modalHeader.innerHTML = '💀 GAME OVER';
                
                const modalBody = document.createElement('div');
                modalBody.style.padding = '32px';
                modalBody.style.color = 'white';
                modalBody.style.textAlign = 'center';
                
                // Move existing content to modal body
                const existingContent = Array.from(gameOverScreen.children);
                existingContent.forEach(child => modalBody.appendChild(child));
                
                // Rebuild modal structure
                gameOverScreen.innerHTML = '';
                gameOverScreen.appendChild(modalHeader);
                gameOverScreen.appendChild(modalBody);
                console.log('💀 Modal structure created');
            }
            
            console.log('✅ Game Over modal displayed with inline styles');
        } else {
            console.error('❌ Game Over screen element not found');
        }
    }

    /**
     * Show pause screen
     */
    showPauseScreen() {
        const pauseScreen = document.getElementById('pause-screen');
        if (pauseScreen) {
            pauseScreen.style.display = 'block';
        }
    }

    /**
     * Hide all overlay screens
     */
    hideAllOverlays() {
        const overlays = ['game-over', 'pause-screen'];
        overlays.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.style.display = 'none';
                // Reset any modal styling
                element.style.position = '';
                element.style.top = '';
                element.style.left = '';
                element.style.width = '';
                element.style.height = '';
                element.style.backgroundColor = '';
                element.style.zIndex = '';
                
                // Reset modal classes and move back to original container
                if (id === 'game-over') {
                    element.className = 'overlay-screen';
                    
                    // Move modal back to game-overlay container if it's in body
                    if (element.parentElement === document.body) {
                        const gameOverlay = document.getElementById('game-overlay');
                        if (gameOverlay) {
                            console.log('🔄 Moving Game Over modal back to game-overlay');
                            gameOverlay.appendChild(element);
                        }
                    }
                }
                
                console.log(`✅ Hidden overlay: ${id}`);
            }
        });
        
        // Hide modal backdrop
        const backdrop = document.getElementById('game-over-backdrop');
        if (backdrop) {
            backdrop.style.display = 'none';
            console.log('✅ Hidden game over backdrop');
        }
    }

    /**
     * Reset UI to initial state
     */
    resetUI() {
        console.log('🖥️ GameUI: Resetting all UI elements');
        
        // Hide all overlays
        this.hideAllOverlays();
        
        // Reset score displays to 0
        const scoreElement = document.getElementById('score');
        if (scoreElement) scoreElement.textContent = '0';
        
        const levelElement = document.getElementById('level');
        if (levelElement) levelElement.textContent = '1';
        
        const linesElement = document.getElementById('lines');
        if (linesElement) linesElement.textContent = '0';
        
        const ppsElement = document.getElementById('pps');
        if (ppsElement) ppsElement.textContent = '0.0';
        
        const apmElement = document.getElementById('apm');
        if (apmElement) apmElement.textContent = '0';
        
        const timeElement = document.getElementById('time');
        if (timeElement) timeElement.textContent = '00:00';
        
        // Clear any active notifications
        this.notifications.forEach(notification => this.removeNotification(notification));
        this.notifications = [];
        
        console.log('🖥️ GameUI: UI reset complete');
    }

    /**
     * Update mobile controls visibility
     */
    updateMobileControls() {
        const mobileControls = document.getElementById('mobile-controls');
        const isMobile = window.innerWidth <= 768;
        
        if (mobileControls) {
            mobileControls.style.display = isMobile ? 'grid' : 'none';
        }
    }

    /**
     * Handle window resize
     */
    handleResize() {
        this.updateMobileControls();
    }

    /**
     * Show combo effect
     */
    showComboEffect(combo) {
        if (combo < 2) return;
        
        const comboDisplay = document.createElement('div');
        comboDisplay.className = 'combo-display';
        comboDisplay.textContent = `${combo} COMBO!`;
        
        const gameBoard = document.querySelector('.game-board-container');
        if (gameBoard) {
            gameBoard.appendChild(comboDisplay);
            
            setTimeout(() => {
                if (comboDisplay.parentNode) {
                    comboDisplay.parentNode.removeChild(comboDisplay);
                }
            }, 2000);
        }
    }

    /**
     * Show Tetris effect
     */
    showTetrisEffect() {
        const gameCanvas = document.getElementById('game-canvas');
        if (gameCanvas) {
            gameCanvas.classList.add('tetris-flash');
            setTimeout(() => {
                gameCanvas.classList.remove('tetris-flash');
            }, 1000);
        }
        
        eventSystem.emit(GAME_EVENTS.NOTIFICATION, {
            title: 'TETRIS!',
            message: '4 lines cleared!',
            type: 'success',
            duration: 2000
        });
    }

    /**
     * Show achievement
     */
    showAchievement(achievement) {
        const achievementPopup = document.createElement('div');
        achievementPopup.className = 'achievement-popup';
        
        achievementPopup.innerHTML = `
            <div class="achievement-icon">${achievement.icon || '🏆'}</div>
            <div class="achievement-title">${achievement.title}</div>
            <div class="achievement-description">${achievement.description}</div>
        `;
        
        document.body.appendChild(achievementPopup);
        
        setTimeout(() => achievementPopup.classList.add('show'), 10);
        
        setTimeout(() => {
            achievementPopup.classList.remove('show');
            setTimeout(() => {
                if (achievementPopup.parentNode) {
                    achievementPopup.parentNode.removeChild(achievementPopup);
                }
            }, 300);
        }, 4000);
    }

    /**
     * Update game statistics and UI elements
     */
    updateGameStats() {
        const state = gameState.get();
        
        // Update score display
        const scoreElement = document.getElementById('score');
        if (scoreElement) {
            scoreElement.textContent = state.score.toLocaleString();
        }
        
        // Update level display
        const levelElement = document.getElementById('level');
        if (levelElement) {
            levelElement.textContent = state.level;
        }
        
        // Update lines display
        const linesElement = document.getElementById('lines');
        if (linesElement) {
            linesElement.textContent = state.lines || 0;
        }
        
        // Update PPS (Pieces Per Second)
        const ppsElement = document.getElementById('pps');
        if (ppsElement && state.statistics) {
            const pps = state.statistics.piecesPerSecond || 0;
            ppsElement.textContent = pps.toFixed(1);
        }
        
        // Update time
        const timeElement = document.getElementById('time');
        if (timeElement && state.gameStartTime) {
            const elapsed = Date.now() - state.gameStartTime;
            const minutes = Math.floor(elapsed / 60000);
            const seconds = Math.floor((elapsed % 60000) / 1000);
            timeElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
        
        // Update APM (Attacks Per Minute)
        const apmElement = document.getElementById('apm');
        if (apmElement && state.statistics) {
            const apm = state.statistics.attacksPerMinute || 0;
            console.log('📊 APM Update:', apm, 'Full stats:', state.statistics);
            apmElement.textContent = Math.round(apm);
        } else {
            console.log('⚠️ APM Element or Statistics missing:', { 
                element: !!apmElement, 
                stats: !!state.statistics 
            });
        }
    }

    /**
     * Update all UI displays (called from game loop)
     */
    updateUI() {
        this.updateGameStats();
        this.updateStateDisplays();
    }

    /**
     * Update game state displays
     */
    updateStateDisplays() {
        const state = gameState.get();
        console.log('🔄 UpdateStateDisplays called - Current state:', state.currentState);
        
        // Show/hide overlays based on game state
        switch (state.currentState) {
            case GAME_STATES.GAME_OVER:
                console.log('🔄 Triggering showGameOver');
                this.showGameOver();
                break;
            case GAME_STATES.PAUSED:
                console.log('🔄 Triggering showPauseScreen');
                this.showPauseScreen();
                break;
            case GAME_STATES.PLAYING:
            case GAME_STATES.MENU:
                console.log('🔄 Triggering hideAllOverlays');
                this.hideAllOverlays();
                break;
        }
    }

    /**
     * Debug game UI
     */
    debug() {
        console.log('Game UI Debug:');
        console.log('Initialized:', this.isInitialized);
        console.log('Active notifications:', this.notifications.length);
        console.log('Current game state:', gameState.getProperty('currentState'));
    }

    /**
     * DEBUG: Manually trigger Game Over modal for testing
     */
    debugShowGameOver() {
        console.log('🧪 DEBUG: Manually triggering Game Over modal');
        
        // Set game state to Game Over
        gameState.setState({ 
            currentState: GAME_STATES.GAME_OVER,
            score: 12345,
            level: 5,
            lines: 42
        });
        
        // Force show the modal
        this.showGameOver();
        
        console.log('🧪 DEBUG: Manual trigger complete');
    }
}

// Create global game UI instance
const gameUI = new GameUI();

// Setup window resize handler
window.addEventListener('resize', () => {
    gameUI.handleResize();
});

// Export as default and named export
export default gameUI;
export { GameUI };

// Make available globally for debugging
if (typeof window !== 'undefined') {
    window.TetrisGameUI = gameUI;
    
    // Add debug functions to global scope
    window.debugGameOver = () => {
        console.log('🧪 DEBUG: Manually triggering Game Over modal');
        gameUI.debugShowGameOver();
    };
    
    window.debugHideModal = () => {
        console.log('🧪 DEBUG: Manually hiding modal');
        gameUI.hideAllOverlays();
    };
    
    window.forceShowModal = () => {
        console.log('🧪 FORCE: Showing modal with direct DOM manipulation');
        const modal = document.getElementById('game-over');
        if (modal) {
            modal.style.display = 'flex';
            modal.style.position = 'fixed';
            modal.style.top = '50%';
            modal.style.left = '50%';
            modal.style.transform = 'translate(-50%, -50%)';
            modal.style.zIndex = '999999';
            modal.style.width = '480px';
            modal.style.maxWidth = '90vw';
            modal.style.background = 'rgba(30, 30, 50, 0.95)';
            modal.style.border = '2px solid #00d4ff';
            modal.style.borderRadius = '16px';
            modal.style.padding = '20px';
            modal.style.color = 'white';
            modal.style.textAlign = 'center';
            modal.style.flexDirection = 'column';
            modal.style.justifyContent = 'center';
            modal.style.alignItems = 'center';
            console.log('🧪 Modal forced to display');
        } else {
            console.error('🧪 Modal element not found');
        }
    };
}