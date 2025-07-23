/**
 * TETRIS DELUXE - Settings Panel Management
 * Handles the advanced settings interface
 */

import eventSystem, { GAME_EVENTS } from '../core/eventSystem.js';
import gameState from '../core/gameState.js';
import storage from '../utils/storage.js';
import themeManager from '../graphics/themes.js';
import inputConfig from '../input/inputConfig.js';

class SettingsPanel {
    constructor() {
        this.isOpen = false;
        this.currentTab = 'gameplay';
        this.elements = {};
        this.isInitialized = false;
        
        this.tabs = ['gameplay', 'controls', 'graphics', 'audio', 'about'];
        this.keyListening = false;
        this.listeningForKey = null;
        
        this.initializeEventListeners();
    }

    /**
     * Initialize event system listeners
     */
    initializeEventListeners() {
        eventSystem.on(GAME_EVENTS.SETTINGS_OPEN, (event) => {
            this.open();
        });
        // REMOVED: Event listener that caused infinite loop
        // SETTINGS_CLOSE events should be handled by TetrisGame, not SettingsPanel
        // eventSystem.on(GAME_EVENTS.SETTINGS_CLOSE, ...)
    }

    /**
     * Initialize settings panel
     */
    initialize() {
        if (this.isInitialized) return;

        try {
            this.findElements();
            this.setupEventListeners();
            this.loadSettings();
            this.setupTabs();
            this.setupRangeSliders();
            this.setupControlMapping();
            
            this.isInitialized = true;
            } catch (error) {
            console.error('Failed to initialize settings panel:', error);
        }
    }

    /**
     * Find and cache DOM elements
     */
    findElements() {
        this.elements = {
            panel: document.getElementById('settings-panel'),
            closeBtn: document.getElementById('close-settings'),
            tabs: document.querySelectorAll('.settings-tab'),
            sections: document.querySelectorAll('.settings-section'),
            
            // Gameplay settings
            ghostPiece: document.getElementById('ghost-piece'),
            holdEnabled: document.getElementById('hold-enabled'),
            nextPiecesGroup: document.getElementById('next-pieces-group'),
            lockDelay: document.getElementById('lock-delay'),
            
            // Graphics settings
            themeSelect: document.getElementById('theme-select'),
            particleEffects: document.getElementById('particle-effects'),
            screenShake: document.getElementById('screen-shake'),
            animations: document.getElementById('animations'),
            fpsDisplay: document.getElementById('fps-display'),
            
            // Audio settings
            masterVolume: document.getElementById('master-volume'),
            musicVolume: document.getElementById('music-volume'),
            sfxVolume: document.getElementById('sfx-volume'),
            audioTheme: document.getElementById('audio-theme'),
            
            // Controls
            keyBinds: document.querySelectorAll('.key-bind'),
            resetControls: document.getElementById('reset-controls')
        };
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Close button
        if (this.elements.closeBtn) {
            this.elements.closeBtn.addEventListener('click', () => this.close());
        }

        // Close on overlay click (but not on content click)
        if (this.elements.panel) {
            this.elements.panel.addEventListener('click', (event) => {
                // Only close if clicking directly on the overlay background
                // Check if the clicked element is the panel itself, not a child
                if (event.target === this.elements.panel && !event.target.closest('.settings-content')) {
                    this.close();
                }
            });
        }

        // Tab switching
        this.elements.tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                this.switchTab(tab.dataset.tab);
            });
        });

        // Gameplay settings
        if (this.elements.ghostPiece) {
            this.elements.ghostPiece.addEventListener('change', (e) => {
                // DEBUG: Log to see if this event handler is called
                console.log('👻 Settings Panel: Ghost piece checkbox changed to:', e.target.checked);
                
                // Emit event instead of direct setting update
                eventSystem.emit(GAME_EVENTS.GHOST_PIECE_TOGGLE, {
                    enabled: e.target.checked
                });
            });
        }

        if (this.elements.holdEnabled) {
            this.elements.holdEnabled.addEventListener('change', (e) => {
                console.log('🤲 Settings Panel: Hold piece checkbox changed to:', e.target.checked);
                
                // Emit event instead of direct setting update
                eventSystem.emit(GAME_EVENTS.HOLD_PIECE_TOGGLE, {
                    enabled: e.target.checked
                });
            });
        }

        // Next pieces radio buttons
        if (this.elements.nextPiecesGroup) {
            const radioButtons = this.elements.nextPiecesGroup.querySelectorAll('input[type="radio"]');
            radioButtons.forEach(radio => {
                radio.addEventListener('change', (e) => {
                    if (e.target.checked) {
                        const count = parseInt(e.target.value);
                        console.log('🎯 Next pieces count changed to:', count);
                        
                        // Emit event with debounced notification
                        eventSystem.emit(GAME_EVENTS.NEXT_PIECES_CHANGE, {
                            count: count
                        });
                    }
                });
            });
        }

        if (this.elements.lockDelay) {
            this.elements.lockDelay.addEventListener('input', (e) => {
                console.log('⏱️ Lock delay slider changed to:', e.target.value);
                
                // Emit event instead of direct setting update
                eventSystem.emit(GAME_EVENTS.LOCK_DELAY_CHANGE, {
                    lockDelay: parseInt(e.target.value)
                });
            });
        }

        // Graphics settings
        if (this.elements.themeSelect) {
            this.elements.themeSelect.addEventListener('change', (e) => {
                themeManager.setTheme(e.target.value);
            });
        }

        if (this.elements.particleEffects) {
            this.elements.particleEffects.addEventListener('change', (e) => {
                this.updateSetting('particleEffects', e.target.checked);
            });
        }

        if (this.elements.screenShake) {
            this.elements.screenShake.addEventListener('change', (e) => {
                this.updateSetting('screenShake', e.target.checked);
            });
        }

        if (this.elements.animations) {
            this.elements.animations.addEventListener('change', (e) => {
                this.updateSetting('animations', e.target.checked);
            });
        }

        if (this.elements.fpsDisplay) {
            this.elements.fpsDisplay.addEventListener('change', (e) => {
                this.updateSetting('showFPS', e.target.checked);
            });
        }

        // Audio settings
        if (this.elements.masterVolume) {
            this.elements.masterVolume.addEventListener('input', (e) => {
                this.updateSetting('masterVolume', parseFloat(e.target.value) / 100);
            });
        }

        if (this.elements.musicVolume) {
            this.elements.musicVolume.addEventListener('input', (e) => {
                this.updateSetting('musicVolume', parseFloat(e.target.value) / 100);
            });
        }

        if (this.elements.sfxVolume) {
            this.elements.sfxVolume.addEventListener('input', (e) => {
                this.updateSetting('sfxVolume', parseFloat(e.target.value) / 100);
            });
        }

        // Key mapping
        this.elements.keyBinds.forEach(button => {
            button.addEventListener('click', () => {
                this.startListeningForKey(button);
            });
        });

        if (this.elements.resetControls) {
            this.elements.resetControls.addEventListener('click', () => {
                this.resetControls();
            });
        }

        // Keyboard listener for key mapping
        document.addEventListener('keydown', (e) => {
            if (this.keyListening) {
                e.preventDefault();
                this.setKeyBinding(e.code);
            }
        });

        // ESC handling is now managed by main game controller
        // Removed conflicting event listener to prevent Settings toggle issues
    }

    /**
     * Load settings from storage and update UI
     */
    loadSettings() {
        // BYPASS STORAGE - Load from GameState instead
        console.log('👻 Settings Panel: Loading from GameState instead of storage');
        console.trace('🔍 STACK TRACE: Who called loadSettings()?');
        
        const settings = gameState.getProperty('settings') || {
            ghostPiece: true,
            holdEnabled: true,
            nextPiecesCount: 3,
            lockDelay: 500,
            theme: 'classic',
            particleEffects: true,
            screenShake: true,
            animations: true,
            showFPS: false,
            masterVolume: 70,
            musicVolume: 50,
            sfxVolume: 80,
            controls: {
                moveLeft: 'ArrowLeft',
                moveRight: 'ArrowRight',
                softDrop: 'ArrowDown',
                hardDrop: 'KeyW',
                rotateCW: 'ArrowUp',
                rotateCCW: 'KeyS',
                hold: 'KeyC',
                pause: 'Space'
            }
        };
        
        console.log('👻 Settings Panel: Loaded ghostPiece =', settings.ghostPiece);
        
        // Gameplay settings
        if (this.elements.ghostPiece) {
            this.elements.ghostPiece.checked = settings.ghostPiece;
        }
        if (this.elements.holdEnabled) {
            this.elements.holdEnabled.checked = settings.holdEnabled;
        }
        // Next pieces radio buttons
        if (this.elements.nextPiecesGroup) {
            const radioButtons = this.elements.nextPiecesGroup.querySelectorAll('input[type="radio"]');
            radioButtons.forEach(radio => {
                radio.checked = (parseInt(radio.value) === settings.nextPiecesCount);
            });
        }
        if (this.elements.lockDelay) {
            this.elements.lockDelay.value = settings.lockDelay;
        }

        // Graphics settings
        if (this.elements.themeSelect) {
            this.elements.themeSelect.value = settings.theme;
        }
        if (this.elements.particleEffects) {
            this.elements.particleEffects.checked = settings.particleEffects;
        }
        if (this.elements.screenShake) {
            this.elements.screenShake.checked = settings.screenShake;
        }
        if (this.elements.animations) {
            this.elements.animations.checked = settings.animations;
        }
        if (this.elements.fpsDisplay) {
            this.elements.fpsDisplay.checked = settings.showFPS;
        }

        // Audio settings
        if (this.elements.masterVolume) {
            this.elements.masterVolume.value = Math.round(settings.masterVolume * 100);
        }
        if (this.elements.musicVolume) {
            this.elements.musicVolume.value = Math.round(settings.musicVolume * 100);
        }
        if (this.elements.sfxVolume) {
            this.elements.sfxVolume.value = Math.round(settings.sfxVolume * 100);
        }

        // Load control bindings
        this.loadControlBindings(settings.controls);
        
        // Update range slider displays
        this.updateRangeDisplays();
    }

    /**
     * Setup tab switching functionality
     */
    setupTabs() {
        this.switchTab(this.currentTab);
    }

    /**
     * Switch to a specific tab
     */
    switchTab(tabName) {
        if (!this.tabs.includes(tabName)) {
            console.warn(`Invalid tab: ${tabName}`);
            return;
        }

        this.currentTab = tabName;

        // Update tab buttons
        this.elements.tabs.forEach(tab => {
            if (tab.dataset.tab === tabName) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });

        // Update sections
        this.elements.sections.forEach(section => {
            if (section.id === `${tabName}-settings`) {
                section.classList.add('active');
            } else {
                section.classList.remove('active');
            }
        });
    }

    /**
     * Setup range slider displays
     */
    setupRangeSliders() {
        const ranges = ['lock-delay', 'master-volume', 'music-volume', 'sfx-volume'];
        
        ranges.forEach(rangeId => {
            const range = document.getElementById(rangeId);
            if (range) {
                range.addEventListener('input', () => {
                    this.updateRangeDisplay(range);
                });
                this.updateRangeDisplay(range);
            }
        });
    }

    /**
     * Update range slider display
     */
    updateRangeDisplay(rangeElement) {
        const valueDisplay = rangeElement.parentElement.querySelector('.range-value');
        if (valueDisplay) {
            const value = rangeElement.value;
            if (rangeElement.id.includes('volume')) {
                valueDisplay.textContent = `${value}%`;
            } else if (rangeElement.id === 'lock-delay') {
                valueDisplay.textContent = `${value}ms`;
            } else {
                valueDisplay.textContent = value;
            }
        }
    }

    /**
     * Update all range displays
     */
    updateRangeDisplays() {
        const ranges = document.querySelectorAll('input[type="range"]');
        ranges.forEach(range => this.updateRangeDisplay(range));
    }

    /**
     * Setup control mapping functionality
     */
    setupControlMapping() {
        this.loadControlBindings();
    }

    /**
     * Load control bindings into UI
     */
    loadControlBindings(controls = null) {
        let settings;
        
        if (controls) {
            settings = controls;
        } else {
            // GAME BEST PRACTICE: Load from InputConfig (Single Source of Truth)
            settings = inputConfig.getMappings();
            console.log('🎮 Settings: Loaded from InputConfig (Single Source of Truth):', settings);
        }
        
        // Map HTML data-action to actual control names
        const actionMapping = {
            'moveLeft': 'moveLeft',
            'moveRight': 'moveRight', 
            'softDrop': 'softDrop',
            'hardDrop': 'hardDrop',
            'rotateClockwise': 'rotateClockwise',
            'rotateCounterClockwise': 'rotateCounterClockwise',
            'hold': 'hold',
            'pause': 'pause'
        };
        
        console.log('🔧 UI Update: keyBinds elements found:', this.elements.keyBinds.length);
        console.log('🔧 UI Update: settings to apply:', settings);
        
        this.elements.keyBinds.forEach(button => {
            const dataAction = button.dataset.action;
            const realAction = actionMapping[dataAction] || dataAction;
            const keyCode = settings[realAction];
            const formattedKey = this.formatKeyName(keyCode);
            
            console.log(`🔧 UI Update: ${dataAction} -> ${realAction} -> ${keyCode} -> ${formattedKey}`);
            
            if (keyCode) {
                button.textContent = formattedKey;
                console.log(`🔧 UI Updated: Button "${dataAction}" set to "${formattedKey}"`);
            } else {
                console.log(`🔧 UI Skipped: No keyCode for ${realAction}`);
            }
        });
    }

    /**
     * Start listening for a key press
     */
    startListeningForKey(button) {
        if (this.keyListening) return;

        this.keyListening = true;
        this.listeningForKey = button;
        
        button.classList.add('listening');
        button.textContent = 'Press key...';
        
        // Auto-cancel after 5 seconds
        setTimeout(() => {
            if (this.keyListening && this.listeningForKey === button) {
                this.cancelKeyListening();
            }
        }, 5000);
    }

    /**
     * Set key binding
     */
    setKeyBinding(keyCode) {
        if (!this.keyListening || !this.listeningForKey) return;

        // Block Escape key from being bound - it's reserved for closing settings
        if (keyCode === 'Escape') {
            this.cancelKeyListening();
            return;
        }

        const button = this.listeningForKey;
        const dataAction = button.dataset.action;
        
        // Map HTML data-action to actual control names
        const actionMapping = {
            'moveLeft': 'moveLeft',
            'moveRight': 'moveRight', 
            'softDrop': 'softDrop',
            'hardDrop': 'hardDrop',
            'rotateClockwise': 'rotateClockwise',
            'rotateCounterClockwise': 'rotateCounterClockwise',
            'hold': 'hold',
            'pause': 'pause'
        };
        
        const realAction = actionMapping[dataAction] || dataAction;
        
        // Update button display
        button.textContent = this.formatKeyName(keyCode);
        button.classList.remove('listening');
        
        // GAME BEST PRACTICE: Update InputConfig (Single Source of Truth)
        inputConfig.updateMapping(realAction, keyCode).then(() => {
            console.log('🎮 Settings: Successfully updated InputConfig mapping');
        }).catch(error => {
            console.error('🎮 Settings: Failed to update InputConfig:', error);
        });
        
        // Note: InputConfig.updateMapping() automatically handles:
        // 1. Updating the mapping
        // 2. Saving to storage  
        // 3. Emitting INPUT_BIND_CHANGE event
        // This follows game development best practices for centralized config management
    }
    
    /**
     * Get current control mappings (GAME BEST PRACTICE: Single Source of Truth)
     */
    getCurrentControls() {
        // Always load from InputConfig (Single Source of Truth)
        return inputConfig.getMappings();
    }
    
    /**
     * Cancel control mapping (this belongs to cancelControlMapping method)
     */
    finishControlMapping() {
        this.keyListening = false;
        this.listeningForKey = null;
    }

    /**
     * Cancel key listening
     */
    cancelKeyListening() {
        if (this.listeningForKey) {
            this.listeningForKey.classList.remove('listening');
            
            // Restore original text
            const dataAction = this.listeningForKey.dataset.action;
            const actionMapping = {
                'moveLeft': 'moveLeft',
                'moveRight': 'moveRight', 
                'softDrop': 'softDrop',
                'hardDrop': 'hardDrop',
                'rotateClockwise': 'rotateClockwise',
                'rotateCounterClockwise': 'rotateCounterClockwise',
                'hold': 'hold',
                'pause': 'pause'
            };
            const realAction = actionMapping[dataAction] || dataAction;
            const controls = this.getCurrentControls();
            this.listeningForKey.textContent = this.formatKeyName(controls[realAction]);
        }
        
        this.keyListening = false;
        this.listeningForKey = null;
    }

    /**
     * Format key name for display
     */
    formatKeyName(keyCode) {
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
     * Reset controls to default
     */
    resetControls() {
        const defaultControls = {
            moveLeft: 'ArrowLeft',
            moveRight: 'ArrowRight',
            softDrop: 'ArrowDown',
            hardDrop: 'KeyW',
            rotateClockwise: 'ArrowUp',
            rotateCounterClockwise: 'KeyS',
            hold: 'KeyC',
            pause: 'Space'
        };
        
        // GAME BEST PRACTICE: Reset InputConfig to defaults
        inputConfig.resetToDefaults().then(() => {
            console.log('🎮 Settings: Successfully reset InputConfig to defaults');
            
            // Update UI with new defaults
            this.loadControlBindings();
        }).catch(error => {
            console.error('🎮 Settings: Failed to reset InputConfig:', error);
        });
        
        // Note: InputConfig.resetToDefaults() automatically handles:
        // 1. Resetting mappings to defaults
        // 2. Saving to storage
        // 3. Emitting INPUT_BIND_CHANGE event
        
        // Show notification
        eventSystem.emit(GAME_EVENTS.NOTIFICATION, {
            title: 'Controls Reset',
            message: 'Controls have been reset to default',
            type: 'success'
        });
    }

    /**
     * Update a setting
     */
    updateSetting(key, value) {
        const settings = storage.loadSettings();
        settings[key] = value;
        storage.saveSettings(settings);
        
        gameState.updateSettings({ [key]: value });
        
        // Update range displays if needed
        this.updateRangeDisplays();
    }

    /**
     * Open settings panel
     */
    open() {
        if (!this.isInitialized) {
            this.initialize();
        }
        
        // CRITICAL: Load current settings BEFORE opening panel
        this.loadSettings();
        
        // CRITICAL: Also reload control bindings to show current key mappings
        console.log('🔧 Reloading control bindings before opening settings panel');
        this.loadControlBindings();
        
        this.isOpen = true;
        
        if (this.elements.panel) {
            this.elements.panel.style.display = 'flex';
            // Force reflow
            this.elements.panel.offsetHeight;
            this.elements.panel.classList.add('show');
        }
    }

    /**
     * Close settings panel
     */
    close(skipEvent = false) {
        this.isOpen = false;
        
        // Cancel any key listening
        this.cancelKeyListening();
        
        if (this.elements.panel) {
            this.elements.panel.classList.remove('show');
            setTimeout(() => {
                this.elements.panel.style.display = 'none';
            }, 300);
        }
        
        // Only emit event if called directly (e.g., via X button), not via TetrisGame
        if (!skipEvent) {
            eventSystem.emit(GAME_EVENTS.SETTINGS_CLOSE);
        }
    }

    /**
     * Debug settings panel
     */
    debug() {
        console.log('Settings Panel Debug:');
        console.log('Initialized:', this.isInitialized);
        console.log('Open:', this.isOpen);
        console.log('Current Tab:', this.currentTab);
        console.log('Key Listening:', this.keyListening);
    }
}

// Create global settings panel instance
window.settingsPanel = new SettingsPanel();

// Export as default and named export
export default window.settingsPanel;
export { SettingsPanel };

// Make available globally for debugging
if (typeof window !== 'undefined') {
    window.TetrisSettingsPanel = settingsPanel;
}