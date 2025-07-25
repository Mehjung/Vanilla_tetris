/**
 * skeleton/core/TetrisBootstrap.js
 * 🐟 CLEAN ARCHITECTURE: Application Bootstrap - no Legacy dependencies
 * 
 * This replaces all Legacy initialization code and Adapters.
 * Clean, modern initialization flow.
 */

/**
 * Bootstrap the Tetris Game Application
 */
class TetrisBootstrap {
    constructor() {
        this.gameApplication = null;
        this.isBootstrapped = false;
    }
    
    /**
     * Bootstrap the complete application
     */
    async bootstrap() {
        if (this.isBootstrapped) {
            console.warn('TetrisBootstrap: Already bootstrapped');
            return this.gameApplication;
        }
        
        console.log('🚀 TetrisBootstrap: Starting clean application bootstrap...');
        
        try {
            // Wait for DOM to be ready
            await this.waitForDOM();
            
            // Initialize game application
            await this.initializeGameApplication();
            
            // Start the application
            await this.startApplication();
            
            this.isBootstrapped = true;
            console.log('✅ TetrisBootstrap: Clean bootstrap complete!');
            
            return this.gameApplication;
            
        } catch (error) {
            console.error('❌ TetrisBootstrap: Bootstrap failed:', error);
            throw error;
        }
    }
    
    /**
     * Wait for DOM to be ready
     */
    async waitForDOM() {
        return new Promise((resolve) => {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', resolve);
            } else {
                resolve();
            }
        });
    }
    
    /**
     * Initialize the game application
     */
    async initializeGameApplication() {
        console.log('🎮 TetrisBootstrap: Initializing TetrisGameApplication...');
        
        // Import and create clean game application  
        const TetrisGameApplication = (await import('./TetrisGameApplication.js')).default;
        this.gameApplication = new TetrisGameApplication();
        
        // Initialize all systems
        await this.gameApplication.initialize();
        
        console.log('✅ TetrisBootstrap: TetrisGameApplication initialized');
    }
    
    /**
     * Start the application
     */
    async startApplication() {
        console.log('🎮 TetrisBootstrap: Starting game application...');
        
        await this.gameApplication.start();
        
        // Hide loading screen and show game UI
        this.hideLoadingScreen();
        
        // Show start notification after full render cycle
        setTimeout(async () => {
            await this.showStartNotification();
        }, 1000); // 1 second delay after everything is loaded
        
        console.log('✅ TetrisBootstrap: Game application started');
    }

    /**
     * Hide loading screen and show game
     */
    hideLoadingScreen() {
        const loadingScreen = document.getElementById('loading-screen');
        const gameContainer = document.getElementById('game-container');

        if (loadingScreen) {
            loadingScreen.style.display = 'none';
            console.log('✅ TetrisBootstrap: Loading screen hidden');
        }
        if (gameContainer) {
            gameContainer.style.display = 'block';
            console.log('✅ TetrisBootstrap: Game container shown');
        }
    }

    
    /**
     * Show start notification (like Legacy system)
     */
    async showStartNotification() {
        try {
            // Use SystemFactory path (proven to work)
            const notificationManager = await this.gameApplication.systemFactory.getSystem('NotificationManager');
            if (notificationManager) {
                notificationManager.show(
                    'info',
                    'Welcome to Tetris Deluxe!',
                    'Press SPACE to start playing',
                    5000
                );
                console.log('✅ TetrisBootstrap: Start notification shown via SystemFactory');
            } else {
                console.log('❌ TetrisBootstrap: NotificationManager not found');
            }
        } catch (error) {
            console.error('❌ TetrisBootstrap: Failed to show start notification:', error);
            console.log('🎮 Press SPACE to start playing!');
        }
    }
    
    /**
     * Get the bootstrapped game application
     */
    getGameApplication() {
        return this.gameApplication;
    }
}

/**
 * 🐟 CLEAN MAIN ENTRY POINT: Replace all Legacy initialization
 */
async function initializeTetrisGame() {
    console.log('🎮 CLEAN TETRIS INITIALIZATION: Starting...');
    
    try {
        // Create and bootstrap application
        const bootstrap = new TetrisBootstrap();
        const gameApplication = await bootstrap.bootstrap();
        
        // Expose clean global API (replace Legacy window.tetrisGame)
        window.tetrisGame = {
            application: gameApplication,
            restart: () => gameApplication.restart(),
            stop: () => gameApplication.stop(),
            getStatus: () => gameApplication.getStatus()
        };
        
        console.log('🎮 CLEAN TETRIS INITIALIZATION: Complete! Game ready to play.');
        console.log('🎮 Press SPACE to start playing!');
        
        return gameApplication;
        
    } catch (error) {
        console.error('❌ CLEAN TETRIS INITIALIZATION: Failed:', error);
        
        // Show user-friendly error
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
            position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
            background: #ff4444; color: white; padding: 20px; border-radius: 10px;
            font-family: Arial, sans-serif; text-align: center; z-index: 9999;
        `;
        errorDiv.innerHTML = `
            <h2>🚫 Game Initialization Failed</h2>
            <p>The game could not start due to a technical error.</p>
            <p><small>${error.message}</small></p>
            <button onclick="location.reload()" style="margin-top: 10px; padding: 5px 15px;">Reload Page</button>
        `;
        document.body.appendChild(errorDiv);
        
        throw error;
    }
}

// 🐟 ES6 Module Export for Clean Architecture
export default TetrisBootstrap;
export { initializeTetrisGame };

// 🐟 NO AUTO-INITIALIZE: Only manual bootstrap from tetris.html