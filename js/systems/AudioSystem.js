/**
 * AudioSystem.js
 * 
 * Phase 2: Centralized Audio Management System
 * - Unified sound and music management
 * - Volume control and mixing
 * - Audio asset preloading
 * - Multiple audio context support
 */

import IGameSystem from '../interfaces/IGameSystem.js';

class AudioSystem extends IGameSystem {
    constructor() {
        super('AudioSystem', ['ConfigManager', 'StorageSystem']);
        
        this.audioContext = null;
        this.sounds = new Map();
        this.music = new Map();
        this.currentMusic = null;
        
        // Volume settings
        this.volumes = {
            master: 1.0,
            music: 0.5,
            sfx: 0.8
        };
        
        // Audio state
        this.isInitialized = false;
        this.isMuted = false;
        this.supportedFormats = [];
        
        // Sound pools for frequently used sounds
        this.soundPools = new Map();
        this.maxPoolSize = 5;
        
        // Audio themes
        this.currentTheme = 'classic';
        this.availableThemes = ['classic', 'modern', 'retro'];
    }

    /**
     * Initialize AudioSystem
     */
    async onInitialize() {
        this.configManager = this.dependentSystems.ConfigManager;
        this.storageSystem = this.dependentSystems.StorageSystem;
        
        const audioConfig = this.configManager.getSystemConfig('audio');
        
        // Load settings from storage
        await this.loadAudioSettings();
        
        // BEST PRACTICE: Don't initialize AudioContext until first user gesture
        // Modern browsers require user interaction before allowing audio
        this.audioContextReady = false;
        
        // Detect supported formats (can be done without AudioContext)
        this.detectSupportedFormats();
        
        // Mark as initialized (AudioContext will be lazy-loaded)
        this.isInitialized = true;
        this.log('AudioSystem initialized (AudioContext will initialize on first user gesture)');
    }

    /**
     * Start lifecycle
     */
    async onStart() {
        this.log('AudioSystem started (AudioContext will initialize on first sound)');
    }

    /**
     * BEST PRACTICE: Lazy initialize AudioContext on first user gesture
     */
    async ensureAudioContextReady() {
        if (this.audioContextReady && this.audioContext) {
            return true;
        }

        try {
            await this.initializeAudioContext();
            
            // Resume context if suspended (browser autoplay policy)
            if (this.audioContext && this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }
            
            // Preload essential sounds now that context is ready
            await this.preloadEssentialSounds();
            
            this.audioContextReady = true;
            this.log('AudioContext initialized after user gesture');
            return true;
            
        } catch (error) {
            console.warn('AudioSystem: Failed to initialize AudioContext:', error);
            return false;
        }
    }

    /**
     * Stop lifecycle
     */
    async onStop() {
        // Stop all playing sounds
        this.stopAllSounds();
        this.stopMusic();
        
        // Save current settings
        await this.saveAudioSettings();
        
        this.log('AudioSystem stopped');
    }

    /**
     * Initialize audio on first user gesture (called by GameOrchestrator)
     * BEST PRACTICE: Only initialize AudioContext after user interaction
     */
    async initializeOnUserGesture() {
        return await this.ensureAudioContextReady();
    }

    // === Sound Effects Management ===

    /**
     * Play a sound effect
     */
    async playSound(soundName, options = {}) {
        if (!this.isInitialized || this.isMuted) {
            return null;
        }

        // BEST PRACTICE: Ensure AudioContext is ready before playing
        const contextReady = await this.ensureAudioContextReady();
        if (!contextReady) {
            console.warn(`AudioSystem: AudioContext not ready, cannot play ${soundName}`);
            return null;
        }

        console.log(`🔊 [NEW AUDIO SYSTEM] Playing sound: ${soundName} (volume: ${(options.volume || 1.0) * this.volumes.sfx * this.volumes.master})`);

        try {
            const sound = await this.getSound(soundName);
            if (!sound) {
                console.warn(`🔊 [NEW AUDIO SYSTEM] Sound not found: ${soundName}`);
                return null;
            }

            // Create audio source
            const source = this.audioContext.createBufferSource();
            source.buffer = sound.buffer;
            
            // Create gain node for volume control
            const gainNode = this.audioContext.createGain();
            const volume = (options.volume || 1.0) * this.volumes.sfx * this.volumes.master;
            gainNode.gain.value = Math.max(0, Math.min(1, volume));
            
            // Connect nodes
            source.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            // Configure playback
            if (options.loop) {
                source.loop = true;
            }
            
            if (options.playbackRate) {
                source.playbackRate.value = options.playbackRate;
            }
            
            // Start playback
            const startTime = this.audioContext.currentTime + (options.delay || 0);
            source.start(startTime);
            
            if (options.duration) {
                source.stop(startTime + options.duration);
            }
            
            // Track playing sound
            const playingSound = {
                source,
                gainNode,
                soundName,
                startTime
            };
            
            console.log(`🔊 [NEW AUDIO SYSTEM] Sound playing successfully: ${soundName}`);
            return playingSound;
            
        } catch (error) {
            console.error(`❌ [NEW AUDIO SYSTEM] Failed to play sound ${soundName}:`, error);
            return null;
        }
    }

    /**
     * Stop a specific sound
     */
    stopSound(playingSound) {
        if (playingSound && playingSound.source) {
            try {
                playingSound.source.stop();
                this.log(`Stopped sound: ${playingSound.soundName}`);
            } catch (error) {
                // Sound may already be stopped
            }
        }
    }

    /**
     * Stop all playing sounds
     */
    stopAllSounds() {
        // Note: In a real implementation, you'd track all playing sources
        // For now, we rely on the game systems to manage their own sound references
        this.log('Stopped all sounds');
    }

    /**
     * Play game-specific sound effects
     */
    async playGameSound(action, options = {}) {
        const soundMap = {
            'piece_move': 'move',
            'piece_rotate': 'rotate', 
            'piece_drop': 'drop',
            'piece_lock': 'lock',
            'line_clear': 'line_clear',
            'tetris': 'tetris',
            'level_up': 'level_up',
            'game_over': 'game_over',
            'pause': 'pause',
            'menu_select': 'menu_select',
            'menu_back': 'menu_back'
        };

        const soundName = soundMap[action];
        if (soundName) {
            return await this.playSound(soundName, options);
        } else {
            this.log(`No sound mapped for action: ${action}`);
            return null;
        }
    }

    // === Music Management ===

    /**
     * Play background music
     */
    async playMusic(musicName, options = {}) {
        if (!this.isInitialized) {
            return false;
        }

        try {
            // Stop current music
            if (this.currentMusic) {
                this.stopMusic();
            }

            if (this.isMuted) {
                return false;
            }

            const music = await this.getMusic(musicName);
            if (!music) {
                this.log(`Music not found: ${musicName}`);
                return false;
            }

            // Create audio source
            const source = this.audioContext.createBufferSource();
            source.buffer = music.buffer;
            source.loop = options.loop !== false; // Default to loop
            
            // Create gain node
            const gainNode = this.audioContext.createGain();
            const volume = (options.volume || 1.0) * this.volumes.music * this.volumes.master;
            gainNode.gain.value = Math.max(0, Math.min(1, volume));
            
            // Connect nodes
            source.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            // Start playback
            source.start();
            
            this.currentMusic = {
                source,
                gainNode,
                musicName,
                startTime: this.audioContext.currentTime
            };
            
            this.log(`Playing music: ${musicName}`);
            return true;
            
        } catch (error) {
            console.error(`AudioSystem: Failed to play music ${musicName}:`, error);
            return false;
        }
    }

    /**
     * Stop current music
     */
    stopMusic() {
        if (this.currentMusic) {
            try {
                this.currentMusic.source.stop();
                this.log(`Stopped music: ${this.currentMusic.musicName}`);
            } catch (error) {
                // Music may already be stopped
            }
            this.currentMusic = null;
        }
    }

    /**
     * Fade music volume
     */
    fadeMusicVolume(targetVolume, duration = 1.0) {
        if (this.currentMusic && this.currentMusic.gainNode) {
            const gainNode = this.currentMusic.gainNode;
            const currentTime = this.audioContext.currentTime;
            const adjustedVolume = targetVolume * this.volumes.music * this.volumes.master;
            
            gainNode.gain.cancelScheduledValues(currentTime);
            gainNode.gain.linearRampToValueAtTime(adjustedVolume, currentTime + duration);
            
            this.log(`Fading music volume to ${targetVolume} over ${duration}s`);
        }
    }

    // === Volume Control ===

    /**
     * Set master volume
     */
    setMasterVolume(volume) {
        this.volumes.master = Math.max(0, Math.min(1, volume));
        this.updateAllVolumes();
        console.log(`🔊 [NEW AUDIO SYSTEM] Master volume set to: ${Math.round(this.volumes.master * 100)}%`);
    }

    /**
     * Set music volume
     */
    setMusicVolume(volume) {
        this.volumes.music = Math.max(0, Math.min(1, volume));
        this.updateMusicVolume();
        this.log(`Music volume set to: ${this.volumes.music}`);
    }

    /**
     * Set SFX volume
     */
    setSFXVolume(volume) {
        this.volumes.sfx = Math.max(0, Math.min(1, volume));
        this.log(`SFX volume set to: ${this.volumes.sfx}`);
    }

    /**
     * Toggle mute
     */
    toggleMute() {
        this.isMuted = !this.isMuted;
        
        if (this.isMuted) {
            this.stopAllSounds();
            this.fadeMusicVolume(0, 0.2);
        } else {
            this.updateAllVolumes();
        }
        
        this.log(`Audio ${this.isMuted ? 'muted' : 'unmuted'}`);
        return this.isMuted;
    }

    /**
     * Get current volumes
     */
    getVolumes() {
        return { ...this.volumes };
    }

    // === Audio Theme Management ===

    /**
     * Set audio theme
     */
    async setAudioTheme(themeName) {
        if (!this.availableThemes.includes(themeName)) {
            this.log(`Invalid audio theme: ${themeName}`);
            return false;
        }

        this.currentTheme = themeName;
        
        // Preload theme-specific sounds
        await this.preloadThemeSounds(themeName);
        
        this.log(`Audio theme changed to: ${themeName}`);
        return true;
    }

    /**
     * Get current audio theme
     */
    getCurrentTheme() {
        return this.currentTheme;
    }

    /**
     * Get available themes
     */
    getAvailableThemes() {
        return [...this.availableThemes];
    }

    // === Asset Management ===

    /**
     * Preload essential sounds
     */
    async preloadEssentialSounds() {
        const essentialSounds = [
            'move', 'rotate', 'drop', 'lock',
            'line_clear', 'tetris', 'level_up',
            'game_over', 'pause', 'menu_select'
        ];

        const loadPromises = essentialSounds.map(sound => this.loadSound(sound));
        
        try {
            await Promise.allSettled(loadPromises);
            this.log('Essential sounds preloaded');
        } catch (error) {
            console.warn('AudioSystem: Some essential sounds failed to load:', error);
        }
    }

    /**
     * Preload theme-specific sounds
     */
    async preloadThemeSounds(themeName) {
        // In a real implementation, this would load theme-specific audio files
        this.log(`Preloading sounds for theme: ${themeName}`);
    }

    /**
     * Load a sound file
     */
    async loadSound(soundName) {
        if (this.sounds.has(soundName)) {
            return this.sounds.get(soundName);
        }

        try {
            // In a real implementation, this would load actual audio files
            // For now, we'll create a simple mock
            const sound = await this.createMockSound(soundName);
            this.sounds.set(soundName, sound);
            
            this.log(`Loaded sound: ${soundName}`);
            return sound;
            
        } catch (error) {
            console.error(`AudioSystem: Failed to load sound ${soundName}:`, error);
            return null;
        }
    }

    /**
     * Load a music file
     */
    async loadMusic(musicName) {
        if (this.music.has(musicName)) {
            return this.music.get(musicName);
        }

        try {
            // In a real implementation, this would load actual audio files
            const music = await this.createMockMusic(musicName);
            this.music.set(musicName, music);
            
            this.log(`Loaded music: ${musicName}`);
            return music;
            
        } catch (error) {
            console.error(`AudioSystem: Failed to load music ${musicName}:`, error);
            return null;
        }
    }

    // === Internal Methods ===

    /**
     * Initialize Web Audio API context
     */
    async initializeAudioContext() {
        try {
            // Check if AudioContext is available and is a constructor
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass && typeof AudioContextClass === 'function') {
                try {
                    this.audioContext = new AudioContextClass();
                    this.log('Web Audio API initialized');
                    return;
                } catch (constructorError) {
                    this.log('AudioContext constructor failed:', constructorError);
                }
            }
            
            // Fall back to dummy audio context
            this.audioContext = this.createDummyAudioContext();
            this.log('Using dummy audio context (no real Web Audio API available)');
            
        } catch (error) {
            this.log('Failed to initialize audio context, using dummy:', error);
            // Fall back to dummy audio context
            this.audioContext = this.createDummyAudioContext();
        }
    }

    /**
     * Create dummy audio context for testing/fallback
     */
    createDummyAudioContext() {
        return {
            currentTime: 0.0,
            sampleRate: 44100,
            state: 'running',
            createGain: () => ({
                gain: { 
                    value: 1.0, 
                    cancelScheduledValues: () => {}, 
                    linearRampToValueAtTime: () => {} 
                },
                connect: () => {}
            }),
            createBuffer: () => ({
                length: 44100,
                sampleRate: 44100,
                getChannelData: () => new Float32Array(44100)
            }),
            createBufferSource: () => ({
                buffer: null,
                loop: false,
                playbackRate: { value: 1.0 },
                connect: () => {},
                start: () => {},
                stop: () => {}
            }),
            resume: () => Promise.resolve(),
            destination: { connect: () => {} }
        };
    }

    /**
     * Detect supported audio formats
     */
    detectSupportedFormats() {
        try {
            const audio = new Audio();
            const formats = ['mp3', 'ogg', 'wav', 'm4a'];
            
            for (const format of formats) {
                const canPlay = audio.canPlayType(`audio/${format}`);
                if (canPlay === 'probably' || canPlay === 'maybe') {
                    this.supportedFormats.push(format);
                }
            }
        } catch (error) {
            // Audio API not available, use default formats
            this.supportedFormats = ['mp3', 'wav', 'ogg'];
            this.log('Audio API not available, using default formats');
        }
        
        this.log('Supported audio formats:', this.supportedFormats);
    }

    /**
     * Get sound from cache or load
     */
    async getSound(soundName) {
        let sound = this.sounds.get(soundName);
        if (!sound) {
            sound = await this.loadSound(soundName);
        }
        return sound;
    }

    /**
     * Get music from cache or load
     */
    async getMusic(musicName) {
        let music = this.music.get(musicName);
        if (!music) {
            music = await this.loadMusic(musicName);
        }
        return music;
    }

    /**
     * Update all volume levels
     */
    updateAllVolumes() {
        this.updateMusicVolume();
        // SFX volume is applied per-sound when playing
    }

    /**
     * Update current music volume
     */
    updateMusicVolume() {
        if (this.currentMusic && this.currentMusic.gainNode) {
            const volume = this.volumes.music * this.volumes.master;
            this.currentMusic.gainNode.gain.value = this.isMuted ? 0 : volume;
        }
    }

    /**
     * Load audio settings from storage
     */
    async loadAudioSettings() {
        try {
            if (this.storageSystem) {
                const settings = await this.storageSystem.loadSettings();
                if (settings && settings.audio) {
                    this.volumes.master = (settings.audio.masterVolume || 70) / 100;
                    this.volumes.music = (settings.audio.musicVolume || 50) / 100;
                    this.volumes.sfx = (settings.audio.sfxVolume || 80) / 100;
                    this.currentTheme = settings.audio.audioTheme || 'classic';
                }
            }
        } catch (error) {
            this.log('Failed to load audio settings:', error);
        }
    }

    /**
     * Save audio settings to storage
     */
    async saveAudioSettings() {
        try {
            if (this.storageSystem) {
                const currentSettings = await this.storageSystem.loadSettings();
                const audioSettings = {
                    ...currentSettings,
                    audio: {
                        ...(currentSettings?.audio || {}),
                        masterVolume: Math.round(this.volumes.master * 100),
                        musicVolume: Math.round(this.volumes.music * 100),
                        sfxVolume: Math.round(this.volumes.sfx * 100),
                        audioTheme: this.currentTheme
                    }
                };
                
                await this.storageSystem.saveSettings(audioSettings);
            }
        } catch (error) {
            this.log('Failed to save audio settings:', error);
        }
    }

    /**
     * Create mock sound for development
     */
    async createMockSound(soundName) {
        if (!this.audioContext) {
            return null;
        }

        // Create a simple tone as mock sound
        const duration = 0.1; // 100ms
        const frequency = this.getSoundFrequency(soundName);
        
        const buffer = this.audioContext.createBuffer(1, duration * this.audioContext.sampleRate, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < buffer.length; i++) {
            data[i] = Math.sin(2 * Math.PI * frequency * i / this.audioContext.sampleRate) * 0.3;
        }
        
        return { buffer, name: soundName };
    }

    /**
     * Create mock music for development
     */
    async createMockMusic(musicName) {
        if (!this.audioContext) {
            return null;
        }

        // Create a simple melody as mock music
        const duration = 4; // 4 seconds
        const buffer = this.audioContext.createBuffer(1, duration * this.audioContext.sampleRate, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);
        
        const frequencies = [440, 494, 523, 587]; // A, B, C, D
        const noteDuration = this.audioContext.sampleRate; // 1 second per note
        
        for (let i = 0; i < buffer.length; i++) {
            const noteIndex = Math.floor(i / noteDuration) % frequencies.length;
            const frequency = frequencies[noteIndex];
            data[i] = Math.sin(2 * Math.PI * frequency * i / this.audioContext.sampleRate) * 0.1;
        }
        
        return { buffer, name: musicName };
    }

    /**
     * Get frequency for mock sound
     */
    getSoundFrequency(soundName) {
        const frequencies = {
            'move': 220,
            'rotate': 330,
            'drop': 440,
            'lock': 880,
            'line_clear': 660,
            'tetris': 1320,
            'level_up': 1760,
            'game_over': 110,
            'pause': 550,
            'menu_select': 880,
            'menu_back': 660
        };
        
        return frequencies[soundName] || 440;
    }

    /**
     * Internal logging
     */
    log(...args) {
        if (this.configManager?.getSystemConfig('audio')?.debugMode) {
            console.log('[AudioSystem]', ...args);
        }
    }
}

export default AudioSystem;