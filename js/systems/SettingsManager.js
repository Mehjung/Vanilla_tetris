// ABOUTME: Settings modal system with gaming industry standards
// ABOUTME: Handles modal state, tab navigation, pause logic, and settings persistence

import IGameSystem from '../interfaces/IGameSystem.js';

export default class SettingsManager extends IGameSystem {
    constructor() {
        super('SettingsManager', [
            'UIFacade', 
            'ConfigManager', 
            'StorageSystem', 
            'UIUpdateCoordinator'
        ]);

        // Modal state management with proper state tracking
        this.modalState = SettingsManager.MODAL_STATES.CLOSED;
        this.isModalOpen = false;
        this.activeTab = 'gameplay';
        this.wasGamePaused = false;
        this.previousGameState = null;

        // DOM element references (lazy-loaded)
        this.modalElement = null;
        this.backdropElement = null;
        this.tabElements = new Map();

        // Settings schema with validation
        this.settingsSchema = this.createSettingsSchema();
        this.currentSettings = {};
        this.pendingChanges = new Map();

        // Gaming performance
        this.transitionDuration = 200; // Gaming standard: 200ms transitions
        this.debounceTimer = null;
        this.debounceDelay = 150; // Prevent setting spam

        // System references (set during initialization)
        this.uiFacade = null;
        this.configManager = null;
        this.storageSystem = null;
        this.uiUpdateCoordinator = null;
        this.gameOrchestrator = null;
        this.gameManager = null;
        this.inputSystem = null;
        this.eventSystem = null;
    }
    /**
     * Settings modal state enumeration
     * CLOSED: Modal not visible
     * OPENING: Modal transitioning to visible 
     * OPEN: Modal fully visible and interactive
     * CLOSING: Modal transitioning to hidden
     */
    static MODAL_STATES = {
        CLOSED: 'closed',
        OPENING: 'opening', 
        OPEN: 'open',
        CLOSING: 'closing'
    };

    /**
     * Create settings schema with validation rules
     */
    createSettingsSchema() {
        return {
            controls: {
                moveLeft: { type: 'key', default: 'ArrowLeft', validate: this.validateKey },
                moveRight: { type: 'key', default: 'ArrowRight', validate: this.validateKey },
                softDrop: { type: 'key', default: 'ArrowDown', validate: this.validateKey },
                hardDrop: { type: 'key', default: 'KeyW', validate: this.validateKey },
                rotateClockwise: { type: 'key', default: 'ArrowUp', validate: this.validateKey },
                rotateCounterClockwise: { type: 'key', default: 'KeyS', validate: this.validateKey },
                hold: { type: 'key', default: 'KeyC', validate: this.validateKey },
                pause: { type: 'key', default: 'KeyP', validate: this.validateKey }
            },
            gameplay: {
                nextPieces: { type: 'number', default: 3, min: 0, max: 3, validate: this.validateRange },
                holdEnabled: { type: 'boolean', default: true, validate: this.validateBoolean },
                shadowPiece: { type: 'boolean', default: true, validate: this.validateBoolean },
                lockDelay: { type: 'number', default: 500, min: 100, max: 1000, validate: this.validateRange }
            },
            graphics: {
                theme: { type: 'string', default: 'classic', options: ['classic', 'dark', 'neon', 'ice'], validate: this.validateOptions },
                animations: { type: 'boolean', default: true, validate: this.validateBoolean },
                particleEffects: { type: 'boolean', default: true, validate: this.validateBoolean },
                screenShake: { type: 'boolean', default: true, validate: this.validateBoolean },
                fpsDisplay: { type: 'boolean', default: false, validate: this.validateBoolean }
            }
        };
    }

    /**
     * Initialize SettingsManager with system dependencies
     */
    async onInitialize() {
        try {
            // Get required dependencies
            this.uiFacade = this.getDependency('UIFacade');
            this.configManager = this.getDependency('ConfigManager');
            this.storageSystem = this.getDependency('StorageSystem');
            this.uiUpdateCoordinator = this.getDependency('UIUpdateCoordinator');

            // Get optional dependencies through SystemFactory
            this.gameOrchestrator = await this.getOptionalSystem('GameOrchestrator');
            this.gameManager = await this.getOptionalSystem('GameManager');
            this.inputSystem = await this.getOptionalSystem('InputSystem');
            this.eventSystem = this.systemFactory.eventSystem;

            // Initialize DOM elements
            this.initializeDOMElements();

            // Load settings from storage
            await this.loadSettings();

            // Setup event listeners
            this.setupEventListeners();

            // Apply initial settings
            this.applySettings(this.currentSettings);

            this.log('SettingsManager initialized successfully');
        } catch (error) {
            this.error('Failed to initialize SettingsManager:', error);
            throw error;
        }
    }

    /**
     * Initialize DOM element references
     */
    initializeDOMElements() {
        try {
            // Get modal elements
            this.modalElement = document.getElementById('settings-panel');
            if (!this.modalElement) {
                throw new Error('Settings panel element not found');
            }

            // Get backdrop (modal background)
            this.backdropElement = this.modalElement;

            // Get tab elements
            const tabButtons = document.querySelectorAll('.settings-tab');
            tabButtons.forEach(tab => {
                const tabName = tab.dataset.tab;
                if (tabName) {
                    this.tabElements.set(tabName, {
                        button: tab,
                        section: document.getElementById(`${tabName}-settings`)
                    });
                }
            });

            // Validate all required elements exist
            this.validateDOMElements();
        } catch (error) {
            this.error('Failed to initialize DOM elements:', error);
            throw error;
        }
    }

    /**
     * Validate required DOM elements exist
     */
    validateDOMElements() {
        const requiredElements = [
            { element: this.modalElement, name: 'settings-panel' },
            { element: document.getElementById('settings-btn'), name: 'settings-btn' },
            { element: document.getElementById('close-settings'), name: 'close-settings' }
        ];

        for (const { element, name } of requiredElements) {
            if (!element) {
                throw new Error(`Required DOM element not found: ${name}`);
            }
        }
    }

    /**
     * Setup event listeners for settings interaction
     */
    setupEventListeners() {
        try {
            // Settings button listeners
            const settingsBtn = document.getElementById('settings-btn');
            const pauseSettingsBtn = document.getElementById('settings-pause-btn');
            const closeBtn = document.getElementById('close-settings');

            if (settingsBtn) {
                settingsBtn.addEventListener('click', () => this.openModal());
            }
            if (pauseSettingsBtn) {
                pauseSettingsBtn.addEventListener('click', () => this.openModal());
            }
            if (closeBtn) {
                closeBtn.addEventListener('click', () => this.closeModal());
            }

            // Tab navigation listeners
            this.tabElements.forEach((tabData, tabName) => {
                if (tabData.button) {
                    tabData.button.addEventListener('click', () => this.switchTab(tabName));
                }
            });

            // NOTE: Settings commands are handled by GameOrchestrator (Clean Architecture)
            // GameOrchestrator listens to INPUT_COMMAND and calls our public methods
            // This maintains proper separation of concerns and command pattern consistency

            // REMOVED: Backdrop click listener - only X button and ESC should close modal
            // Clean implementation: Modal stays open until explicit close action

        } catch (error) {
            this.error('Failed to setup event listeners:', error);
            throw error;
        }
    }

    /**
     * Public API: Toggle settings modal (called by GameOrchestrator)
     */
    async toggle() {
        if (this.isModalOpen) {
            await this.close();
        } else {
            await this.open();
        }
    }

    /**
     * Public API: Open settings modal (called by GameOrchestrator)
     */
    async open() {
        await this.openModal();
    }

    /**
     * Public API: Close settings modal (called by GameOrchestrator)
     */
    async close() {
        await this.closeModal();
    }

    /**
     * Open settings modal with smart pause logic
     */
    async openModal() {
        if (this.modalState !== SettingsManager.MODAL_STATES.CLOSED) return;

        try {
            // Set modal state to opening
            this.modalState = SettingsManager.MODAL_STATES.OPENING;

            // Capture current game state for smart resume
            this.captureGameState();

            // Auto-pause game if it's running
            await this.pauseGameForSettings();

            // Show modal with animation
            this.showModalWithAnimation();

            // Update modal state to open after animation
            setTimeout(() => {
                this.modalState = SettingsManager.MODAL_STATES.OPEN;
                this.isModalOpen = true;
            }, this.transitionDuration);

            // Focus management for accessibility
            this.setModalFocus();

            // Update UI through coordinator
            this.scheduleUIUpdate('modal-opened');

            this.log('Settings modal opened as centralized overlay');
        } catch (error) {
            this.modalState = SettingsManager.MODAL_STATES.CLOSED;
            this.error('Failed to open settings modal:', error);
        }
    }

    /**
     * Close settings modal with smart resume logic
     */
    async closeModal() {
        if (this.modalState !== SettingsManager.MODAL_STATES.OPEN) return;

        try {
            // Set modal state to closing
            this.modalState = SettingsManager.MODAL_STATES.CLOSING;

            // Hide modal with animation
            this.hideModalWithAnimation();

            // Smart resume game based on previous state
            await this.resumeGameFromSettings();

            // Update modal state to closed after animation
            setTimeout(() => {
                this.modalState = SettingsManager.MODAL_STATES.CLOSED;
                this.isModalOpen = false;
            }, this.transitionDuration);

            // Restore focus to game
            this.restoreGameFocus();

            // Update UI through coordinator
            this.scheduleUIUpdate('modal-closed');

            this.log('Settings modal closed from centralized overlay');
        } catch (error) {
            this.modalState = SettingsManager.MODAL_STATES.OPEN;
            this.error('Failed to close settings modal:', error);
        }
    }

    /**
     * Capture current game state for smart resume
     */
    captureGameState() {
        if (this.gameManager) {
            // Capture detailed game state for smart pause/resume logic
            const currentState = this.gameManager.getState();
            this.wasGamePaused = (currentState === 'paused');
            this.previousGameState = {
                status: currentState,
                isPaused: this.wasGamePaused,
                timestamp: Date.now()
            };
            this.log('Game state captured for smart pause/resume:', this.previousGameState);
        } else {
            this.warn('GameManager not available for state capture');
            this.wasGamePaused = false;
            this.previousGameState = null;
        }
    }

    /**
     * Pause game when opening settings (if not already paused)
     */
    async pauseGameForSettings() {
        if (!this.gameOrchestrator || !this.gameManager) {
            this.warn('GameOrchestrator or GameManager not available for pause');
            return;
        }

        try {
            const currentState = this.gameManager.getState();
            
            // Smart pause logic: Only pause if game is actively playing
            if (!this.wasGamePaused && currentState === 'playing') {
                await this.gameOrchestrator.executeCommand('PAUSE_GAME');
                this.log('Game auto-paused for settings (was playing)');
            } else {
                this.log(`Game not paused for settings (state: ${currentState}, was already paused: ${this.wasGamePaused})`);
            }
        } catch (error) {
            this.error('Failed to pause game for settings:', error);
        }
    }

    /**
     * Resume game when closing settings (smart resume logic)
     */
    async resumeGameFromSettings() {
        if (!this.gameOrchestrator || !this.gameManager) {
            this.warn('GameOrchestrator or GameManager not available for resume');
            return;
        }

        try {
            const currentState = this.gameManager.getState();
            
            // Smart resume logic: Only resume if we paused it AND it's currently paused
            if (!this.wasGamePaused && currentState === 'paused') {
                await this.gameOrchestrator.executeCommand('RESUME_GAME');
                this.log('Game auto-resumed from settings (was playing before)');
            } else if (this.wasGamePaused && currentState === 'paused') {
                this.log('Game remains paused (was already paused before settings)');
            } else {
                this.log(`Game state preserved (current: ${currentState}, was paused: ${this.wasGamePaused})`);
            }
        } catch (error) {
            this.error('Failed to resume game from settings:', error);
        }
    }

    /**
     * Show modal with smooth animation
     */
    showModalWithAnimation() {
        // Centralized overlay: Show modal covering the game board
        this.modalElement.style.display = 'flex';
        this.modalElement.style.position = 'fixed';
        this.modalElement.style.top = '0';
        this.modalElement.style.left = '0';
        this.modalElement.style.width = '100vw';
        this.modalElement.style.height = '100vh';
        this.modalElement.style.zIndex = '9999'; // Ensure modal is above everything
        
        // Force reflow for smooth animation
        this.modalElement.offsetHeight;
        
        // Add visible class for CSS transition (gaming standard: 200ms)
        this.modalElement.classList.add('modal-visible');
        
        this.log('Settings modal displayed as centralized overlay');
    }

    /**
     * Hide modal with smooth animation
     */
    hideModalWithAnimation() {
        this.modalElement.classList.remove('modal-visible');
        
        // Hide after animation completes
        setTimeout(() => {
            if (!this.isModalOpen) {
                this.modalElement.style.display = 'none';
            }
        }, this.transitionDuration);
    }

    /**
     * Switch to different settings tab
     */
    switchTab(tabName) {
        if (!this.tabElements.has(tabName)) {
            this.warn(`Unknown tab: ${tabName}`);
            return;
        }

        try {
            // Update active tab state
            this.activeTab = tabName;

            // Update tab button appearances
            this.tabElements.forEach((tabData, name) => {
                if (tabData.button) {
                    tabData.button.classList.toggle('active', name === tabName);
                }
                if (tabData.section) {
                    tabData.section.classList.toggle('active', name === tabName);
                }
            });

            // Update UI through coordinator
            this.scheduleUIUpdate('tab-switched', { activeTab: tabName });

            this.log(`Switched to tab: ${tabName}`);
        } catch (error) {
            this.error('Failed to switch tab:', error);
        }
    }

    /**
     * Load settings from storage with fallback to defaults
     */
    async loadSettings() {
        try {
            const storedSettings = await this.storageSystem.getItem('gameSettings') || {};
            this.currentSettings = this.mergeWithDefaults(storedSettings);
            this.log('Settings loaded:', this.currentSettings);
        } catch (error) {
            this.warn('Failed to load settings, using defaults:', error);
            this.currentSettings = this.getDefaultSettings();
        }
    }

    /**
     * Get default settings from schema
     */
    getDefaultSettings() {
        const defaults = {};
        Object.keys(this.settingsSchema).forEach(category => {
            defaults[category] = {};
            Object.keys(this.settingsSchema[category]).forEach(setting => {
                defaults[category][setting] = this.settingsSchema[category][setting].default;
            });
        });
        return defaults;
    }

    /**
     * Merge stored settings with defaults
     */
    mergeWithDefaults(storedSettings) {
        const defaults = this.getDefaultSettings();
        const merged = JSON.parse(JSON.stringify(defaults));

        Object.keys(storedSettings).forEach(category => {
            if (merged[category]) {
                Object.keys(storedSettings[category]).forEach(setting => {
                    if (merged[category].hasOwnProperty(setting)) {
                        merged[category][setting] = storedSettings[category][setting];
                    }
                });
            }
        });

        return merged;
    }

    /**
     * Apply settings to game systems
     */
    applySettings(settings) {
        // Apply settings to respective systems
        // This will be expanded in later phases
        this.log('Settings applied:', settings);
    }

    /**
     * Schedule UI update through coordinator
     */
    scheduleUIUpdate(action, data = {}) {
        if (this.uiUpdateCoordinator) {
            this.uiUpdateCoordinator.scheduleUIUpdate('SettingsManager', {
                action,
                isModalOpen: this.isModalOpen,
                activeTab: this.activeTab,
                ...data
            }, 'normal');
        }
    }

    /**
     * Set focus to modal for accessibility
     */
    setModalFocus() {
        const activeTabButton = this.tabElements.get(this.activeTab)?.button;
        if (activeTabButton) {
            activeTabButton.focus();
        }
    }

    /**
     * Restore focus to game area
     */
    restoreGameFocus() {
        const gameCanvas = document.getElementById('game-canvas');
        if (gameCanvas) {
            gameCanvas.focus();
        }
    }

    // Validation methods
    validateKey(value) {
        return typeof value === 'string' && value.length > 0;
    }

    validateBoolean(value) {
        return typeof value === 'boolean';
    }

    validateRange(value, schema) {
        return typeof value === 'number' && 
               value >= schema.min && 
               value <= schema.max;
    }

    validateOptions(value, schema) {
        return schema.options.includes(value);
    }

    /**
     * Logging helpers
     */
    log(...args) {
        console.log(`[SettingsManager]`, ...args);
    }

    warn(...args) {
        console.warn(`[SettingsManager]`, ...args);
    }

    error(...args) {
        console.error(`[SettingsManager]`, ...args);
    }

    /**
     * Cleanup on system destroy
     */
    async onDestroy() {
        // Clear any pending timers
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
        }

        // Close modal if open
        if (this.isModalOpen) {
            await this.closeModal();
        }

        // Clear references
        this.modalElement = null;
        this.backdropElement = null;
        this.tabElements.clear();

        this.log('SettingsManager destroyed');
    }
}