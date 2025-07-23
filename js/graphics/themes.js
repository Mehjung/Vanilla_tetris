/**
 * TETRIS DELUXE - Theme Management System
 * Phase 4: Bridges Legacy to New ThemeApplier System
 */

import eventSystem, { GAME_EVENTS } from '../core/eventSystem.js';
import featureFlags from '../../skeleton/config/FeatureFlags.js';

class ThemeManager {
    constructor() {
        this.currentTheme = 'classic';
        this.themes = new Map();
        this.isInitialized = false;
        
        // Theme definitions
        this.themeDefinitions = {
            classic: {
                name: 'Classic',
                description: 'Traditional Tetris colors and style',
                cssFile: 'css/themes/classic.css',
                preview: 'linear-gradient(45deg, #4a9eff, #ff6b35)',
                pieceColors: {
                    I: '#00f0f0',
                    O: '#f0f000',
                    T: '#a000f0',
                    S: '#00f000',
                    Z: '#f00000',
                    J: '#0000f0',
                    L: '#f0a000'
                }
            },
            dark: {
                name: 'Dark Mode',
                description: 'Sleek dark theme with blue accents',
                cssFile: 'css/themes/dark.css',
                preview: 'linear-gradient(45deg, #1a1a2e, #3c6e71)',
                pieceColors: {
                    I: '#00d4ff',
                    O: '#ffd700',
                    T: '#9d4edd',
                    S: '#06ffa5',
                    Z: '#ff006e',
                    J: '#4361ee',
                    L: '#f77f00'
                }
            },
            neon: {
                name: 'Neon',
                description: 'Bright cyberpunk-inspired neon colors',
                cssFile: 'css/themes/neon.css',
                preview: 'linear-gradient(45deg, #ff00ff, #00ffff)',
                pieceColors: {
                    I: '#00ffff',
                    O: '#ffff00',
                    T: '#ff00ff',
                    S: '#00ff00',
                    Z: '#ff0040',
                    J: '#0080ff',
                    L: '#ff8000'
                }
            },
            retro: {
                name: 'Retro',
                description: '80s retro synthwave aesthetic',
                cssFile: 'css/themes/retro.css',
                preview: 'linear-gradient(45deg, #ff006b, #ff8500, #ffb700)',
                pieceColors: {
                    I: '#00ffff',
                    O: '#ffff00',
                    T: '#ff00ff',
                    S: '#00ff80',
                    Z: '#ff4080',
                    J: '#8080ff',
                    L: '#ff8040'
                }
            },
            ice: {
                name: 'Ice',
                description: 'Cool winter theme with ice colors',
                cssFile: 'css/themes/ice.css',
                preview: 'linear-gradient(45deg, #e0f7ff, #87ceeb)',
                pieceColors: {
                    I: '#87ceeb',
                    O: '#f0f8ff',
                    T: '#b0e0e6',
                    S: '#afeeee',
                    Z: '#add8e6',
                    J: '#4682b4',
                    L: '#5f9ea0'
                }
            }
        };
        
        this.initializeEventListeners();
    }

    /**
     * Initialize event system listeners
     */
    initializeEventListeners() {
        eventSystem.on(GAME_EVENTS.THEME_CHANGE, (event) => {
            this.setTheme(event.data.theme);
        });
    }

    /**
     * Initialize theme system
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            // Load theme definitions
            this.loadThemeDefinitions();
            
            // Load saved theme from storage
            const savedSettings = storage.loadSettings();
            const savedTheme = savedSettings.theme || 'classic';
            
            // Apply saved theme
            await this.setTheme(savedTheme);
            
            // Setup theme preview elements
            this.setupThemePreviews();
            
            this.isInitialized = true;
            console.log('Theme manager initialized');
            
        } catch (error) {
            console.error('Failed to initialize theme manager:', error);
        }
    }

    /**
     * Load theme definitions into the themes map
     */
    loadThemeDefinitions() {
        for (const [themeId, definition] of Object.entries(this.themeDefinitions)) {
            this.themes.set(themeId, {
                ...definition,
                id: themeId,
                isLoaded: false,
                cssElement: null
            });
        }
    }

    /**
     * Set active theme
     */
    async setTheme(themeId) {
        // Phase 4: Route to new ThemeApplier if active
        if (featureFlags.isEnabled('PHASE_4_ACTIVE') && window.phase4Integration) {
            console.log('🔄 [LEGACY BRIDGE] Routing theme change to Phase 4:', themeId);
            return await window.phase4Integration.setTheme(themeId);
        }
        
        // Legacy fallback
        if (!this.themes.has(themeId)) {
            console.warn(`Theme '${themeId}' not found`);
            return false;
        }

        try {
            const theme = this.themes.get(themeId);
            
            // Load theme CSS if not already loaded
            if (!theme.isLoaded) {
                await this.loadThemeCSS(themeId);
            }
            
            // Switch to the theme
            this.activateTheme(themeId);
            
            // Update current theme
            this.currentTheme = themeId;
            
            // Save to storage (legacy)
            const settings = storage?.loadSettings() || {};
            settings.theme = themeId;
            if (storage?.saveSettings) storage.saveSettings(settings);
            
            // Update UI elements
            this.updateThemeUI();
            
            // Emit theme changed event
            eventSystem.emit(GAME_EVENTS.THEME_CHANGED, {
                themeId,
                theme: theme,
                previousTheme: this.currentTheme
            });
            
            console.log(`Theme switched to: ${theme.name}`);
            return true;
            
        } catch (error) {
            console.error(`Failed to set theme '${themeId}':`, error);
            return false;
        }
    }

    /**
     * Load theme CSS file
     */
    async loadThemeCSS(themeId) {
        const theme = this.themes.get(themeId);
        if (!theme || theme.isLoaded) return;

        return new Promise((resolve, reject) => {
            // Remove existing theme CSS
            const existingLink = document.getElementById('theme-css');
            if (existingLink) {
                existingLink.remove();
            }

            // Create new link element
            const link = document.createElement('link');
            link.id = 'theme-css';
            link.rel = 'stylesheet';
            link.type = 'text/css';
            link.href = theme.cssFile;

            // Handle load/error events
            link.onload = () => {
                theme.isLoaded = true;
                theme.cssElement = link;
                resolve();
            };

            link.onerror = () => {
                reject(new Error(`Failed to load theme CSS: ${theme.cssFile}`));
            };

            // Add to document head
            document.head.appendChild(link);
        });
    }

    /**
     * Activate a loaded theme
     */
    activateTheme(themeId) {
        // Disable all theme CSS files
        for (const [id, theme] of this.themes) {
            if (theme.cssElement) {
                theme.cssElement.disabled = (id !== themeId);
            }
        }

        // Update CSS custom properties if needed
        this.updateThemeProperties(themeId);
    }

    /**
     * Update CSS custom properties for dynamic theming
     */
    updateThemeProperties(themeId) {
        const theme = this.themes.get(themeId);
        if (!theme) return;

        const root = document.documentElement;
        
        // Update piece colors
        if (theme.pieceColors) {
            for (const [piece, color] of Object.entries(theme.pieceColors)) {
                root.style.setProperty(`--piece-${piece.toLowerCase()}`, color);
            }
        }
        
        // Add theme-specific class to body
        document.body.className = document.body.className
            .replace(/theme-\w+/g, '')
            .trim();
        document.body.classList.add(`theme-${themeId}`);
    }

    /**
     * Get current theme
     */
    getCurrentTheme() {
        return this.themes.get(this.currentTheme);
    }

    /**
     * Get all available themes
     */
    getAllThemes() {
        return Array.from(this.themes.values());
    }

    /**
     * Get theme by ID
     */
    getTheme(themeId) {
        return this.themes.get(themeId);
    }

    /**
     * Get next theme in cycle
     */
    getNextTheme() {
        const themeIds = Array.from(this.themes.keys());
        const currentIndex = themeIds.indexOf(this.currentTheme);
        const nextIndex = (currentIndex + 1) % themeIds.length;
        return themeIds[nextIndex];
    }

    /**
     * Get previous theme in cycle
     */
    getPreviousTheme() {
        const themeIds = Array.from(this.themes.keys());
        const currentIndex = themeIds.indexOf(this.currentTheme);
        const prevIndex = (currentIndex - 1 + themeIds.length) % themeIds.length;
        return themeIds[prevIndex];
    }

    /**
     * Cycle to next theme
     */
    cycleNext() {
        const nextTheme = this.getNextTheme();
        return this.setTheme(nextTheme);
    }

    /**
     * Cycle to previous theme
     */
    cyclePrevious() {
        const prevTheme = this.getPreviousTheme();
        return this.setTheme(prevTheme);
    }

    /**
     * Setup theme preview elements in UI
     */
    setupThemePreviews() {
        const themePreview = document.getElementById('theme-preview');
        if (themePreview) {
            this.updateThemePreview(themePreview);
        }

        // Setup theme selector in settings
        const themeSelect = document.getElementById('theme-select');
        if (themeSelect) {
            // Clear existing options
            themeSelect.innerHTML = '';
            
            // Add theme options
            for (const theme of this.themes.values()) {
                const option = document.createElement('option');
                option.value = theme.id;
                option.textContent = theme.name;
                option.selected = theme.id === this.currentTheme;
                themeSelect.appendChild(option);
            }
            
            // Add change listener
            themeSelect.addEventListener('change', (event) => {
                this.setTheme(event.target.value);
            });
        }
    }

    /**
     * Update theme preview element
     */
    updateThemePreview(previewElement) {
        const currentTheme = this.getCurrentTheme();
        if (currentTheme && previewElement) {
            previewElement.style.background = currentTheme.preview;
            previewElement.title = `${currentTheme.name} - ${currentTheme.description}`;
        }
    }

    /**
     * Update theme-related UI elements
     */
    updateThemeUI() {
        // Update theme preview
        const themePreview = document.getElementById('theme-preview');
        if (themePreview) {
            this.updateThemePreview(themePreview);
        }

        // Update theme selector
        const themeSelect = document.getElementById('theme-select');
        if (themeSelect) {
            themeSelect.value = this.currentTheme;
        }

        // Update theme button tooltip
        const themeBtn = document.getElementById('theme-btn');
        if (themeBtn) {
            const currentTheme = this.getCurrentTheme();
            themeBtn.title = `Current: ${currentTheme?.name || 'Unknown'} (Click to cycle)`;
        }
    }

    /**
     * Preload all theme CSS files
     */
    async preloadAllThemes() {
        const loadPromises = [];
        
        for (const themeId of this.themes.keys()) {
            if (themeId !== this.currentTheme) {
                loadPromises.push(this.loadThemeCSS(themeId));
            }
        }
        
        try {
            await Promise.all(loadPromises);
            console.log('All themes preloaded');
        } catch (error) {
            console.warn('Some themes failed to preload:', error);
        }
    }

    /**
     * Get piece color for current theme
     */
    getPieceColor(pieceType) {
        const currentTheme = this.getCurrentTheme();
        return currentTheme?.pieceColors?.[pieceType] || '#ffffff';
    }

    /**
     * Create custom theme
     */
    createCustomTheme(themeId, definition) {
        if (this.themes.has(themeId)) {
            console.warn(`Theme '${themeId}' already exists`);
            return false;
        }

        const customTheme = {
            id: themeId,
            name: definition.name || 'Custom Theme',
            description: definition.description || 'User created theme',
            cssFile: null, // Custom themes use inline styles
            preview: definition.preview || 'linear-gradient(45deg, #333, #666)',
            pieceColors: definition.pieceColors || this.themeDefinitions.classic.pieceColors,
            isLoaded: true,
            cssElement: null,
            isCustom: true
        };

        this.themes.set(themeId, customTheme);
        
        // Save custom theme to storage
        const customThemes = storage.get('customThemes', {});
        customThemes[themeId] = definition;
        storage.set('customThemes', customThemes);

        return true;
    }

    /**
     * Delete custom theme
     */
    deleteCustomTheme(themeId) {
        const theme = this.themes.get(themeId);
        if (!theme || !theme.isCustom) {
            return false;
        }

        this.themes.delete(themeId);
        
        // Remove from storage
        const customThemes = storage.get('customThemes', {});
        delete customThemes[themeId];
        storage.set('customThemes', customThemes);

        // Switch to default theme if current theme was deleted
        if (this.currentTheme === themeId) {
            this.setTheme('classic');
        }

        return true;
    }

    /**
     * Debug theme information
     */
    debug() {
        console.log('Theme Manager Debug:');
        console.log('Current Theme:', this.currentTheme);
        console.log('Initialized:', this.isInitialized);
        console.log('Available Themes:');
        
        for (const [id, theme] of this.themes) {
            console.log(`  ${id}: ${theme.name} (loaded: ${theme.isLoaded})`);
        }
    }
}

// Create global theme manager instance
const themeManager = new ThemeManager();

// Export as default and named export
export default themeManager;
export { ThemeManager };

// Make available globally for debugging
if (typeof window !== 'undefined') {
    window.TetrisThemeManager = themeManager;
}