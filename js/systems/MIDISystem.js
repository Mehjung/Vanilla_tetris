/**
 * 🎵 MIDI System - Tone.js Implementation
 * Handles background music and sound effects using Tone.js
 * Supports real MIDI file playback with proper browser audio policies
 */

import IGameSystem from '../interfaces/IGameSystem.js';

class MIDISystem extends IGameSystem {
    constructor() {
        super('MIDISystem', ['ConfigManager', 'StorageSystem']);
        
        // Tone.js loading and state
        this.toneLoaded = false;
        this.toneStarted = false;
        this.currentSynth = null;
        this.currentPart = null;
        
        // MIDI playback state
        this.currentSynths = []; // Multiple synths for MIDI tracks
        this.currentParts = [];  // Multiple parts for MIDI tracks
        this.midiCache = new Map(); // Cache parsed MIDI data
        
        // Volume settings
        this.volumes = {
            master: 1.0,
            music: 0.5,
            sfx: 0.8
        };
        
        // Audio state
        this.isInitialized = false;
        this.isMuted = false;
        this.audioContextReady = false;
        
        // Current playback state
        this.currentTheme = 'classic';
        this.isPlaying = false;
        
        // Theme mapping to MIDI files
        this.availableThemes = ['classic', 'modern', 'retro'];
        this.midiFiles = {
            'classic': 'midi/DayOfTheTentacle-Theme.mid',
            'modern': 'midi/TYRIAN_SpaceJourney1.mid', 
            'retro': 'midi/mi4microgroggery.mid'
        };
        
        // Theme-based musical patterns (fallback when MIDI parsing isn't needed)
        this.themePatterns = {
            'classic': {
                notes: ["C4", "E4", "G4", "C5", "G4", "E4", "C4"],
                durations: ["4n", "4n", "4n", "2n", "4n", "4n", "2n"],
                tempo: 120
            },
            'modern': {
                notes: ["A3", "C4", "E4", "A4", "E4", "C4", "A3", "C4"],
                durations: ["8n", "8n", "4n", "4n", "4n", "8n", "8n", "2n"],
                tempo: 140
            },
            'retro': {
                notes: ["D3", "F#3", "A3", "D4", "A3", "F#3", "D3"],
                durations: ["4n", "4n", "4n", "2n", "4n", "4n", "2n"],
                tempo: 100
            }
        };
        
        // Sound effects (will use Tone.js oscillators)
        this.sfxSynths = new Map();
        
        // Error tracking for debugging
        this.errors = [];
        this.debugMode = true;
    }

    /**
     * Load Tone.js dynamically to avoid AudioContext warnings
     */
    async loadToneJS() {
        if (this.toneLoaded) {
            return true;
        }
        
        try {
            this.log('Loading Tone.js and MIDI parser dynamically...');
            
            // Load Tone.js
            const toneScript = document.createElement('script');
            toneScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/tone/14.8.49/Tone.js';
            
            await new Promise((resolve, reject) => {
                toneScript.onload = resolve;
                toneScript.onerror = reject;
                document.head.appendChild(toneScript);
            });
            
            // Load MIDI parser - using a different CDN
            const midiScript = document.createElement('script');
            midiScript.src = 'https://unpkg.com/@tonejs/midi@2.0.28/build/Midi.js';
            
            await new Promise((resolve, reject) => {
                midiScript.onload = resolve;
                midiScript.onerror = reject;
                document.head.appendChild(midiScript);
            });
            
            // Verify libraries are available
            if (!window.Tone) {
                throw new Error('Tone.js failed to load');
            }
            if (!window.Midi) {
                throw new Error('MIDI Parser failed to load');
            }
            
            this.toneLoaded = true;
            this.log('Tone.js and MIDI parser loaded successfully');
            return true;
            
        } catch (error) {
            this.logError('Failed to load audio libraries:', error);
            return false;
        }
    }

    /**
     * Initialize MIDISystem - Sets up basic state without user gesture
     */
    async onInitialize() {
        this.configManager = this.dependentSystems.ConfigManager;
        this.storageSystem = this.dependentSystems.StorageSystem;
        
        // Load settings from storage
        await this.loadAudioSettings();
        
        // Set debug mode from config
        const audioConfig = this.configManager?.getSystemConfig('audio');
        this.debugMode = audioConfig?.debugMode || true;
        
        this.isInitialized = true;
        this.log('MIDISystem initialized - Tone.js will start on user gesture');
    }

    /**
     * Start lifecycle - Set up event listeners
     */
    async onStart() {
        // Listen for audio settings changes
        if (this.systemFactory?.eventSystem) {
            this.systemFactory.eventSystem.on('SETTING_CHANGED', (data) => {
                if (data.category === 'audio') {
                    this.handleAudioSettingChanged(data);
                }
            });
            
            // Listen for game events that should trigger sounds
            this.systemFactory.eventSystem.on('PIECE_LOCKED', () => this.playGameSound('piece_lock'));
            this.systemFactory.eventSystem.on('LINE_CLEAR', (data) => {
                if (data.linesCleared === 4) {
                    this.playGameSound('tetris');
                } else {
                    this.playGameSound('line_clear');
                }
            });
            this.systemFactory.eventSystem.on('LEVEL_UP', () => this.playGameSound('level_up'));
            this.systemFactory.eventSystem.on('GAME_OVER', () => this.playGameSound('game_over'));
        }
        
        this.log('MIDISystem started - Event listeners registered');
    }

    /**
     * Stop lifecycle
     */
    async onStop() {
        this.stopAllSounds();
        this.stopMusic();
        await this.saveAudioSettings();
        this.log('MIDISystem stopped');
    }

    /**
     * Initialize Tone.js on first user gesture (required by browsers)
     */
    async initializeOnUserGesture() {
        if (this.audioContextReady) {
            return true;
        }

        try {
            this.log('Initializing Tone.js system (loading and starting)...');
            
            // STEP 1: Load Tone.js dynamically
            const loaded = await this.loadToneJS();
            if (!loaded) {
                throw new Error('Failed to load Tone.js');
            }
            
            // STEP 2: Start Tone.js AudioContext
            if (!window._toneStarted) {
                window._toneStarted = true;
                await Tone.start();
                this.log('Tone.js AudioContext started');
            }
            
            // STEP 3: Verify AudioContext is running
            if (Tone.context.state !== 'running') {
                throw new Error('Tone.js AudioContext not running after start');
            }
            
            this.toneStarted = window._toneStarted || false;
            this.log('Tone.js status checked');
            
            // Initialize sound effect synths
            await this.initializeSoundEffects();
            
            // Set audioContextReady
            this.audioContextReady = true;
            
            // Start background music if not muted
            if (!this.isMuted) {
                await this.playMusic(this.currentTheme, { loop: true });
            }
            
            this.log('Tone.js system initialized successfully');
            return true;
            
        } catch (error) {
            this.logError('Failed to initialize Tone.js system:', error);
            return false;
        }
    }

    /**
     * Initialize sound effect synthesizers
     */
    async initializeSoundEffects() {
        // Double-check that Tone.js is loaded and AudioContext is running
        if (!this.toneLoaded || !window.Tone || !this.toneStarted) {
            throw new Error('Cannot initialize sound effects: Tone.js not loaded or started');
        }
        
        if (Tone.context.state !== 'running') {
            throw new Error('Cannot initialize sound effects: AudioContext not running');
        }
        
        const soundDefinitions = {
            'move': { type: 'square', freq: 220, duration: 0.05 },
            'rotate': { type: 'sawtooth', freq: 330, duration: 0.08 },
            'drop': { type: 'triangle', freq: 440, duration: 0.12 },
            'lock': { type: 'square', freq: 880, duration: 0.15 },
            'line_clear': { type: 'sine', freq: 660, duration: 0.3 },
            'tetris': { type: 'square', freq: 1320, duration: 0.5 },
            'level_up': { type: 'sine', freq: 1760, duration: 0.6 },
            'game_over': { type: 'triangle', freq: 110, duration: 1.0 },
            'hold': { type: 'sawtooth', freq: 550, duration: 0.1 },
            'pause': { type: 'sine', freq: 440, duration: 0.2 },
            'menu_select': { type: 'square', freq: 880, duration: 0.1 },
            'menu_back': { type: 'triangle', freq: 660, duration: 0.1 }
        };

        for (const [soundName, config] of Object.entries(soundDefinitions)) {
            try {
                const synth = new Tone.Oscillator({
                    type: config.type,
                    frequency: config.freq
                }).toDestination();
                
                this.sfxSynths.set(soundName, { synth, config });
            } catch (error) {
                this.logError(`Failed to create synth for ${soundName}:`, error);
            }
        }
        
        this.log(`Initialized ${this.sfxSynths.size} sound effect synths`);
    }

    /**
     * Load and parse a MIDI file for direct playback
     */
    async loadMidiFile(themeName) {
        if (this.midiCache.has(themeName)) {
            return this.midiCache.get(themeName);
        }
        
        const midiPath = this.midiFiles[themeName];
        if (!midiPath) {
            this.log(`No MIDI file for theme: ${themeName}`);
            return null;
        }
        
        try {
            this.log(`Loading MIDI file: ${midiPath}`);
            
            // Fetch the MIDI file
            const response = await fetch(midiPath);
            if (!response.ok) {
                throw new Error(`Failed to fetch MIDI file: ${response.status}`);
            }
            
            const arrayBuffer = await response.arrayBuffer();
            const midiData = new Midi(arrayBuffer);
            
            // Cache the parsed MIDI data (not converted to pattern)
            this.midiCache.set(themeName, midiData);
            
            this.log(`MIDI file loaded successfully: ${themeName} (${midiData.tracks.length} tracks)`);
            return midiData;
            
        } catch (error) {
            this.logError(`Failed to load MIDI file ${midiPath}:`, error);
            return null;
        }
    }

    /**
     * Play MIDI data directly with Tone.js
     */
    playMidiDirectly(midiData, themeName, options = {}) {
        try {
            this.log(`Setting up direct MIDI playback for ${themeName}`);
            
            // Set tempo from MIDI
            if (midiData.header.tempos.length > 0) {
                Tone.Transport.bpm.value = midiData.header.tempos[0].bpm;
                this.log(`MIDI tempo: ${midiData.header.tempos[0].bpm} BPM`);
            }
            
            // Create synths for different tracks/channels  
            const synths = [];
            const parts = [];
            
            // Process each track
            midiData.tracks.forEach((track, trackIndex) => {
                if (track.notes.length === 0) return;
                
                // Create a synth for this track
                const synth = new Tone.Synth( {
                    oscillator: { type: 'triangle' },
                    envelope: { attack: 0.02, decay: 0.1, sustain: 0.3, release: 0.3 }
                }).toDestination();
                
                // Set volume
                const volume = this.volumes.music * this.volumes.master;
                synth.volume.value = Tone.gainToDb(Math.max(0.01, volume * 0.4));
                
                synths.push(synth);
                
                // Create events for all notes in this track (API-compliant velocity)
                const events = track.notes.map(note => ({
                    time: note.time,
                    note: note.name,
                    duration: note.duration,
                    velocity: note.velocity
                }));
                
                // Create a Tone.Part for this track
                const part = new Tone.Part((time, event) => {
                    synth.triggerAttackRelease(
                        event.note, 
                        event.duration, 
                        time, 
                        event.velocity
                    );
                }, events);
                
                // Set looping if requested
                if (options.loop !== false) {
                    part.loop = true;
                    part.loopEnd = midiData.duration;
                }
                
                parts.push(part);
                this.log(`Created track ${trackIndex}: ${track.notes.length} notes`);
            });
            
            // Store references for cleanup
            this.currentSynths = synths;
            this.currentParts = parts;
            
            // Start all parts
            parts.forEach(part => part.start(0));
            Tone.Transport.start();
            
            this.log(`Direct MIDI playback started: ${themeName} (${synths.length} tracks)`);
            return true;
            
        } catch (error) {
            this.logError(`Error in direct MIDI playback for ${themeName}:`, error);
            return false;
        }
    }

    /**
     * Handle audio setting changes
     */
    handleAudioSettingChanged(data) {
        const { setting, value } = data;
        
        switch (setting) {
            case 'masterVolume':
                this.setMasterVolume(value / 100);
                break;
            case 'musicVolume':
                this.setMusicVolume(value / 100);
                break;
            case 'sfxVolume':
                this.setSFXVolume(value / 100);
                break;
            case 'audioTheme':
                this.setAudioTheme(value);
                break;
            default:
                this.log(`Unknown audio setting: ${setting}`);
        }
    }

    /**
     * Play a sound effect using Tone.js
     */
    async playSound(soundName, options = {}) {
        if (!this.isInitialized || this.isMuted || !this.toneStarted) {
            return null;
        }

        // Ensure Tone.js is ready
        if (!this.audioContextReady) {
            const initialized = await this.initializeOnUserGesture();
            if (!initialized) {
                return null;
            }
        }

        const synthData = this.sfxSynths.get(soundName);
        if (!synthData) {
            this.log(`Sound not found: ${soundName}`);
            return null;
        }

        try {
            const { synth, config } = synthData;
            
            // Double-check AudioContext is running before creating new oscillators
            if (!this.toneLoaded || !this.toneStarted || Tone.context.state !== 'running') {
                this.log(`Cannot play sound ${soundName}: Tone.js not ready`);
                return null;
            }
            
            // Calculate volume
            const volume = (options.volume || 1.0) * this.volumes.sfx * this.volumes.master;
            
            // Create and play the sound
            const soundSynth = new Tone.Oscillator({
                type: config.type,
                frequency: config.freq
            }).toDestination();
            
            soundSynth.volume.value = Tone.gainToDb(Math.max(0.01, volume * 0.3)); // ← Balance SFX with music
            soundSynth.start();
            soundSynth.stop(`+${config.duration}`);
            
            this.log(`Playing sound: ${soundName}`);
            return { soundSynth, soundName };
            
        } catch (error) {
            this.logError(`Error playing sound ${soundName}:`, error);
            return null;
        }
    }

    /**
     * Play game-specific sound effects
     */
    async playGameSound(action, options = {}) {
        return await this.playSound(action, options);
    }

    /**
     * Stop all sounds
     */
    stopAllSounds() {
        // Tone.js handles sound cleanup automatically
        this.log('Stopped all sounds');
    }

    /**
     * Play background music using Tone.js patterns
     */
    async playMusic(themeName, options = {}) {
        if (!this.isInitialized) {
            this.log('playMusic failed: System not initialized');
            return false;
        }

        try {
            // Stop current music
            this.stopMusic();

            if (this.isMuted) {
                this.log('playMusic failed: System is muted');
                return false;
            }

            // Ensure Tone.js is ready
            if (!this.audioContextReady) {
                this.log('Tone.js not ready, initializing...');
                const initialized = await this.initializeOnUserGesture();
                if (!initialized) {
                    this.log('playMusic failed: Tone.js initialization failed');
                    return false;
                }
            }

            // Try to load MIDI file first
            this.log(`Loading MIDI for theme: ${themeName}`);
            const midiData = await this.loadMidiFile(themeName);
            
            if (midiData) {
                // Play MIDI directly
                this.log(`Playing MIDI file directly for ${themeName}`);
                const success = this.playMidiDirectly(midiData, themeName, options);
                if (success) {
                    this.isPlaying = true;
                    this.currentTheme = themeName;
                    this.log(`Direct MIDI playback successful: ${themeName}`);
                    return true;
                }
                this.log(`Direct MIDI playback failed, trying fallback`);
            }
            
            // Fallback to pattern-based playback
            this.log(`Using fallback pattern for ${themeName}`);
            const pattern = this.themePatterns[themeName] || this.themePatterns[this.currentTheme];
            if (!pattern) {
                this.logError(`No pattern found for theme: ${themeName}`);
                return false;
            }

            this.log(`Playing music theme: ${themeName}`);

            // Double-check AudioContext is running before creating Tone.js objects
            if (!this.toneLoaded || !this.toneStarted || Tone.context.state !== 'running') {
                this.log('Cannot play music: Tone.js not ready');
                return false;
            }

            // Set tempo
            Tone.Transport.bpm.value = pattern.tempo;

            // Create synth for music
            this.currentSynth = new Tone.Synth({
                oscillator: { type: 'triangle' },
                envelope: { attack: 0.1, decay: 0.2, sustain: 0.3, release: 0.8 }
            }).toDestination();

            // Set music volume
            const volume = this.volumes.music * this.volumes.master;
            this.currentSynth.volume.value = Tone.gainToDb(Math.max(0.01, volume * 0.3));

            // Create the musical pattern
            this.currentPart = new Tone.Part((time, note) => {
                this.currentSynth.triggerAttackRelease(note.note, note.duration, time);
            }, pattern.notes.map((note, i) => ({
                time: i * Tone.Time(pattern.durations[i]).toSeconds(),
                note: note,
                duration: pattern.durations[i]
            })));

            // Set looping if requested
            if (options.loop !== false) {
                this.currentPart.loop = true;
                this.currentPart.loopEnd = pattern.notes.length * Tone.Time('4n').toSeconds();
            }

            // Start transport and part
            this.currentPart.start(0);
            Tone.Transport.start();
            
            this.isPlaying = true;
            this.log(`Playing Tone.js music: ${themeName} (${pattern.tempo} BPM)`);
            return true;
            
        } catch (error) {
            this.logError('Error playing music:', error);
            return false;
        }
    }

    /**
     * Stop current music
     */
    stopMusic() {
        try {
            // API-compliant Resource-Disposal (MIDI system)
            if (this.currentParts && this.currentParts.length > 0) {
                this.currentParts.forEach(part => {
                    part.stop();
                    part.dispose();  // ← API-required for memory cleanup
                });
                this.currentParts = [];
            }
            
            if (this.currentSynths && this.currentSynths.length > 0) {
                this.currentSynths.forEach(synth => {
                    synth.dispose();  // ← Prevents resource accumulation
                });
                this.currentSynths = [];
            }
            
            // Stop pattern-based synth and part (fallback system)
            if (this.currentPart) {
                this.currentPart.stop();
                this.currentPart.dispose();  // ← API-required cleanup
                this.currentPart = null;
            }
            
            if (this.currentSynth) {
                this.currentSynth.dispose();  // ← Memory cleanup
                this.currentSynth = null;
            }
            
            if (this.toneStarted) {
                Tone.Transport.stop();
            }
            
            this.isPlaying = false;
            this.log('Stopped music (API-compliant cleanup)');
        } catch (error) {
            this.logError('Error stopping music:', error);
        }
    }

    /**
     * Set master volume
     */
    setMasterVolume(volume) {
        this.volumes.master = Math.max(0, Math.min(1, volume));
        this.updateMusicVolume();
        this.log(`Master volume set to: ${Math.round(this.volumes.master * 100)}%`);
    }

    /**
     * Set music volume
     */
    setMusicVolume(volume) {
        this.volumes.music = Math.max(0, Math.min(1, volume));
        this.updateMusicVolume();
        this.log(`Music volume set to: ${Math.round(this.volumes.music * 100)}%`);
    }

    /**
     * Set SFX volume
     */
    setSFXVolume(volume) {
        this.volumes.sfx = Math.max(0, Math.min(1, volume));
        this.log(`SFX volume set to: ${Math.round(this.volumes.sfx * 100)}%`);
    }

    /**
     * Update music volume
     */
    updateMusicVolume() {
        const volume = this.volumes.music * this.volumes.master;
        const dbVolume = this.isMuted ? -Infinity : Tone.gainToDb(Math.max(0.01, volume * 0.3));
        
        // Update MIDI synths (new system)
        if (this.currentSynths && this.currentSynths.length > 0) {
            this.currentSynths.forEach(synth => {
                synth.volume.value = dbVolume;
            });
        }
        
        // Update pattern-based synth (fallback system)
        if (this.currentSynth) {
            this.currentSynth.volume.value = dbVolume;
        }
    }

    /**
     * Toggle mute
     */
    toggleMute() {
        this.isMuted = !this.isMuted;
        
        if (this.isMuted) {
            this.stopMusic();
        } else if (this.audioContextReady) {
            this.playMusic(this.currentTheme, { loop: true });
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

    /**
     * Set audio theme
     */
    async setAudioTheme(themeName) {
        if (!this.availableThemes.includes(themeName)) {
            this.logError(`Invalid audio theme: ${themeName}`);
            return false;
        }

        this.currentTheme = themeName;
        
        // If music is currently playing, switch to new theme
        if (this.isPlaying) {
            await this.playMusic(themeName, { loop: true });
        }
        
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

    /**
     * Load audio settings from storage
     */
    async loadAudioSettings() {
        try {
            if (this.storageSystem) {
                const settings = await this.storageSystem.loadSettings();
                if (settings?.audio) {
                    this.volumes.master = (settings.audio.masterVolume || 70) / 100;
                    this.volumes.music = (settings.audio.musicVolume || 50) / 100;
                    this.volumes.sfx = (settings.audio.sfxVolume || 80) / 100;
                    this.currentTheme = settings.audio.audioTheme || 'classic';
                    this.log('Audio settings loaded from storage');
                }
            }
        } catch (error) {
            this.logError('Failed to load audio settings:', error);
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
                this.log('Audio settings saved to storage');
            }
        } catch (error) {
            this.logError('Failed to save audio settings:', error);
        }
    }

    /**
     * Get system status for debugging
     */
    getStatus() {
        return {
            isInitialized: this.isInitialized,
            audioContextReady: this.audioContextReady,
            toneStarted: this.toneStarted,
            isPlaying: this.isPlaying,
            isMuted: this.isMuted,
            currentTheme: this.currentTheme,
            volumes: this.volumes,
            soundsLoaded: this.sfxSynths.size,
            errors: this.errors.length,
            toneLoaded: this.toneLoaded,
            toneContextState: (this.toneLoaded && this.toneStarted) ? Tone.context.state : 'not started'
        };
    }

    /**
     * Enhanced logging with error tracking
     */
    log(...args) {
        if (this.debugMode) {
            console.log('[MIDISystem]', ...args);
        }
    }

    /**
     * Error logging with tracking
     */
    logError(...args) {
        console.error('[MIDISystem]', ...args);
        this.errors.push({
            timestamp: Date.now(),
            message: args.join(' ')
        });
        
        // Keep only last 10 errors
        if (this.errors.length > 10) {
            this.errors.shift();
        }
    }
}

export default MIDISystem;