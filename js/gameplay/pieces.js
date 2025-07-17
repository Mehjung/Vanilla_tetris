/**
 * Tetris Deluxe - Tetris Pieces System COMPLETE
 * Complete Tetromino implementation with rotation and preview
 */

import eventSystem, { GAME_EVENTS } from '../core/eventSystem.js';
import gameState from '../core/gameState.js';

/**
 * Tetromino definitions with all rotation states
 */
export const TETROMINO_SHAPES = {
    I: {
        color: '#00f5ff',
        name: 'I-Piece',
        shapes: [
            [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
            [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]],
            [[0, 0, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0]],
            [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]]
        ]
    },
    O: {
        color: '#ffff00',
        name: 'O-Piece',
        shapes: [
            [[1, 1], [1, 1]],
            [[1, 1], [1, 1]],
            [[1, 1], [1, 1]],
            [[1, 1], [1, 1]]
        ]
    },
    T: {
        color: '#a000f0',
        name: 'T-Piece',
        shapes: [
            [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
            [[0, 1, 0], [0, 1, 1], [0, 1, 0]],
            [[0, 0, 0], [1, 1, 1], [0, 1, 0]],
            [[0, 1, 0], [1, 1, 0], [0, 1, 0]]
        ]
    },
    S: {
        color: '#00f000',
        name: 'S-Piece',
        shapes: [
            [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
            [[0, 1, 0], [0, 1, 1], [0, 0, 1]],
            [[0, 0, 0], [0, 1, 1], [1, 1, 0]],
            [[1, 0, 0], [1, 1, 0], [0, 1, 0]]
        ]
    },
    Z: {
        color: '#f00000',
        name: 'Z-Piece',
        shapes: [
            [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
            [[0, 0, 1], [0, 1, 1], [0, 1, 0]],
            [[0, 0, 0], [1, 1, 0], [0, 1, 1]],
            [[0, 1, 0], [1, 1, 0], [1, 0, 0]]
        ]
    },
    J: {
        color: '#0000f0',
        name: 'J-Piece',
        shapes: [
            [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
            [[0, 1, 1], [0, 1, 0], [0, 1, 0]],
            [[0, 0, 0], [1, 1, 1], [0, 0, 1]],
            [[0, 1, 0], [0, 1, 0], [1, 1, 0]]
        ]
    },
    L: {
        color: '#ff8000',
        name: 'L-Piece',
        shapes: [
            [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
            [[0, 1, 0], [0, 1, 0], [0, 1, 1]],
            [[0, 0, 0], [1, 1, 1], [1, 0, 0]],
            [[1, 1, 0], [0, 1, 0], [0, 1, 0]]
        ]
    }
};

/**
 * Wall kick data for rotation adjustments (SRS - Super Rotation System)
 */
export const WALL_KICK_DATA = {
    JLSTZ: {
        '0->1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
        '1->0': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
        '1->2': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
        '2->1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
        '2->3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
        '3->2': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
        '3->0': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
        '0->3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]
    },
    I: {
        '0->1': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
        '1->0': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
        '1->2': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
        '2->1': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
        '2->3': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
        '3->2': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
        '3->0': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
        '0->3': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]
    }
};

/**
 * Individual Tetris piece class
 */
export class TetrisPiece {
    constructor(type) {
        if (!TETROMINO_SHAPES[type]) {
            throw new Error(`Invalid piece type: ${type}`);
        }
        
        this.type = type;
        this.color = TETROMINO_SHAPES[type].color;
        this.name = TETROMINO_SHAPES[type].name;
        this.shapes = TETROMINO_SHAPES[type].shapes;
        this.rotation = 0;
        this.x = 0;
        this.y = 0;
        this.isLocked = false;
        this.isTSpinEligible = false;
        this.movementCount = 0;
        this.rotationCount = 0;
        this.lastMoveTime = 0;
        this.needsLocking = false; // Flag for immediate locking after hard drop
    }

    getCurrentShape() {
        return this.shapes[this.rotation];
    }

    rotateClockwise() {
        const newRotation = (this.rotation + 1) % 4;
        return this.attemptRotation(newRotation, 1);
    }

    rotateCounterClockwise() {
        const newRotation = (this.rotation + 3) % 4;
        return this.attemptRotation(newRotation, -1);
    }

    attemptRotation(newRotation, direction) {
        const oldRotation = this.rotation;
        const kickData = this.getWallKickData(oldRotation, newRotation);
        
        for (const [offsetX, offsetY] of kickData) {
            const testPosition = {
                x: this.x + offsetX,
                y: this.y + offsetY
            };
            
            const testPiece = this.clone();
            testPiece.rotation = newRotation;
            
            // Check position via event system
            const isValid = eventSystem.emitSync(GAME_EVENTS.CHECK_POSITION, {
                piece: testPiece,
                position: testPosition
            });
            
            if (isValid) {
                this.rotation = newRotation;
                this.x = testPosition.x;
                this.y = testPosition.y;
                this.rotationCount++;
                
                if (this.type === 'T') {
                    this.checkTSpinEligibility();
                }
                
                eventSystem.emit(GAME_EVENTS.PIECE_ROTATE, {
                    piece: this,
                    direction: direction,
                    kickOffset: [offsetX, offsetY],
                    isTSpin: this.isTSpinEligible
                });
                
                return true;
            }
        }
        
        return false;
    }

    getWallKickData(fromRotation, toRotation) {
        const key = `${fromRotation}->${toRotation}`;
        const kickSet = this.type === 'I' ? WALL_KICK_DATA.I : WALL_KICK_DATA.JLSTZ;
        return kickSet[key] || [[0, 0]];
    }

    move(offsetX, offsetY) {
        const newPosition = {
            x: this.x + offsetX,
            y: this.y + offsetY
        };
        
        const isValid = eventSystem.emitSync(GAME_EVENTS.CHECK_POSITION, {
            piece: this,
            position: newPosition
        });
        
        if (isValid) {
            this.x = newPosition.x;
            this.y = newPosition.y;
            this.movementCount++;
            this.lastMoveTime = Date.now();
            
            eventSystem.emit(GAME_EVENTS.PIECE_MOVE, {
                piece: this,
                offset: { x: offsetX, y: offsetY },
                position: newPosition
            });
            
            return true;
        }
        
        return false;
    }

    moveLeft() { return this.move(-1, 0); }
    moveRight() { return this.move(1, 0); }
    moveDown() { return this.move(0, 1); }

    hardDrop() {
        let dropDistance = 0;
        while (this.move(0, 1)) {
            dropDistance++;
        }
        
        eventSystem.emit(GAME_EVENTS.PIECE_HARD_DROP, {
            piece: this,
            distance: dropDistance
        });
        
        // After hard drop, piece should be locked immediately
        // Signal that this piece needs immediate locking
        this.needsLocking = true;
        
        return dropDistance;
    }

    checkTSpinEligibility() {
        if (this.type !== 'T') {
            this.isTSpinEligible = false;
            return;
        }
        
        const corners = this.getTCornerOccupancy();
        const occupiedCorners = corners.filter(corner => corner).length;
        this.isTSpinEligible = occupiedCorners >= 3;
    }

    getTCornerOccupancy() {
        if (this.type !== 'T') return [];
        
        const corners = [
            { x: this.x, y: this.y },
            { x: this.x + 2, y: this.y },
            { x: this.x, y: this.y + 2 },
            { x: this.x + 2, y: this.y + 2 }
        ];
        
        return corners.map(corner => {
            return eventSystem.emitSync(GAME_EVENTS.CHECK_CELL_OCCUPIED, {
                x: corner.x,
                y: corner.y
            });
        });
    }

    clone() {
        const cloned = new TetrisPiece(this.type);
        cloned.rotation = this.rotation;
        cloned.x = this.x;
        cloned.y = this.y;
        cloned.isLocked = this.isLocked;
        cloned.isTSpinEligible = this.isTSpinEligible;
        cloned.movementCount = this.movementCount;
        cloned.rotationCount = this.rotationCount;
        cloned.needsLocking = this.needsLocking;
        return cloned;
    }

    reset() {
        this.rotation = 0;
        this.x = 0;
        this.y = 0;
        this.isLocked = false;
        this.isTSpinEligible = false;
        this.movementCount = 0;
        this.rotationCount = 0;
        this.lastMoveTime = 0;
        this.needsLocking = false;
    }

    getRenderData() {
        return {
            type: this.type,
            color: this.color,
            name: this.name,
            shape: this.getCurrentShape(),
            position: { x: this.x, y: this.y },
            rotation: this.rotation,
            isLocked: this.isLocked,
            isTSpinEligible: this.isTSpinEligible
        };
    }
}

/**
 * Piece generation system (7-bag)
 */
export class PieceGenerator {
    constructor() {
        this.bag = [];
        this.currentBagIndex = 0;
        this.nextPieces = [];
        this.previewCount = 5;
        this.statistics = {
            totalPieces: 0,
            pieceCounts: { I: 0, O: 0, T: 0, S: 0, Z: 0, J: 0, L: 0 }
        };
        this.initialize();
    }

    initialize() {
        this.fillBag();
        this.generateNextPieces();
        console.log('🎲 Piece generator initialized');
    }

    fillBag() {
        const pieceTypes = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
        this.bag = [...pieceTypes];
        this.shuffleBag();
        this.currentBagIndex = 0;
    }

    shuffleBag() {
        for (let i = this.bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
        }
    }

    generateNextPieces() {
        while (this.nextPieces.length < this.previewCount) {
            if (this.currentBagIndex >= this.bag.length) {
                this.fillBag();
            }
            
            const pieceType = this.bag[this.currentBagIndex];
            this.nextPieces.push(new TetrisPiece(pieceType));
            this.currentBagIndex++;
        }
    }

    getNextPiece() {
        if (this.nextPieces.length === 0) {
            this.generateNextPieces();
        }
        
        const piece = this.nextPieces.shift();
        this.statistics.totalPieces++;
        this.statistics.pieceCounts[piece.type]++;
        this.generateNextPieces();
        
        eventSystem.emit(GAME_EVENTS.PIECE_GENERATED, {
            piece: piece,
            nextPieces: this.getPreviewPieces()
        });
        
        return piece;
    }

    getPreviewPieces() {
        return this.nextPieces.slice(0, this.previewCount).map(piece => piece.clone());
    }

    reset() {
        this.bag = [];
        this.currentBagIndex = 0;
        this.nextPieces = [];
        this.statistics = {
            totalPieces: 0,
            pieceCounts: { I: 0, O: 0, T: 0, S: 0, Z: 0, J: 0, L: 0 }
        };
        this.initialize();
    }

    getStatistics() {
        return { ...this.statistics };
    }
}

/**
 * Hold piece system
 */
export class HoldSystem {
    constructor() {
        this.heldPiece = null;
        this.canHold = true;
        this.holdCount = 0;
        this.setupEventListeners();
    }

    setupEventListeners() {
        eventSystem.on(GAME_EVENTS.PIECE_LOCK, () => {
            this.canHold = true;
        });
        
        // REMOVED: TetrisGame now handles restart coordination directly
    }

    holdPiece(currentPiece) {
        if (!this.canHold) return null;
        
        const returnPiece = this.heldPiece;
        this.heldPiece = currentPiece.clone();
        this.heldPiece.reset();
        this.canHold = false;
        this.holdCount++;
        
        eventSystem.emit(GAME_EVENTS.PIECE_HOLD, {
            heldPiece: this.heldPiece,
            returnPiece: returnPiece,
            holdCount: this.holdCount
        });
        
        return returnPiece;
    }

    getHeldPiece() {
        return this.heldPiece ? this.heldPiece.clone() : null;
    }

    canHoldPiece() {
        console.log('🔄 Can hold piece:', this.canHold);
        return this.canHold;
    }

    reset() {
        this.heldPiece = null;
        this.canHold = true;
        this.holdCount = 0;
    }

    getState() {
        return {
            heldPiece: this.heldPiece,
            canHold: this.canHold,
            holdCount: this.holdCount
        };
    }
}

/**
 * Main piece management system
 */
export class PieceSystem {
    constructor() {
        this.generator = new PieceGenerator();
        this.holdSystem = new HoldSystem();
        this.currentPiece = null;
        this.spawnPosition = { x: 3, y: 0 };
        this.dropTimer = 0; // Add missing timer
        this.lastSpawnSuccessful = false; // Debug flag
        this.boardRef = null; // Board reference for direct access
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Piece lifecycle events - only listen to PIECE_LOCKED (sent by board)
        eventSystem.on(GAME_EVENTS.PIECE_LOCKED, () => {
            console.log('📨 Received PIECE_LOCKED event, spawning next piece...');
            this.spawnNextPiece();
        });
        eventSystem.on(GAME_EVENTS.HOLD_PIECE, () => this.handleHoldPiece());
        // REMOVED: TetrisGame now handles restart coordination directly
        
        // Input events
        eventSystem.on(GAME_EVENTS.INPUT_MOVE_LEFT, () => {
            if (this.currentPiece) this.currentPiece.moveLeft();
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_MOVE_RIGHT, () => {
            if (this.currentPiece) this.currentPiece.moveRight();
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_SOFT_DROP, () => {
            if (this.currentPiece) this.currentPiece.moveDown();
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_HARD_DROP, () => {
            if (this.currentPiece) {
                this.currentPiece.hardDrop();
                // Note: Piece will be auto-locked by update() when it can't move further
            }
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_ROTATE_CW, () => {
            if (this.currentPiece) this.currentPiece.rotateClockwise();
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_ROTATE_CCW, () => {
            if (this.currentPiece) this.currentPiece.rotateCounterClockwise();
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_ROTATE_180, () => {
            if (this.currentPiece) {
                this.currentPiece.rotateClockwise();
                this.currentPiece.rotateClockwise();
            }
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_HOLD, () => {
            console.log('🎯 INPUT_HOLD EVENT RECEIVED!');
            this.handleHoldPiece();
        });
    }

    spawnNextPiece() {
        const piece = this.generator.getNextPiece();
        piece.x = this.spawnPosition.x;
        piece.y = this.spawnPosition.y;
        
        // Check if spawn position is valid (Game Over detection)
        if (this.boardRef && !this.boardRef.isValidPosition(piece, { x: piece.x, y: piece.y })) {
            console.log('💀 Game Over: Cannot spawn piece at spawn position');
            eventSystem.emit(GAME_EVENTS.GAME_OVER, {
                reason: 'spawn_blocked',
                piece: piece.type
            });
            return null;
        }
        
        this.currentPiece = piece;
        this.dropTimer = 0; // Reset drop timer for new piece
        
        console.log(`🎲 Spawned ${piece.type}-piece - currentPiece set:`, !!this.currentPiece);
        
        eventSystem.emit(GAME_EVENTS.PIECE_SPAWNED, {
            piece: piece,
            nextPieces: this.generator.getPreviewPieces()
        });
        
        console.log(`✅ After PIECE_SPAWNED event - currentPiece still set:`, !!this.currentPiece);
        
        this.lastSpawnSuccessful = Date.now(); // Mark successful spawn
        return piece;
    }

    handleHoldPiece() {
        if (!this.currentPiece || !this.holdSystem.canHoldPiece()) return;
        
        console.log('🔄 Holding piece:', this.currentPiece.type);
        
        const returnPiece = this.holdSystem.holdPiece(this.currentPiece);
        
        if (returnPiece) {
            returnPiece.x = this.spawnPosition.x;
            returnPiece.y = this.spawnPosition.y;
            this.currentPiece = returnPiece;
        } else {
            this.spawnNextPiece();
        }
        
        // Emit hold event for UI updates
        eventSystem.emit(GAME_EVENTS.PIECE_HOLD, {
            heldPiece: this.holdSystem.getHeldPiece(),
            newCurrentPiece: this.currentPiece
        });
    }

    lockCurrentPiece() {
        if (!this.currentPiece) return;
        
        console.log('🔒 Locking piece:', this.currentPiece.type, 'at position', this.currentPiece.x, this.currentPiece.y);
        
        // Store the piece for the event
        const pieceToLock = this.currentPiece;
        
        // Clear current piece AFTER sending event but BEFORE new piece spawns
        this.currentPiece = null;
        
        // Lock piece through event system
        eventSystem.emit(GAME_EVENTS.PIECE_LOCK, {
            piece: pieceToLock,
            position: { x: pieceToLock.x, y: pieceToLock.y }
        });
    }

    getCurrentPiece() {
        return this.currentPiece;
    }

    getGhostPiece() {
        if (!this.currentPiece) return null;
        
        // Use direct board reference
        const board = this.boardRef;
        
        if (!board) {
            // Fallback to global reference
            if (window.TetrisGame && window.TetrisGame.systems && window.TetrisGame.systems.board) {
                console.log('🔄 Using fallback board reference for ghost piece');
                this.boardRef = window.TetrisGame.systems.board; // Update reference
                return this.getGhostPiece(); // Retry
            }
            console.warn('⚠️ No board reference available for ghost piece');
            return null;
        }
        
        // Calculate ghost position by finding lowest valid position
        let ghostY = this.currentPiece.y;
        
        // Add safety check for board state
        if (!board.grid || !Array.isArray(board.grid)) {
            console.warn('⚠️ Board grid is invalid');
            return null;
        }
        
        // Find the lowest valid position
        while (ghostY + 1 < board.height) { // Use board.height instead of hardcoded 20
            const testPosition = { x: this.currentPiece.x, y: ghostY + 1 };
            
            if (board.isValidPosition(this.currentPiece, testPosition)) {
                ghostY++;
            } else {
                break; // Found collision, stop
            }
        }
        
        // Only return ghost if it's different from current position
        if (ghostY !== this.currentPiece.y) {
            return {
                shape: this.currentPiece.getCurrentShape(),
                position: { x: this.currentPiece.x, y: ghostY },
                color: this.currentPiece.color,
                type: this.currentPiece.type
            };
        }
        
        return null;
    }

    getPreviewPieces() {
        return this.generator.getPreviewPieces();
    }

    getHeldPiece() {
        const held = this.holdSystem.getHeldPiece();
        console.log('🔄 Getting held piece:', held);
        return held;
    }

    getStatistics() {
        return {
            generation: this.generator.getStatistics(),
            hold: this.holdSystem.getState()
        };
    }

    reset() {
        this.generator.reset();
        this.holdSystem.reset();
        this.currentPiece = null;
        this.dropTimer = 0; // Reset drop timer
    }

    initialize() {
        this.reset();
        this.spawnNextPiece();
    }

    update(deltaTime) {
        if (!this.currentPiece) {
            // No current piece - this shouldn't happen if spawning works
            console.log('⚠️ No current piece in update() - last spawn was successful:', this.lastSpawnSuccessful || 'never');
            return;
        }
        
        // Check if piece needs immediate locking (after hard drop)
        if (this.currentPiece.needsLocking) {
            console.log('🔒 Hard drop completed, locking piece immediately...');
            this.lockCurrentPiece();
            return;
        }
        // Auto-drop logic (gravity)
        this.dropTimer += deltaTime;
        const dropInterval = Math.max(500, 1000 - (gameState.getProperty('level') * 50)); // Speed increases with level
        
        // Debug every 2 seconds
        if (Math.floor(this.dropTimer / 2000) > Math.floor((this.dropTimer - deltaTime) / 2000)) {
            console.log('⏰ Auto-drop timer:', this.dropTimer.toFixed(0), 'ms, interval:', dropInterval, 'ms, piece:', this.currentPiece?.type, 'at', this.currentPiece?.y);
        }
        
        if (this.dropTimer >= dropInterval) {
            this.dropTimer = 0;
            
            // Try to move piece down
            const newY = this.currentPiece.y + 1;
            const isValid = eventSystem.emitSync(GAME_EVENTS.CHECK_POSITION, {
                piece: this.currentPiece,
                position: { x: this.currentPiece.x, y: newY }
            });
            
            console.log('⬇️ Auto-drop attempt:', this.currentPiece.type, 'from Y', this.currentPiece.y, 'to', newY, '- valid:', isValid);
            
            if (isValid) {
                this.currentPiece.y = newY;
                eventSystem.emit(GAME_EVENTS.PIECE_MOVE, {
                    piece: this.currentPiece,
                    direction: 'down'
                });
                console.log('✅ Piece moved down to Y:', newY);
            } else {
                // Piece can't move down - lock it
                console.log('🔒 Piece hit bottom, locking...');
                this.lockCurrentPiece();
            }
        }
    }

    debug() {
        console.log('🎮 Piece System Debug:');
        console.log('Current piece:', this.currentPiece?.type);
        console.log('Statistics:', this.getStatistics());
    }
}

// Create global instances
export const pieceGenerator = new PieceGenerator();
export const holdSystem = new HoldSystem();
export const pieceSystem = new PieceSystem();

// Global debug access
if (typeof window !== 'undefined') {
    window.TetrisPieces = pieceSystem;
    window.TetrisGenerator = pieceGenerator;
    window.TetrisHold = holdSystem;
}

export default pieceSystem;