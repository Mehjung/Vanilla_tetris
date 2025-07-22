import IGameSystem from '../interfaces/IGameSystem.js';

/**
 * GameBoardCore - Pure Board State Management
 * 
 * Extracted from GameBoard to eliminate cycles and mixed concerns.
 * Contains only pure board state logic without animation or UI concerns.
 * 
 * Responsibilities:
 * - Board grid state management  
 * - Collision detection
 * - Piece placement and validation
 * - Line completion detection
 * - Line removal (triggered by events)
 * - Game over detection
 * - Board analysis data
 * 
 * NO LONGER CONTAINS:
 * - Animation logic (moved to AnimationSystem)
 * - Metrics tracking (moved to MetricsSystem)  
 * - Direct event emissions for animations (cycle-free)
 */
export default class GameBoardCore extends IGameSystem {
    constructor() {
        super('GameBoardCore', ['AnimationSystem', 'MetricsSystem']);
    }

    async onInitialize() {
        this.config = (this.config && this.config.board) ? this.config.board : {
            width: 10,
            height: 20,
            bufferZone: 4 // Hidden rows above visible area
        };

        this.animationSystem = this.dependentSystems.AnimationSystem;
        this.metricsSystem = this.dependentSystems.MetricsSystem;
        this.eventSystem = this.systemFactory.eventSystem;

        // Initialize board state
        this.initializeBoardState();
        this.setupEventListeners();

        this.log('GameBoardCore initialized');
    }

    async onStart() {
        this.resetBoard();
        this.log('GameBoardCore started');
    }

    async onStop() {
        this.log('GameBoardCore stopped');
    }

    initializeBoardState() {
        this.width = this.config.width;
        this.height = this.config.height + this.config.bufferZone;
        this.visibleHeight = this.config.height;
        
        // Board state
        this.grid = [];
        this.pendingLineClear = null;
        this.gameOver = false;
        
        // Cell types
        this.CELL_TYPE = {
            EMPTY: 'EMPTY',
            FILLED: 'FILLED',
            CLEARING: 'CLEARING', // Visual only - handled by renderer
            GHOST: 'GHOST'        // Visual only - handled by renderer
        };

        this.resetBoard();
    }

    setupEventListeners() {
        if (!this.eventSystem) return;

        // Listen for animation completion to actually remove lines
        this.eventSystem.on('ANIMATION_LINE_CLEAR_COMPLETE', (data) => {
            this.processLineClearCompletion(data.lines, data.context);
        });

        // Listen for animation cancellation  
        this.eventSystem.on('ANIMATION_LINE_CLEAR_CANCELLED', (data) => {
            this.cancelLineClearProcess(data.lines);
        });

        // Listen for game state changes
        this.eventSystem.on('GAME_RESET', () => this.resetBoard());
        this.eventSystem.on('GAME_START', () => this.resetBoard());

        // Board analysis requests
        this.eventSystem.on('BOARD_ANALYSIS_REQUEST', () => {
            this.emitBoardAnalysis();
        });
    }

    // === Core Board Operations ===

    resetBoard() {
        this.grid = [];
        
        // Initialize grid with empty cells
        for (let row = 0; row < this.height; row++) {
            const boardRow = [];
            for (let col = 0; col < this.width; col++) {
                boardRow.push({
                    type: this.CELL_TYPE.EMPTY,
                    color: null,
                    piece: null,
                    timestamp: 0
                });
            }
            this.grid.push(boardRow);
        }

        this.pendingLineClear = null;
        this.gameOver = false;
        this.log('Board reset to initial state');
    }

    /**
     * Validate if a piece can be placed at given position
     */
    isValidPosition(piece, position) {
        if (!piece || !position || !piece.getCurrentShape) return false;

        const shape = piece.getCurrentShape();
        const { x, y } = position;

        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col] === 1) {
                    const boardX = x + col;
                    const boardY = y + row;

                    // Check boundaries
                    if (boardX < 0 || boardX >= this.width || 
                        boardY >= this.height) {
                        return false;
                    }

                    // Check collision with existing pieces (skip if in buffer zone)
                    if (boardY >= 0 && this.grid[boardY][boardX].type === this.CELL_TYPE.FILLED) {
                        return false;
                    }
                }
            }
        }

        return true;
    }

    /**
     * Check collision only (doesn't validate boundaries)
     */
    checkCollision(piece, position) {
        if (!piece || !position || !piece.getCurrentShape) return true;

        const shape = piece.getCurrentShape();
        const { x, y } = position;

        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col] === 1) {
                    const boardX = x + col;
                    const boardY = y + row;

                    if (boardX >= 0 && boardX < this.width && 
                        boardY >= 0 && boardY < this.height &&
                        this.grid[boardY][boardX].type === this.CELL_TYPE.FILLED) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    /**
     * Calculate ghost (shadow) piece position
     */
    getGhostPosition(piece, position) {
        if (!piece || !position) return null;

        let ghostY = position.y;
        
        while (this.isValidPosition(piece, { x: position.x, y: ghostY + 1 })) {
            ghostY++;
        }

        return { x: position.x, y: ghostY };
    }

    /**
     * Lock piece onto board (cycle-free)
     */
    lockPiece(piece, position) {
        console.log(`🎲 [NEW GAME BOARD CORE] Locking ${piece.type} piece at position (${position.x}, ${position.y})`);
        
        if (!this.isValidPosition(piece, position)) {
            this.log('Attempting to lock piece at invalid position');
            return false;
        }

        const shape = piece.getCurrentShape();
        const { x, y } = position;
        const timestamp = Date.now();

        // Place piece on board
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col] === 1) {
                    const boardX = x + col;
                    const boardY = y + row;

                    if (boardY >= 0 && boardY < this.height && 
                        boardX >= 0 && boardX < this.width) {
                        this.grid[boardY][boardX] = {
                            type: this.CELL_TYPE.FILLED,
                            color: piece.color,
                            piece: piece.type,
                            timestamp: timestamp
                        };
                    }
                }
            }
        }

        // Check for completed lines and start process (cycle-free)
        const completedLines = this.checkForCompletedLines();
        if (completedLines.length > 0) {
            console.log(`🎲 [NEW GAME BOARD CORE] Found ${completedLines.length} completed lines: [${completedLines.join(', ')}]`);
            this.startLineClearProcess(completedLines, { piece, position });
        }

        // Check for game over
        this.checkAndHandleGameOver();

        // Emit board state change for metrics
        this.emitBoardAnalysis();

        // Emit piece locked event  
        this.eventSystem.emit('PIECE_LOCKED', {
            piece: piece,
            position: position,
            linesFound: completedLines.length,
            timestamp: timestamp
        });

        console.log(`🎲 [NEW GAME BOARD CORE] Piece locked successfully`);
        return true;
    }

    /**
     * Check for completed lines (pure function)
     */
    checkForCompletedLines() {
        const completedLines = [];

        for (let row = 0; row < this.height; row++) {
            let isComplete = true;

            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type !== this.CELL_TYPE.FILLED) {
                    isComplete = false;
                    break;
                }
            }

            if (isComplete) {
                completedLines.push(row);
            }
        }

        return completedLines;
    }

    /**
     * Start line clear process (cycle-free)
     * Requests animation instead of managing it directly
     */
    startLineClearProcess(lines, context = {}) {
        console.log(`🎲 [NEW GAME BOARD CORE] Starting line clear process for lines: [${lines.join(', ')}]`);
        
        if (this.pendingLineClear) {
            this.log('Line clear already in progress, ignoring new request');
            return false;
        }

        this.pendingLineClear = {
            lines: [...lines],
            context: context,
            startTime: Date.now()
        };

        // Mark cells for visual feedback (renderer will handle this)
        lines.forEach(row => {
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type === this.CELL_TYPE.FILLED) {
                    this.grid[row][col].type = this.CELL_TYPE.CLEARING;
                }
            }
        });

        // Request animation (cycle-free: no callback expected)
        this.eventSystem.emit('LINE_CLEAR_REQUEST', {
            lines: lines,
            context: context
        });

        console.log(`🎲 [NEW GAME BOARD CORE] LINE_CLEAR_REQUEST event emitted to AnimationSystem`);
        return true;
    }

    /**
     * Process line clear completion (triggered by AnimationSystem)
     */
    processLineClearCompletion(lines, context = {}) {
        if (!this.pendingLineClear) {
            this.log('No pending line clear to complete');
            return;
        }

        const lineCount = lines.length;
        this.log(`Processing line clear completion for ${lineCount} lines`);

        // Create new grid without cleared lines
        const newGrid = [];

        // Add empty lines at the top (same number as cleared lines)
        for (let i = 0; i < lineCount; i++) {
            const newRow = [];
            for (let col = 0; col < this.width; col++) {
                newRow.push({
                    type: this.CELL_TYPE.EMPTY,
                    color: null,
                    piece: null,
                    timestamp: 0
                });
            }
            newGrid.push(newRow);
        }

        // Copy all non-cleared lines
        for (let row = 0; row < this.height; row++) {
            if (!lines.includes(row)) {
                newGrid.push([...this.grid[row]]); // Deep copy
            }
        }

        // Replace the grid
        this.grid = newGrid;

        // Check for perfect clear
        const isPerfectClear = this.checkPerfectClear();

        // Clear pending state
        this.pendingLineClear = null;

        // Emit completion event for other systems
        this.eventSystem.emit('LINE_CLEAR_COMPLETE', {
            lines: lineCount,
            clearedRows: lines,
            isTSpin: context.isTSpin || false,
            isMini: context.isMini || false,
            isPerfectClear: isPerfectClear,
            context: context
        });

        // Update board analysis
        this.emitBoardAnalysis();

        this.log(`Line clear completed: ${lineCount} lines removed`);
    }

    /**
     * Cancel line clear process (for pause/game over)
     */
    cancelLineClearProcess(lines) {
        if (!this.pendingLineClear) return;

        // Restore cleared cells to filled state
        lines.forEach(row => {
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type === this.CELL_TYPE.CLEARING) {
                    this.grid[row][col].type = this.CELL_TYPE.FILLED;
                }
            }
        });

        this.pendingLineClear = null;
        this.log('Line clear process cancelled');
    }

    /**
     * Check for perfect clear (empty board)
     */
    checkPerfectClear() {
        for (let row = 0; row < this.height; row++) {
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type === this.CELL_TYPE.FILLED) {
                    return false;
                }
            }
        }
        return true;
    }

    /**
     * Check for game over condition
     */
    checkGameOver() {
        // Check if any filled cells are in the visible buffer zone (danger area)
        for (let row = 0; row < this.config.bufferZone; row++) {
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type === this.CELL_TYPE.FILLED) {
                    return true;
                }
            }
        }
        return false;
    }

    checkAndHandleGameOver() {
        if (this.checkGameOver()) {
            this.gameOver = true;
            this.eventSystem.emit('GAME_OVER', {
                reason: 'board_full',
                boardState: this.getBoardAnalysisData()
            });
        }
    }

    // === Board Analysis & Data Access ===

    /**
     * Get current board state for rendering
     */
    getRenderData() {
        return {
            grid: this.grid,
            width: this.width,
            height: this.height,
            visibleHeight: this.visibleHeight,
            gameOver: this.gameOver,
            pendingLineClear: this.pendingLineClear
        };
    }

    /**
     * Get cell at specific position
     */
    getCell(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
            return null;
        }
        return this.grid[y][x];
    }

    /**
     * Set cell at specific position (for debugging/testing)
     */
    setCell(x, y, cellData) {
        if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
            this.grid[y][x] = { ...cellData };
        }
    }

    /**
     * Calculate board height (highest filled row)
     */
    getBoardHeight() {
        for (let row = 0; row < this.height; row++) {
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type === this.CELL_TYPE.FILLED) {
                    return this.height - row;
                }
            }
        }
        return 0;
    }

    /**
     * Get board analysis data for metrics
     */
    getBoardAnalysisData() {
        const columnHeights = [];
        let totalHoles = 0;

        // Calculate column heights and holes
        for (let col = 0; col < this.width; col++) {
            let height = 0;
            let foundBlock = false;

            for (let row = this.height - 1; row >= 0; row--) {
                if (this.grid[row][col].type === this.CELL_TYPE.FILLED) {
                    if (!foundBlock) {
                        height = this.height - row;
                        foundBlock = true;
                    }
                } else if (foundBlock) {
                    totalHoles++;
                }
            }
            columnHeights.push(height);
        }

        // Calculate roughness
        let roughness = 0;
        for (let i = 0; i < this.width - 1; i++) {
            roughness += Math.abs(columnHeights[i] - columnHeights[i + 1]);
        }

        return {
            columnHeights,
            maxHeight: Math.max(...columnHeights),
            averageHeight: columnHeights.reduce((a, b) => a + b, 0) / this.width,
            roughness,
            holes: totalHoles,
            totalCells: this.width * this.height,
            filledCells: this.countFilledCells()
        };
    }

    countFilledCells() {
        let count = 0;
        for (let row = 0; row < this.height; row++) {
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type === this.CELL_TYPE.FILLED) {
                    count++;
                }
            }
        }
        return count;
    }

    /**
     * Emit board analysis for MetricsSystem
     */
    emitBoardAnalysis() {
        const analysisData = this.getBoardAnalysisData();
        this.eventSystem.emit('BOARD_STATE_CHANGED', {
            grid: this.grid,
            width: this.width,
            height: this.height,
            analysis: analysisData
        });
    }

    // === State Queries ===

    isLineClearInProgress() {
        return this.pendingLineClear !== null;
    }

    isGameOver() {
        return this.gameOver;
    }

    getCurrentGrid() {
        // Return deep copy to prevent external mutation
        return this.grid.map(row => row.map(cell => ({ ...cell })));
    }

    log(message, data = null) {
        if (data) {
            console.log(`[GameBoardCore] ${message}`, data);
        } else {
            console.log(`[GameBoardCore] ${message}`);
        }
    }
}