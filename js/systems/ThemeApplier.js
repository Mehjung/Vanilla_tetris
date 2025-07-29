/**
 * ThemeApplier.js
 * 
 * Phase 4: Theme System
 * - Pure theme logic separation
 * - Color scheme management
 * - Theme switching support
 * - No rendering logic, just color/style data
 */

import IGameSystem from '../interfaces/IGameSystem.js';

class ThemeApplier extends IGameSystem {
    constructor() {
        super('ThemeApplier', []);
        
        // Current theme
        this.currentTheme = 'dark';
        this.themes = {};
        this.customColors = {};
        
        // Theme change listeners
        this.themeChangeListeners = [];
    }

    async onInitialize() {
        // Get EventSystem for settings integration
        this.eventSystem = this.systemFactory?.eventSystem;
        
        this.initializeDefaultThemes();
        this.loadThemeFromStorage();
        
        // Setup settings event listeners (Clean Architecture)
        this.setupSettingsEventListeners();
    }

    /**
     * Setup settings event listeners (Clean Architecture)
     */
    setupSettingsEventListeners() {
        if (!this.eventSystem) return;

        // Listen for graphics settings changes
        this.eventSystem.on('SETTING_CHANGED', (data) => {
            if (data.category === 'graphics') {
                this.handleGraphicsSettingChanged(data);
            }
        });
    }

    /**
     * Handle graphics setting changes (Clean Architecture - Business Logic Owner)
     */
    handleGraphicsSettingChanged(data) {
        try {
            const { setting, value } = data;
            console.log(`[ThemeApplier] Graphics setting changed: ${setting} = ${value}`);
            
            // Validate input data (P2: VALIDATE_ALL)
            if (!setting || typeof setting !== 'string') {
                console.error('[ThemeApplier] Invalid setting name:', setting);
                return;
            }
            
            // Handle specific graphics settings
            switch (setting) {
                case 'theme':
                    if (typeof value === 'string') {
                        this.setTheme(value);
                    }
                    break;
                default:
                    // Other graphics settings handled by other systems
                    console.log(`[ThemeApplier] Graphics setting '${setting}' not handled by ThemeApplier`);
            }
            
        } catch (error) {
            console.error('[ThemeApplier] Error handling graphics setting change:', error);
        }
    }

    async onStart() {
    }

    async onDestroy() {
        this.themeChangeListeners = [];
        this.themes = {};
        this.customColors = {};
    }

    initializeDefaultThemes() {
        this.themes = {
            classic: {
                name: 'Classic',
                description: 'Original Tetris colors',
                colors: {
                    // Piece colors
                    pieces: {
                        'I': '#00f0f0', // Cyan
                        'O': '#f0f000', // Yellow
                        'T': '#a000f0', // Purple
                        'S': '#00f000', // Green
                        'Z': '#f00000', // Red
                        'J': '#0000f0', // Blue
                        'L': '#f0a000'  // Orange
                    },
                    pieceBorders: {
                        'I': '#00d0d0',
                        'O': '#d0d000',
                        'T': '#8000d0',
                        'S': '#00d000',
                        'Z': '#d00000',
                        'J': '#0000d0',
                        'L': '#d08000'
                    },
                    // Board colors
                    board: {
                        background: '#000000',
                        border: '#333333',
                        grid: '#111111'
                    },
                    // Ghost piece
                    ghost: {
                        alpha: 0.3,
                        borderOnly: true
                    },
                    // UI colors
                    ui: {
                        background: '#1a1a1a',
                        text: '#ffffff',
                        border: '#333333'
                    },
                    // Effects - Classic theme colors
                    effects: {
                        lineClear: '#f0f000', // Classic yellow-white
                        tetris: '#ffff00', // Bright yellow for Tetris
                        tSpin: '#a000f0', // Purple like T piece
                        perfectClear: '#00f0f0' // Cyan like I piece
                    }
                }
            },
            
            dark: {
                name: 'Dark Modern',
                description: 'Modern dark theme',
                colors: {
                    pieces: {
                        'I': '#1e90ff', // Dodger Blue
                        'O': '#ffd700', // Gold
                        'T': '#da70d6', // Orchid
                        'S': '#32cd32', // Lime Green
                        'Z': '#ff4500', // Orange Red
                        'J': '#4169e1', // Royal Blue
                        'L': '#ff8c00'  // Dark Orange
                    },
                    pieceBorders: {
                        'I': '#1c7ed6',
                        'O': '#e6c200',
                        'T': '#c355c3',
                        'S': '#2db82d',
                        'Z': '#e63e00',
                        'J': '#3a5fcd',
                        'L': '#e67e00'
                    },
                    board: {
                        background: '#0f0f23',
                        border: '#2a2a3a',
                        grid: '#1a1a2e'
                    },
                    ghost: {
                        alpha: 0.25,
                        borderOnly: true
                    },
                    ui: {
                        background: '#16213e',
                        text: '#e0e6ed',
                        border: '#2a2a3a'
                    },
                    effects: {
                        lineClear: '#4169e1', // Royal Blue for dark theme
                        tetris: '#1e90ff', // Dodger Blue for Tetris
                        tSpin: '#da70d6', // Orchid for T-spin
                        perfectClear: '#32cd32' // Lime Green for perfect clear
                    }
                }
            },

            neon: {
                name: 'Neon',
                description: 'Bright neon colors',
                colors: {
                    pieces: {
                        'I': '#00ffff', // Cyan
                        'O': '#ffff00', // Yellow
                        'T': '#ff00ff', // Magenta
                        'S': '#00ff00', // Green
                        'Z': '#ff0080', // Hot Pink
                        'J': '#0080ff', // Sky Blue
                        'L': '#ff8000'  // Orange
                    },
                    pieceBorders: {
                        'I': '#00e0e0',
                        'O': '#e0e000',
                        'T': '#e000e0',
                        'S': '#00e000',
                        'Z': '#e00070',
                        'J': '#0070e0',
                        'L': '#e07000'
                    },
                    board: {
                        background: '#000000',
                        border: '#333333',
                        grid: '#001a1a'
                    },
                    ghost: {
                        alpha: 0.4,
                        borderOnly: false
                    },
                    ui: {
                        background: '#001122',
                        text: '#00ffff',
                        border: '#004466'
                    },
                    effects: {
                        lineClear: '#00ff00', // Bright neon green
                        tetris: '#ff00ff', // Bright neon magenta  
                        tSpin: '#ff0080', // Hot pink for T-spin
                        perfectClear: '#00ffff' // Neon cyan
                    }
                }
            },

            retro: {
                name: 'Retro',
                description: 'Retro gaming aesthetic',
                colors: {
                    pieces: {
                        'I': '#40e0d0', // Turquoise
                        'O': '#ffa500', // Orange
                        'T': '#ee82ee', // Violet
                        'S': '#adff2f', // Green Yellow
                        'Z': '#ff6347', // Tomato
                        'J': '#87ceeb', // Sky Blue
                        'L': '#daa520'  // Goldenrod
                    },
                    pieceBorders: {
                        'I': '#38c9bb',
                        'O': '#e6940a',
                        'T': '#d66dd6',
                        'S': '#9ce629',
                        'Z': '#e6563f',
                        'J': '#7ab8d3',
                        'L': '#c4951c'
                    },
                    board: {
                        background: '#2e2e2e',
                        border: '#8b4513',
                        grid: '#3a3a3a'
                    },
                    ghost: {
                        alpha: 0.35,
                        borderOnly: true
                    },
                    ui: {
                        background: '#654321',
                        text: '#f5f5dc',
                        border: '#8b4513'
                    },
                    effects: {
                        lineClear: '#ffa500', // Retro orange
                        tetris: '#ffff00', // 80s yellow
                        tSpin: '#ee82ee', // Retro violet
                        perfectClear: '#40e0d0' // Turquoise
                    }
                }
            },

            ice: {
                name: 'Ice',
                description: 'Cool ice theme',
                colors: {
                    pieces: {
                        'I': '#b0e0e6', // Powder Blue
                        'O': '#f0f8ff', // Alice Blue
                        'T': '#e6e6fa', // Lavender
                        'S': '#f0fff0', // Honeydew
                        'Z': '#fff0f5', // Lavender Blush
                        'J': '#e0f6ff', // Light Cyan
                        'L': '#f5f5dc'  // Beige
                    },
                    pieceBorders: {
                        'I': '#9ac9d4',
                        'O': '#d6dfed',
                        'T': '#d0d0e1',
                        'S': '#d6edd6',
                        'Z': '#edd6e3',
                        'J': '#cbdeed',
                        'L': '#dcdcc4'
                    },
                    board: {
                        background: '#f0f8ff',
                        border: '#b0c4de',
                        grid: '#e6eff7'
                    },
                    ghost: {
                        alpha: 0.2,
                        borderOnly: true
                    },
                    ui: {
                        background: '#f8f8ff',
                        text: '#2f4f4f',
                        border: '#b0c4de'
                    },
                    effects: {
                        lineClear: '#87ceeb',
                        tetris: '#4682b4',
                        tSpin: '#9370db',
                        perfectClear: '#00bfff'
                    }
                }
            }
        };
    }

    loadThemeFromStorage() {
        try {
            const stored = localStorage.getItem('tetris_theme');
            if (stored && this.themes[stored]) {
                this.currentTheme = stored;
            }
        } catch (error) {
        }
    }

    saveThemeToStorage() {
        try {
            localStorage.setItem('tetris_theme', this.currentTheme);
        } catch (error) {
        }
    }

    // Public API

    async setTheme(themeName) {
        if (!this.themes[themeName]) {
            return false;
        }

        const oldTheme = this.currentTheme;
        
        // INSTANT UX: Set theme immediately (CSS is likely cached/preloaded)
        this.currentTheme = themeName;
        this.saveThemeToStorage();
        
        // PHASE 4 MARKER: Only visible if Phase 4 ThemeApplier is active
        // Notify listeners IMMEDIATELY (for instant toast)
        this.notifyThemeChange(oldTheme, themeName);
        
        // CSS-Theme-Datei laden (parallel, non-blocking for UX)
        this.loadThemeCSS(themeName).then(cssLoaded => {
            if (!cssLoaded) {
                // Note: We don't revert the theme because CSS is likely working anyway (cached/preloaded)
            } else {
            }
        }).catch(error => {
            // Note: We don't revert because CSS is likely working anyway
        });
        
        // Return true immediately - CSS loading is non-blocking
        return true;
    }

    /**
     * Lädt die entsprechende CSS-Theme-Datei dynamisch
     * @param {string} themeName - Name des zu ladenden Themes
     * @returns {Promise<boolean>} - True wenn erfolgreich geladen
     */
    async loadThemeCSS(themeName) {
        try {
            // CSS Theme-Link-Element suchen oder erstellen
            let themeLink = document.getElementById('theme-css');
            
            if (!themeLink) {
                // Fallback: Neues Link-Element erstellen falls nicht vorhanden
                themeLink = document.createElement('link');
                themeLink.id = 'theme-css';
                themeLink.rel = 'stylesheet';
                document.head.appendChild(themeLink);
            }
            
            // Neue CSS-Datei-URL generieren
            const newHref = `css/themes/${themeName}.css`;
            
            // Prüfen ob bereits die richtige CSS-Datei geladen ist
            if (themeLink.href.endsWith(newHref)) {
                return true;
            }
            
            // ROBUST CSS LOADING: Promise mit Timeout
            return new Promise((resolve, reject) => {
                let resolved = false;
                
                const cleanup = () => {
                    themeLink.removeEventListener('load', onLoad);
                    themeLink.removeEventListener('error', onError);
                };
                
                const onLoad = () => {
                    if (resolved) return;
                    resolved = true;
                    cleanup();
                    resolve(true);
                };
                
                const onError = () => {
                    if (resolved) return;
                    resolved = true;
                    cleanup();
                    resolve(false); // Resolve with false instead of reject
                };
                
                // Timeout fallback - CSS loading shouldn't take more than 2 seconds
                const timeout = setTimeout(() => {
                    if (resolved) return;
                    resolved = true;
                    cleanup();
                    resolve(true); // Assume success on timeout
                }, 2000);
                
                // Event Listener für load/error
                themeLink.addEventListener('load', onLoad);
                themeLink.addEventListener('error', onError);
                
                // CSS-Datei laden (triggert load/error events)
                themeLink.href = newHref;
            });
            
        } catch (error) {
            return false;
        }
    }

    getCurrentTheme() {
        return this.currentTheme;
    }

    /**
     * Get next theme in cycle for theme button
     */
    getNextThemeInCycle() {
        const availableThemes = ['classic', 'dark', 'neon', 'retro', 'ice'];
        const currentIndex = availableThemes.indexOf(this.currentTheme);
        const nextIndex = (currentIndex + 1) % availableThemes.length;
        return availableThemes[nextIndex];
    }

    getAvailableThemes() {
        return Object.keys(this.themes).map(key => ({
            id: key,
            name: this.themes[key].name,
            description: this.themes[key].description
        }));
    }

    // Color retrieval methods

    getPieceColor(pieceType, fallbackColor = '#ffffff') {
        const theme = this.themes[this.currentTheme];
        if (!theme) return fallbackColor;
        
        return theme.colors.pieces[pieceType] || 
               this.customColors[pieceType] || 
               fallbackColor;
    }

    getPieceBorderColor(pieceType, fallbackColor = '#000000') {
        const theme = this.themes[this.currentTheme];
        if (!theme) return fallbackColor;
        
        return theme.colors.pieceBorders[pieceType] || 
               this.customColors[`${pieceType}_border`] || 
               fallbackColor;
    }

    getCellColor(pieceType, fallbackColor = '#ffffff') {
        return this.getPieceColor(pieceType, fallbackColor);
    }

    getCellBorderColor(pieceType, fallbackColor = '#000000') {
        return this.getPieceBorderColor(pieceType, fallbackColor);
    }

    getBoardBackgroundColor() {
        const theme = this.themes[this.currentTheme];
        return theme?.colors.board.background || '#000000';
    }

    getBoardBorderColor() {
        const theme = this.themes[this.currentTheme];
        return theme?.colors.board.border || '#333333';
    }

    getBoardGridColor() {
        const theme = this.themes[this.currentTheme];
        return theme?.colors.board.grid || '#111111';
    }

    getGhostPieceSettings() {
        const theme = this.themes[this.currentTheme];
        return theme?.colors.ghost || { alpha: 0.3, borderOnly: true };
    }

    getUIBackgroundColor() {
        const theme = this.themes[this.currentTheme];
        return theme?.colors.ui.background || '#1a1a1a';
    }

    getUITextColor() {
        const theme = this.themes[this.currentTheme];
        return theme?.colors.ui.text || '#ffffff';
    }

    getUIBorderColor() {
        const theme = this.themes[this.currentTheme];
        return theme?.colors.ui.border || '#333333';
    }

    getEffectColor(effectType) {
        const theme = this.themes[this.currentTheme];
        return theme?.colors.effects[effectType] || '#ffffff';
    }

    getParticleColor(particleType, fallbackColor = '#ffffff') {
        // Map particle types to effect colors or piece colors
        switch (particleType) {
            case 'lineClear':
                return this.getEffectColor('lineClear');
            case 'tetris':
                return this.getEffectColor('tetris');
            case 'tSpin':
                return this.getEffectColor('tSpin');
            case 'perfectClear':
                return this.getEffectColor('perfectClear');
            case 'pieceLock':
                // Use lineClear color for piece lock particles (subtle effect)
                return this.getEffectColor('lineClear');
            default:
                return fallbackColor;
        }
    }

    // Custom color management

    setCustomColor(key, color) {
        this.customColors[key] = color;
    }

    getCustomColor(key) {
        return this.customColors[key];
    }

    clearCustomColors() {
        this.customColors = {};
    }

    // Theme change notifications

    addThemeChangeListener(callback) {
        if (typeof callback === 'function') {
            this.themeChangeListeners.push(callback);
        }
    }

    removeThemeChangeListener(callback) {
        const index = this.themeChangeListeners.indexOf(callback);
        if (index > -1) {
            this.themeChangeListeners.splice(index, 1);
        }
    }

    notifyThemeChange(oldTheme, newTheme) {
        for (const listener of this.themeChangeListeners) {
            try {
                listener(newTheme, oldTheme);
            } catch (error) {
            }
        }
    }

    // Advanced theme features

    createCustomTheme(name, colors) {
        this.themes[name] = {
            name: name,
            description: 'Custom theme',
            colors: { ...this.themes.classic.colors, ...colors }
        };
    }

    exportTheme(themeName) {
        const theme = this.themes[themeName];
        if (!theme) return null;
        
        return JSON.stringify(theme, null, 2);
    }

    importTheme(themeJson) {
        try {
            const theme = JSON.parse(themeJson);
            if (theme.name && theme.colors) {
                this.themes[theme.name.toLowerCase()] = theme;
                return theme.name.toLowerCase();
            }
        } catch (error) {
        }
        return null;
    }

    // Color utility functions

    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }

    rgbToHex(r, g, b) {
        return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    adjustBrightness(color, factor) {
        const rgb = this.hexToRgb(color);
        if (!rgb) return color;
        
        const r = Math.max(0, Math.min(255, Math.round(rgb.r * factor)));
        const g = Math.max(0, Math.min(255, Math.round(rgb.g * factor)));
        const b = Math.max(0, Math.min(255, Math.round(rgb.b * factor)));
        
        return this.rgbToHex(r, g, b);
    }

    getContrastingColor(backgroundColor) {
        const rgb = this.hexToRgb(backgroundColor);
        if (!rgb) return '#ffffff';
        
        const brightness = (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
        return brightness > 128 ? '#000000' : '#ffffff';
    }

    // Debug and status methods

    getThemeInfo() {
        return {
            currentTheme: this.currentTheme,
            availableThemes: Object.keys(this.themes),
            customColors: Object.keys(this.customColors).length,
            listeners: this.themeChangeListeners.length
        };
    }
}

export default ThemeApplier;