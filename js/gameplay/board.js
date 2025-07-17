/**
 * Tetris Deluxe - Game Board System
 * Advanced board management with collision detection and line clearing
 */

import eventSystem, { GAME_EVENTS } from '../core/eventSystem.js';
import gameState from '../core/gameState.js';

/**
 * Board configuration constants
 */
export const BOARD_CONFIG = {
    WIDTH: 10,
    HEIGHT: 20,
    VISIBLE_HEIGHT: 20,
    SPAWN_ROW: 0,
    SPAWN_COL: 3,
    GHOST_PIECE_ALPHA: 0.3
};

/**
 * Cell types for board representation
 */
export const CELL_TYPE = {
    EMPTY: 0,
    FILLED: 1,
    ACTIVE: 2,
    GHOST: 3,
    CLEARING: 4
};

/**
 * Advanced game board with collision detection and line clearing
 */
export class GameBoard {
    constructor() {
        this.grid = [];
        this.width = BOARD_CONFIG.WIDTH;
        this.height = BOARD_CONFIG.HEIGHT;
        this.linesCleared = 0;
        this.totalLinesCleared = 0;
        
        // Advanced features
        this.clearingLines = [];
        this.clearAnimation = {
            active: false,
            progress: 0,
            duration: 300 // ms
        };
        
        this.initialize();
        this.setupEventListeners();
    }

    /**
     * Initialize empty board grid
     */
    initialize() {
        this.grid = [];
        for (let row = 0; row < this.height; row++) {
            this.grid[row] = [];
            for (let col = 0; col < this.width; col++) {
                this.grid[row][col] = {
                    type: CELL_TYPE.EMPTY,
                    color: null,
                    piece: null,
                    timestamp: 0
                };
            }
        }
        
        console.log(`🎯 Game board initialized: ${this.width}x${this.height}`);
    }

    /**
     * Setup event system listeners
     */
    setupEventListeners() {
        eventSystem.on(GAME_EVENTS.PIECE_LOCK, (event) => {
            this.lockPiece(event.data.piece, event.data.position);
        });
        
        // REMOVED: TetrisGame now handles restart coordination directly
        
        // REMOVED: This created infinite loop - completeClearAnimation emits LINE_CLEAR_COMPLETE
        
        // Handle synchronous position checking
        eventSystem.on(GAME_EVENTS.CHECK_POSITION, (event) => {
            return this.isValidPosition(event.data.piece, event.data.position);
        });
        
        // Handle synchronous cell checking
        eventSystem.on(GAME_EVENTS.CHECK_CELL_OCCUPIED, (event) => {
            const cell = this.getCell(event.data.x, event.data.y);
            return cell && cell.type === 1; // FILLED
        });
    }

    /**
     * Reset board to initial state
     */
    reset() {
        this.initialize();
        this.linesCleared = 0;
        this.totalLinesCleared = 0;
        this.clearingLines = [];
        this.clearAnimation.active = false;
        
        eventSystem.emit(GAME_EVENTS.BOARD_RESET);
    }

    /**
     * Check if position is valid for piece placement
     */
    isValidPosition(piece, position) {
        if (!piece || !position) return false;
        
        const { x, y } = position;
        const shape = piece.getCurrentShape();
        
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
                    
                    // Check collision with existing pieces (skip if above visible area)
                    if (boardY >= 0 && this.grid[boardY][boardX].type === CELL_TYPE.FILLED) {
                        return false;
                    }
                }
            }
        }
        
        return true;
    }

    /**
     * Check collision for piece at position
     */
    checkCollision(piece, position, direction = { x: 0, y: 0 }) {
        const newPosition = {
            x: position.x + direction.x,
            y: position.y + direction.y
        };
        
        return !this.isValidPosition(piece, newPosition);
    }

    /**
     * Get ghost piece position (lowest valid position)
     */
    getGhostPosition(piece, position) {
        if (!piece || !position) return null;
        
        let ghostY = position.y;
        
        // Find lowest valid position
        while (this.isValidPosition(piece, { x: position.x, y: ghostY + 1 })) {
            ghostY++;
        }
        
        return { x: position.x, y: ghostY };
    }

    /**
     * Lock piece to board
     */
    lockPiece(piece, position) {
        if (!this.isValidPosition(piece, position)) {
            console.warn('Attempting to lock piece at invalid position');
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
                            type: CELL_TYPE.FILLED,
                            color: piece.color,
                            piece: piece.type,
                            timestamp: timestamp
                        };
                    }
                }
            }
        }
        
        // Check for completed lines
        const completedLines = this.checkForCompletedLines();
        if (completedLines.length > 0) {
            this.startLineClearAnimation(completedLines);
        }
        
        // Check for game over condition
        if (this.checkGameOver()) {
            eventSystem.emit(GAME_EVENTS.GAME_OVER, {
                reason: 'board_full',
                finalScore: gameState.getProperty('score')
            });
        }
        
        eventSystem.emit(GAME_EVENTS.PIECE_LOCKED, {
            piece: piece,
            position: position,
            linesCleared: completedLines.length
        });
        
        return true;
    }

    /**
     * Check for completed lines
     */
    checkForCompletedLines() {
        const completedLines = [];
        
        for (let row = 0; row < this.height; row++) {
            let isComplete = true;
            
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type !== CELL_TYPE.FILLED) {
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
     * Start line clearing animation
     */
    startLineClearAnimation(lines) {
        this.clearingLines = [...lines];
        this.clearAnimation.active = true;
        this.clearAnimation.progress = 0;
        
        // Mark lines for clearing animation
        lines.forEach(row => {
            for (let col = 0; col < this.width; col++) {
                this.grid[row][col].type = CELL_TYPE.CLEARING;
            }
        });
        
        eventSystem.emit(GAME_EVENTS.LINE_CLEAR_START, {
            lines: lines,
            count: lines.length
        });
        
        // Start animation timer
        setTimeout(() => {
            this.completeClearAnimation();
        }, this.clearAnimation.duration);
    }

    /**
     * Complete line clearing animation and remove lines
     */
    completeClearAnimation() {
        if (!this.clearAnimation.active) return;
        
        const lineCount = this.clearingLines.length;
        console.log(`🧹 Clearing ${lineCount} lines:`, this.clearingLines);
        
        // Create a new grid without the cleared lines
        const newGrid = [];
        
        // Add empty lines at the top (same number as cleared lines)
        for (let i = 0; i < lineCount; i++) {
            const newRow = [];
            for (let col = 0; col < this.width; col++) {
                newRow[col] = {
                    type: CELL_TYPE.EMPTY,
                    color: null,
                    piece: null,
                    timestamp: 0
                };
            }
            newGrid.push(newRow);
        }
        
        // Copy all non-cleared lines
        for (let row = 0; row < this.height; row++) {
            if (!this.clearingLines.includes(row)) {
                newGrid.push([...this.grid[row]]); // Deep copy the row
            }
        }
        
        // Replace the grid
        this.grid = newGrid;
        
        console.log(`✅ New grid created - Height: ${this.grid.length}, Cleared: ${lineCount} lines`);
        
        // Update statistics
        this.linesCleared += lineCount;
        this.totalLinesCleared += lineCount;
        
        // Reset animation state
        this.clearAnimation.active = false;
        this.clearingLines = [];
        
        eventSystem.emit(GAME_EVENTS.LINE_CLEAR_COMPLETE, {
            lines: lineCount,
            totalLines: this.totalLinesCleared,
            isTSpin: false, // TODO: Implement T-spin detection
            isMini: false,
            isPerfectClear: this.checkPerfectClear()
        });
        
        console.log(`✨ Successfully cleared ${lineCount} lines! Total: ${this.totalLinesCleared}`);
    }

    /**
     * Check if game over condition is met
     */
    checkGameOver() {
        // Check if spawn area is blocked (primary check)
        for (let col = BOARD_CONFIG.SPAWN_COL; col < BOARD_CONFIG.SPAWN_COL + 4; col++) {
            if (col < this.width && 
                this.grid[BOARD_CONFIG.SPAWN_ROW][col].type === CELL_TYPE.FILLED) {
                console.log('💀 Game Over: Spawn area blocked at col', col);
                return true;
            }
        }
        
        // Additional check: if top rows are filled (alternative game over condition)
        // Check top 2 rows for any filled cells
        for (let row = 0; row < 2; row++) {
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type === CELL_TYPE.FILLED) {
                    console.log('💀 Game Over: Top area filled at row', row, 'col', col);
                    return true;
                }
            }
        }
        
        console.log('✅ Game continues - no game over condition met');
        return false;
    }

    /**
     * Get cell at position
     */
    getCell(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
            return null;
        }
        return this.grid[y][x];
    }

    /**
     * Set cell at position
     */
    setCell(x, y, cellData) {
        if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
            this.grid[y][x] = { ...this.grid[y][x], ...cellData };
        }
    }

    /**
     * Get board height (lines stacked)
     */
    getBoardHeight() {
        for (let row = 0; row < this.height; row++) {
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type === CELL_TYPE.FILLED) {
                    return this.height - row;
                }
            }
        }
        return 0;
    }

    /**
     * Count holes in board (empty cells below filled cells)
     */
    countHoles() {
        let holes = 0;
        
        for (let col = 0; col < this.width; col++) {
            let foundFilled = false;
            for (let row = 0; row < this.height; row++) {
                if (this.grid[row][col].type === CELL_TYPE.FILLED) {
                    foundFilled = true;
                } else if (foundFilled && this.grid[row][col].type === CELL_TYPE.EMPTY) {
                    holes++;
                }
            }
        }
        
        return holes;
    }

    /**
     * Calculate board roughness (height variation)
     */
    calculateRoughness() {
        const columnHeights = [];
        
        for (let col = 0; col < this.width; col++) {
            let height = 0;
            for (let row = this.height - 1; row >= 0; row--) {
                if (this.grid[row][col].type === CELL_TYPE.FILLED) {
                    height = this.height - row;
                    break;
                }
            }
            columnHeights.push(height);
        }
        
        let roughness = 0;
        for (let i = 0; i < columnHeights.length - 1; i++) {
            roughness += Math.abs(columnHeights[i] - columnHeights[i + 1]);
        }
        
        return roughness;
    }

    /**
     * Check if board is completely empty (perfect clear)
     */
    checkPerfectClear() {
        for (let row = 0; row < this.height; row++) {
            for (let col = 0; col < this.width; col++) {
                if (this.grid[row][col].type === CELL_TYPE.FILLED) {
                    return false;
                }
            }
        }
        return true;
    }

    /**
     * Update animation frame
     */
    update(deltaTime) {
        if (this.clearAnimation.active) {
            this.clearAnimation.progress = Math.min(
                this.clearAnimation.progress + deltaTime / this.clearAnimation.duration,
                1.0
            );
        }
    }

    /**
     * Get board state for rendering
     */
    getRenderData() {
        return {
            grid: this.grid,
            width: this.width,
            height: this.height,
            clearAnimation: { ...this.clearAnimation },
            clearingLines: [...this.clearingLines]
        };
    }

    /**
     * Debug board state
     */
    debug() {
        console.log('🎯 Board Debug Information:');
        console.log(`Size: ${this.width}x${this.height}`);
        console.log(`Lines cleared: ${this.linesCleared}/${this.totalLinesCleared}`);
        console.log(`Board height: ${this.getBoardHeight()}`);
        console.log(`Holes: ${this.countHoles()}`);
        console.log(`Roughness: ${this.calculateRoughness()}`);
        
        // Print board state
        console.log('Board state:');
        for (let row = 0; row < Math.min(10, this.height); row++) {
            let line = '';
            for (let col = 0; col < this.width; col++) {
                const cell = this.grid[row][col];
                line += cell.type === CELL_TYPE.FILLED ? '█' : 
                       cell.type === CELL_TYPE.CLEARING ? '▓' : '·';
            }
            console.log(`${row.toString().padStart(2)}: ${line}`);
        }
    }
}

// Create global board instance
export const gameBoard = new GameBoard();

// Global debug access
if (typeof window !== 'undefined') {
    window.TetrisBoard = gameBoard;
}

export default gameBoard;