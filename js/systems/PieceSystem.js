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
        this.holdEnabled = true; // Settings API integration
    }

    canHoldPiece() {
        // Check both the setting and the current hold state
        return this.holdEnabled !== false && this.canHold;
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
        
        // FRAME-RATE INDEPENDENT GRAVITY: Delta-time accumulator system
        this.gravityAccumulator = 0; // Renamed from dropTimer for clarity
        this.fallSpeed = 1000; // ms between drops (will be updated by level)
        
        // INDUSTRY STANDARD: Delta-time lock delay system (like Legacy)
        this.lockDelayTimer = 0; // deltaTime-based timer (not setTimeout)
        this.lockDelay = 500;    // 500ms lock delay (Tetris Guideline standard)
        
        // Systems
        this.generator = new PieceGenerator();
        this.holdSystem = new HoldSystem();
        
        // Spawn position
        this.spawnPosition = { x: 4, y: 0 };
        
        // Settings (Gaming Industry Standard: Direct property access)
        this.shadowPieceEnabled = true; // Default: enabled
        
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
    }

    async onStart() {
        // Reset all piece systems
        this.reset();
    }

    async onStop() {
        this.clearLockDelayTimer();
    }

    setupEventListeners() {
        // Listen for hard drop animation completion to lock the piece
        if (this.eventSystem) {
            this.eventSystem.on('HARD_DROP_ANIMATION_COMPLETE', (data) => {
                this.handleHardDropAnimationComplete(data);
            });

            // Listen for gameplay settings changes (Clean Architecture)
            this.eventSystem.on('SETTING_CHANGED', (data) => {
                if (data.category === 'gameplay') {
                    this.handleGameplaySettingChanged(data);
                }
            });

            // Listen for level changes to update fall speed (Doctor Biz fix)
            this.eventSystem.on('game.levelUp', (data) => {
                this.handleLevelUp(data);
            });
        }
    }

    /**
     * Handle hard drop animation completion - lock the piece at final position
     */
    handleHardDropAnimationComplete(data) {
        // CROSS-SYSTEM VALIDATION: Ensure piece still exists
        if (!this.currentPiece) {
            return;
        }
        
        // VALIDATION: Ensure animation data is valid
        if (!data || typeof data.finalY !== 'number') {
            // Fallback: lock piece at current position
            this.lockCurrentPiece();
            return;
        }
        
        // VALIDATION: Ensure final position is valid before setting
        const finalPosition = { x: this.currentPiece.x, y: data.finalY };
        if (!this.checkPosition(this.currentPiece, finalPosition)) {
            // Fallback: find valid position or lock at current position
            let validY = this.currentPiece.y;
            while (validY < data.finalY && this.checkPosition(this.currentPiece, { x: this.currentPiece.x, y: validY + 1 })) {
                validY++;
            }
            this.currentPiece.y = validY;
        } else {
            // Animation completed successfully - set final position
            this.currentPiece.y = data.finalY;
        }
        
        // Lock the piece immediately
        this.lockCurrentPiece();
    }

    /**
     * Handle gameplay setting changes (Clean Architecture - Business Logic Owner)
     */
    async handleGameplaySettingChanged(data) {
        try {
            const { setting, value } = data;
            console.log(`[PieceSystem] Gameplay setting changed: ${setting} = ${value}`);
            
            // Apply setting to appropriate PieceSystem component
            switch (setting) {
                case 'nextPieces':
                    this.setPreviewCount(parseInt(value) || 3);
                    break;
                case 'holdEnabled':
                    this.setHoldEnabled(Boolean(value));
                    break;
                case 'shadowPiece':
                    // Store shadow piece setting (used by CanvasRenderer)
                    this.shadowPieceEnabled = Boolean(value);
                    console.log(`[PieceSystem] Shadow piece ${this.shadowPieceEnabled ? 'enabled' : 'disabled'}`);
                    break;
                case 'lockDelay':
                    this.setLockDelay(parseInt(value) || 500);
                    break;
                default:
                    console.warn(`[PieceSystem] Unknown gameplay setting: ${setting}`);
            }
            
        } catch (error) {
            console.error('[PieceSystem] Error handling gameplay setting change:', error);
        }
    }

    /**
     * Handle level up events to sync fall speed (Doctor Biz fix)
     */
    handleLevelUp(data) {
        try {
            const { oldLevel, newLevel, newFallSpeed } = data;
            
            if (typeof newFallSpeed === 'number' && newFallSpeed > 0) {
                const oldFallSpeed = this.fallSpeed;
                this.fallSpeed = newFallSpeed;
                
                console.log(`[PieceSystem] Level up! ${oldLevel} -> ${newLevel}, fall speed: ${oldFallSpeed}ms -> ${newFallSpeed}ms`);
            } else {
                console.warn('[PieceSystem] Invalid fall speed in level up event:', data);
            }
            
        } catch (error) {
            console.error('[PieceSystem] Error handling level up:', error);
        }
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

        // FRAME-RATE INDEPENDENT GRAVITY: Delta-time accumulator system
        this.gravityAccumulator += deltaTime;
        
        // Speed increases with level (same formula as Legacy)
        const gravityInterval = Math.max(50, this.fallSpeed - (this.getGameLevel() * 50));
        
        if (this.gravityAccumulator >= gravityInterval) {
            this.gravityAccumulator -= gravityInterval; // More precise than = 0
            
            // Apply gravity (renamed from tryAutoDrop for clarity)
            this.applyGravity();
        }
        
        // INDUSTRY STANDARD: Delta-time lock delay (like Legacy)
        if (this.isWaitingToLock) {
            this.lockDelayTimer += deltaTime;
            
            if (this.lockDelayTimer >= this.lockDelay) {
                this.lockCurrentPiece();
                
                // REMOVED: Auto-spawn - now handled by GameOrchestrator via events
                // Events: PIECE_LOCKED → GameOrchestrator → spawnNextPiece()
            }
        }
    }

    applyGravity() {
        // FRAME-RATE INDEPENDENT: Apply one gravity step (renamed from tryAutoDrop)
        const newY = this.currentPiece.y + 1;
        const isValid = this.checkPosition(this.currentPiece, { x: this.currentPiece.x, y: newY });
        
        if (isValid) {
            // MOVE DOWN:
            this.currentPiece.y = newY;
            this.updateGhostPiece();
            
            // ARCHITECTURE FIX: Remove reset logic that caused wall kick bounce
            // Once in lock delay, piece stays there until 15 moves or timeout
            // Gravity corrections after wall kicks should NOT reset lock delay
            
            return true;
        } else {
            // CAN'T MOVE DOWN: Start lock delay if not already active
            if (!this.isWaitingToLock) {
                console.log('Piece hit bottom - starting lock delay');
                this.startLockDelay();
            }
            
            return false;
        }
    }

    /**
     * Immediate gravity check - for wall kick scenarios
     * FRAME-RATE INDEPENDENT: Prevents floating pieces after upward wall kicks
     */
    checkImmediateGravity() {
        if (!this.currentPiece) {
            return false;
        }
        
        // Apply gravity immediately (don't wait for next frame)
        return this.applyGravity();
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
            return { success: false, reason: 'spawn_blocked', piece: piece.type };
        }

        // Successfully spawned
        this.currentPiece = piece;
        
        // TETRIS GUIDELINE: Reset lock delay move counter for new piece
        this.currentPiece.lockDelayMoves = 0;
        
        // CRITICAL FIX: Use clearLockDelayState() for full reset when spawning new piece
        this.clearLockDelayState();
        
        this.updateGhostPiece();
        this.pieceStats.piecesSpawned++;
        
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
            
            // ARCHITECTURE FIX: Only count moves if already in lock delay
            // Movement should never change lock delay state - only gravity (tryAutoDrop) can do that
            if (this.isWaitingToLock) {
                this.onLockDelayMove();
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
            
            // ARCHITECTURE FIX: Only count moves if already in lock delay
            // Rotation should never change lock delay state - only gravity (tryAutoDrop) can do that
            if (this.isWaitingToLock) {
                this.onLockDelayMove();
            }
            
            this.updateGhostPiece();
            return true;
        }
        
        // Try wall kicks
        const wallKickSucceeded = this.tryWallKicks(testPiece, this.currentPiece.rotation, newRotation);
        
        if (wallKickSucceeded) {
            this.currentPiece.rotation = newRotation;
            this.currentPiece.x = testPiece.x;
            this.currentPiece.y = testPiece.y;
            
            // ARCHITECTURE FIX: Only count moves if already in lock delay
            // Wall kicks are just positioning - they don't affect lock delay state
            if (this.isWaitingToLock) {
                this.onLockDelayMove();
            }
            
            this.updateGhostPiece();
            return true;
        }
        
        // TETRIS GUIDELINE: Failed rotations should NOT count as moves
        return false;
    }

    /**
     * Hard drop current piece
     * INDUSTRY STANDARD: Immediate drop and lock
     */
    hardDrop() {
        if (!this.currentPiece) return 0;
        
        // CROSS-SYSTEM VALIDATION: Check if animation system is already busy
        if (this.animationSystem && this.animationSystem.isHardDropActive()) {
            // Prevent double hard drop requests during animation
            console.log('Hard drop blocked: animation already active');
            return 0;
        }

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
        
        // DEBUG: Log hard drop details
        console.log(`Hard drop: ${this.currentPiece.type} from Y${startY} to Y${targetY} (distance: ${dropDistance})`);
        
        // If there's no distance to drop, lock immediately
        if (dropDistance === 0) {
            console.log('Hard drop: No distance to drop, locking immediately');
            this.lockCurrentPiece();
            return 0;
        }
        
        // Store piece info for logging
        const pieceType = this.currentPiece.type;
        
        // CROSS-SYSTEM VALIDATION: Ensure animation system exists before starting animation
        if (!this.animationSystem) {
            console.log('Hard drop: No animation system, falling back to immediate drop');
            // Fallback to immediate drop if no animation system
            this.currentPiece.y = targetY;
            this.lockCurrentPiece();
            return dropDistance;
        }
        
        // Start animation instead of immediate movement
        const animationStarted = this.animationSystem.startHardDropAnimation(
            this.currentPiece, 
            startY, 
            targetY, 
            { pieceType: pieceType }
        );
        
        if (animationStarted) {
            console.log('Hard drop: Animation started successfully');
            // Clear lock delay during animation
            this.clearLockDelayTimer();
        } else {
            console.log('Hard drop: Animation failed, falling back to immediate drop');
            // Fallback to immediate drop if animation fails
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
            this.holdSystem.enableHold(); // Allow hold for next piece
            this.pieceStats.piecesLocked++;
            
            return true;
        } else {
            // If lock failed, restore the piece (shouldn't happen normally)
            this.currentPiece = pieceToLock;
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
                console.log(`Wall kick successful: [${dx}, ${dy}] - piece at (${testX}, ${testY})`);
                
                // CRITICAL FIX: Immediate gravity check after upward wall kick
                // This prevents floating pieces - frame-rate independent solution
                if (dy < 0) {
                    console.log('Upward wall kick detected - applying immediate gravity check');
                    // Apply gravity immediately to prevent floating
                    setTimeout(() => this.checkImmediateGravity(), 0);
                }
                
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
        
        // ARCHITECTURE FIX: During lock delay, ghost piece should match current piece position
        // because the piece is already at its lowest valid position
        if (this.isWaitingToLock) {
            // Piece is grounded - ghost piece should be at same position
            this.ghostPiece = ghost;
            return;
        }
        
        // Normal case: Find lowest valid position
        while (this.checkPosition(ghost, { x: ghost.x, y: ghost.y + 1 })) {
            ghost.y++;
        }
        
        this.ghostPiece = ghost;
    }

    /**
     * Handle successful move/rotation during lock delay
     * TETRIS GUIDELINE: Increment counter and reset timer, but DON'T change lock delay state
     */
    onLockDelayMove() {
        // ARCHITECTURE FIX: Pure counter - no position validation!
        // Trust the gravity system to manage lock delay state correctly
        if (!this.isWaitingToLock || !this.currentPiece) {
            return;
        }
        
        // Just count the move - no validation, no state checking
        this.currentPiece.lockDelayMoves++;
        
        console.log(`Lock delay moves: ${this.currentPiece.lockDelayMoves}/${this.currentPiece.maxLockDelayMoves}`);
        
        // Check 15-move limit per Tetris Guideline
        if (this.currentPiece.lockDelayMoves >= this.currentPiece.maxLockDelayMoves) {
            console.log(`Force locking piece after ${this.currentPiece.lockDelayMoves} moves (Tetris Guideline limit)`);
            this.lockCurrentPiece();
            return;
        }
        
        // Reset timer but KEEP lock delay state active
        this.lockDelayTimer = 0;
    }

    /**
     * Start lock delay state - ONLY METHOD that can set isWaitingToLock = true
     * CENTRAL SYSTEM: Single source of truth for lock delay state
     */
    startLockDelay() {
        if (this.isWaitingToLock || !this.currentPiece) {
            return; // Already waiting or no piece
        }
        
        console.log('Starting lock delay - piece reached bottom');
        this.isWaitingToLock = true;
        this.lockDelayTimer = 0;
        // Keep existing move counter (don't reset)
    }

    /**
     * CENTRAL LOCK DELAY LOGIC - Single method that manages all lock delay state
     * Called by ALL movement methods for consistent behavior
     */
    // REMOVED: checkLockDelayState() was architecturally wrong
    // Lock delay state should only be managed by gravity system (tryAutoDrop)
    // Movement methods should never change lock delay state, only count moves

    resetLockDelay() {
        // TETRIS GUIDELINE: Abort lock delay when piece can move down again
        // This should ONLY be called when piece moves away from the bottom
        
        console.log('Resetting lock delay - piece can move down again');
        
        // CRITICAL FIX: Use new clearLockDelayState() that actually clears the state
        this.clearLockDelayState();
        
        // Reset the move counter for the piece (fresh start when it reaches bottom again)
        if (this.currentPiece) {
            this.currentPiece.lockDelayMoves = 0;
        }
    }

    triggerGameOver() {
        // Game over - notify GameOrchestrator through system factory
        try {
            const gameOrchestrator = this.systemFactory?.getSystem('GameOrchestrator');
            if (gameOrchestrator) {
                gameOrchestrator.executeCommand('GAME_OVER');
            }
        } catch (error) {
        }
    }

    clearLockDelayTimer() {
        // CRITICAL FIX: Only clear timer, NOT the lock delay state!
        // Lock delay state should ONLY be managed by resetLockDelay() and startLockDelay()
        this.lockDelayTimer = 0;
        // REMOVED: this.isWaitingToLock = false; // ← This was sabotaging the central logic!
    }

    /**
     * Clear both timer AND state - for full reset scenarios
     * Should be used sparingly, only when completely resetting piece system
     */
    clearLockDelayState() {
        this.lockDelayTimer = 0;
        this.isWaitingToLock = false;
    }

    reset() {
        this.currentPiece = null;
        this.ghostPiece = null;
        
        // CRITICAL FIX: Use clearLockDelayState() for full system reset
        this.clearLockDelayState();
        
        // FRAME-RATE INDEPENDENT: Reset gravity accumulator (renamed from dropTimer)
        this.gravityAccumulator = 0;
        
        this.generator.reset();
        this.holdSystem.reset();
        
        this.pieceStats = {
            piecesSpawned: 0,
            piecesLocked: 0,
            holdUses: 0
        };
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

    // === Settings API Methods (Clean Architecture) ===

    /**
     * Set preview count for next pieces (0-3)
     */
    setPreviewCount(count) {
        const validCount = Math.max(0, Math.min(3, count));
        this.generator.previewCount = validCount;
        
        // Regenerate preview pieces if needed
        this.generator.generateInitialPieces();
        
        console.log(`[PieceSystem] Preview count set to: ${validCount}`);
        
        // Emit event for UI update
        if (this.eventSystem) {
            this.eventSystem.emit('PIECE_PREVIEW_UPDATED', {
                previewCount: validCount,
                nextPieces: this.generator.getPreviewPieces()
            });
        }
    }

    /**
     * Enable/disable hold system
     */
    setHoldEnabled(enabled) {
        // Store the setting in the hold system
        this.holdSystem.holdEnabled = Boolean(enabled);
        
        // DESIGN CHANGE: DON'T clear held piece when disabling
        // Piece should remain visible with X overlay, ready to use when re-enabled
        
        console.log(`[PieceSystem] Hold system ${enabled ? 'enabled' : 'disabled'}`);
        
        // Emit event for UI update
        if (this.eventSystem) {
            this.eventSystem.emit('HOLD_SYSTEM_UPDATED', {
                enabled: enabled,
                heldPiece: this.holdSystem.getHeldPiece()
            });
        }
    }

    /**
     * Set lock delay in milliseconds (100-1000ms range)
     */
    setLockDelay(milliseconds) {
        const validDelay = Math.max(100, Math.min(1000, milliseconds));
        this.lockDelay = validDelay;
        
        console.log(`[PieceSystem] Lock delay set to: ${validDelay}ms`);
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
    }
}