import IGameSystem from '../interfaces/IGameSystem.js';

/**
 * MetricsSystem - Centralized Game Metrics & Analytics
 * 
 * Extracted from GameManager and GameBoard to eliminate mixed concerns.
 * Provides centralized tracking of all game metrics and statistics.
 * 
 * Responsibilities:
 * - Performance metrics (PPS, APM, efficiency)
 * - Line clear statistics (singles, doubles, T-spins, combos)
 * - Board analysis (holes, roughness, height)
 * - Play session tracking (time, pieces placed, etc.)
 * - High score management
 * - Statistical analysis and reporting
 */
export default class MetricsSystem extends IGameSystem {
    constructor() {
        super('MetricsSystem', ['StorageSystem']);
        
        // Settings API integration
        this.fpsDisplayEnabled = false; // Default disabled
        
        // FPS monitoring properties
        this.fpsMonitoringActive = false;
        this.fpsFrameCount = 0;
        this.fpsLastTime = 0;
        this.fpsValues = [];
    }

    async onInitialize() {
        this.storageSystem = this.dependentSystems.StorageSystem;
        this.eventSystem = this.systemFactory.eventSystem;
        
        this.config = this.config.metrics || {
            trackPerformance: true,
            trackBoardAnalysis: true,
            persistStatistics: true,
            sessionTimeouts: {
                inactivityThreshold: 30000, // 30 seconds
                sessionEndThreshold: 300000 // 5 minutes
            }
        };

        // Initialize metrics state
        this.resetAllMetrics();
        await this.loadPersistedMetrics();
        
        this.setupEventListeners();
        this.log('MetricsSystem initialized');
    }

    async onStart() {
        this.startNewSession();
        this.log('MetricsSystem started - new session');
    }

    async onStop() {
        this.endCurrentSession();
        await this.persistCurrentMetrics();
        this.log('MetricsSystem stopped');
    }

    resetAllMetrics() {
        // Current game session metrics
        this.currentGame = {
            score: 0,
            lines: 0,
            level: 1,
            pieces: 0,
            startTime: Date.now(), // Initialize with current time to prevent warnings
            endTime: null,
            gameTime: 0,
            activePlayTime: 0
        };

        // Line clearing statistics
        this.lineClearStats = {
            singles: 0,
            doubles: 0,
            triples: 0,
            tetrises: 0,
            tSpins: {
                mini: 0,
                single: 0,
                double: 0,
                triple: 0
            },
            perfectClears: 0,
            combos: {
                current: 0,
                max: 0,
                total: 0
            }
        };

        // Performance metrics
        this.performance = {
            pps: 0, // Pieces Per Second
            apm: 0, // Actions Per Minute  
            efficiency: 0, // Lines per piece ratio
            lastActionTime: 0,
            actionCount: 0,
            measurements: []
        };

        // Board analysis metrics
        this.boardAnalysis = {
            averageHeight: 0,
            maxHeight: 0,
            roughness: 0,
            holes: 0,
            wells: 0,
            dependencies: 0
        };

        // All-time statistics
        if (!this.allTimeStats) {
            this.allTimeStats = {
                totalGames: 0,
                totalScore: 0,
                totalLines: 0,
                totalPieces: 0,
                totalPlayTime: 0,
                highScores: [],
                bestPPS: 0,
                bestAPM: 0,
                longestCombo: 0,
                mostLines: 0
            };
        }

        // Current session tracking
        this.sessionStats = {
            sessionStart: Date.now(),
            gamesPlayed: 0,
            totalSessionTime: 0,
            averageGameTime: 0,
            bestGameScore: 0
        };
    }

    setupEventListeners() {
        if (!this.eventSystem) return;

        // 🐟 SAUBERE ARCHITEKTUR: NUR ein Event pro Funktion
        // Nur auf game.gameStarted hören (von GameManager emittiert)
        this.eventSystem.on('game.gameStarted', (gameData) => {
            this.onGameStart();
        });

        // 🐟 ENTFERNT: Doppelte Event-Listener für GAME_START, FIRST_GAME_START
        // this.eventSystem.on('GAME_START', () => this.onGameStart());
        // this.eventSystem.on('FIRST_GAME_START', () => this.onGameStart());

        this.eventSystem.on('GAME_END', (data) => this.onGameEnd(data));
        this.eventSystem.on('GAME_PAUSE', () => this.onGamePause());
        this.eventSystem.on('GAME_RESUME', () => this.onGameResume());

        // 🐟 CLEAN: Gameplay events for performance tracking
        this.eventSystem.on('PIECE_SPAWNED', (data) => this.onPieceSpawned(data));
        this.eventSystem.on('PIECE_LOCKED', (data) => this.onPieceLocked(data));
        this.eventSystem.on('LINES_CLEARED', (data) => this.onLineClear(data));
        this.eventSystem.on('LEVEL_UP', (data) => this.onLevelUp(data));
        this.eventSystem.on('SCORE_UPDATE', (data) => this.onScoreUpdate(data));

        // Board analysis events
        this.eventSystem.on('BOARD_ANALYSIS_REQUEST', () => this.analyzeCurrentBoard());
        this.eventSystem.on('BOARD_STATE_CHANGED', (data) => this.updateBoardAnalysis(data));

        // Input events for performance tracking
        this.eventSystem.on('PLAYER_ACTION', (data) => this.trackPlayerAction(data));

        // Listen for graphics settings changes (Clean Architecture)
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
            console.log(`[MetricsSystem] Graphics setting changed: ${setting} = ${value}`);
            
            // Validate input data (P2: VALIDATE_ALL)
            if (!setting || typeof setting !== 'string') {
                console.error('[MetricsSystem] Invalid setting name:', setting);
                return;
            }
            
            // Handle specific metrics settings
            switch (setting) {
                case 'fpsDisplay':
                    this.setFPSDisplayEnabled(Boolean(value));
                    break;
                default:
                    // Other graphics settings handled by other systems
                    console.log(`[MetricsSystem] Graphics setting '${setting}' not handled by MetricsSystem`);
            }
            
        } catch (error) {
            console.error('[MetricsSystem] Error handling graphics setting change:', error);
        }
    }

    // === Settings API Methods (Clean Architecture) ===

    /**
     * Enable/disable FPS display overlay
     */
    setFPSDisplayEnabled(enabled) {
        this.fpsDisplayEnabled = Boolean(enabled);
        
        // Update FPS display visibility
        this.updateFPSDisplay();
        
        console.log(`[MetricsSystem] FPS display ${enabled ? 'enabled' : 'disabled'}`);
        
        // Emit event for UI update
        if (this.eventSystem) {
            this.eventSystem.emit('FPS_DISPLAY_UPDATED', {
                enabled: enabled
            });
        }
    }

    /**
     * Update FPS display visibility
     */
    updateFPSDisplay() {
        const fpsElement = document.getElementById('fps-display-overlay');
        
        if (this.fpsDisplayEnabled) {
            console.log('[MetricsSystem] FPS display should be visible');
            
            // Create FPS display element if it doesn't exist
            if (!fpsElement) {
                this.createFPSDisplayElement();
            } else {
                fpsElement.style.display = 'block';
            }
            
            // Start FPS monitoring if not already running
            if (!this.fpsMonitoringActive) {
                this.startFPSMonitoring();
            }
        } else {
            console.log('[MetricsSystem] FPS display should be hidden');
            
            if (fpsElement) {
                fpsElement.style.display = 'none';
            }
            
            // Stop FPS monitoring
            this.stopFPSMonitoring();
        }
    }

    /**
     * Create FPS display overlay element
     */
    createFPSDisplayElement() {
        const fpsElement = document.createElement('div');
        fpsElement.id = 'fps-display-overlay';
        fpsElement.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            background: rgba(0, 0, 0, 0.7);
            color: #00ff00;
            padding: 8px 12px;
            font-family: 'Courier New', monospace;
            font-size: 14px;
            font-weight: bold;
            border-radius: 4px;
            z-index: 10000;
            user-select: none;
            pointer-events: none;
            border: 1px solid rgba(0, 255, 0, 0.3);
        `;
        fpsElement.textContent = 'FPS: --';
        
        document.body.appendChild(fpsElement);
        console.log('[MetricsSystem] FPS display element created');
    }

    /**
     * Start FPS monitoring
     */
    startFPSMonitoring() {
        if (this.fpsMonitoringActive) return;
        
        this.fpsMonitoringActive = true;
        this.fpsFrameCount = 0;
        this.fpsLastTime = performance.now();
        this.fpsValues = [];
        
        const updateFPS = () => {
            if (!this.fpsMonitoringActive) return;
            
            const currentTime = performance.now();
            this.fpsFrameCount++;
            
            // Update FPS every 500ms
            if (currentTime - this.fpsLastTime >= 500) {
                const deltaTime = currentTime - this.fpsLastTime;
                const fps = Math.round((this.fpsFrameCount * 1000) / deltaTime);
                
                // Store FPS values for averaging (keep last 10 readings)
                this.fpsValues.push(fps);
                if (this.fpsValues.length > 10) {
                    this.fpsValues.shift();
                }
                
                // Calculate average FPS
                const avgFPS = Math.round(this.fpsValues.reduce((a, b) => a + b, 0) / this.fpsValues.length);
                
                // Update display
                this.updateFPSDisplayValue(fps, avgFPS);
                
                // Reset counters
                this.fpsFrameCount = 0;
                this.fpsLastTime = currentTime;
            }
            
            requestAnimationFrame(updateFPS);
        };
        
        requestAnimationFrame(updateFPS);
        console.log('[MetricsSystem] FPS monitoring started');
    }

    /**
     * Stop FPS monitoring
     */
    stopFPSMonitoring() {
        this.fpsMonitoringActive = false;
        console.log('[MetricsSystem] FPS monitoring stopped');
    }

    /**
     * Update FPS display value
     */
    updateFPSDisplayValue(currentFPS, avgFPS) {
        const fpsElement = document.getElementById('fps-display-overlay');
        if (!fpsElement) return;
        
        // Color code based on FPS performance
        let color = '#00ff00'; // Green for good FPS (60+)
        if (currentFPS < 30) {
            color = '#ff0000'; // Red for poor FPS
        } else if (currentFPS < 45) {
            color = '#ffaa00'; // Orange for mediocre FPS
        } else if (currentFPS < 55) {
            color = '#ffff00'; // Yellow for decent FPS
        }
        
        fpsElement.style.color = color;
        fpsElement.textContent = `FPS: ${currentFPS} (${avgFPS})`;
    }

    // === Game Session Management ===

    startNewSession() {
        this.sessionStats.sessionStart = Date.now();
        this.sessionStats.gamesPlayed = 0;
    }

    endCurrentSession() {
        const sessionDuration = Date.now() - this.sessionStats.sessionStart;
        this.sessionStats.totalSessionTime = sessionDuration;
        
        if (this.sessionStats.gamesPlayed > 0) {
            this.sessionStats.averageGameTime = sessionDuration / this.sessionStats.gamesPlayed;
        }
    }

    onGameStart() {
        // 🐟 CLEAN ARCHITECTURE: MetricsSystem resettet Performance Metrics bei Game Start
        this.currentGame.startTime = Date.now();
        this.currentGame.gameTime = 0;
        this.currentGame.activePlayTime = 0;
        this.currentGame.pieces = 0;
        
        // 🐟 FIX: Reset ALLE game metrics to 0 (nicht nur pieces!)
        this.currentGame.score = 0;
        this.currentGame.level = 1;
        this.currentGame.lines = 0; // 🐟 BUGFIX: Lines explizit auf 0 setzen wie Score/Level
        
        // 🐟 FIX: Reset Performance Metrics (PPS, APM) 
        this.performance.pps = 0;
        this.performance.apm = 0;
        this.performance.lastActionTime = Date.now();
        this.performance.actionCount = 0;
        this.performance.measurements = [];
        
        this.sessionStats.gamesPlayed++;
        // 🐟 ARCHITEKTUR FIX: GameOrchestrator emittiert UI_UPDATE mit konsolidierten Daten
        // MetricsSystem macht KEINE separaten UI_UPDATE Events mehr
    }

    onGameEnd(data) {
        this.currentGame.endTime = Date.now();
        this.currentGame.gameTime = this.currentGame.endTime - this.currentGame.startTime;
        
        this.updateAllTimeStatistics();
        this.updateSessionStatistics();
        
        if (this.config.persistStatistics) {
            this.persistCurrentMetrics();
        }

        this.eventSystem.emit('METRICS_GAME_COMPLETE', {
            gameStats: { ...this.currentGame },
            performance: { ...this.performance },
            lineClearStats: { ...this.lineClearStats },
            boardAnalysis: { ...this.boardAnalysis }
        });
    }

    onGamePause() {
        // Performance tracking stops during pause
        this.performance.pauseTime = Date.now();
    }

    onGameResume() {
        if (this.performance.pauseTime) {
            // Resume performance tracking
            this.performance.lastActionTime = Date.now();
            delete this.performance.pauseTime;
        }
    }

    // === Gameplay Event Handlers ===

    onPieceSpawned(data) {
        // Track piece spawning for PPS calculation
        this.currentGame.pieces++;
        this.trackPlayerAction({ type: 'piece_spawn' });
        this.updatePerformanceMetrics();
    }

    onPieceLocked(data) {
        this.trackPlayerAction({ type: 'piece_lock', timestamp: Date.now() });
        this.updatePerformanceMetrics();
    }

    onLineClear(data) {
        // 🐟 BUGFIX: LineClearCoordinator sendet 'lines' als Array und 'count' als Number!
        const { lines, count, isTSpin, isMini, isPerfectClear } = data;
        const linesCleared = count || lines?.length || 0; // count ist die Anzahl, lines ist das Array
        // 🐟 FIX: Verwende count (number) statt lines (array) für Addition
        this.currentGame.lines += linesCleared;
        
        // Track line clear types
        switch(linesCleared) {
            case 1: 
                if (isTSpin) {
                    this.lineClearStats.tSpins.single++;
                } else {
                    this.lineClearStats.singles++;
                }
                break;
            case 2:
                if (isTSpin) {
                    this.lineClearStats.tSpins.double++;
                } else {
                    this.lineClearStats.doubles++;
                }
                break;
            case 3:
                if (isTSpin) {
                    this.lineClearStats.tSpins.triple++;
                } else {
                    this.lineClearStats.triples++;
                }
                break;
            case 4:
                this.lineClearStats.tetrises++;
                break;
        }

        // Track T-spin mini
        if (isTSpin && isMini) {
            this.lineClearStats.tSpins.mini++;
        }

        // Track perfect clear
        if (isPerfectClear) {
            this.lineClearStats.perfectClears++;
        }

        // Update combo tracking
        this.updateComboStats(linesCleared > 0);
        this.updatePerformanceMetrics();
        
        // 🐟 ARCHITEKTUR FIX: GameOrchestrator emittiert UI_UPDATE mit konsolidierten Daten
        // MetricsSystem macht KEINE separaten UI_UPDATE Events mehr
    }

    onScoreUpdate(data) {
        this.currentGame.score = data.score;
        this.currentGame.level = data.level || this.currentGame.level;
    }

    onLevelUp(data) {
        this.currentGame.level = data.level;
    }

    // === Performance Tracking ===

    trackPlayerAction(data) {
        const now = Date.now();
        this.performance.actionCount++;
        
        // Store measurement for sliding window calculation
        this.performance.measurements.push({
            timestamp: now,
            type: data.type
        });

        // Keep only last 60 seconds of measurements
        const cutoff = now - 60000;
        this.performance.measurements = this.performance.measurements.filter(m => m.timestamp > cutoff);
        
        this.performance.lastActionTime = now;
    }

    updatePerformanceMetrics() {
        const now = Date.now();
        const gameTime = (now - this.currentGame.startTime) / 1000; // seconds
        
        // 🐟 SAUBERE ARCHITEKTUR: Korrekte Metrics nur mit gültiger startTime
        if (this.currentGame.startTime && this.currentGame.pieces > 0) {
            // 🐟 FIX: Minimum gameTime threshold für realistische PPS (3 Sekunden)
            const minGameTime = Math.max(gameTime, 3.0);
            
            // Calculate PPS (Pieces Per Second) - verhindert unrealistische Werte bei kurzer gameTime
            this.performance.pps = minGameTime > 0 ? this.currentGame.pieces / minGameTime : 0;
            
            // Calculate APM (Actions Per Minute) - gleitender Durchschnitt über tatsächliche Zeitspanne
            const recentPlayerActions = this.performance.measurements.filter(m => 
                now - m.timestamp <= 60000 && 
                ['move', 'rotate', 'drop', 'hold'].includes(m.type) // Only count real player actions
            );
            
            // APM = (Aktionen in Zeitfenster) / (tatsächliche Zeit in Minuten)
            const timeWindowMinutes = Math.min(gameTime / 60, 1); // Max 1 Minute Fenster
            this.performance.apm = timeWindowMinutes > 0 ? (recentPlayerActions.length / timeWindowMinutes) : 0;
            
            // Calculate efficiency (lines per piece)
            this.performance.efficiency = this.currentGame.pieces > 0 
                ? this.currentGame.lines / this.currentGame.pieces 
                : 0;
            // 🐟 ARCHITEKTUR FIX: GameOrchestrator emittiert UI_UPDATE alle 500ms mit konsolidierten Daten
            // MetricsSystem macht KEINE separaten UI_UPDATE Events mehr
            
        } else if (!this.currentGame.startTime) {
            // 🐟 SAUBERE ARCHITEKTUR: startTime fehlt - das ist ein Problem
            this.performance.pps = 0;
            this.performance.apm = 0;
            this.performance.efficiency = 0;
        }
    }

    updateComboStats(lineCleared) {
        if (lineCleared) {
            this.lineClearStats.combos.current++;
            this.lineClearStats.combos.total++;
            
            if (this.lineClearStats.combos.current > this.lineClearStats.combos.max) {
                this.lineClearStats.combos.max = this.lineClearStats.combos.current;
            }
        } else {
            this.lineClearStats.combos.current = 0;
        }
    }

    // === Board Analysis ===

    updateBoardAnalysis(boardData) {
        if (!this.config.trackBoardAnalysis || !boardData.grid) return;

        const grid = boardData.grid;
        const width = boardData.width || 10;
        const height = boardData.height || 20;

        // Calculate heights for each column
        const columnHeights = [];
        for (let col = 0; col < width; col++) {
            let height = 0;
            for (let row = 0; row < height; row++) {
                if (grid[row][col].type !== 'EMPTY') {
                    height = height - row;
                    break;
                }
            }
            columnHeights.push(height);
        }

        // Calculate metrics
        this.boardAnalysis.maxHeight = Math.max(...columnHeights);
        this.boardAnalysis.averageHeight = columnHeights.reduce((a, b) => a + b, 0) / width;
        
        // Calculate roughness (sum of height differences between adjacent columns)
        this.boardAnalysis.roughness = 0;
        for (let i = 0; i < width - 1; i++) {
            this.boardAnalysis.roughness += Math.abs(columnHeights[i] - columnHeights[i + 1]);
        }

        // Count holes
        this.boardAnalysis.holes = this.countBoardHoles(grid, width, height);
    }

    countBoardHoles(grid, width, height) {
        let holes = 0;
        for (let col = 0; col < width; col++) {
            let foundBlock = false;
            for (let row = 0; row < height; row++) {
                if (grid[row][col].type !== 'EMPTY') {
                    foundBlock = true;
                } else if (foundBlock) {
                    holes++;
                }
            }
        }
        return holes;
    }

    // === Statistics Management ===

    updateAllTimeStatistics() {
        this.allTimeStats.totalGames++;
        this.allTimeStats.totalScore += this.currentGame.score;
        this.allTimeStats.totalLines += this.currentGame.lines;
        this.allTimeStats.totalPieces += this.currentGame.pieces;
        this.allTimeStats.totalPlayTime += this.currentGame.gameTime;

        // Update bests
        this.allTimeStats.bestPPS = Math.max(this.allTimeStats.bestPPS, this.performance.pps);
        this.allTimeStats.bestAPM = Math.max(this.allTimeStats.bestAPM, this.performance.apm);
        this.allTimeStats.longestCombo = Math.max(this.allTimeStats.longestCombo, this.lineClearStats.combos.max);
        this.allTimeStats.mostLines = Math.max(this.allTimeStats.mostLines, this.currentGame.lines);

        // Update high scores (keep top 10)
        this.updateHighScores(this.currentGame.score);
    }

    updateHighScores(score) {
        const entry = {
            score: score,
            lines: this.currentGame.lines,
            level: this.currentGame.level,
            date: new Date().toISOString(),
            pps: this.performance.pps,
            efficiency: this.performance.efficiency
        };

        this.allTimeStats.highScores.push(entry);
        this.allTimeStats.highScores.sort((a, b) => b.score - a.score);
        this.allTimeStats.highScores = this.allTimeStats.highScores.slice(0, 10);
    }

    updateSessionStatistics() {
        if (this.currentGame.score > this.sessionStats.bestGameScore) {
            this.sessionStats.bestGameScore = this.currentGame.score;
        }
    }

    // === Data Access Methods ===

    getCurrentGameMetrics() {
        // Update live game time for UI display
        if (this.currentGame.startTime) {
            this.currentGame.gameTime = Date.now() - this.currentGame.startTime;
        } else {
        }
        
        return {
            ...this.currentGame,
            performance: { ...this.performance },
            lineClearStats: { ...this.lineClearStats },
            boardAnalysis: { ...this.boardAnalysis }
        };
    }

    getAllTimeStatistics() {
        return { ...this.allTimeStats };
    }

    getSessionStatistics() {
        return { ...this.sessionStats };
    }

    getHighScores() {
        return [...this.allTimeStats.highScores];
    }

    // === Persistence ===

    async persistCurrentMetrics() {
        if (!this.storageSystem) return;

        try {
            // Use correct StorageSystem API - saveStatistics instead of save
            const statsToSave = {
                allTime: this.allTimeStats,
                session: this.sessionStats
            };
            await this.storageSystem.saveStatistics(statsToSave);
            this.log('Metrics persisted successfully');
        } catch (error) {
            this.log('Failed to persist metrics:', error);
        }
    }

    async loadPersistedMetrics() {
        if (!this.storageSystem) return;

        try {
            // Use correct StorageSystem API - loadStatistics instead of load
            const stats = await this.storageSystem.loadStatistics();
            if (stats && stats.allTime) {
                this.allTimeStats = { ...this.allTimeStats, ...stats.allTime };
            }
            if (stats && stats.session) {
                this.sessionStats = { ...this.sessionStats, ...stats.session };
            }

            this.log('Metrics loaded from persistence');
        } catch (error) {
            this.log('Failed to load persisted metrics:', error);
        }
    }

    // Alias method for GameOrchestrator compatibility
    getCurrentMetrics() {
        return this.getCurrentGameMetrics();
    }

    log(message, data = null) {
        if (data) {
        } else {
        }
    }
}