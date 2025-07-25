/**
 * PieceSystem.js
 * 
 * Phase 7: Piece Management System
 * - Tetromino spawning, movement, rotation
 * - Hold system implementation
 * - Piece generation and preview
 * - Integration with GameBoardCore for collision detection
 * - Event coordination with GameOrchestrator
 */

import IGameSystem from '../interfaces/IGameSystem.js';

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
 * Tetromino piece class
 */
class TetrominoPiece {
    constructor(type, x = 0, y = 0) {
        this.type = type;
        this.x = x;
        this.y = y;
        this.rotation = 0;
        this.shape = TETROMINO_SHAPES[type];
        this.lastMoveTime = 0;
        this.lockDelayMoves = 0;
        this.maxLockDelayMoves = 15;
    }

    getCurrentShape() {
        return this.shape.shapes[this.rotation];
    }

    getColor() {
        return this.shape.color;
    }

    getName() {
        return this.shape.name;
    }

    getCells() {
        const shape = this.getCurrentShape();
        const cells = [];
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col] === 1) {
                    cells.push({
                        x: this.x + col,
                        y: this.y + row,
                        color: this.getColor()
                    });
                }
            }
        }
        
        return cells;
    }

    clone() {
        const clonedPiece = new TetrominoPiece(this.type, this.x, this.y);
        clonedPiece.rotation = this.rotation;
        clonedPiece.lastMoveTime = this.lastMoveTime;
        clonedPiece.lockDelayMoves = this.lockDelayMoves;
        return clonedPiece;
    }
}

/**
 * Piece generator with 7-bag randomization
 */
class PieceGenerator {
    constructor() {
        this.bag = [];
        this.nextPieces = [];
        this.previewCount = 3;
        
        this.refillBag();
        this.generateInitialPieces();
    }

    refillBag() {
        const pieces = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
        this.bag = [...pieces];
        
        // Fisher-Yates shuffle
        for (let i = this.bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
        }
    }

    generateInitialPieces() {
        // Generate enough pieces for preview
        while (this.nextPieces.length < this.previewCount + 1) {
            if (this.bag.length === 0) {
                this.refillBag();
            }
            
            const pieceType = this.bag.pop();
            this.nextPieces.push(pieceType);
        }
    }

    getNextPiece() {
        if (this.nextPieces.length === 0) {
            this.generateInitialPieces();
        }

        const pieceType = this.nextPieces.shift();
        
        // Refill queue
        while (this.nextPieces.length < this.previewCount) {
            if (this.bag.length === 0) {
                this.refillBag();
            }
            this.nextPieces.push(this.bag.pop());
        }

        return new TetrominoPiece(pieceType);
    }

    getPreviewPieces() {
        return this.nextPieces.slice(0, this.previewCount);
    }

    reset() {
        this.bag = [];
        this.nextPieces = [];
        this.refillBag();
        this.generateInitialPieces();
    }
}

/**
 * Hold system for pieces
 */
class HoldSystem {
    constructor() {
        this.heldPiece = null;
        this.canHold = true;
        this.holdCount = 0;
    }

    canHoldPiece() {
        return this.canHold;
    }

    holdPiece(currentPiece) {
        if (!this.canHold) {
            return null;
        }

        let returnPiece = null;
        
        if (this.heldPiece) {
            // Swap pieces
            returnPiece = new TetrominoPiece(this.heldPiece);
            this.heldPiece = currentPiece.type;
        } else {
            // First hold
            this.heldPiece = currentPiece.type;
            returnPiece = null; // Will spawn next piece
        }

        this.canHold = false;
        this.holdCount++;
        
        return returnPiece;
    }

    getHeldPiece() {
        return this.heldPiece;
    }

    reset() {
        this.heldPiece = null;
        this.canHold = true;
        this.holdCount = 0;
    }

    enableHold() {
        this.canHold = true;
    }
}

/**
 * Main PieceSystem
 */
export default class PieceSystem extends IGameSystem {
    constructor() {
        super('PieceSystem', ['GameBoardCore', 'AnimationSystem']);
        
        // Piece state
        this.currentPiece = null;
        this.ghostPiece = null;
        this.lockDelay = 500; // ms
        this.lockDelayTimer = null;
        this.isWaitingToLock = false;
        
        // INDUSTRY STANDARD: Auto-drop system (Legacy dropTimer equivalent)
        this.dropTimer = 0;
        this.fallSpeed = 1000; // ms between drops (will be updated by level)
        
        // INDUSTRY STANDARD: Delta-time lock delay system (like Legacy)
        this.lockDelayTimer = 0; // deltaTime-based timer (not setTimeout)
        this.lockDelay = 500;    // 500ms lock delay (Tetris Guideline standard)
        
        // Systems
        this.generator = new PieceGenerator();
        this.holdSystem = new HoldSystem();
        
        // Spawn position
        this.spawnPosition = { x: 4, y: 0 };
        
        // Performance tracking
        this.pieceStats = {
            piecesSpawned: 0,
            piecesLocked: 0,
            holdUses: 0
        };
    }

    async onInitialize() {
        this.gameBoardCore = this.getDependency('GameBoardCore');
        this.animationSystem = this.getDependency('AnimationSystem');
        this.eventSystem = this.systemFactory.eventSystem;
        
        // Setup event coordination
        this.setupEventListeners();
        
        console.log('PieceSystem: Initialized with 7-bag generator and hold system');
    }

    async onStart() {
        // Reset all piece systems
        this.reset();
        console.log('PieceSystem: Started and ready for piece spawning');
    }

    async onStop() {
        this.clearLockDelayTimer();
        console.log('PieceSystem: Stopped');
    }

    setupEventListeners() {
        // Listen for hard drop animation completion to lock the piece
        if (this.eventSystem) {
            this.eventSystem.on('HARD_DROP_ANIMATION_COMPLETE', (data) => {
                this.handleHardDropAnimationComplete(data);
            });
            
            console.log('PieceSystem: Event listeners setup complete');
        }
    }

    /**
     * Handle hard drop animation completion - lock the piece at final position
     */
    handleHardDropAnimationComplete(data) {
        console.log('🎬 [PIECE SYSTEM] Hard drop animation completed, locking piece at final position');
        
        if (!this.currentPiece) {
            console.warn('PieceSystem: No current piece to lock after hard drop animation');
            return;
        }
        
        // Move piece to final position (animation has finished)
        this.currentPiece.y = data.finalY;
        
        // Lock the piece immediately
        this.lockCurrentPiece();
        
        console.log('🎬 [PIECE SYSTEM] Piece locked at animated target position');
    }

    // === Game Loop Integration (Pure Architecture) ===

    /**
     * Update piece system with delta time - handles automatic dropping
     * PURE ARCHITECTURE: Equivalent to Legacy update(deltaTime) 
     */
    update(deltaTime) {
        
        if (!this.currentPiece) {
            return;
        }

        // Auto-drop logic (gravity) - Legacy pattern in Pure Architecture
        this.dropTimer += deltaTime;
        
        // Speed increases with level (same formula as Legacy)
        const dropInterval = Math.max(50, this.fallSpeed - (this.getGameLevel() * 50));
        
        if (this.dropTimer >= dropInterval) {
            this.dropTimer = 0;
            
            // Try to move piece down
            this.tryAutoDrop();
        }
        
        // INDUSTRY STANDARD: Delta-time lock delay (like Legacy)
        if (this.isWaitingToLock) {
            this.lockDelayTimer += deltaTime;
            
            if (this.lockDelayTimer >= this.lockDelay) {
                console.log('🔒 [PIECE SYSTEM] Lock delay expired - locking piece');
                this.lockCurrentPiece();
                
                // REMOVED: Auto-spawn - now handled by GameOrchestrator via events
                // Events: PIECE_LOCKED → GameOrchestrator → spawnNextPiece()
            }
        }
    }

    tryAutoDrop() {
        
        // INDUSTRY STANDARD: Same as Legacy auto-drop logic
        const newY = this.currentPiece.y + 1;
        const isValid = this.checkPosition(this.currentPiece, { x: this.currentPiece.x, y: newY });
        
        
        if (isValid) {
            // MOVE DOWN (like Legacy):
            this.currentPiece.y = newY;
            this.updateGhostPiece();
            
            // Reset lock delay like Legacy (completely reset when piece moves down)
            if (this.isWaitingToLock) {
                console.log('PieceSystem: Piece moved down - resetting lock delay');
                this.isWaitingToLock = false;
                this.lockDelayTimer = 0;
            }
            
            return true;
        } else {
            // CAN'T MOVE DOWN - START LOCK DELAY (like Legacy):
            if (!this.isWaitingToLock) {
                this.isWaitingToLock = true;
                this.lockDelayTimer = 0; // Start deltaTime-based timer
            } else {
            }
            
            return false;
        }
    }

    getGameLevel() {
        // Get level from GameManager via systemFactory
        try {
            const gameManager = this.systemFactory?.getSystem('GameManager');
            return gameManager?.getLevel() || 1;
        } catch (error) {
            return 1; // Fallback
        }
    }

    // === Public API Methods (called by GameOrchestrator) ===

    /**
     * Spawn the next piece
     */
    spawnNextPiece() {
        const piece = this.generator.getNextPiece();
        piece.x = this.spawnPosition.x;
        piece.y = this.spawnPosition.y;
        
        // Check if spawn position is valid (Game Over detection)
        const isValidSpawn = this.checkPosition(piece, { x: piece.x, y: piece.y });
        
        if (!isValidSpawn) {
            // Game over: spawn blocked
            console.log('PieceSystem: Spawn blocked - Game Over');
            return { success: false, reason: 'spawn_blocked', piece: piece.type };
        }

        // Successfully spawned
        this.currentPiece = piece;
        this.updateGhostPiece();
        this.pieceStats.piecesSpawned++;
        
        console.log(`🚀 [PIECE SYSTEM] Spawned ${piece.type} piece at (${piece.x}, ${piece.y})`);
        console.log(`🚀 [PIECE SYSTEM] CurrentPiece is now:`, this.currentPiece ? this.currentPiece.type : 'null');
        
        // Emit piece spawn event for UI updates
        if (this.eventSystem) {
            this.eventSystem.emit('PIECE_SPAWNED', {
                piece: this.currentPiece,
                nextPieces: this.generator.getPreviewPieces(),
                ghostPiece: this.ghostPiece
            });
        }
        
        return {
            success: true,
            piece: this.currentPiece,
            nextPieces: this.generator.getPreviewPieces(),
            ghostPiece: this.ghostPiece
        };
    }

    /**
     * Move current piece
     * INDUSTRY STANDARD: Synchronous collision detection for performance
     */
    movePiece(deltaX, deltaY) {
        if (!this.currentPiece) return false;

        const newX = this.currentPiece.x + deltaX;
        const newY = this.currentPiece.y + deltaY;
        
        const isValid = this.checkPosition(this.currentPiece, { x: newX, y: newY });
        
        if (isValid) {
            this.currentPiece.x = newX;
            this.currentPiece.y = newY;
            this.currentPiece.lastMoveTime = Date.now();
            
            // Reset lock delay if moving horizontally or if piece can still move down
            if (deltaX !== 0) {
                this.resetLockDelay();
            } else if (deltaY > 0) {
                // Moving down - check if piece can still move down further
                const canMoveDown = this.checkPosition(this.currentPiece, { 
                    x: this.currentPiece.x, 
                    y: this.currentPiece.y + 1 
                });
                if (canMoveDown) {
                    this.resetLockDelay();
                }
            }
            
            this.updateGhostPiece();
            return true;
        }
        
        return false;
    }

    /**
     * Rotate current piece
     * INDUSTRY STANDARD: Synchronous SRS rotation system
     */
    rotatePiece(direction) {
        if (!this.currentPiece) return false;

        const newRotation = (this.currentPiece.rotation + direction + 4) % 4;
        const testPiece = this.currentPiece.clone();
        testPiece.rotation = newRotation;
        
        // Try basic rotation first
        const basicRotationValid = this.checkPosition(testPiece, { x: testPiece.x, y: testPiece.y });
        
        if (basicRotationValid) {
            this.currentPiece.rotation = newRotation;
            this.resetLockDelay();
            this.updateGhostPiece();
            return true;
        }
        
        // Try wall kicks
        const wallKickSucceeded = this.tryWallKicks(testPiece, this.currentPiece.rotation, newRotation);
        
        if (wallKickSucceeded) {
            this.currentPiece.rotation = newRotation;
            this.currentPiece.x = testPiece.x;
            this.currentPiece.y = testPiece.y;
            this.resetLockDelay();
            this.updateGhostPiece();
            return true;
        }
        
        return false;
    }

    /**
     * Hard drop current piece
     * INDUSTRY STANDARD: Immediate drop and lock
     */
    hardDrop() {
        if (!this.currentPiece) return 0;

        let dropDistance = 0;
        const originalY = this.currentPiece.y;
        const startY = this.currentPiece.y;
        
        // Calculate target position (same logic as before, but don't move the piece yet)
        let targetY = this.currentPiece.y;
        while (this.checkPosition(this.currentPiece, { 
            x: this.currentPiece.x, 
            y: targetY + 1 
        })) {
            targetY++;
            dropDistance++;
        }
        
        // If there's no distance to drop, lock immediately
        if (dropDistance === 0) {
            console.log('PieceSystem: No drop distance, locking immediately');
            this.lockCurrentPiece();
            return 0;
        }
        
        // Store piece info for logging
        const pieceType = this.currentPiece.type;
        
        // Start animation instead of immediate movement
        const animationStarted = this.animationSystem.startHardDropAnimation(
            this.currentPiece, 
            startY, 
            targetY, 
            { pieceType: pieceType }
        );
        
        if (animationStarted) {
            console.log(`🎬 [PIECE SYSTEM] Started hard drop animation for ${pieceType} piece: ${startY} → ${targetY} (${dropDistance} rows)`);
            
            // Clear lock delay during animation
            this.clearLockDelayTimer();
        } else {
            // Fallback to immediate drop if animation fails
            console.warn('PieceSystem: Animation failed, falling back to immediate drop');
            this.currentPiece.y = targetY;
            this.lockCurrentPiece();
        }
        
        return dropDistance;
    }

    /**
     * Hold current piece
     * INDUSTRY STANDARD: Synchronous hold system
     */
    holdPiece() {
        if (!this.currentPiece || !this.holdSystem.canHoldPiece()) {
            return null;
        }

        const returnPiece = this.holdSystem.holdPiece(this.currentPiece);
        this.pieceStats.holdUses++;
        
        if (returnPiece) {
            // Swap with held piece
            returnPiece.x = this.spawnPosition.x;
            returnPiece.y = this.spawnPosition.y;
            
            const isValidSpawn = this.checkPosition(returnPiece, { x: returnPiece.x, y: returnPiece.y });
            
            if (isValidSpawn) {
                this.currentPiece = returnPiece;
                this.updateGhostPiece();
            } else {
                // Game over: can't spawn held piece
                return { success: false, reason: 'swap_blocked' };
            }
        } else {
            // First hold - spawn next piece
            this.currentPiece = null;
            const spawnResult = this.spawnNextPiece();
            if (!spawnResult.success) {
                return spawnResult;
            }
        }
        
        return {
            success: true,
            heldPiece: this.holdSystem.getHeldPiece(),
            currentPiece: this.currentPiece
        };
    }

    /**
     * Lock current piece to board
     * INDUSTRY STANDARD: Atomic locking operation
     */
    lockCurrentPiece() {
        if (!this.currentPiece) return false;

        const pieceToLock = this.currentPiece.clone();
        this.clearLockDelayTimer();
        
        // Store piece type for logging before clearing
        const pieceType = this.currentPiece.type;
        
        // CRITICAL: Clear currentPiece BEFORE locking to prevent collision issues
        // This ensures the locked piece doesn't interfere with the next spawn check
        this.currentPiece = null;
        this.ghostPiece = null;
        
        // Lock piece to board
        const lockResult = this.gameBoardCore.lockPiece(pieceToLock);
        
        if (lockResult.success) {
            console.log(`🔒 [PIECE SYSTEM] Locked ${pieceType} piece and cleared current piece`);
            
            this.holdSystem.enableHold(); // Allow hold for next piece
            this.pieceStats.piecesLocked++;
            
            return true;
        } else {
            // If lock failed, restore the piece (shouldn't happen normally)
            this.currentPiece = pieceToLock;
            console.error(`❌ [PIECE SYSTEM] Failed to lock ${pieceType} piece, restored currentPiece`);
            return false;
        }
    }

    // === Helper Methods ===

    checkPosition(piece, position) {
        return this.gameBoardCore.checkPiecePosition(piece, position);
    }

    tryWallKicks(testPiece, fromRotation, toRotation) {
        const pieceType = testPiece.type;
        const kickData = pieceType === 'I' ? WALL_KICK_DATA.I : WALL_KICK_DATA.JLSTZ;
        const kickKey = `${fromRotation}->${toRotation}`;
        
        if (!kickData[kickKey]) return false;
        
        for (const [dx, dy] of kickData[kickKey]) {
            const testX = testPiece.x + dx;
            const testY = testPiece.y + dy;
            
            const isValid = this.checkPosition(testPiece, { x: testX, y: testY });
            
            if (isValid) {
                testPiece.x = testX;
                testPiece.y = testY;
                return true;
            }
        }
        
        return false;
    }

    updateGhostPiece() {
        if (!this.currentPiece) {
            this.ghostPiece = null;
            return;
        }

        const ghost = this.currentPiece.clone();
        
        // Find lowest valid position (now synchronous)
        while (this.checkPosition(ghost, { x: ghost.x, y: ghost.y + 1 })) {
            ghost.y++;
        }
        
        this.ghostPiece = ghost;
    }

    resetLockDelay() {
        this.clearLockDelayTimer();
        this.isWaitingToLock = false;
        
        if (this.currentPiece) {
            this.currentPiece.lockDelayMoves++;
        }
    }

    triggerGameOver() {
        // Game over - notify GameOrchestrator through system factory
        console.log('PieceSystem: Game Over - cannot spawn next piece');
        try {
            const gameOrchestrator = this.systemFactory?.getSystem('GameOrchestrator');
            if (gameOrchestrator) {
                gameOrchestrator.executeCommand('GAME_OVER');
            }
        } catch (error) {
            console.error('PieceSystem: Failed to trigger game over:', error);
        }
    }

    clearLockDelayTimer() {
        // Clear deltaTime-based timer instead of setTimeout
        this.lockDelayTimer = 0;
        this.isWaitingToLock = false;
    }

    reset() {
        this.currentPiece = null;
        this.ghostPiece = null;
        this.clearLockDelayTimer();
        
        // Reset auto-drop timer
        this.dropTimer = 0;
        
        this.generator.reset();
        this.holdSystem.reset();
        
        this.pieceStats = {
            piecesSpawned: 0,
            piecesLocked: 0,
            holdUses: 0
        };
        
        console.log('PieceSystem: Reset complete');
    }

    // === Getters ===

    getCurrentPiece() {
        return this.currentPiece;
    }

    getGhostPiece() {
        return this.ghostPiece;
    }

    getNextPieces() {
        return this.generator.getPreviewPieces();
    }

    getHeldPiece() {
        return this.holdSystem.getHeldPiece();
    }

    getStats() {
        return { ...this.pieceStats };
    }

    // === Status and Debug ===

    getStatus() {
        return {
            ...super.getStatus(),
            hasPiece: !!this.currentPiece,
            isWaitingToLock: this.isWaitingToLock,
            canHold: this.holdSystem.canHoldPiece(),
            heldPiece: this.holdSystem.getHeldPiece(),
            stats: this.pieceStats
        };
    }

    debug() {
        console.log('PieceSystem Debug:');
        console.log('Current piece:', this.currentPiece?.type || 'none');
        console.log('Held piece:', this.holdSystem.getHeldPiece() || 'none');
        console.log('Next pieces:', this.generator.getPreviewPieces());
        console.log('Stats:', this.pieceStats);
        console.log('Lock delay active:', this.isWaitingToLock);
    }
}