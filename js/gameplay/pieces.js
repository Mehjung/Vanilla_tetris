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
        console.log('💥 TetrisPiece hardDrop() called');
        const startY = this.y; // Record starting position
        let dropDistance = 0;
        while (this.move(0, 1)) {
            dropDistance++;
        }
        const endY = this.y; // Record ending position
        
        console.log('💥 Hard drop completed, distance:', dropDistance);
        eventSystem.emit(GAME_EVENTS.PIECE_HARD_DROP, {
            piece: this,
            distance: dropDistance,
            startY: startY,
            endY: endY
        });
        console.log('💥 PIECE_HARD_DROP event emitted with trail data');
        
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
        // Piece generator initialized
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
        // Check hold availability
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
        this.lockDelayTimer = 0; // Timer for lock delay
        this.lockDelay = 500; // Default lock delay in ms
        this.isWaitingToLock = false; // Flag to track if piece is waiting to lock
        this.lockDelayResets = 0; // Counter for lock delay resets
        this.maxLockDelayResets = 15; // Maximum number of resets allowed (modern Tetris guideline)
        this.lockDelayStarted = false; // Flag to track if lock delay phase has started for current piece
        this.lastSpawnSuccessful = false; // Debug flag
        // REMOVED: this.boardRef - Using event system for all board interactions
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Piece lifecycle events - only listen to PIECE_LOCKED (sent by board)
        eventSystem.on(GAME_EVENTS.PIECE_LOCKED, () => {
            // Reset lock delay state when piece is locked
            this.isWaitingToLock = false;
            this.lockDelayTimer = 0;
            // Spawning next piece after lock
            this.spawnNextPiece();
        });
        eventSystem.on(GAME_EVENTS.HOLD_PIECE, () => this.handleHoldPiece());
        // REMOVED: TetrisGame now handles restart coordination directly
        
        // Input events
        eventSystem.on(GAME_EVENTS.INPUT_MOVE_LEFT, () => {
            if (this.currentPiece && this.currentPiece.moveLeft()) {
                this.resetLockDelay();
            }
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_MOVE_RIGHT, () => {
            if (this.currentPiece && this.currentPiece.moveRight()) {
                this.resetLockDelay();
            }
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_SOFT_DROP, () => {
            if (this.currentPiece && this.currentPiece.moveDown()) {
                this.resetLockDelay();
            }
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_HARD_DROP, () => {
            console.log('⚡ INPUT_HARD_DROP event received by PieceSystem');
            if (this.currentPiece) {
                console.log('⚡ Current piece exists, calling hardDrop()');
                this.currentPiece.hardDrop();
                // Note: Piece will be auto-locked by update() when it can't move further
            }
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_ROTATE_CW, () => {
            if (this.currentPiece && this.currentPiece.rotateClockwise()) {
                this.resetLockDelay();
            }
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_ROTATE_CCW, () => {
            if (this.currentPiece && this.currentPiece.rotateCounterClockwise()) {
                this.resetLockDelay();
            }
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_ROTATE_180, () => {
            if (this.currentPiece) {
                const rotated1 = this.currentPiece.rotateClockwise();
                const rotated2 = this.currentPiece.rotateClockwise();
                if (rotated1 || rotated2) {
                    this.resetLockDelay();
                }
            }
        });
        
        eventSystem.on(GAME_EVENTS.INPUT_HOLD, () => {
            // Hold input received
            this.handleHoldPiece();
        });
    }

    spawnNextPiece() {
        const piece = this.generator.getNextPiece();
        piece.x = this.spawnPosition.x;
        piece.y = this.spawnPosition.y;
        
        // Check if spawn position is valid (Game Over detection) via Event System
        const isValidSpawn = eventSystem.emitSync(GAME_EVENTS.CHECK_POSITION, {
            piece: piece,
            position: { x: piece.x, y: piece.y }
        });
        
        if (!isValidSpawn) {
            // Game over: spawn blocked
            eventSystem.emit(GAME_EVENTS.GAME_OVER, {
                reason: 'spawn_blocked',
                piece: piece.type
            });
            return null;
        }
        
        this.currentPiece = piece;
        this.dropTimer = 0; // Reset drop timer for new piece
        this.lockDelayTimer = 0; // Reset lock delay timer for new piece
        this.isWaitingToLock = false; // Reset lock delay state for new piece
        this.lockDelayResets = 0; // Reset lock delay reset counter for new piece
        this.lockDelayStarted = false; // Reset lock delay phase flag for new piece
        
        console.log('🆕 New piece spawned - all lock delay state reset');
        
        eventSystem.emit(GAME_EVENTS.PIECE_SPAWNED, {
            piece: piece,
            nextPieces: this.generator.getPreviewPieces()
        });
        
        this.lastSpawnSuccessful = Date.now(); // Mark successful spawn
        return piece;
    }

    handleHoldPiece() {
        if (!this.currentPiece || !this.holdSystem.canHoldPiece()) return;
        
        // Holding piece
        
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
        
        // Locking piece
        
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
        // CHECK: Are ghost pieces enabled in settings?
        const ghostEnabled = gameState.getProperty('settings.ghostPiece');
        if (!ghostEnabled) {
            return null; // Ghost pieces disabled
        }
        
        if (!this.currentPiece) return null;
        
        // Calculate ghost position using Event System for position checks
        let ghostY = this.currentPiece.y;
        
        // Find the lowest valid position using event-based validation
        while (ghostY < 19) { // Board height - 1 (assuming 20 rows)
            const testPosition = { x: this.currentPiece.x, y: ghostY + 1 };
            
            const isValid = eventSystem.emitSync(GAME_EVENTS.CHECK_POSITION, {
                piece: this.currentPiece,
                position: testPosition
            });
            
            if (isValid) {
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
        // Getting held piece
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
        this.lockDelayTimer = 0; // Reset lock delay timer
        this.isWaitingToLock = false; // Reset lock delay state
        this.lockDelayResets = 0; // Reset lock delay reset counter
        this.lockDelayStarted = false; // Reset lock delay phase flag
    }

    initialize() {
        this.reset();
        // DON'T auto-spawn piece during initialization
        // Let startGame() or user input spawn the first piece
    }

    update(deltaTime) {
        if (!this.currentPiece) {
            // No current piece - this shouldn't happen if spawning works
            // No current piece in update
            return;
        }
        
        // Check if piece needs immediate locking (after hard drop)
        if (this.currentPiece.needsLocking) {
            // Hard drop completed
            console.log('⚡ Hard drop - immediate lock');
            this.lockCurrentPiece();
            return;
        }
        
        // Handle lock delay timer
        if (this.isWaitingToLock) {
            this.lockDelayTimer += deltaTime;
            
            // Debug every 200ms while waiting to lock
            if (Math.floor(this.lockDelayTimer / 200) > Math.floor((this.lockDelayTimer - deltaTime) / 200)) {
                console.log(`⏱️ Lock delay: ${Math.round(this.lockDelayTimer)}ms / ${this.lockDelay}ms`);
            }
            
            if (this.lockDelayTimer >= this.lockDelay) {
                // Lock delay expired - lock the piece
                console.log('⏱️ Lock delay EXPIRED - locking piece');
                this.lockCurrentPiece();
                return;
            }
            
            // Check if piece can move down again (reset lock delay if it can)
            const newY = this.currentPiece.y + 1;
            const isValid = eventSystem.emitSync(GAME_EVENTS.CHECK_POSITION, {
                piece: this.currentPiece,
                position: { x: this.currentPiece.x, y: newY }
            });
            
            if (isValid) {
                // Piece can move down again - completely reset lock delay for this piece
                console.log('⏱️ Piece can fall again - lock delay phase ENDED');
                this.isWaitingToLock = false;
                this.lockDelayTimer = 0;
                this.lockDelayStarted = false;
                this.lockDelayResets = 0;
            }
        }
        
        // Auto-drop logic (gravity)
        this.dropTimer += deltaTime;
        const dropInterval = Math.max(500, 1000 - (gameState.getProperty('level') * 50)); // Speed increases with level
        
        if (this.dropTimer >= dropInterval) {
            this.dropTimer = 0;
            
            // Try to move piece down
            const newY = this.currentPiece.y + 1;
            const isValid = eventSystem.emitSync(GAME_EVENTS.CHECK_POSITION, {
                piece: this.currentPiece,
                position: { x: this.currentPiece.x, y: newY }
            });
            
            if (isValid) {
                this.currentPiece.y = newY;
                eventSystem.emit(GAME_EVENTS.PIECE_MOVE, {
                    piece: this.currentPiece,
                    direction: 'down'
                });
                // Piece moved down - completely reset lock delay for this piece
                if (this.isWaitingToLock || this.lockDelayStarted) {
                    console.log('⏱️ Gravity drop - lock delay phase ENDED');
                    this.isWaitingToLock = false;
                    this.lockDelayTimer = 0;
                    this.lockDelayStarted = false;
                    this.lockDelayResets = 0;
                }
            } else {
                // Piece can't move down (collision with ground OR other pieces) - start/resume lock delay
                if (!this.lockDelayStarted) {
                    // First time hitting something - start lock delay
                    this.isWaitingToLock = true;
                    this.lockDelayTimer = 0;
                    this.lockDelayStarted = true;
                    this.lockDelayResets = 0;
                    console.log(`⏱️ Lock delay STARTED (collision detected) - will lock in ${this.lockDelay}ms`);
                } else if (!this.isWaitingToLock) {
                    // Resume paused lock delay
                    this.isWaitingToLock = true;
                    console.log(`⏱️ Lock delay RESUMED - timer at ${Math.round(this.lockDelayTimer)}ms / ${this.lockDelay}ms`);
                }
            }
        }
    }

    setLockDelay(newLockDelay) {
        this.lockDelay = newLockDelay;
        console.log('⏱️ Pieces system lock delay updated to:', this.lockDelay, 'ms');
    }

    resetLockDelay() {
        if (this.isWaitingToLock) {
            // Check if we still have resets available
            if (this.lockDelayResets < this.maxLockDelayResets) {
                // PAUSE timer instead of resetting to 0
                this.isWaitingToLock = false;
                this.lockDelayResets++;
                console.log(`⏱️ Lock delay PAUSED due to movement (${this.lockDelayResets}/${this.maxLockDelayResets}) - timer at ${Math.round(this.lockDelayTimer)}ms`);
            } else {
                console.log(`⏱️ Lock delay reset DENIED - max resets reached (${this.lockDelayResets}/${this.maxLockDelayResets})`);
                // Force lock immediately when max resets reached
                this.lockCurrentPiece();
            }
        }
    }

    debug() {
        // Debug info available via browser dev tools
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