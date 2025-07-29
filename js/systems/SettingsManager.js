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

        // System references (only UI-related dependencies)
        this.uiFacade = null;
        this.configManager = null;
        this.storageSystem = null;
        this.uiUpdateCoordinator = null;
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
                pause: { type: 'key', default: 'KeyP', validate: this.validateKey } // DESIGN CHANGE: Space is system key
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
            // Get required UI dependencies only (Clean Architecture)
            this.uiFacade = this.getDependency('UIFacade');
            this.configManager = this.getDependency('ConfigManager');
            this.storageSystem = this.getDependency('StorageSystem');
            this.uiUpdateCoordinator = this.getDependency('UIUpdateCoordinator');

            // Get EventSystem for Clean Architecture communication
            this.eventSystem = this.systemFactory.eventSystem;

            // Initialize DOM elements
            this.initializeDOMElements();

            // Load settings from storage
            await this.loadSettings();

            // Setup event listeners (UI only)
            this.setupEventListeners();

            // Apply initial settings
            this.applySettings(this.currentSettings);

            this.log('SettingsManager initialized successfully (Pure UI Component)');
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
            // Settings button listeners - EMIT EVENTS (Clean Architecture)
            const settingsBtn = document.getElementById('settings-btn');
            const pauseSettingsBtn = document.getElementById('settings-pause-btn');
            const closeBtn = document.getElementById('close-settings');

            if (settingsBtn) {
                settingsBtn.addEventListener('click', () => {
                    // Clean Architecture: Emit event → GameOrchestrator handles
                    this.eventSystem?.emit('SETTINGS_BUTTON_CLICKED', { source: 'header-button' });
                });
            }
            if (pauseSettingsBtn) {
                pauseSettingsBtn.addEventListener('click', () => {
                    // Clean Architecture: Emit event → GameOrchestrator handles  
                    this.eventSystem?.emit('SETTINGS_BUTTON_CLICKED', { source: 'pause-button' });
                });
            }
            if (closeBtn) {
                closeBtn.addEventListener('click', () => {
                    // Clean Architecture: Emit event → GameOrchestrator handles
                    this.eventSystem?.emit('SETTINGS_CLOSE_REQUESTED', { source: 'close-button' });
                });
            }

            // Tab navigation listeners (Pure UI - OK to handle directly)
            this.tabElements.forEach((tabData, tabName) => {
                if (tabData.button) {
                    tabData.button.addEventListener('click', () => this.switchTab(tabName));
                }
            });

            // NOTE: All settings commands now routed through GameOrchestrator (Clean Architecture)
            // GameOrchestrator validates game state and calls SettingsManager methods appropriately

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

            // Show modal with animation (Pure UI responsibility)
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
            this.isModalOpen = false; // Reset on error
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

            // Hide modal with animation (Pure UI responsibility)
            this.hideModalWithAnimation();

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
            this.isModalOpen = true; // Reset on error
            this.error('Failed to close settings modal:', error);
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
            // Use StorageSystem's loadSettings method (correct API)
            const storedSettings = await this.storageSystem.loadSettings() || {};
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
     * Apply settings to game systems via event-driven architecture
     */
    applySettings(settings) {
        // Emit setting changed events for each category
        Object.keys(settings).forEach(category => {
            const categorySettings = settings[category];
            Object.keys(categorySettings).forEach(setting => {
                this.emitSettingChanged(category, setting, categorySettings[setting]);
            });
        });
        
        this.log('Settings applied via event-driven architecture:', settings);
    }

    /**
     * Emit SETTING_CHANGED event for clean architecture integration
     * This allows each system to handle its own settings without coupling
     */
    emitSettingChanged(category, setting, value) {
        if (!this.eventSystem) {
            this.warn('EventSystem not available for setting change:', category, setting);
            return;
        }

        const eventData = {
            category,
            setting, 
            value,
            timestamp: Date.now(),
            source: 'SettingsManager'
        };

        this.eventSystem.emit('SETTING_CHANGED', eventData);
        this.log(`Setting changed event emitted: ${category}.${setting} = ${value}`);
    }

    /**
     * Handle individual setting changes (called by UI interactions)
     */
    async handleSettingChange(category, setting, value) {
        try {
            // Validate setting change
            if (!this.validateSettingChange(category, setting, value)) {
                this.warn('Invalid setting change rejected:', category, setting, value);
                return false;
            }

            // Update current settings
            if (!this.currentSettings[category]) {
                this.currentSettings[category] = {};
            }
            this.currentSettings[category][setting] = value;

            // Emit event to target systems
            this.emitSettingChanged(category, setting, value);

            // Save to storage (immediate persistence - gaming standard)
            await this.saveSettingToStorage(category, setting, value);

            this.log(`Setting updated: ${category}.${setting} = ${value}`);
            return true;

        } catch (error) {
            this.error('Failed to handle setting change:', error);
            return false;
        }
    }

    /**
     * Validate setting change against schema
     */
    validateSettingChange(category, setting, value) {
        const schema = this.settingsSchema[category]?.[setting];
        if (!schema) {
            this.warn('Unknown setting:', category, setting);
            return false;
        }

        // Use existing validation methods
        return schema.validate ? schema.validate(value, schema) : true;
    }

    /**
     * Save individual setting to storage (immediate persistence)
     */
    async saveSettingToStorage(category, setting, value) {
        try {
            // Get current settings from storage
            const currentStorageSettings = await this.storageSystem.loadSettings() || {};
            
            // Update specific setting
            if (!currentStorageSettings[category]) {
                currentStorageSettings[category] = {};
            }
            currentStorageSettings[category][setting] = value;

            // Save immediately (gaming standard)
            await this.storageSystem.saveSettings(currentStorageSettings);
            this.log(`Setting persisted: ${category}.${setting}`);

        } catch (error) {
            this.error('Failed to persist setting:', error);
        }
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