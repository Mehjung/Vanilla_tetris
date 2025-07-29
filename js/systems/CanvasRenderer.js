/**
 * CanvasRenderer.js
 * 
 * Phase 4: Pure Canvas Rendering System
 * - Separation of concerns: pure rendering only
 * - No theme logic, no coordinate calculation
 * - Works with render queue system
 * - Clean rendering pipeline
 */

import IGameSystem from '../interfaces/IGameSystem.js';

class CanvasRenderer extends IGameSystem {
    constructor() {
        super('CanvasRenderer', ['ThemeApplier', 'CoordinatesCalculator', 'GameBoardCore', 'PieceSystem']);
        
        // Canvas references
        this.canvas = null;
        this.ctx = null;
        this.canvasWidth = 400;
        this.canvasHeight = 800;
        
        // Render queue
        this.renderQueue = [];
        this.animationFrameId = null;
        
        // Performance tracking
        this.renderStats = {
            framesRendered: 0,
            lastFrameTime: 0,
            averageFrameTime: 0
        };
        
        // Hard drop animation state
        this.hardDropAnimation = {
            active: false,
            piece: null,
            startY: 0,
            targetY: 0,
            currentY: 0,
            progress: 0
        };
    }

    async onInitialize() {
        // 🐟 SAUBERE ARCHITEKTUR: EventSystem via SystemFactory holen
        this.eventSystem = this.systemFactory.eventSystem;
        if (!this.eventSystem) {
            throw new Error('CanvasRenderer: EventSystem not available from SystemFactory');
        }
        
        // Get system dependencies
        this.themeApplier = this.getDependency('ThemeApplier');
        this.coordinatesCalculator = this.getDependency('CoordinatesCalculator');
        this.gameBoardCore = this.getDependency('GameBoardCore');
        this.pieceSystem = this.getDependency('PieceSystem');
        
        // Get canvas element
        this.canvas = document.getElementById('game-canvas');
        if (!this.canvas) {
            // In test environment, create a mock canvas if none exists
            if (typeof process !== 'undefined' && process.env.NODE_ENV === 'test') {
                this.canvas = {
                    width: 400,
                    height: 800,
                    style: {},
                    getContext: () => ({
                        clearRect: () => {},
                        fillRect: () => {},
                        strokeRect: () => {},
                        save: () => {},
                        restore: () => {},
                        scale: () => {},
                        fillText: () => {},
                        drawImage: () => {}
                    })
                };
                this.ctx = this.canvas.getContext('2d');
            } else {
                throw new Error('CanvasRenderer: Game canvas element not found');
            }
        } else {
            this.ctx = this.canvas.getContext('2d');
            if (!this.ctx) {
                throw new Error('CanvasRenderer: Could not get 2D rendering context');
            }
        }
        
        this.setupCanvas();
        this.setupEventListeners(); // 🐟 Jetzt mit korrektem EventSystem
        // NOTE: Using manual render calls from GameOrchestrator instead of automatic loop
        // this.startRenderLoop(); // DISABLED - conflicts with manual rendering
    }

    /**
     * 🐟 FIX: Setup event listeners for automatic updates
     * INDUSTRY STANDARD: Renderer should react to game state changes via events
     */
    setupEventListeners() {
        if (!this.eventSystem) {
            return;
        }
        
        // 🐟 SAUBERE ARCHITEKTUR: NUR ein Event für Game Start
        this.eventSystem.on('game.gameStarted', (gameData) => {
            this.updateHoldPiecePreview(null);     // Clear hold piece
            this.updateNextPiecePreviews([]);     // Clear next pieces
            this.clearCurrentPiece();             // Clear current piece - proper method name
        });
        
        // 🐟 SAUBERE ARCHITEKTUR: PIECE_SPAWNED für Next Pieces Updates
        this.eventSystem.on('PIECE_SPAWNED', (data) => {
            if (data.nextPieces) {
                this.updateNextPiecePreviews(data.nextPieces);
            }
        });
        
        // 🐟 SAUBERE ARCHITEKTUR: PIECE_HOLD für Hold Piece Updates
        this.eventSystem.on('PIECE_HOLD', (data) => {
            if (data && data.heldPiece !== undefined) {
                this.updateHoldPiecePreview(data.heldPiece);
            }
        });
        
        // 🔧 GAMING BEST PRACTICE: Listen to SETTING_CHANGED for hold system updates
        this.eventSystem.on('SETTING_CHANGED', (data) => {
            if (data.category === 'gameplay' && data.setting === 'holdEnabled') {
                // Get current held piece from PieceSystem and trigger visual update
                const currentHeldPiece = this.pieceSystem?.getHeldPiece();
                this.updateHoldPiecePreview(currentHeldPiece);
            }
        });
        
        // 🎬 HARD DROP ANIMATION: Event listeners for animated rendering
        this.eventSystem.on('HARD_DROP_ANIMATION_START', (data) => {
            this.hardDropAnimation = {
                active: true,
                piece: data.piece,
                startY: data.startY,
                targetY: data.targetY,
                currentY: data.startY,
                progress: 0
            };
        });
        
        this.eventSystem.on('HARD_DROP_ANIMATION_UPDATE', (data) => {
            // Update animated piece position for smooth rendering
            if (this.hardDropAnimation && this.hardDropAnimation.active) {
                this.hardDropAnimation.currentY = data.currentY;
                this.hardDropAnimation.progress = data.progress;
            }
        });
        
        this.eventSystem.on('HARD_DROP_ANIMATION_COMPLETE', (data) => {
            this.hardDropAnimation = {
                active: false,
                piece: null,
                startY: 0,
                targetY: 0,
                currentY: 0,
                progress: 0
            };
        });
        
        this.eventSystem.on('HARD_DROP_ANIMATION_CANCELLED', (data) => {
            this.hardDropAnimation = {
                active: false,
                piece: null,
                startY: 0,
                targetY: 0,
                currentY: 0,
                progress: 0
            };
        });
    }

    async onStart() {
        this.isRendering = true;
    }

    async onStop() {
        this.isRendering = false;
        
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    async onDestroy() {
        await this.onStop();
        
        // Clear canvas
        if (this.ctx) {
            this.ctx.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
        }
        
        // Clear references
        this.canvas = null;
        this.ctx = null;
        this.renderQueue = [];
    }

    setupCanvas() {
        // Set canvas size
        this.canvas.width = this.canvasWidth;
        this.canvas.height = this.canvasHeight;
        
        // Configure context
        this.ctx.imageSmoothingEnabled = false;
        this.ctx.textBaseline = 'top';
        
        // Handle high DPI displays
        const dpr = window.devicePixelRatio || 1;
        if (dpr > 1) {
            this.canvas.width = this.canvasWidth * dpr;
            this.canvas.height = this.canvasHeight * dpr;
            this.ctx.scale(dpr, dpr);
            this.canvas.style.width = this.canvasWidth + 'px';
            this.canvas.style.height = this.canvasHeight + 'px';
        }
    }

    startRenderLoop() {
        const render = (timestamp) => {
            if (!this.isRendering) return;
            
            const frameStartTime = performance.now();
            
            // Clear canvas
            this.clearCanvas();
            
            // Process render queue
            this.processRenderQueue();
            
            // Update performance stats
            this.updateRenderStats(frameStartTime);
            
            // Schedule next frame
            this.animationFrameId = requestAnimationFrame(render);
        };
        
        this.animationFrameId = requestAnimationFrame(render);
    }

    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
    }

    processRenderQueue() {
        // Process all queued render operations
        for (const operation of this.renderQueue) {
            try {
                this.executeRenderOperation(operation);
            } catch (error) {
            }
        }
        
        // Clear queue after processing
        this.renderQueue = [];
    }

    executeRenderOperation(operation) {
        const { type, data } = operation;
        
        switch (type) {
            case 'fillRect':
                this.drawFilledRectangle(data);
                break;
            case 'strokeRect':
                this.drawStrokeRectangle(data);
                break;
            case 'fillCircle':
                this.drawFilledCircle(data);
                break;
            case 'drawImage':
                this.drawImage(data);
                break;
            case 'fillText':
                this.drawText(data);
                break;
            case 'drawPath':
                this.drawPath(data);
                break;
            default:
        }
    }

    // Pure rendering methods - no theme or coordinate logic

    drawFilledRectangle({ x, y, width, height, color, alpha = 1 }) {
        this.ctx.save();
        this.ctx.fillStyle = color;
        this.ctx.globalAlpha = alpha;
        this.ctx.fillRect(x, y, width, height);
        this.ctx.restore();
    }

    drawStrokeRectangle({ x, y, width, height, color, lineWidth = 1, alpha = 1 }) {
        this.ctx.save();
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = lineWidth;
        this.ctx.globalAlpha = alpha;
        this.ctx.strokeRect(x, y, width, height);
        this.ctx.restore();
    }

    drawFilledCircle({ x, y, radius, color, alpha = 1 }) {
        this.ctx.save();
        this.ctx.fillStyle = color;
        this.ctx.globalAlpha = alpha;
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();
    }

    drawImage({ image, sx = 0, sy = 0, sWidth, sHeight, dx, dy, dWidth, dHeight, alpha = 1 }) {
        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        
        if (sWidth !== undefined && sHeight !== undefined && dWidth !== undefined && dHeight !== undefined) {
            this.ctx.drawImage(image, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight);
        } else {
            this.ctx.drawImage(image, dx, dy);
        }
        
        this.ctx.restore();
    }

    drawText({ text, x, y, color, font = '14px Arial', textAlign = 'left', alpha = 1 }) {
        this.ctx.save();
        this.ctx.fillStyle = color;
        this.ctx.font = font;
        this.ctx.textAlign = textAlign;
        this.ctx.globalAlpha = alpha;
        this.ctx.fillText(text, x, y);
        this.ctx.restore();
    }

    drawPath({ points, color, lineWidth = 1, fill = false, closed = false, alpha = 1 }) {
        if (points.length === 0) return;
        
        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        
        if (fill) {
            this.ctx.fillStyle = color;
        } else {
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = lineWidth;
        }
        
        this.ctx.beginPath();
        this.ctx.moveTo(points[0].x, points[0].y);
        
        for (let i = 1; i < points.length; i++) {
            this.ctx.lineTo(points[i].x, points[i].y);
        }
        
        if (closed) {
            this.ctx.closePath();
        }
        
        if (fill) {
            this.ctx.fill();
        } else {
            this.ctx.stroke();
        }
        
        this.ctx.restore();
    }

    // Public API for queueing render operations

    queueFillRect(x, y, width, height, color, alpha = 1) {
        this.renderQueue.push({
            type: 'fillRect',
            data: { x, y, width, height, color, alpha }
        });
    }

    queueStrokeRect(x, y, width, height, color, lineWidth = 1, alpha = 1) {
        this.renderQueue.push({
            type: 'strokeRect',
            data: { x, y, width, height, color, lineWidth, alpha }
        });
    }

    queueFillCircle(x, y, radius, color, alpha = 1) {
        this.renderQueue.push({
            type: 'fillCircle',
            data: { x, y, radius, color, alpha }
        });
    }

    queueImage(image, dx, dy, dWidth, dHeight, alpha = 1) {
        this.renderQueue.push({
            type: 'drawImage',
            data: { image, dx, dy, dWidth, dHeight, alpha }
        });
    }

    queueText(text, x, y, color, font, textAlign, alpha = 1) {
        this.renderQueue.push({
            type: 'fillText',
            data: { text, x, y, color, font, textAlign, alpha }
        });
    }

    queuePath(points, color, lineWidth = 1, fill = false, closed = false, alpha = 1) {
        this.renderQueue.push({
            type: 'drawPath',
            data: { points, color, lineWidth, fill, closed, alpha }
        });
    }

    // High-level rendering methods for game objects
    // These use ThemeApplier and CoordinatesCalculator

    async renderGameBoard(boardData) {
        const themeApplier = this.getDependency('ThemeApplier');
        const coordsCalc = this.getDependency('CoordinatesCalculator');
        
        for (let row = 0; row < boardData.length; row++) {
            for (let col = 0; col < boardData[row].length; col++) {
                const cell = boardData[row][col];
                if (cell && cell.type === 'FILLED') {
                    const coords = coordsCalc.getCellCoordinates(col, row);
                    const color = themeApplier.getCellColor(cell.piece, cell.color);
                    
                    this.queueFillRect(
                        coords.x, coords.y,
                        coords.width, coords.height,
                        color
                    );
                    
                    // Add border
                    const borderColor = themeApplier.getCellBorderColor(cell.piece);
                    this.queueStrokeRect(
                        coords.x, coords.y,
                        coords.width, coords.height,
                        borderColor, 1
                    );
                }
            }
        }
    }

    // Removed duplicate renderPiece method - using the one below

    async renderParticleEffect(particles) {
        const themeApplier = this.getDependency('ThemeApplier');
        
        for (const particle of particles) {
            const color = themeApplier.getParticleColor(particle.type, particle.color);
            
            if (particle.shape === 'circle') {
                this.queueFillCircle(
                    particle.x, particle.y,
                    particle.size,
                    color, particle.alpha
                );
            } else {
                this.queueFillRect(
                    particle.x, particle.y,
                    particle.size, particle.size,
                    color, particle.alpha
                );
            }
        }
    }

    updateRenderStats(frameStartTime) {
        const frameTime = performance.now() - frameStartTime;
        this.renderStats.framesRendered++;
        this.renderStats.lastFrameTime = frameTime;
        
        // Calculate rolling average
        const alpha = 0.1;
        this.renderStats.averageFrameTime = 
            this.renderStats.averageFrameTime * (1 - alpha) + frameTime * alpha;
    }

    // Utility methods

    getCanvasImageData() {
        return this.ctx.getImageData(0, 0, this.canvasWidth, this.canvasHeight);
    }

    putCanvasImageData(imageData, x = 0, y = 0) {
        this.ctx.putImageData(imageData, x, y);
    }

    saveCanvasState() {
        this.ctx.save();
    }

    restoreCanvasState() {
        this.ctx.restore();
    }

    getRenderStats() {
        return { ...this.renderStats };
    }

    clearRenderQueue() {
        this.renderQueue = [];
    }

    getQueueLength() {
        return this.renderQueue.length;
    }

    // Main render method for GameOrchestrator
    render() {
        if (!this.ctx) {
            return;
        }

        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
        
        try {
            // Render game elements (correct Z-order: back to front)
            this.renderGameBoard();
            this.renderGhostPiece();      // Ghost piece in background
            this.renderCurrentPiece();    // Current piece in foreground
            
            // Process any queued render operations
            if (this.renderQueue.length > 0) {
                this.processRenderQueue();
            }
            
        } catch (error) {
        }
        
        // Update render stats
        this.renderStats.framesRendered++;
    }

    // === Game Rendering Methods ===

    renderGameBoard() {
        if (!this.gameBoardCore) return;

        const boardState = this.gameBoardCore.getBoardState();
        if (!boardState || !boardState.grid) return;

        // LEGACY MATCH: Perfect canvas utilization like legacy system
        const cellSize = 40; // Legacy: CELL_SIZE: 40
        const offsetX = 0;   // Legacy: OFFSET_X: 0 - no offset needed
        const offsetY = 0;   // Legacy: OFFSET_Y: 0 - no offset needed

        // Render filled cells
        for (let row = 0; row < boardState.height; row++) {
            for (let col = 0; col < boardState.width; col++) {
                const cell = boardState.grid[row][col];
                
                if (cell && cell.type === 'FILLED') {
                    const x = offsetX + col * cellSize;
                    const y = offsetY + row * cellSize;
                    
                    // Draw filled cell
                    this.ctx.fillStyle = cell.color || '#888888';
                    this.ctx.fillRect(x, y, cellSize, cellSize);
                    
                    // Draw border
                    this.ctx.strokeStyle = '#333333';
                    this.ctx.lineWidth = 1;
                    this.ctx.strokeRect(x, y, cellSize, cellSize);
                }
            }
        }

        // Draw board border
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(offsetX - 1, offsetY - 1, boardState.width * cellSize + 2, boardState.height * cellSize + 2);
    }

    renderCurrentPiece() {
        if (!this.pieceSystem) return;

        const currentPiece = this.pieceSystem.getCurrentPiece();
        if (!currentPiece) return;

        // Check if hard drop animation is active
        if (this.hardDropAnimation && this.hardDropAnimation.active) {
            // Render piece at animated position during hard drop
            this.renderAnimatedPiece(currentPiece, this.hardDropAnimation.currentY);
        } else {
            // Normal rendering
            this.renderPiece(currentPiece, 1.0); // Full opacity
        }
    }

    /**
     * Render piece at animated position during hard drop
     * @param {Object} piece - The piece to render
     * @param {number} animatedY - The animated Y position (can be fractional)
     */
    renderAnimatedPiece(piece, animatedY) {
        if (!piece) return;

        const cellSize = 40; // Match board cell size
        const offsetX = 0;   // Match board offset  
        const offsetY = 0;   // Match board offset

        const cells = piece.getCells();
        if (cells.length === 0) return;

        this.ctx.globalAlpha = 1.0; // Full opacity for hard drop
        
        for (const cell of cells) {
            // Calculate animated position using fractional Y
            const animatedCellY = cell.y - piece.y + animatedY;
            
            // Only render cells that are within visible area (y >= 0)
            if (animatedCellY >= 0) {
                const x = offsetX + cell.x * cellSize;
                const y = offsetY + animatedCellY * cellSize;
                
                // Draw cell with smooth animation
                this.ctx.fillStyle = cell.color;
                this.ctx.fillRect(x, y, cellSize, cellSize);
                
                // Draw border
                this.ctx.strokeStyle = '#333333';
                this.ctx.lineWidth = 1;
                this.ctx.strokeRect(x, y, cellSize, cellSize);
            }
        }
        
        this.ctx.globalAlpha = 1.0; // Reset alpha
    }

    renderGhostPiece() {
        // GAMING BEST PRACTICE: Direct synchronous check for 60fps performance
        if (!this.pieceSystem?.shadowPieceEnabled) {
            return; // Ghost piece disabled via settings
        }
        
        // FIXED: Only hide ghost piece during active hard drop animation
        // Allow ghost piece during line clears and other animations
        if (this.hardDropAnimation && this.hardDropAnimation.active) {
            return;
        }

        const ghostPiece = this.pieceSystem.getGhostPiece();
        if (!ghostPiece) return;

        // LEGACY MATCH: Ghost pieces are rendered with grey color, not transparency
        this.renderGhostPieceGrey(ghostPiece);
    }

    renderGhostPieceGrey(piece) {
        if (!piece) return;

        const cellSize = 40;
        const offsetX = 0;
        const offsetY = 0;
        const cells = piece.getCells();
        
        for (const cell of cells) {
            if (cell.y >= 0) {
                const x = offsetX + cell.x * cellSize;
                const y = offsetY + cell.y * cellSize;
                
                // Draw ghost cell in grey (Legacy theme.ghost color)
                this.ctx.fillStyle = '#666666'; // Legacy ghost color
                this.ctx.fillRect(x, y, cellSize, cellSize);
                
                // Draw subtle border
                this.ctx.strokeStyle = '#444444';
                this.ctx.lineWidth = 1;
                this.ctx.strokeRect(x, y, cellSize, cellSize);
            }
        }
    }

    renderPiece(piece, alpha = 1.0) {
        if (!piece) return;

        const cellSize = 40; // Match board cell size
        const offsetX = 0;   // Match board offset  
        const offsetY = 0;   // Match board offset

        const cells = piece.getCells();
        if (cells.length === 0) return;

        this.ctx.globalAlpha = alpha;
        
        for (const cell of cells) {
            // Only render cells that are within visible area (y >= 0)
            if (cell.y >= 0) {
                const x = offsetX + cell.x * cellSize;
                const y = offsetY + cell.y * cellSize;
                
                // Draw cell
                this.ctx.fillStyle = cell.color;
                this.ctx.fillRect(x, y, cellSize, cellSize);
                
                // Draw border
                this.ctx.strokeStyle = alpha < 1.0 ? 'rgba(255,255,255,0.5)' : '#333333';
                this.ctx.lineWidth = 1;
                this.ctx.strokeRect(x, y, cellSize, cellSize);
            }
        }
        
        this.ctx.globalAlpha = 1.0; // Reset alpha
    }

    /**
     * Updates next piece previews in separate canvases
     * BEST PRACTICE: Centralized Canvas rendering - no conflicts
     */
    updateNextPiecePreviews(nextPieces) {
        if (!nextPieces) return;
        // 🐟 SRP-FIX: Empty array sollte alle next pieces clearen
        if (nextPieces.length === 0) {
            for (let i = 1; i <= 3; i++) {
                const elementId = `next-${i}`;
                const canvas = document.getElementById(elementId);
                if (canvas) {
                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                }
            }
            return;
        }

        // Piece shapes for preview rendering
        const pieceShapes = {
            'I': [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
            'O': [[1, 1], [1, 1]],
            'T': [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
            'S': [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
            'Z': [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
            'J': [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
            'L': [[0, 0, 1], [1, 1, 1], [0, 0, 0]]
        };
        
        const pieceColors = {
            'I': '#00f5ff', 'O': '#ffff00', 'T': '#a000f0',
            'S': '#00f000', 'Z': '#f00000', 'J': '#0000f0', 'L': '#ff8000'
        };

        // Update each next piece canvas (next-1, next-2, next-3)
        for (let i = 0; i < Math.min(nextPieces.length, 3); i++) {
            const elementId = `next-${i + 1}`;
            const canvas = document.getElementById(elementId);
            
            if (canvas && nextPieces[i]) {
                this.renderPiecePreview(canvas, nextPieces[i], pieceShapes, pieceColors);
            }
        }
        
        // 🐟 SRP-FIX: Clear remaining canvases wenn weniger pieces als 3
        for (let i = nextPieces.length; i < 3; i++) {
            const elementId = `next-${i + 1}`;
            const canvas = document.getElementById(elementId);
            if (canvas) {
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
        }
    }

    /**
     * Updates hold piece preview in hold canvas
     * BEST PRACTICE: Centralized Canvas rendering - consistent with Next Pieces
     */
    updateHoldPiecePreview(heldPiece) {
        // Update hold canvas
        const holdCanvas = document.getElementById('hold-canvas');
        if (!holdCanvas) return;
        
        const ctx = holdCanvas.getContext('2d');
        
        // GAMING BEST PRACTICE: Direct synchronous check for hold enabled status
        const holdEnabled = this.pieceSystem?.holdSystem?.holdEnabled !== false;
        
        if (heldPiece) {
            // Has piece: render piece first (regardless of enabled state)
            const pieceShapes = {
                'I': [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
                'O': [[1, 1], [1, 1]],
                'T': [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
                'S': [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
                'Z': [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
                'J': [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
                'L': [[0, 0, 1], [1, 1, 1], [0, 0, 0]]
            };
            
            const pieceColors = {
                'I': '#00f5ff', 'O': '#ffff00', 'T': '#a000f0',
                'S': '#00f000', 'Z': '#f00000', 'J': '#0000f0', 'L': '#ff8000'
            };
            
            this.renderPiecePreview(holdCanvas, heldPiece, pieceShapes, pieceColors);
            
            // CRITICAL FIX: If disabled, render X OVER the piece (not instead of)
            if (!holdEnabled) {
                this.renderDisabledOverlay(ctx, holdCanvas);
            }
        } else {
            // No piece: clear canvas first
            ctx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
            
            // If disabled, show disabled state (grayed background + X)
            if (!holdEnabled) {
                this.renderHoldDisabled(ctx, holdCanvas);
            }
            // If enabled + no piece: leave empty (normal state)
        }
    }

    /**
     * Render disabled hold state with X overlay (Gaming UX Standard)
     */
    renderHoldDisabled(ctx, canvas) {
        // Clear canvas first
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // GAMING UX: Semi-transparent background to show "disabled" state
        ctx.fillStyle = 'rgba(100, 100, 100, 0.3)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Render prominent X to indicate disabled
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const size = Math.min(canvas.width, canvas.height) * 0.6; // 60% of canvas size
        
        ctx.strokeStyle = '#ff4444'; // Red X color
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        
        // Draw X (two diagonal lines)
        ctx.beginPath();
        // Top-left to bottom-right
        ctx.moveTo(centerX - size/2, centerY - size/2);
        ctx.lineTo(centerX + size/2, centerY + size/2);
        // Top-right to bottom-left  
        ctx.moveTo(centerX + size/2, centerY - size/2);
        ctx.lineTo(centerX - size/2, centerY + size/2);
        ctx.stroke();
        
        // Optional: Add border to show this is the hold area
        ctx.strokeStyle = '#666666';
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
    }

    /**
     * Render disabled overlay (X only) over existing content
     */
    renderDisabledOverlay(ctx, canvas) {
        // DON'T clear canvas - render X OVER existing piece
        
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const size = Math.min(canvas.width, canvas.height) * 0.6; // 60% of canvas size
        
        // VISUAL FEEDBACK: Semi-transparent background behind X for visibility
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'; // Dark overlay for contrast
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.strokeStyle = '#ff4444'; // Red X color
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        
        // Draw X (two diagonal lines)
        ctx.beginPath();
        // Top-left to bottom-right
        ctx.moveTo(centerX - size/2, centerY - size/2);
        ctx.lineTo(centerX + size/2, centerY + size/2);
        // Top-right to bottom-left  
        ctx.moveTo(centerX + size/2, centerY - size/2);
        ctx.lineTo(centerX - size/2, centerY + size/2);
        ctx.stroke();
    }

    
    /**
     * 🐟 SAUBERE ARCHITEKTUR: Clear current piece display
     */
    clearCurrentPiece() {
        // Clear current piece from main game canvas
        if (this.ctx && this.canvas) {
            // This will be handled by the main render loop clearing
        }
    }

    /**
     * Renders a piece preview on a specific canvas
     * BEST PRACTICE: Isolated Canvas context per preview - reusable for Next + Hold pieces
     */
    renderPiecePreview(canvas, pieceType, pieceShapes, pieceColors) {
        if (!canvas || !pieceType) return;

        const ctx = canvas.getContext('2d');
        
        // Dynamic cell size based on exact canvas size for descending visual hierarchy
        let cellSize;
        if (canvas.width === 120) {
            cellSize = 20; // Hold piece (120x120) - largest
        } else if (canvas.width === 80) {
            cellSize = 16; // Next-1 (80x80) - large  
        } else if (canvas.width === 60) {
            cellSize = 12; // Next-2 (60x60) - medium
        } else if (canvas.width === 50) {
            cellSize = 10; // Next-3 (50x50) - smallest
        } else {
            cellSize = 15; // Fallback for unknown sizes
        }
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        const shape = pieceShapes[pieceType];
        const color = pieceColors[pieceType];
        
        if (shape && color) {
            // Calculate piece dimensions to center it
            let minRow = shape.length, maxRow = -1;
            let minCol = shape[0].length, maxCol = -1;
            
            // Find the actual bounds of the piece
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col] === 1) {
                        minRow = Math.min(minRow, row);
                        maxRow = Math.max(maxRow, row);
                        minCol = Math.min(minCol, col);
                        maxCol = Math.max(maxCol, col);
                    }
                }
            }
            
            // Calculate piece size
            const pieceWidth = (maxCol - minCol + 1) * cellSize;
            const pieceHeight = (maxRow - minRow + 1) * cellSize;
            
            // Calculate centering offset
            const offsetX = (canvas.width - pieceWidth) / 2 - (minCol * cellSize);
            const offsetY = (canvas.height - pieceHeight) / 2 - (minRow * cellSize);
            
            ctx.fillStyle = color;
            
            // Render piece centered with proper size hierarchy
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col] === 1) {
                        const x = col * cellSize + offsetX;
                        const y = row * cellSize + offsetY;
                        ctx.fillRect(x, y, cellSize - 1, cellSize - 1);
                    }
                }
            }
        }
    }

    /**
     * Legacy method name for Next Pieces (maintains compatibility)
     */
    renderNextPiecePreview(canvas, pieceType, pieceShapes, pieceColors) {
        return this.renderPiecePreview(canvas, pieceType, pieceShapes, pieceColors);
    }

    // Removed duplicate processRenderQueue method - using the one above
}

export default CanvasRenderer;