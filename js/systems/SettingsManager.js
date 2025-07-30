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
            // REMOVED: InputSystem dependency - using lazy loading instead to avoid circular dependency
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
        
        // CRITICAL FIX: Key capture state management
        this.isCapturingKey = false;
        this.currentCaptureButton = null;

        // Gaming performance
        this.transitionDuration = 200; // Gaming standard: 200ms transitions
        this.debounceTimer = null;
        this.debounceDelay = 150; // Prevent setting spam

        // System references (only UI-related dependencies)
        this.uiFacade = null;
        this.configManager = null;
        this.storageSystem = null;
        this.uiUpdateCoordinator = null;
        this.inputSystem = null; // CRITICAL FIX: Add InputSystem reference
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
                theme: { type: 'string', default: 'classic', options: ['classic', 'dark', 'neon', 'retro', 'ice'], validate: this.validateOptions },
                animations: { type: 'boolean', default: true, validate: this.validateBoolean },
                particleEffects: { type: 'boolean', default: true, validate: this.validateBoolean },
                screenShake: { type: 'boolean', default: true, validate: this.validateBoolean },
                fpsDisplay: { type: 'boolean', default: false, validate: this.validateBoolean }
            },
            audio: {
                masterVolume: { type: 'number', default: 70, min: 0, max: 100, validate: this.validateRange },
                musicVolume: { type: 'number', default: 50, min: 0, max: 100, validate: this.validateRange },
                sfxVolume: { type: 'number', default: 80, min: 0, max: 100, validate: this.validateRange },
                audioTheme: { type: 'string', default: 'classic', options: ['classic', 'modern', 'retro'], validate: this.validateOptions }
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
            // REMOVED: InputSystem dependency - using lazy loading instead

            // Get EventSystem for Clean Architecture communication
            this.eventSystem = this.systemFactory.eventSystem;

            // Initialize DOM elements
            this.initializeDOMElements();

            // Load settings from storage
            await this.loadSettings();

            // Setup event listeners (UI only)
            this.setupEventListeners();
            
            // Setup Settings Event Listeners for UI Panel Updates
            this.setupSettingsEventListeners();
            
            // Setup Settings UI integration (Frontend)
            this.setupSettingsUIListeners();

            // Apply initial settings
            this.applySettings(this.currentSettings);
            
            // Load settings into UI
            this.loadAllSettingsIntoUI();
            
            // DEFENSIVE: Clear any stuck capture states from previous sessions
            this.clearStuckCaptureStates();
            
            // Initialize next pieces panel based on current setting
            const currentNextPieces = this.currentSettings.gameplay?.nextPieces || 3;
            this.updateNextPiecesPanel(currentNextPieces);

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
     * Setup Settings Event Listeners for UI Panel Updates
     */
    setupSettingsEventListeners() {
        if (!this.eventSystem) return;
        
        // Listen for next pieces count changes to update panel size
        this.eventSystem.on('SETTING_CHANGED', (data) => {
            if (data.category === 'gameplay' && data.setting === 'nextPieces') {
                this.updateNextPiecesPanel(data.value);
            }
            // REMOVED: Control UI updates now handled by InputSystem centrally
        });
        
        // Listen for theme changes from external sources (like theme button)
        this.eventSystem.on('THEME_CHANGE', (data) => {
            if (data?.theme) {
                this.updateThemeDropdownSelection(data.theme);
                // Update internal settings to stay in sync
                if (!this.currentSettings.graphics) {
                    this.currentSettings.graphics = {};
                }
                this.currentSettings.graphics.theme = data.theme;
            }
        });
        
        // Listen for controls reset completion for UI feedback
        this.eventSystem.on('CONTROLS_RESET_COMPLETE', (data) => {
            if (this.notificationManager) {
                this.notificationManager.showStatus('Controls reset to defaults', 'success');
            }
        });
    }

    /**
     * Update Next Pieces Panel based on count setting
     * GAMING UX: Dynamic panel sizing for optimal space utilization
     */
    updateNextPiecesPanel(count) {
        try {
            const nextSection = document.querySelector('.next-section');
            const nextPiecesContainer = document.querySelector('.next-pieces');
            
            if (!nextSection || !nextPiecesContainer) {
                this.warn('Next pieces panel elements not found');
                return;
            }
            
            // Get all next piece canvas elements
            const nextCanvases = [
                document.getElementById('next-1'),
                document.getElementById('next-2'), 
                document.getElementById('next-3')
            ];
            
            // Update visibility and panel styling based on count
            switch (count) {
                case 0:
                    // Show empty placeholder panel
                    nextCanvases.forEach(canvas => {
                        if (canvas) canvas.style.display = 'none';
                    });
                    this.updatePanelSize(nextSection, 'empty');
                    break;
                    
                case 1:
                    // Show only first canvas
                    nextCanvases[0] && (nextCanvases[0].style.display = 'block');
                    nextCanvases[1] && (nextCanvases[1].style.display = 'none');
                    nextCanvases[2] && (nextCanvases[2].style.display = 'none');
                    this.updatePanelSize(nextSection, 'single');
                    break;
                    
                case 2:
                    // Show first two canvases
                    nextCanvases[0] && (nextCanvases[0].style.display = 'block');
                    nextCanvases[1] && (nextCanvases[1].style.display = 'block');  
                    nextCanvases[2] && (nextCanvases[2].style.display = 'none');
                    this.updatePanelSize(nextSection, 'double');
                    break;
                    
                case 3:
                default:
                    // Show all three canvases (default)
                    nextCanvases.forEach(canvas => {
                        if (canvas) canvas.style.display = 'block';
                    });
                    this.updatePanelSize(nextSection, 'triple');
                    break;
            }
            
            this.log(`Next pieces panel updated for ${count} pieces`);
            
        } catch (error) {
            this.error('Failed to update next pieces panel:', error);
        }
    }
    
    /**
     * Update panel size based on content
     * GAMING UX: CSS custom properties for consistent theming
     */
    updatePanelSize(panelElement, sizeMode) {
        if (!panelElement) return;
        
        // Remove existing size classes
        panelElement.classList.remove('next-empty', 'next-single', 'next-double', 'next-triple');
        
        // Add appropriate size class
        panelElement.classList.add(`next-${sizeMode}`);
        
        // Update panel height dynamically using CSS variables
        const sizeMap = {
            'empty': '120px',   // Minimal height for "No Preview" message
            'single': '180px',  // Height for one canvas + proper spacing
            'double': '240px',  // Height for two canvases + proper spacing 
            'triple': '300px'   // Height for three canvases + proper spacing (default)
        };
        
        const newHeight = sizeMap[sizeMode] || sizeMap.triple;
        panelElement.style.setProperty('--dynamic-panel-height', newHeight);
    }

    /**
     * LAYER 2: Update Board Control Panel Display 
     * GAMING UX: Live control hints that sync with user settings
     */
    updateBoardControlDisplay(action, keyCode) {
        try {
            // Map actions to control display elements
            const controlMapping = {
                'moveLeft': 'control-move',
                'moveRight': 'control-move', 
                'softDrop': 'control-soft-drop',
                'hardDrop': 'control-hard-drop',
                'rotateClockwise': 'control-rotate',
                'rotateCounterClockwise': 'control-rotate-ccw',
                'hold': 'control-hold',
                'pause': null // Pause key not displayed in controls panel
            };
            
            const controlElementId = controlMapping[action];
            if (!controlElementId) {
                return; // Action not displayed in board controls
            }
            
            const controlElement = document.getElementById(controlElementId);
            if (!controlElement) {
                this.warn(`Control display element not found: ${controlElementId}`);
                return;
            }
            
            // Special handling for move controls (Left + Right combined)
            if (action === 'moveLeft' || action === 'moveRight') {
                this.updateMoveControlDisplay();
            } else {
                // Single key display
                const keyDisplay = this.formatKeyForDisplay(keyCode);
                controlElement.textContent = keyDisplay;
            }
            
            // Visual feedback for successful update
            controlElement.classList.add('updated');
            setTimeout(() => {
                controlElement.classList.remove('updated');
            }, 1000);
            
            this.log(`Board control display updated: ${action} -> ${keyCode}`);
            
        } catch (error) {
            this.error('Failed to update board control display:', error);
        }
    }
    
    /**
     * Update combined move control display (Left + Right arrows)
     * GAMING UX: Shows both keys in compact format
     */
    updateMoveControlDisplay() {
        try {
            // LAZY LOADING: Get InputSystem when needed
            const inputSystem = this.getInputSystem();
            if (!inputSystem) {
                this.warn('InputSystem not available for move control display update');
                return;
            }
            
            const leftKey = inputSystem.getKeyBindingForAction('moveLeft');
            const rightKey = inputSystem.getKeyBindingForAction('moveRight');
            
            const controlElement = document.getElementById('control-move');
            if (!controlElement) return;
            
            const leftDisplay = this.formatKeyForDisplay(leftKey);
            const rightDisplay = this.formatKeyForDisplay(rightKey);
            
            // GAMING UX: Compact display for move keys
            controlElement.textContent = `${leftDisplay} ${rightDisplay}`;
            
        } catch (error) {
            this.error('Failed to update move control display:', error);
        }
    }

    /**
     * LAYER 2: Initialize Board Control Display on startup
     * GAMING UX: Sync control hints with current key bindings
     */
    initializeBoardControlDisplay() {
        try {
            const inputSystem = this.getInputSystem();
            if (!inputSystem) {
                this.warn('InputSystem not available for board control display');
                return;
            }
            
            // Initialize all control displays
            const controlActions = [
                'softDrop', 'hardDrop', 'rotateClockwise', 'rotateCounterClockwise', 'hold'
            ];
            
            controlActions.forEach(action => {
                const keyCode = inputSystem.getKeyBindingForAction(action);
                if (keyCode) {
                    this.updateBoardControlDisplay(action, keyCode);
                }
            });
            
            // Special handling for move controls (combined display)
            this.updateMoveControlDisplay();
            
            this.log('Board control display initialized');
            
        } catch (error) {
            this.error('Failed to initialize board control display:', error);
        }
    }

    /**
     * DEFENSIVE: Validate button state before key capture
     * GAMING UX: Prevent race conditions and invalid states
     */
    validateButtonForCapture(button, action) {
        if (!button) {
            this.error('Button element is null for action:', action);
            return false;
        }
        
        if (button.disabled && !button.classList.contains('capturing')) {
            this.warn('Button is disabled and not in capturing state:', action);
            return false;
        }
        
        if (!button.dataset.action) {
            this.error('Button missing data-action attribute:', button);
            return false;
        }
        
        if (button.dataset.action !== action) {
            this.error('Button action mismatch:', button.dataset.action, 'vs', action);
            return false;
        }
        
        return true;
    }
    
    /**
     * DEFENSIVE: Clear any stuck capture states on startup/error recovery
     * GAMING UX: Prevent permanent "Press key..." states
     */
    clearStuckCaptureStates() {
        try {
            const keyBindButtons = document.querySelectorAll('.key-bind');
            let clearedCount = 0;
            
            keyBindButtons.forEach(button => {
                if (button.classList.contains('capturing')) {
                    const originalText = button.getAttribute('data-original-key') || 'Unknown';
                    this.cancelKeyCapture(button, originalText);
                    clearedCount++;
                    this.warn(`Cleared stuck capture state for button:`, button.dataset.action);
                }
            });
            
            // Reset global state
            this.isCapturingKey = false;
            this.currentCaptureButton = null;
            
            if (clearedCount > 0) {
                this.log(`Cleared ${clearedCount} stuck capture states`);
            }
            
        } catch (error) {
            this.error('Failed to clear stuck capture states:', error);
        }
    }

    /**
     * Setup Settings UI Event Listeners - Frontend Integration
     */
    setupSettingsUIListeners() {
        try {
            // Controls Tab: Key binding interface
            this.setupControlsTabListeners();
            
            // Gameplay Tab: Checkboxes and radio buttons
            this.setupGameplayTabListeners();
            
            // Graphics Tab: Theme selector and toggles
            this.setupGraphicsTabListeners();
            
            // Audio Tab: Volume controls and theme selector
            this.setupAudioTabListeners();
            
            this.log('Settings UI listeners initialized');
        } catch (error) {
            this.error('Failed to setup settings UI listeners:', error);
        }
    }

    /**
     * Controls Tab: Key Binding Interface
     */
    setupControlsTabListeners() {
        // DEFENSIVE: Clear any stuck capture states from previous sessions
        this.clearStuckCaptureStates();
        
        // Get all key binding buttons
        const keyBindButtons = document.querySelectorAll('.key-bind');
        
        keyBindButtons.forEach(button => {
            const action = button.dataset.action;
            if (!action) {
                this.warn('Key bind button missing data-action attribute:', button);
                return;
            }
            
            // Click to start key capture with validation
            button.addEventListener('click', (e) => {
                e.preventDefault();
                
                // GAMING UX: Cancel capture if clicking same button again (accidental click protection)
                if (this.isCapturingKey && this.currentCaptureButton === button) {
                    const originalText = button.getAttribute('data-original-key') || 'Unknown';
                    this.cancelKeyCapture(button, originalText);
                    this.log(`Key capture cancelled by clicking same button: ${action}`);
                    return;
                }
                
                // DEFENSIVE: Validate button state before starting capture
                if (!this.validateButtonForCapture(button, action)) {
                    this.error('Button validation failed, aborting key capture');
                    return;
                }
                
                this.startKeyCapture(button, action);
            });
        });
        
        // Reset to defaults button (if exists)
        const resetButton = document.getElementById('reset-controls');
        if (resetButton) {
            resetButton.addEventListener('click', () => {
                this.resetControlsToDefaults();
            });
        }
        
        this.log(`Controls tab listeners setup for ${keyBindButtons.length} buttons`);
    }

    /**
     * Start key capture mode for control binding
     */
    startKeyCapture(button, action) {
        // GAMING UX: If another button is capturing, cancel it first (switch to new button)
        if (this.isCapturingKey && this.currentCaptureButton !== button) {
            const oldButton = this.currentCaptureButton;
            const oldOriginalText = oldButton.getAttribute('data-original-key') || 'Unknown';
            this.cancelKeyCapture(oldButton, oldOriginalText);
            this.log('Cancelled previous key capture to start new one');
        }
        
        // CRITICAL FIX: Prevent multiple simultaneous captures (should not happen now)
        if (this.isCapturingKey) {
            this.warn('Key capture still active after cleanup, aborting');
            return;
        }
        
        // CRITICAL FIX: Validate button has data-original-key (should be set by loadControlsSettings)
        const originalText = button.getAttribute('data-original-key');
        if (!originalText) {
            this.error('Button missing data-original-key attribute:', button);
            // Emergency fallback: use current text but warn
            const fallbackText = button.textContent;
            button.setAttribute('data-original-key', fallbackText);
        }
        
        // Set global capture state
        this.isCapturingKey = true;
        this.currentCaptureButton = button;
        
        // Visual feedback: capturing mode (keep clickable for cancel feature)
        button.textContent = 'Press key...';
        button.classList.add('capturing');
        // DON'T disable: button.disabled = true; // Removed: must stay clickable for cancel
        
        // Store original text from data attribute (now guaranteed to exist)
        const safeOriginalText = button.getAttribute('data-original-key');
        
        // Key capture handler
        const captureHandler = (event) => {
            event.preventDefault();
            event.stopPropagation();
            
            const keyCode = event.code;
            
            // Cancel on Escape
            if (keyCode === 'Escape') {
                this.cancelKeyCapture(button, safeOriginalText);
                document.removeEventListener('keydown', captureHandler, true);
                return;
            }
            
            // Validate key and check for conflicts
            this.processKeyCaptureResult(button, action, keyCode, safeOriginalText);
            document.removeEventListener('keydown', captureHandler, true);
        };
        
        // Capture next keydown (using capture phase for priority)
        document.addEventListener('keydown', captureHandler, true);
        
        // Auto-cancel after 10 seconds
        setTimeout(() => {
            if (button.classList.contains('capturing')) {
                this.cancelKeyCapture(button, safeOriginalText);
                document.removeEventListener('keydown', captureHandler, true);
            }
        }, 10000);
        
        this.log(`Key capture started for action: ${action}`);
    }

    /**
     * Process captured key and update binding
     */
    async processKeyCaptureResult(button, action, keyCode, originalText) {
        try {
            // Check for conflicts using InputSystem API
            const inputSystem = this.getInputSystem();
            if (!inputSystem) {
                throw new Error('InputSystem not available');
            }
            
            const validation = inputSystem.validateKeyBinding(keyCode, action);
            
            if (!validation.valid) {
                // Show conflict error
                this.showKeyConflictError(button, keyCode, validation.conflict, originalText);
                return;
            }
            
            // Update setting through SettingsManager
            const success = await this.handleSettingChange('controls', action, keyCode);
            
            if (success) {
                // CRITICAL FIX: Reset capture state after successful binding
                this.isCapturingKey = false;
                this.currentCaptureButton = null;
                
                // Update UI with new key
                const keyDisplay = this.formatKeyForDisplay(keyCode);
                button.textContent = keyDisplay;
                button.setAttribute('data-original-key', keyDisplay);
                button.classList.remove('capturing');
                button.classList.add('updated');
                button.disabled = false;
                
                // Brief success animation
                setTimeout(() => {
                    button.classList.remove('updated');
                }, 1000);
                
                this.log(`Key binding updated: ${action} -> ${keyCode}`);
            } else {
                throw new Error('Failed to save key binding');
            }
            
        } catch (error) {
            this.error('Key capture failed:', error);
            this.cancelKeyCapture(button, originalText);
        }
    }

    /**
     * Cancel key capture and restore original state
     */
    cancelKeyCapture(button, originalText) {
        // CRITICAL FIX: Clear capture state
        this.isCapturingKey = false;
        this.currentCaptureButton = null;
        
        // Reset button state
        button.textContent = originalText;
        button.classList.remove('capturing');
        button.disabled = false;
        
        this.log('Key capture cancelled');
    }

    /**
     * Show key conflict error with user-friendly message
     */
    showKeyConflictError(button, keyCode, conflictCommand, originalText) {
        // CRITICAL FIX: Reset capture state when showing conflict error
        this.isCapturingKey = false;
        this.currentCaptureButton = null;
        
        const keyDisplay = this.formatKeyForDisplay(keyCode);
        button.textContent = `${keyDisplay} conflicts!`;
        button.classList.remove('capturing');
        button.classList.add('error');
        
        // Show error temporarily then restore original
        setTimeout(() => {
            button.textContent = originalText;
            button.classList.remove('error');
            button.disabled = false;
        }, 2000);
        
        // Optional: Show notification about conflict
        if (this.notificationManager) {
            this.notificationManager.showError(`Key ${keyDisplay} is already assigned to ${conflictCommand}`);
        }
    }

    /**
     * Format key code for user-friendly display
     */
    formatKeyForDisplay(keyCode) {
        const keyMap = {
            'Space': 'Space',
            'ArrowLeft': '←',
            'ArrowRight': '→', 
            'ArrowUp': '↑',
            'ArrowDown': '↓',
            'KeyA': 'A',
            'KeyB': 'B',
            'KeyC': 'C',
            'KeyD': 'D',
            'KeyE': 'E',
            'KeyF': 'F',
            'KeyG': 'G',
            'KeyH': 'H',
            'KeyI': 'I',
            'KeyJ': 'J',
            'KeyK': 'K',
            'KeyL': 'L',
            'KeyM': 'M',
            'KeyN': 'N',
            'KeyO': 'O',
            'KeyP': 'P',
            'KeyQ': 'Q',
            'KeyR': 'R',
            'KeyS': 'S',
            'KeyT': 'T',
            'KeyU': 'U',
            'KeyV': 'V',
            'KeyW': 'W',
            'KeyX': 'X',
            'KeyY': 'Y',
            'KeyZ': 'Z',
            'Escape': 'ESC',
            'Enter': 'Enter',
            'ShiftLeft': 'L-Shift',
            'ShiftRight': 'R-Shift'
        };
        
        return keyMap[keyCode] || keyCode.replace('Key', '').replace('Digit', '');
    }

    /**
     * Reset all controls to defaults
     */
    async resetControlsToDefaults() {
        try {
            const inputSystem = this.getInputSystem();
            if (!inputSystem) {
                throw new Error('InputSystem not available');
            }
            
            const success = await inputSystem.resetToDefaults();
            
            if (success) {
                // Refresh all key binding buttons
                this.loadControlsSettings();
                
                if (this.notificationManager) {
                    this.notificationManager.showStatus('Controls reset to defaults', 'success');
                }
            } else {
                throw new Error('Failed to reset controls');
            }
            
        } catch (error) {
            this.error('Failed to reset controls:', error);
            if (this.notificationManager) {
                this.notificationManager.showError('Failed to reset controls');
            }
        }
    }

    /**
     * Load current control settings into UI
     */
    loadControlsSettings() {
        try {
            const inputSystem = this.getInputSystem();
            if (!inputSystem) return;
            
            // Update all key binding buttons with current settings
            const keyBindButtons = document.querySelectorAll('.key-bind');
            keyBindButtons.forEach(button => {
                const action = button.dataset.action;
                if (!action) return;
                
                const currentKey = inputSystem.getKeyBindingForAction(action);
                if (currentKey) {
                    const keyDisplay = this.formatKeyForDisplay(currentKey);
                    button.textContent = keyDisplay;
                    button.setAttribute('data-original-key', keyDisplay);
                }
            });
            
        } catch (error) {
            this.error('Failed to load controls settings:', error);
        }
    }

    /**
     * Gameplay Tab: Checkboxes and Radio Buttons
     */
    setupGameplayTabListeners() {
        try {
            // Ghost Piece (shadowPiece setting)
            const ghostPieceCheckbox = document.getElementById('ghost-piece');
            if (ghostPieceCheckbox) {
                ghostPieceCheckbox.addEventListener('change', (e) => {
                    this.handleSettingChange('gameplay', 'shadowPiece', e.target.checked);
                });
            }
            
            // Hold Enabled
            const holdEnabledCheckbox = document.getElementById('hold-enabled');
            if (holdEnabledCheckbox) {
                holdEnabledCheckbox.addEventListener('change', (e) => {
                    this.handleSettingChange('gameplay', 'holdEnabled', e.target.checked);
                });
            }
            
            // Next Pieces (radio buttons)
            const nextPiecesRadios = document.querySelectorAll('input[name="next-pieces"]');
            nextPiecesRadios.forEach(radio => {
                radio.addEventListener('change', (e) => {
                    if (e.target.checked) {
                        const count = parseInt(e.target.value);
                        this.handleSettingChange('gameplay', 'nextPieces', count);
                    }
                });
            });
            
            // Lock Delay (slider with 50ms steps + live display)
            const lockDelayInput = document.getElementById('lock-delay');
            const lockDelayDisplay = document.querySelector('.range-value');
            
            if (lockDelayInput) {
                // GAMING UX: Real-time value display on input (not just change)
                const updateLockDelayDisplay = (value) => {
                    // GAMING STANDARD: 50ms step quantization for consistent timing
                    const quantizedValue = Math.round(value / 50) * 50;
                    const clampedValue = Math.max(100, Math.min(1000, quantizedValue));
                    
                    // Update visual display immediately
                    if (lockDelayDisplay) {
                        lockDelayDisplay.textContent = `${clampedValue}ms`;
                    }
                    
                    // Update slider to quantized value
                    if (lockDelayInput.value != clampedValue) {
                        lockDelayInput.value = clampedValue;
                    }
                    
                    return clampedValue;
                };
                
                // Real-time display update during dragging
                lockDelayInput.addEventListener('input', (e) => {
                    updateLockDelayDisplay(parseInt(e.target.value));
                });
                
                // Final value commit on release/change
                lockDelayInput.addEventListener('change', (e) => {
                    const finalValue = updateLockDelayDisplay(parseInt(e.target.value));
                    this.handleSettingChange('gameplay', 'lockDelay', finalValue);
                });
            }
            
        } catch (error) {
            this.error('Failed to setup gameplay tab listeners:', error);
        }
    }

    /**
     * Graphics Tab: Theme Selector and Toggles
     */
    setupGraphicsTabListeners() {
        try {
            // Theme Selector
            const themeSelect = document.getElementById('theme-select');
            if (themeSelect) {
                themeSelect.addEventListener('change', (e) => {
                    this.handleSettingChange('graphics', 'theme', e.target.value);
                });
            }
            
            // Particle Effects
            const particleEffectsCheckbox = document.getElementById('particle-effects');
            if (particleEffectsCheckbox) {
                particleEffectsCheckbox.addEventListener('change', (e) => {
                    this.handleSettingChange('graphics', 'particleEffects', e.target.checked);
                });
            }
            
            // Screen Shake
            const screenShakeCheckbox = document.getElementById('screen-shake');
            if (screenShakeCheckbox) {
                screenShakeCheckbox.addEventListener('change', (e) => {
                    this.handleSettingChange('graphics', 'screenShake', e.target.checked);
                });
            }
            
            // Animations
            const animationsCheckbox = document.getElementById('animations');
            if (animationsCheckbox) {
                animationsCheckbox.addEventListener('change', (e) => {
                    this.handleSettingChange('graphics', 'animations', e.target.checked);
                });
            }
            
            // FPS Display
            const fpsDisplayCheckbox = document.getElementById('fps-display');
            if (fpsDisplayCheckbox) {
                fpsDisplayCheckbox.addEventListener('change', (e) => {
                    this.handleSettingChange('graphics', 'fpsDisplay', e.target.checked);
                });
            }
            
        } catch (error) {
            this.error('Failed to setup graphics tab listeners:', error);
        }
    }

    /**
     * Setup audio tab event listeners
     */
    setupAudioTabListeners() {
        try {
            // Master Volume
            const masterVolumeSlider = document.getElementById('master-volume');
            if (masterVolumeSlider) {
                masterVolumeSlider.addEventListener('input', (e) => {
                    const value = parseInt(e.target.value);
                    this.handleSettingChange('audio', 'masterVolume', value);
                    
                    // Update display value
                    const rangeValue = e.target.nextElementSibling;
                    if (rangeValue && rangeValue.classList.contains('range-value')) {
                        rangeValue.textContent = `${value}%`;
                    }
                });
            }
            
            // Music Volume
            const musicVolumeSlider = document.getElementById('music-volume');
            if (musicVolumeSlider) {
                musicVolumeSlider.addEventListener('input', (e) => {
                    const value = parseInt(e.target.value);
                    this.handleSettingChange('audio', 'musicVolume', value);
                    
                    // Update display value
                    const rangeValue = e.target.nextElementSibling;
                    if (rangeValue && rangeValue.classList.contains('range-value')) {
                        rangeValue.textContent = `${value}%`;
                    }
                });
            }
            
            // SFX Volume
            const sfxVolumeSlider = document.getElementById('sfx-volume');
            if (sfxVolumeSlider) {
                sfxVolumeSlider.addEventListener('input', (e) => {
                    const value = parseInt(e.target.value);
                    this.handleSettingChange('audio', 'sfxVolume', value);
                    
                    // Update display value
                    const rangeValue = e.target.nextElementSibling;
                    if (rangeValue && rangeValue.classList.contains('range-value')) {
                        rangeValue.textContent = `${value}%`;
                    }
                });
            }
            
            // Audio Theme
            const audioThemeSelect = document.getElementById('audio-theme');
            if (audioThemeSelect) {
                audioThemeSelect.addEventListener('change', (e) => {
                    this.handleSettingChange('audio', 'audioTheme', e.target.value);
                });
            }
            
        } catch (error) {
            this.error('Failed to setup audio tab listeners:', error);
        }
    }

    /**
     * Load current settings into all UI tabs
     */
    loadAllSettingsIntoUI() {
        try {
            // Load controls settings
            this.loadControlsSettings();
            
            // LAYER 2: Initialize board control display
            this.initializeBoardControlDisplay();
            
            // Load gameplay settings
            this.loadGameplaySettings();
            
            // Load graphics settings  
            this.loadGraphicsSettings();
            
            // Load audio settings
            this.loadAudioSettings();
            
            this.log('All settings loaded into UI');
        } catch (error) {
            this.error('Failed to load settings into UI:', error);
        }
    }

    /**
     * Load gameplay settings into UI
     */
    loadGameplaySettings() {
        try {
            const gameplaySettings = this.currentSettings.gameplay || {};
            
            // Ghost Piece
            const ghostPieceCheckbox = document.getElementById('ghost-piece');
            if (ghostPieceCheckbox) {
                ghostPieceCheckbox.checked = gameplaySettings.shadowPiece !== false;
            }
            
            // Hold Enabled
            const holdEnabledCheckbox = document.getElementById('hold-enabled');
            if (holdEnabledCheckbox) {
                holdEnabledCheckbox.checked = gameplaySettings.holdEnabled !== false;
            }
            
            // Next Pieces
            const nextPiecesCount = gameplaySettings.nextPieces || 3;
            const nextPiecesRadio = document.querySelector(`input[name="next-pieces"][value="${nextPiecesCount}"]`);
            if (nextPiecesRadio) {
                nextPiecesRadio.checked = true;
            }
            
            // Lock Delay - GAMING UX: 50ms quantized + display sync
            const lockDelayInput = document.getElementById('lock-delay');
            const lockDelayDisplay = document.querySelector('.range-value');
            
            if (lockDelayInput) {
                const lockDelayValue = gameplaySettings.lockDelay || 500;
                // Apply 50ms quantization for consistency  
                const quantizedValue = Math.round(lockDelayValue / 50) * 50;
                const clampedValue = Math.max(100, Math.min(1000, quantizedValue));
                
                lockDelayInput.value = clampedValue;
                
                // Update display to match
                if (lockDelayDisplay) {
                    lockDelayDisplay.textContent = `${clampedValue}ms`;
                }
            }
            
        } catch (error) {
            this.error('Failed to load gameplay settings:', error);
        }
    }

    /**
     * Load graphics settings into UI
     */
    loadGraphicsSettings() {
        try {
            const graphicsSettings = this.currentSettings.graphics || {};
            
            // Theme
            const themeSelect = document.getElementById('theme-select');
            if (themeSelect) {
                themeSelect.value = graphicsSettings.theme || 'classic';
            }
            
            // Particle Effects
            const particleEffectsCheckbox = document.getElementById('particle-effects');
            if (particleEffectsCheckbox) {
                particleEffectsCheckbox.checked = graphicsSettings.particleEffects !== false;
            }
            
            // Screen Shake
            const screenShakeCheckbox = document.getElementById('screen-shake');
            if (screenShakeCheckbox) {
                screenShakeCheckbox.checked = graphicsSettings.screenShake !== false;
            }
            
            // Animations
            const animationsCheckbox = document.getElementById('animations');
            if (animationsCheckbox) {
                animationsCheckbox.checked = graphicsSettings.animations !== false;
            }
            
            // FPS Display
            const fpsDisplayCheckbox = document.getElementById('fps-display');
            if (fpsDisplayCheckbox) {
                fpsDisplayCheckbox.checked = graphicsSettings.fpsDisplay === true;
            }
            
        } catch (error) {
            this.error('Failed to load graphics settings:', error);
        }
    }

    /**
     * Load audio settings into UI elements
     */
    loadAudioSettings() {
        try {
            const audioSettings = this.currentSettings.audio || {};
            
            // Master Volume
            const masterVolumeSlider = document.getElementById('master-volume');
            if (masterVolumeSlider) {
                const value = audioSettings.masterVolume || 70;
                masterVolumeSlider.value = value;
                
                // Update display value
                const rangeValue = masterVolumeSlider.nextElementSibling;
                if (rangeValue && rangeValue.classList.contains('range-value')) {
                    rangeValue.textContent = `${value}%`;
                }
            }
            
            // Music Volume
            const musicVolumeSlider = document.getElementById('music-volume');
            if (musicVolumeSlider) {
                const value = audioSettings.musicVolume || 50;
                musicVolumeSlider.value = value;
                
                // Update display value
                const rangeValue = musicVolumeSlider.nextElementSibling;
                if (rangeValue && rangeValue.classList.contains('range-value')) {
                    rangeValue.textContent = `${value}%`;
                }
            }
            
            // SFX Volume
            const sfxVolumeSlider = document.getElementById('sfx-volume');
            if (sfxVolumeSlider) {
                const value = audioSettings.sfxVolume || 80;
                sfxVolumeSlider.value = value;
                
                // Update display value
                const rangeValue = sfxVolumeSlider.nextElementSibling;
                if (rangeValue && rangeValue.classList.contains('range-value')) {
                    rangeValue.textContent = `${value}%`;
                }
            }
            
            // Audio Theme
            const audioThemeSelect = document.getElementById('audio-theme');
            if (audioThemeSelect) {
                audioThemeSelect.value = audioSettings.audioTheme || 'classic';
            }
            
        } catch (error) {
            this.error('Failed to load audio settings:', error);
        }
    }

    /**
     * Update theme dropdown selection when theme changes externally (e.g., via theme button)
     */
    updateThemeDropdownSelection(themeName) {
        try {
            const themeSelect = document.getElementById('theme-select');
            if (themeSelect && themeSelect.value !== themeName) {
                themeSelect.value = themeName;
                this.log(`Theme dropdown updated to reflect external theme change: ${themeName}`);
            }
        } catch (error) {
            this.error('Failed to update theme dropdown selection:', error);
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

    /**
     * LAZY LOADING: Get InputSystem when needed to avoid circular dependency
     * This prevents the dependency issues during system initialization
     */
    async getInputSystemAsync() {
        if (!this.inputSystem) {
            try {
                this.inputSystem = await this.systemFactory.getSystem('InputSystem');
            } catch (error) {
                this.warn('Failed to lazy load InputSystem:', error);
                return null;
            }
        }
        return this.inputSystem;
    }

    /**
     * SYNCHRONOUS LAZY LOADING: Get InputSystem from cache (assumes it's already loaded)
     * This is safe to use after initialization since InputSystem is loaded early
     */
    getInputSystem() {
        // Check if we already have the cached reference
        if (this.inputSystem) {
            return this.inputSystem;
        }

        // Try to get from systemFactory's instance cache (synchronous lookup)
        if (this.systemFactory && this.systemFactory.systemInstances.has('InputSystem')) {
            this.inputSystem = this.systemFactory.systemInstances.get('InputSystem');
            return this.inputSystem;
        }

        this.warn('InputSystem not available in cache - may need async loading');
        return null;
    }
}