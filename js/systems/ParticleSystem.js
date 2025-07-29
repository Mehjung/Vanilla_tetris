// ABOUTME: ParticleSystem handles visual effects like line clear particles, piece lock sparkles
// ABOUTME: Integrates with AnimationSystem settings and CanvasRenderer for clean architecture

import IGameSystem from '../interfaces/IGameSystem.js';

export default class ParticleSystem extends IGameSystem {
    constructor() {
        super('ParticleSystem', ['CanvasRenderer', 'ThemeApplier']);
        
        // Particle settings from AnimationSystem
        this.particleEffectsEnabled = true;
        
        // Active particles
        this.particles = [];
        
        // Animation frame ID for particle updates
        this.animationFrameId = null;
        
        // Particle effect templates
        this.effectTemplates = {
            lineClear: {
                particleCount: 20,
                particleSize: 3,
                particleSpeed: 50,
                particleLifetime: 1000,
                colors: ['#ffffff', '#ffff00', '#ff8000'],
                shapes: ['circle', 'square']
            },
            pieceLock: {
                particleCount: 8,
                particleSize: 2,
                particleSpeed: 30,
                particleLifetime: 600,
                colors: ['#ffffff', '#cccccc'],
                shapes: ['circle']
            },
            tetris: {
                particleCount: 40,
                particleSize: 4,
                particleSpeed: 80,
                particleLifetime: 1500,
                colors: ['#ffff00', '#ff8000', '#ff0000'],
                shapes: ['circle', 'square']
            },
            perfectClear: {
                particleCount: 50,
                particleSize: 5,
                particleSpeed: 100,
                particleLifetime: 2000,
                colors: ['#00ffff', '#ffffff', '#ffff00'],
                shapes: ['circle']
            }
        };
    }

    async onInitialize() {
        // Get dependencies
        this.canvasRenderer = this.getDependency('CanvasRenderer');
        this.themeApplier = this.getDependency('ThemeApplier');
        
        // Get EventSystem for settings integration
        this.eventSystem = this.systemFactory.eventSystem;
        
        // Setup event listeners
        this.setupEventListeners();
        
        this.log('ParticleSystem initialized');
    }

    async onStart() {
        this.startParticleLoop();
        this.log('ParticleSystem started');
    }

    async onStop() {
        this.stopParticleLoop();
        this.clearAllParticles();
        this.log('ParticleSystem stopped');
    }

    setupEventListeners() {
        if (!this.eventSystem) return;

        // Listen for graphics settings changes
        this.eventSystem.on('SETTING_CHANGED', (data) => {
            if (data.category === 'graphics' && data.setting === 'particleEffects') {
                this.setParticleEffectsEnabled(Boolean(data.value));
            }
        });

        // Listen for game events that trigger particles
        this.eventSystem.on('ANIMATION_LINE_CLEAR_START', (data) => {
            this.log('ANIMATION_LINE_CLEAR_START event received', data);
            if (this.particleEffectsEnabled) {
                this.createLineClearParticles(data);
            } else {
                this.log('Particle effects disabled, skipping line clear particles');
            }
        });

        this.eventSystem.on('PIECE_LOCKED', (data) => {
            this.log('PIECE_LOCKED event received', data);
            if (this.particleEffectsEnabled) {
                this.createPieceLockParticles(data);
            } else {
                this.log('Particle effects disabled, skipping piece lock particles');
            }
        });

        this.eventSystem.on('TETRIS_ACHIEVED', (data) => {
            this.log('TETRIS_ACHIEVED event received', data);
            if (this.particleEffectsEnabled) {
                this.createTetrisParticles(data);
            } else {
                this.log('Particle effects disabled, skipping Tetris particles');
            }
        });

        this.eventSystem.on('PERFECT_CLEAR_ACHIEVED', (data) => {
            this.log('PERFECT_CLEAR_ACHIEVED event received', data);
            if (this.particleEffectsEnabled) {
                this.createPerfectClearParticles(data);
            } else {
                this.log('Particle effects disabled, skipping Perfect Clear particles');
            }
        });
    }

    /**
     * Enable/disable particle effects (called by settings)
     */
    setParticleEffectsEnabled(enabled) {
        this.particleEffectsEnabled = Boolean(enabled);
        
        // If disabling, clear all active particles
        if (!enabled) {
            this.clearAllParticles();
        }
        
        this.log(`Particle effects ${enabled ? 'enabled' : 'disabled'} - affects: Line Clear, Piece Lock, Tetris & Perfect Clear particles`);
        console.log(`[ParticleSystem] Particle effects ${enabled ? 'enabled' : 'disabled'} - ParticleSystem has exclusive control`);
    }

    /**
     * Create line clear particle effect
     */
    createLineClearParticles(data) {
        if (!this.particleEffectsEnabled) return;

        const { lines, count } = data;
        const template = count === 4 ? this.effectTemplates.tetris : this.effectTemplates.lineClear;
        
        this.log(`Creating line clear particles for ${count} lines`, { lines, template: template.particleCount });
        
        lines.forEach((lineIndex) => {
            this.createParticleEffect('lineClear', {
                x: 200, // Center of game board
                y: lineIndex * 40 + 20, // Line position
                width: 400, // Board width
                height: 40, // Line height
                template: template
            });
        });
    }

    /**
     * Create piece lock particle effect
     */
    createPieceLockParticles(data) {
        if (!this.particleEffectsEnabled) return;

        const { piece } = data;
        if (!piece) {
            this.log('No piece data for lock particles');
            return;
        }

        this.log(`Creating piece lock particles at position (${piece.x}, ${piece.y})`);
        
        // Create particles at piece position
        this.createParticleEffect('pieceLock', {
            x: piece.x * 40 + 20,
            y: piece.y * 40 + 20,
            width: 80,
            height: 80,
            template: this.effectTemplates.pieceLock
        });
    }

    /**
     * Create tetris achievement particle effect
     */
    createTetrisParticles(data) {
        if (!this.particleEffectsEnabled) return;

        this.log('Creating spectacular TETRIS particle explosion!', { particles: this.effectTemplates.tetris.particleCount });
        
        this.createParticleEffect('tetris', {
            x: 200,
            y: 400,
            width: 400,
            height: 200,
            template: this.effectTemplates.tetris
        });
    }

    /**
     * Create perfect clear particle effect
     */
    createPerfectClearParticles(data) {
        if (!this.particleEffectsEnabled) return;

        this.log('Creating PERFECT CLEAR celebration particles!', { particles: this.effectTemplates.perfectClear.particleCount });
        
        this.createParticleEffect('perfectClear', {
            x: 200,
            y: 400,
            width: 400,
            height: 800,
            template: this.effectTemplates.perfectClear
        });
    }

    /**
     * Create a particle effect at specified location
     */
    createParticleEffect(effectType, config) {
        const { x, y, width, height, template } = config;
        
        this.log(`Creating ${template.particleCount} particles for ${effectType} effect at (${x}, ${y})`);
        
        for (let i = 0; i < template.particleCount; i++) {
            const particle = {
                id: Date.now() + Math.random(),
                type: effectType,
                x: x + (Math.random() - 0.5) * width,
                y: y + (Math.random() - 0.5) * height,
                vx: (Math.random() - 0.5) * template.particleSpeed,
                vy: (Math.random() - 0.5) * template.particleSpeed,
                size: template.particleSize + Math.random() * 2,
                color: this.getParticleColor(effectType, template.colors),
                alpha: 1.0,
                lifetime: template.particleLifetime,
                age: 0,
                shape: template.shapes[Math.floor(Math.random() * template.shapes.length)]
            };
            
            this.particles.push(particle);
        }
        
        // CRITICAL FIX: Restart animation loop if it was stopped (Race Condition Fix)
        if (!this.animationFrameId) {
            this.startParticleLoop();
            this.log(`Animation loop restarted for ${effectType} effect`);
        }
    }

    /**
     * Get particle color from theme or template
     */
    getParticleColor(effectType, templateColors) {
        // Try to get themed color first
        if (this.themeApplier) {
            const themeColor = this.themeApplier.getParticleColor(effectType);
            if (themeColor) { // Any valid theme color (including white)
                return themeColor;
            }
        }
        
        // Fall back to template colors only if no theme color available
        return templateColors[Math.floor(Math.random() * templateColors.length)];
    }

    /**
     * Start particle animation loop
     */
    startParticleLoop() {
        if (this.animationFrameId) return;

        const updateParticles = () => {
            this.updateParticles();
            
            if (this.particles.length > 0) {
                this.animationFrameId = requestAnimationFrame(updateParticles);
            } else {
                this.animationFrameId = null;
            }
        };

        this.animationFrameId = requestAnimationFrame(updateParticles);
    }

    /**
     * Stop particle animation loop
     */
    stopParticleLoop() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    /**
     * Update all active particles
     */
    updateParticles() {
        const deltaTime = 16; // Assume 60fps for now
        
        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            
            // Update position
            particle.x += particle.vx * (deltaTime / 1000);
            particle.y += particle.vy * (deltaTime / 1000);
            
            // Update age and alpha
            particle.age += deltaTime;
            particle.alpha = Math.max(0, 1 - (particle.age / particle.lifetime));
            
            // Apply gravity for some effects
            if (particle.type === 'lineClear' || particle.type === 'tetris') {
                particle.vy += 50 * (deltaTime / 1000); // Gravity
            }
            
            // Remove dead particles
            if (particle.age >= particle.lifetime || particle.alpha <= 0) {
                this.particles.splice(i, 1);
            }
        }

        // Render particles if we have any
        if (this.particles.length > 0 && this.canvasRenderer) {
            this.canvasRenderer.renderParticleEffect(this.particles);
            // Only log occasionally to avoid spam
            if (performance.now() % 1000 < 16) { // ~once per second
                this.log(`Rendering ${this.particles.length} active particles`);
            }
        }
    }

    /**
     * Clear all active particles
     */
    clearAllParticles() {
        this.particles = [];
        this.stopParticleLoop();
    }

    /**
     * Get current particle count (for debugging)
     */
    getParticleCount() {
        return this.particles.length;
    }

    /**
     * Get particle system status
     */
    getStatus() {
        return {
            enabled: this.particleEffectsEnabled,
            activeParticles: this.particles.length,
            animationActive: this.animationFrameId !== null
        };
    }

    log(message, data = null) {
        if (data) {
            console.log(`[ParticleSystem] ${message}`, data);
        } else {
            console.log(`[ParticleSystem] ${message}`);
        }
    }
}